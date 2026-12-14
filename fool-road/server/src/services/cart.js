// 购物车服务：玩家把多件商品加进购物车，之后批量结算成一个订单。
// 购物车只存 (user, item, quantity)，价格不在此快照——展示时按 shop_items
// 当前价实时计算（listCart / cartSummary），下单时才把价格快照进订单（见 orders.js）。
// db 可注入：默认走全局 query（桥接成 { rows, rowCount }），测试时注入 mock-client。
import { query as dbQuery } from '../db.js'
import { httpError } from './errors.js'

// 默认 db：包装全局 query，统一返回 { rows, rowCount }，
// 保证「默认走全局 query」与「测试注入 mock-client」两种路径行为一致。
const defaultDb = {
  async query(text, params) {
    const rows = await dbQuery(text, params)
    return { rows, rowCount: rows.length }
  }
}

// 行 → 购物车条目：unitPrice 取 shop_items 当前价，商品不在商店时回退 items.base_price。
function toCartItem(x) {
  return {
    itemId: x.item_id,
    name: x.name,
    category: x.category,
    career: x.career,
    seq: x.seq,
    quantity: Number(x.quantity),
    unitPrice: Number(x.price)
  }
}

// 我的购物车：JOIN items 取名称/分类/序列，JOIN shop_items 取当前价。
export async function listCart(db = defaultDb, { userId }) {
  const r = await db.query(
    `SELECT c.item_id, i.name, i.category, i.career, i.seq, c.quantity,
            COALESCE(s.price, i.base_price) AS price
     FROM cart_items c
     JOIN items i ON i.item_id = c.item_id
     LEFT JOIN shop_items s ON s.item_id = c.item_id
     WHERE c.user_id = $1
     ORDER BY c.created_at ASC, c.item_id ASC`,
    [userId]
  )
  return r.rows.map(toCartItem)
}

// 加购：已存在则累加数量（UPSERT），返回累加后的数量。
export async function addToCart(db = defaultDb, { userId, itemId, quantity }) {
  const q = Math.floor(Number(quantity))
  if (!Number.isFinite(q) || q <= 0) throw httpError('数量必须为正整数', 'BAD_QUANTITY', 400)
  const r = await db.query(
    `INSERT INTO cart_items (user_id, item_id, quantity) VALUES ($1, $2, $3)
     ON CONFLICT (user_id, item_id) DO UPDATE SET quantity = cart_items.quantity + EXCLUDED.quantity
     RETURNING quantity`,
    [userId, itemId, q]
  )
  return { itemId, quantity: Number(r.rows[0].quantity) }
}

// 移除某件商品。
export async function removeFromCart(db = defaultDb, { userId, itemId }) {
  await db.query('DELETE FROM cart_items WHERE user_id = $1 AND item_id = $2', [userId, itemId])
  return { itemId, removed: true }
}

// 修改数量：quantity <= 0 视为移除，否则覆盖为该数量。
export async function updateCartQty(db = defaultDb, { userId, itemId, quantity }) {
  const q = Math.floor(Number(quantity))
  if (!Number.isFinite(q)) throw httpError('数量无效', 'BAD_QUANTITY', 400)
  if (q <= 0) {
    await db.query('DELETE FROM cart_items WHERE user_id = $1 AND item_id = $2', [userId, itemId])
    return { itemId, removed: true }
  }
  const r = await db.query(
    'UPDATE cart_items SET quantity = $3 WHERE user_id = $1 AND item_id = $2 RETURNING quantity',
    [userId, itemId, q]
  )
  return { itemId, quantity: Number(r.rows[0].quantity) }
}

// 购物车汇总：件数（各商品数量之和）+ 总价（数量 × 当前价）。
export async function cartSummary(db = defaultDb, { userId }) {
  const r = await db.query(
    `SELECT COALESCE(SUM(c.quantity), 0) AS total_qty,
            COALESCE(SUM(c.quantity * COALESCE(s.price, i.base_price)), 0) AS total_price
     FROM cart_items c
     JOIN items i ON i.item_id = c.item_id
     LEFT JOIN shop_items s ON s.item_id = c.item_id
     WHERE c.user_id = $1`,
    [userId]
  )
  const row = r.rows[0] || { total_qty: 0, total_price: 0 }
  return { itemCount: Number(row.total_qty), totalAmount: Number(row.total_price) }
}
