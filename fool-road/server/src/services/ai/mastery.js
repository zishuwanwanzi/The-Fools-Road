import { query } from '../../db.js'
import { httpError } from '../errors.js'
import { config } from '../../config.js'
import { predictMastery } from './client.js'

// 8 门学科（SRS §6.1），即 DKT 模型的 8 个知识点（num_skills=8）。
// skill 编号 = 数组下标（0~7），与 Python 端 DKT 的 one-hot 编码一一对应。
export const KNOWLEDGE_POINTS = [
  { kpId: 'algorithm', name: '算法设计', career: '占卜家' },
  { kpId: 'dataStructure', name: '数据结构', career: '通识者' },
  { kpId: 'os', name: '操作系统', career: '仲裁人' },
  { kpId: 'computerOrg', name: '计算机组成原理', career: '学徒' },
  { kpId: 'advMath', name: '高等数学', career: '窥秘人' },
  { kpId: 'linearAlgebra', name: '线性代数', career: '观众' },
  { kpId: 'probability', name: '概率论', career: '怪物' },
  { kpId: 'statistics', name: '数理统计', career: '阅读者' }
]

// 知识点标识 → DKT skill 编号
export function kpIndex(kpId) {
  return KNOWLEDGE_POINTS.findIndex((k) => k.kpId === kpId)
}

// 知识点列表（含 skill 编号，供前端展示与映射）
export function listKnowledgePoints() {
  return KNOWLEDGE_POINTS.map((k, i) => ({ skill: i, ...k }))
}

// 读取某用户各知识点掌握度；数据库缺失的知识点给默认 0.5（未学习）。
// db 可注入（测试用 mock-client），默认使用全局 query。
export async function getMastery(userId, db = { query }) {
  const r = await db.query(
    'SELECT kp_id, mastery FROM knowledge_mastery WHERE user_id = $1',
    [userId]
  )
  // query() 返回数组，mock-client 返回 { rows }，两者都兼容
  const rows = Array.isArray(r) ? r : (r && r.rows) || []
  const map = {}
  for (const row of rows) map[row.kp_id] = Number(row.mastery)
  return KNOWLEDGE_POINTS.map((k, i) => ({
    skill: i,
    kpId: k.kpId,
    name: k.name,
    career: k.career,
    mastery: map[k.kpId] ?? 0.5
  }))
}

// 记录一次答题并更新该用户全部知识点的掌握度。
// 链路：写入交互事件 → 取历史序列 → 调 Python DKT 预测 → UPSERT knowledge_mastery。
// 依赖可注入（db / predict），测试用 mock-client + mock predict 白盒驱动。
export async function recordInteraction({ userId, kpId, correct, db = { query }, predict = predictMastery }) {
  const skill = kpIndex(kpId)
  if (skill < 0) throw httpError(`未知知识点：${kpId}`, 'UNKNOWN_KNOWLEDGE_POINT', 400)

  // 1. 记录交互事件（幂等性由调用方 / 事务保证，这里每次作答记一条）
  await db.query(
    'INSERT INTO mastery_events (user_id, kp_id, correct) VALUES ($1, $2, $3)',
    [userId, kpId, !!correct]
  )

  // 2. 取该用户全部历史交互，按时间序转成 DKT 输入序列
  const r = await db.query(
    'SELECT kp_id, correct FROM mastery_events WHERE user_id = $1 ORDER BY id',
    [userId]
  )
  const interactions = (Array.isArray(r) ? r : (r && r.rows) || [])
    .map((row) => ({ skill: kpIndex(row.kp_id), correct: !!row.correct }))
    .filter((it) => it.skill >= 0)

  // 3. 调 Python 模型预测各知识点掌握度
  const mastery = await predict(config.mlUrl, interactions, KNOWLEDGE_POINTS.length)

  // 4. UPSERT 各知识点掌握度
  for (let i = 0; i < KNOWLEDGE_POINTS.length; i++) {
    await db.query(
      `INSERT INTO knowledge_mastery (user_id, kp_id, mastery)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_id, kp_id)
       DO UPDATE SET mastery = EXCLUDED.mastery, updated_at = now()`,
      [userId, KNOWLEDGE_POINTS[i].kpId, mastery[i]]
    )
  }

  return getMastery(userId, db)
}
