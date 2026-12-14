// 巅峰对决 Elo 评分服务。
// 游戏机制：玩家匹配 Elo 相近的对手，赛后按胜负更新评分——"AI 幕后服务玩家"，
// 玩家只感知到"匹配到的对手水平相近"。胜负分计算复用 ai/elo.js 纯逻辑：
// 高分稳胜变化小、低分爆冷变化大、平局按预期胜率各半调整。
// db 可注入（测试用 mock-client / 事务 client），缺省退回全局 query。
// 兼容两种 query 结果形态：全局 query 返回 rows 数组，pg client / mock-client 返回 { rows }。

import { query } from '../db.js'
import { httpError } from './errors.js'
import { matchPlayers, newRatings } from './ai/elo.js'

// 无记录玩家的初始分；Elo 敏感度系数（单局最大波动约 K）
export const INITIAL_RATING = 1500
export const K_FACTOR = 32

// 归一化 query 结果：数组 / { rows } 统一取行数组
function toRows(result) {
  if (Array.isArray(result)) return result
  return (result && result.rows) || []
}

// 读取某玩家 Elo 分；无记录给初始分。forUpdate 供事务内结算行锁。
async function readRating(db, userId, forUpdate = false) {
  const rows = toRows(await db.query(
    `SELECT user_id AS id, rating FROM duel_ratings WHERE user_id = $1${forUpdate ? ' FOR UPDATE' : ''}`,
    [userId]
  ))
  return rows.length ? Math.round(Number(rows[0].rating)) : INITIAL_RATING
}

// 读取玩家 Elo 分（无记录给初始 1500）
export async function getRating(db, userId) {
  db = db || { query }
  return readRating(db, Number(userId))
}

// 写入/更新 Elo 分（不改变场次统计，供初始化或校正）
export async function upsertRating(db, { userId, rating }) {
  db = db || { query }
  const rows = toRows(await db.query(
    `INSERT INTO duel_ratings (user_id, rating) VALUES ($1, $2)
     ON CONFLICT (user_id) DO UPDATE SET rating = EXCLUDED.rating, updated_at = now()
     RETURNING user_id AS "userId", rating`,
    [Number(userId), Math.round(Number(rating))]
  ))
  return rows[0] || { userId: Number(userId), rating: Math.round(Number(rating)) }
}

// 从所有有评分记录的玩家中，选出 Elo 最接近该玩家的一批对手（分差升序）。
// 读全表 rating，匹配交给 elo.js 的 matchPlayers（纯逻辑，JS 侧排序）。
export async function findOpponents(db, { userId, limit } = {}) {
  db = db || { query }
  const me = await readRating(db, Number(userId))
  const rows = toRows(await db.query('SELECT user_id AS id, rating FROM duel_ratings'))
  const players = rows
    .map((r) => ({ id: Number(r.id), rating: Math.round(Number(r.rating)) }))
    .filter((p) => p.id !== Number(userId))
  return matchPlayers(players, me, limit)
}

// 单方落库：新建或累加场次/胜场，rating 覆盖为结算后的新分
async function applyResult(db, { userId, rating, wins }) {
  await db.query(
    `INSERT INTO duel_ratings (user_id, rating, matches, wins) VALUES ($1, $2, 1, $3)
     ON CONFLICT (user_id) DO UPDATE SET
       rating = EXCLUDED.rating,
       matches = duel_ratings.matches + 1,
       wins = duel_ratings.wins + EXCLUDED.wins,
       updated_at = now()`,
    [userId, rating, wins]
  )
}

// 赛后结算：按胜负（或平局）更新双方评分，返回更新前后的评分。
export async function reportResult(db, { winnerId, loserId, draw = false }) {
  db = db || { query }
  const w = Number(winnerId)
  const l = Number(loserId)
  if (!Number.isInteger(w) || !Number.isInteger(l) || w <= 0 || l <= 0) {
    throw httpError('缺少胜负双方', 'BAD_RESULT', 400)
  }
  if (w === l) throw httpError('胜负双方不能是同一人', 'SELF_MATCH', 400)

  // 事务内 FOR UPDATE 行锁，避免并发重复结算读到旧分
  const rw = await readRating(db, w, true)
  const rl = await readRating(db, l, true)

  // winnerId 视角：胜=1、平=0.5、负=0
  const scoreA = draw ? 0.5 : 1
  const { ratingA, ratingB } = newRatings(rw, rl, scoreA, K_FACTOR)

  await applyResult(db, { userId: w, rating: ratingA, wins: draw ? 0 : 1 })
  await applyResult(db, { userId: l, rating: ratingB, wins: 0 })

  return {
    draw,
    winner: { userId: w, before: rw, after: ratingA },
    loser: { userId: l, before: rl, after: ratingB }
  }
}
