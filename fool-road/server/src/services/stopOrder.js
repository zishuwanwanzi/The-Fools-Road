import { httpError } from './errors.js'
import { lockUser } from './wallet.js'
import { escrowItem, unescrowItem } from './inventory.js'
import { marketSell } from './orderBook.js'

// 止损单：触发价自动卖出。挂单时托管物品（escrow_items.ref_type='stop_order'），
// 定时任务检查该物品最新成交价（market_trades 最新 unit price）<= 触发价即市价卖出。
//
// 注意：escrow_items.ref_type 现有 CHECK 只允许 ('listing','auction','barter')，
// 需同步放宽为含 'stop_order'（见交付说明中的建表 SQL）。

async function gateAccess(client, userId) {
  const u = await lockUser(client, userId)
  if (!u) throw httpError('账号不存在', 'USER_NOT_FOUND', 404)
  return u
}

function assertQty(quantity) {
  if (!Number.isInteger(quantity) || quantity <= 0) throw httpError('数量必须为正整数', 'BAD_QUANTITY', 400)
}

// 挂止损单：托管物品 + 写 stop_orders（事务内执行，失败整体回滚）
export async function createStopOrder(client, { userId, itemId, quantity, stopPrice, txnId }) {
  assertQty(quantity)
  if (!Number.isInteger(stopPrice) || stopPrice <= 0) throw httpError('触发价必须为正整数', 'BAD_PRICE', 400)
  await gateAccess(client, userId)

  const ins = await client.query(
    `INSERT INTO stop_orders (user_id, item_id, quantity, stop_price) VALUES ($1, $2, $3, $4) RETURNING id`,
    [userId, itemId, quantity, stopPrice]
  )
  const stopOrderId = ins.rows[0].id
  await escrowItem(client, userId, itemId, quantity, 'stop_order', stopOrderId)
  return { stopOrderId, itemId, quantity, stopPrice }
}

// 撤单：退回托管物品，status='cancelled'
export async function cancelStopOrder(client, { userId, stopOrderId }) {
  const r = await client.query('SELECT id, user_id, status FROM stop_orders WHERE id = $1 FOR UPDATE', [stopOrderId])
  if (!r.rowCount) throw httpError('止损单不存在', 'STOP_ORDER_NOT_FOUND', 404)
  const o = r.rows[0]
  if (Number(o.user_id) !== userId) throw httpError('只能撤回自己的止损单', 'STOP_ORDER_NOT_YOURS', 403)
  if (o.status !== 'active') throw httpError('止损单已触发或已撤单', 'STOP_ORDER_NOT_AVAILABLE', 400)

  await unescrowItem(client, 'stop_order', stopOrderId)
  await client.query("UPDATE stop_orders SET status = 'cancelled' WHERE id = $1", [stopOrderId])
  return { stopOrderId }
}

// 我的止损单（含状态）
export async function listStopOrders(db, { userId }) {
  const r = await db.query(
    `SELECT s.id AS "stopOrderId", s.item_id AS "itemId", i.name, s.quantity,
            s.stop_price AS "stopPrice", s.status, s.created_at AS "createdAt", s.triggered_at AS "triggeredAt"
     FROM stop_orders s
     JOIN items i ON i.item_id = s.item_id
     WHERE s.user_id = $1
     ORDER BY s.created_at DESC`,
    [userId]
  )
  return (r.rows || []).map((r) => ({
    ...r,
    quantity: Number(r.quantity),
    stopPrice: Number(r.stopPrice)
  }))
}

// 最新成交单价：market_trades 的 price 存成交总价，quantity 存数量，故除以数量
async function latestPrice(client, itemId) {
  const r = await client.query(
    'SELECT price / GREATEST(quantity, 1) AS unit FROM market_trades WHERE item_id = $1 ORDER BY created_at DESC, id DESC LIMIT 1',
    [itemId]
  )
  return r.rowCount ? Number(r.rows[0].unit) : null
}

// 定时任务入口：遍历 active 止损单，最新成交价 <= 触发价则解托管 + 市价卖出 + 标记 triggered。
// 返回触发数量。单个触发若无可成交求购单会抛错，由调用方（jobs.js 的 runJob）回滚后下周期重试。
export async function checkStopOrders(client) {
  const rows = await client.query(
    "SELECT id, user_id, item_id, quantity, stop_price FROM stop_orders WHERE status = 'active' FOR UPDATE"
  )
  let triggered = 0
  for (const o of rows.rows) {
    const unit = await latestPrice(client, o.item_id)
    if (unit == null) continue
    if (unit > Number(o.stop_price)) continue

    await unescrowItem(client, 'stop_order', o.id)
    await marketSell(client, { sellerId: Number(o.user_id), itemId: o.item_id, quantity: Number(o.quantity), txnId: null })
    await client.query("UPDATE stop_orders SET status = 'triggered', triggered_at = now() WHERE id = $1", [o.id])
    triggered++
  }
  return triggered
}
