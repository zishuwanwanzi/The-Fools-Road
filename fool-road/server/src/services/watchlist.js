// 收藏/自选服务：玩家收藏感兴趣的物品（材料/魔药/封印物），随时查看收藏列表，
// 配合行情盯盘。玩家无感知，只看到「我的收藏」。
//
// 收藏关系本身轻量（user_id, item_id 唯一），读列表时 JOIN items 取展示字段、
// 再取 market_prices 里该物品最近一天的均价，方便玩家对着行情挑藏品。
import { query as dbQuery } from '../db.js'

// 默认 db：包装全局 query，统一返回 { rows, rowCount }。
// 全局 query 返回的是 rows 数组，而业务层 / 注入的 mock-client 都按
// pg client 的 { rows, rowCount } 形状消费，这里做一次桥接，保证「默认走全局
// query」与「测试注入 mock-client」两种路径行为一致。
const defaultDb = {
  async query(text, params) {
    const rows = await dbQuery(text, params)
    return { rows, rowCount: rows.length }
  }
}

// 数据库行 → 对外收藏项对象（snake_case → camelCase，时间列转毫秒时间戳）。
// avg_price 是 BIGINT，pg 默认按字符串返回，这里转数字；无行情时为 null。
function toWatchItem(row) {
  return {
    itemId: row.item_id,
    name: row.name,
    category: row.category,
    career: row.career || null,
    seq: row.seq != null ? Number(row.seq) : null,
    rarity: row.rarity || null,
    avgPrice: row.avg_price != null ? Number(row.avg_price) : null,
    addedAt: row.created_at ? new Date(row.created_at).getTime() : null
  }
}

// 我的收藏列表：JOIN items 取名称/分类/序列/稀有度，并取该物品最近一天的均价。
// 最近均价用标量子查询（按 day 倒序取 1 条），无行情记录时 avgPrice 为 null。
// 排序：最近收藏在前。
export async function listWatchlist(db = defaultDb, { userId }) {
  const r = await db.query(
    `SELECT w.item_id, i.name, i.category, i.career, i.seq, i.rarity,
            (SELECT mp.avg_price FROM market_prices mp
              WHERE mp.item_id = w.item_id
              ORDER BY mp.day DESC
              LIMIT 1) AS avg_price,
            w.created_at
     FROM watchlist w
     JOIN items i ON i.item_id = w.item_id
     WHERE w.user_id = $1
     ORDER BY w.created_at DESC, w.item_id ASC`,
    [userId]
  )
  return r.rows.map(toWatchItem)
}

// 收藏一件物品（UPSERT）。已收藏时返回 alreadyWatchlisted=true，不改变收藏时间。
export async function addToWatchlist(db = defaultDb, { userId, itemId }) {
  const r = await db.query(
    `INSERT INTO watchlist (user_id, item_id)
     VALUES ($1, $2)
     ON CONFLICT (user_id, item_id) DO NOTHING
     RETURNING user_id, item_id, created_at`,
    [userId, itemId]
  )
  if (!r.rowCount) return { itemId, alreadyWatchlisted: true }
  return { itemId, alreadyWatchlisted: false, addedAt: new Date(r.rows[0].created_at).getTime() }
}

// 取消收藏。返回是否真的删掉了一条（false 说明本来就没收藏）。
export async function removeFromWatchlist(db = defaultDb, { userId, itemId }) {
  const r = await db.query(
    `DELETE FROM watchlist WHERE user_id = $1 AND item_id = $2`,
    [userId, itemId]
  )
  return { itemId, removed: r.rowCount > 0 }
}

// 判断某物品是否已被收藏。
export async function isWatchlisted(db = defaultDb, { userId, itemId }) {
  const r = await db.query(
    `SELECT 1 FROM watchlist WHERE user_id = $1 AND item_id = $2`,
    [userId, itemId]
  )
  return r.rowCount > 0
}

// 收藏数量（COUNT 聚合，BIGINT 转数字）。
export async function watchlistCount(db = defaultDb, { userId }) {
  const r = await db.query(
    `SELECT COUNT(*) AS count FROM watchlist WHERE user_id = $1`,
    [userId]
  )
  return Number(r.rows[0].count)
}
