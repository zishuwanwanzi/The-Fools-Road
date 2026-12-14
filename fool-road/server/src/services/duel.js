import { query, queryOne } from '../db.js'
import { httpError } from './errors.js'

// 巅峰对决：服务端判分与成绩入库。
// 设计要点：
// 1. 题目答案只存服务端，下发给玩家时必须剔除 answer / explain；
// 2. 判分完全由服务端完成，前端提交的 score 一律忽略；
// 3. 同一期允许多次作答，榜单取每人最好一次（score 高、用时短优先）。

const COMBO_RULES = [
  { min: 5, mult: 1.5 },
  { min: 3, mult: 1.2 }
]

function normalize(s) {
  return String(s == null ? '' : s).trim().toLowerCase()
}

// 取当前已发布且未结束的对决期次
export async function getActiveConfig() {
  return queryOne(
    `SELECT id, status, end_at AS "endAt", created_at AS "createdAt"
     FROM duel_configs
     WHERE status = 'published' AND (end_at IS NULL OR end_at > now())
     ORDER BY id DESC LIMIT 1`
  )
}

// 玩家可见题目：剔除答案与解析
export async function getPublicQuestions(configId) {
  const rows = await query(
    'SELECT id, sort_order AS "sortOrder", content FROM duel_questions WHERE config_id = $1 ORDER BY sort_order, id',
    [configId]
  )
  return rows.map((r) => {
    const c = r.content || {}
    return {
      questionId: r.id,
      type: c.type === 'fill' ? 'fill' : 'choice',
      subject: c.subject || '',
      question: c.question || '',
      options: Array.isArray(c.options) ? c.options.map((o) => ({ key: o.key, text: o.text })) : [],
      score: Number(c.score) || 20
    }
  })
}

// 纯函数：按题目顺序判分（不碰数据库，便于单测）
// questions: [{ id, content }]；answers: [{ questionId, answer }]
export function scoreQuestions(questions, answers) {
  const answerMap = new Map()
  for (const a of Array.isArray(answers) ? answers : []) {
    // 拒绝 null / 非对象 / 非法 id：Number(null) 会得到 0，若不拦住会被当成合法题号
    if (!a || typeof a !== 'object') continue
    const qid = Number(a.questionId)
    if (!Number.isInteger(qid) || qid <= 0) continue
    answerMap.set(qid, a.answer)
  }

  let combo = 0
  let score = 0
  let correct = 0
  for (const row of questions) {
    const c = row.content || {}
    const base = Number(c.score) || 20
    const mine = answerMap.get(Number(row.id))
    const isFill = c.type === 'fill'
    const ok = isFill
      ? String(c.answer || '').split('|').some((acc) => normalize(acc) === normalize(mine))
      : normalize(mine) === normalize(c.answer)

    if (ok) {
      combo += 1
      correct += 1
      let mult = 1
      for (const rule of COMBO_RULES) {
        if (combo >= rule.min) { mult = rule.mult; break }
      }
      score += Math.round(base * mult)
    } else {
      combo = 0
    }
  }

  return { score, correct, total: questions.length }
}

// 服务端判分：从库中读取题目后交纯函数计算
export async function gradeDuel(configId, answers) {
  const rows = await query(
    'SELECT id, content FROM duel_questions WHERE config_id = $1 ORDER BY sort_order, id',
    [configId]
  )
  if (!rows.length) throw httpError('当期对决没有题目', 'NO_DUEL_QUESTIONS', 404)
  return scoreQuestions(rows, answers)
}

// 提交成绩：同一期多次作答全部保留，榜单取最好一次
export async function submitResult({ userId, configId, answers, elapsedMs }) {
  const conf = await queryOne(
    'SELECT id, status, end_at AS "endAt" FROM duel_configs WHERE id = $1',
    [configId]
  )
  if (!conf) throw httpError('对决期次不存在', 'DUEL_NOT_FOUND', 404)
  if (conf.status !== 'published') throw httpError('该期对决尚未发布', 'DUEL_NOT_PUBLISHED', 400)
  if (conf.endAt && new Date(conf.endAt) <= new Date()) throw httpError('该期对决已结束', 'DUEL_ENDED', 400)

  const graded = await gradeDuel(configId, answers)
  const safeElapsed = Math.max(0, Math.min(6 * 3600 * 1000, Math.floor(Number(elapsedMs) || 0)))

  const row = await queryOne(
    `INSERT INTO duel_results (config_id, user_id, score, correct, total, elapsed_ms)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, score, correct, total, elapsed_ms AS "elapsedMs"`,
    [configId, userId, graded.score, graded.correct, graded.total, safeElapsed]
  )
  return row
}

// 榜单：每人取最好一次（score DESC, elapsed_ms ASC），再整体排序
export async function getDuelLeaderboard(configId, limit = 100) {
  return query(
    `WITH best AS (
       SELECT DISTINCT ON (r.user_id)
              r.user_id, r.score, r.correct, r.total, r.elapsed_ms, r.created_at
       FROM duel_results r
       WHERE r.config_id = $1
       ORDER BY r.user_id, r.score DESC, r.elapsed_ms ASC
     )
     SELECT b.user_id AS id,
            COALESCE(u.nickname, u.account) AS nickname,
            u.tarot_identity AS "tarotIdentity",
            u.profession,
            b.score, b.correct, b.total, b.elapsed_ms AS "elapsedMs",
            ROW_NUMBER() OVER (ORDER BY b.score DESC, b.elapsed_ms ASC, b.created_at ASC) AS rank
     FROM best b JOIN users u ON u.id = b.user_id
     WHERE u.banned = FALSE
     ORDER BY b.score DESC, b.elapsed_ms ASC
     LIMIT $2`,
    [configId, limit]
  )
}

// 我的对决排名
export async function getMyDuelRank(configId, userId) {
  const rows = await query(
    `WITH best AS (
       SELECT DISTINCT ON (r.user_id)
              r.user_id, r.score, r.correct, r.total, r.elapsed_ms, r.created_at
       FROM duel_results r
       WHERE r.config_id = $1
       ORDER BY r.user_id, r.score DESC, r.elapsed_ms ASC
     ), ranked AS (
       SELECT b.*, ROW_NUMBER() OVER (ORDER BY b.score DESC, b.elapsed_ms ASC, b.created_at ASC) AS rank
       FROM best b
     )
     SELECT r.rank, r.score, r.correct, r.total, r.elapsed_ms AS "elapsedMs"
     FROM ranked r WHERE r.user_id = $2`,
    [configId, userId]
  )
  return rows[0] || null
}

// 管理端：某期全部作答记录
export async function listResults(configId) {
  return query(
    `SELECT r.id, r.user_id AS "userId", COALESCE(u.account, '') AS account,
            COALESCE(u.nickname, '') AS nickname, r.score, r.correct, r.total,
            r.elapsed_ms AS "elapsedMs", r.created_at AS "createdAt"
     FROM duel_results r LEFT JOIN users u ON u.id = r.user_id
     WHERE r.config_id = $1
     ORDER BY r.created_at DESC LIMIT 500`,
    [configId]
  )
}
