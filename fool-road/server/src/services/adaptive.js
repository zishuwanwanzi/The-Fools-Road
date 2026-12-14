// 自适应出题服务：用 IRT 在线估计玩家各学科能力 theta，
// 并据此为下一题挑选「答对概率最接近 70%」的难度。
// 玩家只感受到「题目越来越合适」，看不到 IRT 细节。
// 估参 / 选难度复用 irt.js 的纯逻辑，本层只负责存取 ability_estimates 表。

import { query } from '../db.js'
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

// 上报一题结果：读当前 theta → estimateTheta 更新 → 写回，返回新 theta。
export async function updateAbility(db = defaultDb, { userId, subject, difficulty, correct }) {
  const theta = await getAbility(db, { userId, subject })
  const newTheta = estimateTheta(theta, [{ difficulty: Number(difficulty), correct: !!correct }])
  await db.query(
    `INSERT INTO ability_estimates (user_id, subject, theta)
     VALUES ($1, $2, $3)
     ON CONFLICT (user_id, subject)
     DO UPDATE SET theta = EXCLUDED.theta, updated_at = now()`,
    [userId, subject, newTheta]
  )
  return { subject, theta: newTheta }
}

// 建议下一题难度：读 theta → 从难度列表选答对概率最接近 0.7 的难度。
export async function selectDifficulty(db = defaultDb, { userId, subject, difficulties }) {
  const theta = await getAbility(db, { userId, subject })
  return selectNextDifficulty(theta, difficulties)
}
