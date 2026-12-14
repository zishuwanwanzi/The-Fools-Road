// 交易评价服务层：成交后买卖双方互评，评分聚合到物品与卖家，形成信誉。
// 评价必须挂在 market_trades 上，评价者只能是该笔成交的 buyer 或 seller（即评价对手方，不能评自己）。
// 重复评价由 UNIQUE(trade_id, reviewer_id) 兜底，服务层先查后插给出友好错误。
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

// 平均分保留 1 位小数（四舍五入）；null/NaN 一律归 0。
function round1(x) {
  const n = Number(x)
  return Number.isFinite(n) ? Math.round(n * 10) / 10 : 0
}

// 评价行 → 对外对象（rating 转 Number，昵称优先、账号兜底由 SQL 保证）
function toReview(row) {
  return {
    id: row.id,
    tradeId: row.tradeId == null ? null : Number(row.tradeId),
    reviewerId: Number(row.reviewerId),
    reviewerName: row.reviewerName,
    rating: Number(row.rating),
    comment: row.comment || null,
    createdAt: row.createdAt || null
  }
}

// 对一笔成交评价。校验：成交存在、reviewer 是买卖双方之一、rating 1-5 整数、未评价过。
export async function createReview(db = defaultDb, { reviewerId, tradeId, rating, comment }) {
  // 评分必须为 1-5 的整数
  const r = Number(rating)
  if (!Number.isInteger(r) || r < 1 || r > 5) {
    throw httpError('评分须为 1-5 的整数', 'INVALID_RATING', 400)
  }

  // 成交存在 + 取出 buyer/seller
  const t = await db.query(
    'SELECT id, buyer_id AS "buyerId", seller_id AS "sellerId" FROM market_trades WHERE id = $1',
    [tradeId]
  )
  const trade = t.rows[0]
  if (!trade) throw httpError('成交记录不存在', 'TRADE_NOT_FOUND', 404)

  // 评价者必须是该笔成交的买家或卖家（买家评卖家、卖家评买家，天然不是评自己）。
  // 成交创建时已禁止自买自卖（buyer != seller），故命中其一即满足「非评自己」。
  const buyerId = Number(trade.buyerId)
  const sellerId = Number(trade.sellerId)
  if (Number(reviewerId) !== buyerId && Number(reviewerId) !== sellerId) {
    throw httpError('只有交易双方可以评价', 'NOT_TRADE_PARTY', 403)
  }

  // 未评价过：先查后插，UNIQUE(trade_id, reviewer_id) 兜底幂等
  const dup = await db.query(
    'SELECT id FROM trade_reviews WHERE trade_id = $1 AND reviewer_id = $2',
    [tradeId, reviewerId]
  )
  if (dup.rows.length) throw httpError('已评价过该笔成交', 'ALREADY_REVIEWED', 400)

  const ins = await db.query(
    `INSERT INTO trade_reviews (trade_id, reviewer_id, rating, comment)
     VALUES ($1, $2, $3, $4)
     RETURNING id, trade_id AS "tradeId", reviewer_id AS "reviewerId", rating, comment, created_at AS "createdAt"`,
    [tradeId, reviewerId, r, comment || null]
  )
  const created = ins.rows[0]
  return {
    id: created.id,
    tradeId: Number(created.tradeId),
    reviewerId: Number(created.reviewerId),
    rating: Number(created.rating),
    comment: created.comment || null,
    createdAt: created.createdAt || null
  }
}

// 某物品的评价列表（JOIN users 取昵称），含该物品全部评价的平均分。
export async function listReviews(db = defaultDb, { itemId, limit = 20 } = {}) {
  const r = await db.query(
    `SELECT tr.id, tr.trade_id AS "tradeId", tr.reviewer_id AS "reviewerId",
            tr.rating, tr.comment, tr.created_at AS "createdAt",
            COALESCE(u.nickname, u.account) AS "reviewerName"
     FROM trade_reviews tr
     JOIN market_trades t ON t.id = tr.trade_id
     JOIN users u ON u.id = tr.reviewer_id
     WHERE t.item_id = $1
     ORDER BY tr.created_at DESC, tr.id DESC
     LIMIT $2`,
    [itemId, limit]
  )
  const ar = await db.query(
    `SELECT AVG(tr.rating) AS avg
     FROM trade_reviews tr
     JOIN market_trades t ON t.id = tr.trade_id
     WHERE t.item_id = $1`,
    [itemId]
  )
  return {
    list: r.rows.map(toReview),
    avg: round1(ar.rows[0] ? ar.rows[0].avg : null)
  }
}

// 某笔成交的全部评价（含评价者昵称）。
export async function listReviewsByTrade(db = defaultDb, { tradeId } = {}) {
  const r = await db.query(
    `SELECT tr.id, tr.trade_id AS "tradeId", tr.reviewer_id AS "reviewerId",
            tr.rating, tr.comment, tr.created_at AS "createdAt",
            COALESCE(u.nickname, u.account) AS "reviewerName"
     FROM trade_reviews tr
     JOIN users u ON u.id = tr.reviewer_id
     WHERE tr.trade_id = $1
     ORDER BY tr.created_at DESC, tr.id DESC`,
    [tradeId]
  )
  return r.rows.map(toReview)
}

// 物品评分汇总：平均分、评价数、各星级分布（1-5 星）。
export async function ratingSummary(db = defaultDb, { itemId } = {}) {
  const r = await db.query(
    `SELECT COUNT(*)::int AS count, AVG(tr.rating) AS avg,
            COUNT(*) FILTER (WHERE tr.rating = 1)::int AS r1,
            COUNT(*) FILTER (WHERE tr.rating = 2)::int AS r2,
            COUNT(*) FILTER (WHERE tr.rating = 3)::int AS r3,
            COUNT(*) FILTER (WHERE tr.rating = 4)::int AS r4,
            COUNT(*) FILTER (WHERE tr.rating = 5)::int AS r5
     FROM trade_reviews tr
     JOIN market_trades t ON t.id = tr.trade_id
     WHERE t.item_id = $1`,
    [itemId]
  )
  const row0 = r.rows[0] || {}
  return {
    avg: round1(row0.avg),
    count: Number(row0.count || 0),
    distribution: {
      1: Number(row0.r1 || 0),
      2: Number(row0.r2 || 0),
      3: Number(row0.r3 || 0),
      4: Number(row0.r4 || 0),
      5: Number(row0.r5 || 0)
    }
  }
}

// 卖家信誉分：其作为卖家成交的物品所获评价的平均分 + 评价数。
export async function sellerRating(db = defaultDb, { sellerId } = {}) {
  const r = await db.query(
    `SELECT COUNT(*)::int AS count, AVG(tr.rating) AS avg
     FROM trade_reviews tr
     JOIN market_trades t ON t.id = tr.trade_id
     WHERE t.seller_id = $1`,
    [sellerId]
  )
  const row0 = r.rows[0] || {}
  return {
    avg: round1(row0.avg),
    count: Number(row0.count || 0)
  }
}
