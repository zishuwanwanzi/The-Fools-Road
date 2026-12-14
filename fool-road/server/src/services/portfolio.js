// 我的交易中心（服务层）——只读查询，不改任何表。
// 把玩家在交易所的「挂单/求购/易物/拍卖」单据、成交历史、
// 当前托管与未读成交通知，聚合为「我的交易」视图。
// db 可注入：默认走全局 query（桥接成 { rows, rowCount }），测试时注入 mock-client。
import { query as dbQuery } from '../db.js'

// 默认 db：包装全局 query，统一返回 { rows, rowCount }，
// 保证「默认走全局 query」与「测试注入 mock-client」两种路径行为一致。
const defaultDb = {
  async query(text, params) {
    const rows = await dbQuery(text, params)
    return { rows, rowCount: rows.length }
  }
}

// 单据类型与状态白名单：非白名单值一律忽略，不进入 SQL，避免拼入任意条件
const LISTING_TYPES = ['listing', 'buy_order', 'barter', 'auction']
const LISTING_STATUSES = ['active', 'sold', 'cancelled', 'expired']

// 单据行 → 对外对象（金额/数量统一转 Number，时间原样透传）
function toListing(row) {
  return {
    id: row.id,
    type: row.type,
    itemId: row.itemId,
    name: row.name,
    quantity: Number(row.quantity),
    filledQty: Number(row.filledQty),
    price: Number(row.price),
    wantItemId: row.wantItemId || null,
    wantItemName: row.wantItemName || null,
    status: row.status,
    expireAt: row.expireAt || null,
    createdAt: row.createdAt || null
  }
}

// 成交行 → 对外对象；side 由 buyer_id 是否等于 userId 判断，对手方取昵称优先、账号兜底
function toTrade(row, userId) {
  const isBuyer = Number(row.buyerId) === Number(userId)
  return {
    id: row.id,
    side: isBuyer ? 'buy' : 'sell',
    itemId: row.itemId,
    name: row.name,
    quantity: Number(row.quantity),
    price: Number(row.price),
    fee: Number(row.fee),
    counterparty: isBuyer ? row.sellerName : row.buyerName,
    createdAt: row.createdAt || null
  }
}

// 托管物品行 → 对外对象
function toEscrow(row) {
  return {
    itemId: row.itemId,
    name: row.name,
    quantity: Number(row.quantity),
    refType: row.refType,
    refId: row.refId
  }
}

// 我的单据列表：JOIN items 取名称，按 created_at 倒序。
// type / status 白名单过滤（不传 = 全部）；filledQty 由成交记录聚合而来。
export async function myListings(db = defaultDb, { userId, type, status } = {}) {
  const conds = ['l.seller_id = $1']
  const params = [userId]
  if (LISTING_TYPES.includes(type)) {
    params.push(type)
    conds.push(`l.type = $${params.length}`)
  }
  if (LISTING_STATUSES.includes(status)) {
    params.push(status)
    conds.push(`l.status = $${params.length}`)
  }
  const r = await db.query(
    `SELECT l.id, l.type, l.item_id AS "itemId", i.name, l.quantity,
            COALESCE(ft.filled, 0)::int AS "filledQty",
            l.price, l.want_item_id AS "wantItemId", wi.name AS "wantItemName",
            l.status, l.expire_at AS "expireAt", l.created_at AS "createdAt"
     FROM market_listings l
     JOIN items i ON i.item_id = l.item_id
     LEFT JOIN items wi ON wi.item_id = l.want_item_id
     LEFT JOIN (SELECT listing_id, SUM(quantity) AS filled FROM market_trades GROUP BY listing_id) ft
       ON ft.listing_id = l.id
     WHERE ${conds.join(' AND ')}
     ORDER BY l.created_at DESC`,
    params
  )
  return r.rows.map(toListing)
}

// 我的成交历史：market_trades 中我作为 buyer 或 seller 的记录，按时间倒序。
export async function myTrades(db = defaultDb, { userId, limit = 50 } = {}) {
  const r = await db.query(
    `SELECT t.id, t.item_id AS "itemId", i.name, t.quantity, t.price, t.fee,
            t.buyer_id AS "buyerId", t.seller_id AS "sellerId",
            COALESCE(bu.nickname, bu.account) AS "buyerName",
            COALESCE(su.nickname, su.account) AS "sellerName",
            t.created_at AS "createdAt"
     FROM market_trades t
     JOIN items i ON i.item_id = t.item_id
     JOIN users bu ON bu.id = t.buyer_id
     JOIN users su ON su.id = t.seller_id
     WHERE t.buyer_id = $1 OR t.seller_id = $1
     ORDER BY t.created_at DESC, t.id DESC
     LIMIT $2`,
    [userId, limit]
  )
  return r.rows.map((row) => toTrade(row, userId))
}

// 我当前被托管的物品（escrow_items）+ 冻结金币（users.coins_frozen）。
export async function myEscrow(db = defaultDb, { userId } = {}) {
  const escrow = await db.query(
    `SELECT e.item_id AS "itemId", i.name, e.quantity, e.ref_type AS "refType", e.ref_id AS "refId"
     FROM escrow_items e
     JOIN items i ON i.item_id = e.item_id
     WHERE e.user_id = $1
     ORDER BY e.id DESC`,
    [userId]
  )
  const user = await db.query(
    'SELECT coins_frozen AS "coinsFrozen" FROM users WHERE id = $1',
    [userId]
  )
  return {
    escrowItems: escrow.rows.map(toEscrow),
    frozenCoins: user.rows[0] ? Number(user.rows[0].coinsFrozen) : 0
  }
}

// 未读成交通知数（kind='trade' 且 read=false）。
export async function unreadCount(db = defaultDb, { userId } = {}) {
  const r = await db.query(
    `SELECT COUNT(*)::int AS c FROM notifications
     WHERE user_id = $1 AND kind = 'trade' AND read = FALSE`,
    [userId]
  )
  return r.rows[0] ? Number(r.rows[0].c) : 0
}
