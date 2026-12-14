// 订单服务：把购物车批量结算成一张订单，订单状态机 pending → paid / cancelled。
// 创建订单只是「快照商品 + 价格」，不产生金币/物品流水；支付时才真正扣款 + 发货。
// 写操作（create/pay/cancel）由路由在事务内传入 client；只读查询（list/detail）db 可注入。
import { query as dbQuery } from '../db.js'
import { httpError } from './errors.js'
import { debitLocked, SYSTEM_ACCOUNTS } from './wallet.js'
import { grantItem } from './inventory.js'

// 默认 db：包装全局 query，统一返回 { rows, rowCount }，供只读查询与测试注入共用。
const defaultDb = {
  async query(text, params) {
    const rows = await dbQuery(text, params)
    return { rows, rowCount: rows.length }
  }
}

// 订单状态白名单：非白名单值不进 SQL，避免拼接任意条件。
const ORDER_STATUSES = ['pending', 'paid', 'cancelled']

// 从购物车创建订单：快照商品名称 + 当前价到 order_items，订单 status='pending'，清空购物车。
// txnId 预留：创建订单不产生金币/物品流水，暂不落账。
export async function createOrderFromCart(client, { userId, txnId }) {
  const cartRows = await client.query(
    `SELECT c.item_id, i.name, c.quantity, COALESCE(s.price, i.base_price) AS price
     FROM cart_items c
     JOIN items i ON i.item_id = c.item_id
     LEFT JOIN shop_items s ON s.item_id = c.item_id
     WHERE c.user_id = $1
     ORDER BY c.created_at ASC, c.item_id ASC`,
    [userId]
  )
  if (cartRows.rowCount === 0) throw httpError('购物车为空', 'CART_EMPTY', 400)

  const items = cartRows.rows.map((x) => ({
    itemId: x.item_id,
    name: x.name,
    quantity: Number(x.quantity),
    unitPrice: Number(x.price)
  }))
  const totalAmount = items.reduce((sum, it) => sum + it.quantity * it.unitPrice, 0)

  const o = await client.query(
    `INSERT INTO orders (user_id, status, total_amount) VALUES ($1, 'pending', $2) RETURNING id`,
    [userId, totalAmount]
  )
  const orderId = o.rows[0].id
  for (const it of items) {
    await client.query(
      `INSERT INTO order_items (order_id, item_id, name, quantity, unit_price) VALUES ($1, $2, $3, $4, $5)`,
      [orderId, it.itemId, it.name, it.quantity, it.unitPrice]
    )
  }
  await client.query('DELETE FROM cart_items WHERE user_id = $1', [userId])

  return { orderId, totalAmount, items }
}

// 支付订单：锁订单行 → 校验 status='pending' → 按 total_amount 扣金币 + 逐项发物品 → 置 paid。
// 余额不足时 debitLocked 抛 INSUFFICIENT_COINS，整个事务回滚，订单仍为 pending。
export async function payOrder(client, { userId, orderId, txnId }) {
  const o = await client.query(
    `SELECT id, status, total_amount FROM orders WHERE id = $1 AND user_id = $2 FOR UPDATE`,
    [orderId, userId]
  )
  if (o.rowCount === 0) throw httpError('订单不存在', 'ORDER_NOT_FOUND', 404)
  const order = o.rows[0]
  if (order.status !== 'pending') throw httpError('订单状态不可支付', 'ORDER_NOT_PAYABLE', 400)

  const items = await client.query('SELECT item_id, quantity FROM order_items WHERE order_id = $1', [orderId])
  const totalAmount = Number(order.total_amount)

  await debitLocked(client, userId, txnId, totalAmount, 'order_pay', SYSTEM_ACCOUNTS.shop, orderId)
  for (const it of items.rows) {
    await grantItem(client, userId, it.item_id, Number(it.quantity), txnId, 'order_pay')
  }
  await client.query(`UPDATE orders SET status = 'paid', paid_at = now() WHERE id = $1`, [orderId])

  return { orderId, totalAmount }
}

// 取消待付款订单：仅 pending 可取消，置 cancelled。
export async function cancelOrder(client, { userId, orderId }) {
  const o = await client.query(
    `SELECT id, status FROM orders WHERE id = $1 AND user_id = $2 FOR UPDATE`,
    [orderId, userId]
  )
  if (o.rowCount === 0) throw httpError('订单不存在', 'ORDER_NOT_FOUND', 404)
  if (o.rows[0].status !== 'pending') throw httpError('订单状态不可取消', 'ORDER_NOT_CANCELLABLE', 400)
  await client.query(`UPDATE orders SET status = 'cancelled', cancelled_at = now() WHERE id = $1`, [orderId])
  return { orderId, status: 'cancelled' }
}

// 我的订单列表：JOIN order_items 聚合出件数，按 status 白名单筛选。
export async function listOrders(db = defaultDb, { userId, status, limit = 50 }) {
  const conds = ['o.user_id = $1']
  const params = [userId]
  if (ORDER_STATUSES.includes(status)) {
    params.push(status)
    conds.push(`o.status = $${params.length}`)
  }
  const lim = Math.min(100, Math.max(1, Number(limit) || 50))
  params.push(lim)
  const r = await db.query(
    `SELECT o.id, o.status, o.total_amount, o.created_at, o.paid_at,
            COALESCE(SUM(oi.quantity), 0) AS item_count
     FROM orders o
     LEFT JOIN order_items oi ON oi.order_id = o.id
     WHERE ${conds.join(' AND ')}
     GROUP BY o.id
     ORDER BY o.created_at DESC, o.id DESC
     LIMIT $${params.length}`,
    params
  )
  return r.rows.map((x) => ({
    id: Number(x.id),
    status: x.status,
    totalAmount: Number(x.total_amount),
    itemCount: Number(x.item_count),
    createdAt: x.created_at,
    paidAt: x.paid_at || null
  }))
}

// 订单详情：订单主体 + order_items 明细。
export async function orderDetail(db = defaultDb, { userId, orderId }) {
  const o = await db.query(
    `SELECT id, status, total_amount, created_at, paid_at, cancelled_at
     FROM orders WHERE id = $1 AND user_id = $2`,
    [orderId, userId]
  )
  if (o.rowCount === 0) throw httpError('订单不存在', 'ORDER_NOT_FOUND', 404)
  const order = o.rows[0]
  const items = await db.query(
    `SELECT item_id, name, quantity, unit_price FROM order_items WHERE order_id = $1 ORDER BY id ASC`,
    [orderId]
  )
  return {
    id: Number(order.id),
    status: order.status,
    totalAmount: Number(order.total_amount),
    createdAt: order.created_at,
    paidAt: order.paid_at || null,
    cancelledAt: order.cancelled_at || null,
    items: items.rows.map((x) => ({
      itemId: x.item_id,
      name: x.name,
      quantity: Number(x.quantity),
      unitPrice: Number(x.unit_price)
    }))
  }
}
