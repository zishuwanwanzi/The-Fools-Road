// 古灵阁「猜你喜欢」商品推荐（矩阵分解 Funk-SVD）：
// 用全服已支付订单的物品购买矩阵训练低维隐因子，预测当前玩家最可能需要的魔药/材料。
// 模型推理优先调用 Python 模型服务（/recommend/mf），失败时降级为内容规则：
// 按玩家职业 / 下一晋升序列 / 价格做排序推荐。
import { query as dbQuery } from '../db.js'
import { config } from '../config.js'
import { callMl } from './ai/client.js'

// 默认 db：包装全局 query，统一返回 { rows, rowCount }
const defaultDb = {
  async query(text, params) {
    const rows = await dbQuery(text, params)
    return { rows, rowCount: rows.length }
  }
}

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100
}

// 调 Python /recommend/mf，返回 [{index, score}]
async function mlRecommend({ ratings, numUsers, numItems, targetUser, topN, exclude }) {
  const data = await callMl(config.mlUrl, '/recommend/mf', {
    ratings, numUsers, numItems, targetUser, topN, exclude,
    epochs: 40, latentDim: 8, seed: 42
  }, 3000)
  const list = Array.isArray(data.list) ? data.list : []
  return list
    .map((x) => ({ index: Number(x.index), score: Number(x.score) || 0 }))
    .filter((x) => Number.isInteger(x.index))
}

// 内容规则降级：优先本职业「下一晋升序列」的魔药与材料，其次本职业其它材料，最后其它途径。
export function rankFallback(items, { profession = '', seq = 9, ownedIds = new Set(), limit = 4 } = {}) {
  const nextSeq = Number(seq) - 1
  const scored = items
    .filter((it) => it && it.itemId && it.category !== 'artifact' && !ownedIds.has(it.itemId))
    .map((it) => {
      let score = 0
      if (profession && it.career === profession) {
        score += 60
        if (Number(it.seq) === nextSeq) score += 40
        else score -= Math.abs(Number(it.seq) - nextSeq) * 8
        if (it.category === 'potion') score += 5
      } else {
        score += 10 - Math.abs(Number(it.seq) - nextSeq) * 2
      }
      return { ...it, score: round2(score) }
    })
    .sort((a, b) => (
      b.score - a.score ||
      Number(a.price) - Number(b.price) ||
      String(a.itemId).localeCompare(String(b.itemId))
    ))
  return scored.slice(0, limit)
}

// 猜你喜欢：读取在售物品、玩家背包（排除已拥有）与已支付订单矩阵，
// 调 Python 矩阵分解推荐；失败时走 rankFallback。
// db / mf 可注入（测试用）。
export async function recommendItems(db = defaultDb, { userId, profession = '', seq = 9, limit = 4, mf = mlRecommend } = {}) {
  const n = Math.min(10, Math.max(1, Number(limit) || 4))

  const shopRes = await db.query(
    `SELECT s.item_id, i.name, i.category, i.career, i.seq, i.rarity, s.price
     FROM shop_items s
     JOIN items i ON i.item_id = s.item_id
     WHERE s.active = TRUE AND i.category IN ('potion', 'material')
     ORDER BY i.seq DESC, i.item_id ASC`
  )
  const shopItems = (shopRes.rows || []).map((row) => ({
    itemId: row.item_id,
    name: row.name,
    category: row.category,
    career: row.career,
    seq: Number(row.seq),
    rarity: row.rarity,
    price: Number(row.price)
  }))
  if (!shopItems.length) return []

  const ownRes = await db.query(
    'SELECT item_id FROM inventory WHERE user_id = $1 AND quantity > 0',
    [userId]
  )
  const ownedIds = new Set((ownRes.rows || []).map((row) => row.item_id))

  const orderRes = await db.query(
    `SELECT o.user_id, oi.item_id, SUM(oi.quantity)::int AS qty
     FROM orders o
     JOIN order_items oi ON oi.order_id = o.id
     WHERE o.status = 'paid'
     GROUP BY o.user_id, oi.item_id`
  )
  const orderRows = orderRes.rows || []

  // 用户维度：所有有已支付订单的玩家 + 当前玩家（保证 targetUser 有下标）
  const userIds = [...new Set(orderRows.map((r) => Number(r.user_id)))]
  if (!userIds.includes(Number(userId))) userIds.push(Number(userId))
  const userIndex = new Map(userIds.map((id, i) => [id, i]))
  const itemIndex = new Map(shopItems.map((it, i) => [it.itemId, i]))
  const targetUser = userIndex.get(Number(userId))

  const itemIdList = shopItems.map((it) => it.itemId)
  const exclude = itemIdList
    .map((id, i) => (ownedIds.has(id) ? i : -1))
    .filter((i) => i >= 0)

  const ratings = []
  for (const row of orderRows) {
    const u = userIndex.get(Number(row.user_id))
    const i = itemIndex.get(row.item_id)
    if (u == null || i == null) continue
    const qty = Math.min(5, Math.max(1, Number(row.qty) || 1))
    ratings.push([u, i, qty])
  }

  let ranked = null
  let source = 'ml'
  try {
    ranked = await mf({
      ratings,
      numUsers: userIds.length,
      numItems: shopItems.length,
      targetUser,
      topN: n,
      exclude
    })
  } catch {
    ranked = null
  }

  if (Array.isArray(ranked) && ranked.length) {
    const excludeSet = new Set(exclude)
    const out = []
    for (const hit of ranked) {
      if (!hit || hit.index < 0 || hit.index >= shopItems.length) continue
      if (excludeSet.has(hit.index)) continue
      out.push({ ...shopItems[hit.index], score: round2(hit.score), source })
      if (out.length >= n) break
    }
    if (out.length) return out
  }

  return rankFallback(shopItems, { profession, seq, ownedIds, limit: n }).map((it) => ({
    ...it,
    source: 'fallback'
  }))
}
