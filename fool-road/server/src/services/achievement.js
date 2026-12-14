// 成就系统服务：把前端 localStorage 里的成就后端化。
// 解锁判定仍在前端（根据连击/积分/通关等游戏状态判定后上报），
// 后端只负责「记录 + 查询」，保证换设备后成就进度不丢。
//
// 成就 id 与前端 src/data/achievements.js 的 10 个 id 保持一致，
// 硬编码在此，避免两份定义漂移。
import { query as dbQuery } from '../db.js'
import { httpError } from './errors.js'

// 10 个成就定义（id/name/desc 中文）
export const ACHIEVEMENTS = [
  { id: 'first', name: '初次洞察', desc: '第一次答对' },
  { id: 'combo3', name: '三连击', desc: '连续答对 3 次' },
  { id: 'combo5', name: '气运加身', desc: '连续答对 5 次' },
  { id: 'score500', name: '小有积蓄', desc: '积分达到 500' },
  { id: 'flawless', name: '无瑕之路', desc: '零失误通关一个章节' },
  { id: 'clear1', name: '初出茅庐', desc: '首次通关一个章节' },
  { id: 'allclear', name: '愚者之路', desc: '通关全部八章' },
  { id: 'endingA', name: '愚者 · 继承', desc: '抵达结局 A · 继承之路' },
  { id: 'endingB', name: '愚者 · 守望', desc: '抵达结局 B · 人性之路' },
  { id: 'endingC', name: '愚者 · 隐线', desc: '抵达隐藏结局 C · 火种' }
]

// 成就 id → 定义，用于 O(1) 校验
const ACHIEVEMENT_BY_ID = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]))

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

// 记录一次成就解锁（幂等：PRIMARY KEY + ON CONFLICT DO NOTHING）。
// achievementId 非法抛 UNKNOWN_ACHIEVEMENT；已解锁返回 { alreadyUnlocked: true }。
export async function unlock(db = defaultDb, { userId, achievementId }) {
  if (!ACHIEVEMENT_BY_ID[achievementId]) {
    throw httpError('未知的成就', 'UNKNOWN_ACHIEVEMENT', 400)
  }
  const r = await db.query(
    `INSERT INTO user_achievements (user_id, achievement_id)
     VALUES ($1, $2)
     ON CONFLICT (user_id, achievement_id) DO NOTHING
     RETURNING achievement_id, unlocked_at`,
    [userId, achievementId]
  )
  return { alreadyUnlocked: !r.rowCount }
}

// 我的成就清单：10 个成就 + 各自解锁状态（unlockedAt 毫秒时间戳或 null）+ 已解锁数量
export async function list(db = defaultDb, { userId }) {
  const r = await db.query(
    'SELECT achievement_id, unlocked_at FROM user_achievements WHERE user_id = $1',
    [userId]
  )
  const unlockedBy = {}
  for (const row of r.rows) {
    unlockedBy[row.achievement_id] = row.unlocked_at
  }
  const achievements = ACHIEVEMENTS.map((a) => ({
    id: a.id,
    name: a.name,
    desc: a.desc,
    unlockedAt: unlockedBy[a.id] ? new Date(unlockedBy[a.id]).getTime() : null
  }))
  return { achievements, unlockedCount: r.rows.length }
}

// 已解锁成就数量
export async function count(db = defaultDb, { userId }) {
  const r = await db.query(
    'SELECT COUNT(*)::int AS n FROM user_achievements WHERE user_id = $1',
    [userId]
  )
  return Number(r.rows[0].n)
}
