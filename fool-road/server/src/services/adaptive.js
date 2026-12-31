// 自适应出题服务：用 IRT 在线估计玩家各学科能力 theta，
// 并据此为下一题挑选「答对概率最接近 70%」的难度。
// 玩家只感受到「题目越来越合适」，看不到 IRT 细节。
// 模型推理优先调用 Python 模型服务（/irt/update、/irt/next），
// Python 不可用时降级到 irt.js 的纯 JS 实现；本层只负责存取 ability_estimates 表。

import { query } from '../db.js'
import { config } from '../config.js'
import { callMl } from './ai/client.js'
import { estimateTheta, selectNextDifficulty } from './ai/irt.js'
import { KNOWLEDGE_POINTS } from './ai/mastery.js'

// 默认 db：把 db.js 的 query（返回 rows 数组）适配成 pg 客户端风格 { rows, rowCount }，
// 与测试用 mock-client 的返回结构一致，生产 / 测试通用。
const defaultDb = {
  async query(text, params) {
    const rows = await query(text, params)
    return { rows, rowCount: rows.length }
  }
}

// 读玩家某学科能力 theta，无记录给默认 0。
// db 可注入（pg 客户端 / mock-client），缺省用真实数据库。
export async function getAbility(db = defaultDb, { userId, subject }) {
  const r = await db.query(
    'SELECT theta FROM ability_estimates WHERE user_id = $1 AND subject = $2',
    [userId, subject]
  )
  if (!r.rows.length) return 0
  return Number(r.rows[0].theta)
}

// 我的各学科能力（8 门学科，缺记录补齐默认 0），返回 { subject: theta }
export async function listAbilities(db = defaultDb, { userId }) {
  const r = await db.query(
    'SELECT subject, theta FROM ability_estimates WHERE user_id = $1',
    [userId]
  )
  const stored = {}
  for (const row of r.rows) stored[row.subject] = Number(row.theta)
  const out = {}
  for (const k of KNOWLEDGE_POINTS) out[k.kpId] = stored[k.kpId] ?? 0
  return out
}

// 调 Python IRT 在线更新能力（失败由调用方回退 JS estimateTheta）
async function mlUpdateTheta(theta, responses) {
  const data = await callMl(config.mlUrl, '/irt/update', {
    theta,
    responses: responses.map((r) => ({
      b: Number(r.difficulty),
      a: r.discrimination ?? 1,
      c: r.guess ?? 0,
      correct: !!r.correct
    }))
  }, 1500)
  const next = Number(data.theta)
  if (!Number.isFinite(next)) throw new Error('AI 模型服务返回的 theta 无效')
  return next
}

// 调 Python IRT 选难度（失败回退 JS selectNextDifficulty）
async function mlSelectDifficulty(theta, difficulties) {
  const data = await callMl(config.mlUrl, '/irt/next', { theta, difficulties }, 1500)
  const d = Number(data.difficulty)
  if (!Number.isFinite(d)) throw new Error('AI 模型服务返回的难度无效')
  return d
}

// 上报一题结果：读当前 theta → 优先调 Python 更新 → 写回，返回新 theta。
// remote 可注入（测试用）；默认走 Python，异常时降级 JS estimateTheta。
export async function updateAbility(db = defaultDb, { userId, subject, difficulty, correct, remote = mlUpdateTheta }) {
  const theta = await getAbility(db, { userId, subject })
  let newTheta
  try {
    newTheta = await remote(theta, [{ difficulty: Number(difficulty), correct: !!correct }])
  } catch {
    newTheta = estimateTheta(theta, [{ difficulty: Number(difficulty), correct: !!correct }])
  }
  if (!Number.isFinite(newTheta)) {
    newTheta = estimateTheta(theta, [{ difficulty: Number(difficulty), correct: !!correct }])
  }
  await db.query(
    `INSERT INTO ability_estimates (user_id, subject, theta)
     VALUES ($1, $2, $3)
     ON CONFLICT (user_id, subject)
     DO UPDATE SET theta = EXCLUDED.theta, updated_at = now()`,
    [userId, subject, newTheta]
  )
  return { subject, theta: newTheta }
}

// 建议下一题难度：读 theta → 优先调 Python 从难度列表选答对概率最接近 0.7 的难度，
// 失败回退 JS selectNextDifficulty。remote 可注入（测试用）。
export async function selectDifficulty(db = defaultDb, { userId, subject, difficulties, remote = mlSelectDifficulty }) {
  const theta = await getAbility(db, { userId, subject })
  try {
    const d = await remote(theta, difficulties)
    if (Number.isFinite(d)) return d
  } catch {
    /* Python 不可用：降级 JS */
  }
  return selectNextDifficulty(theta, difficulties)
}
