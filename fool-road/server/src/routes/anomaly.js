import { Router } from 'express'
import { authAdmin } from '../middleware/auth.js'
import { query } from '../db.js'
import { detectAnomalies, detectRapidScores, recordRisk } from '../services/anomaly.js'

// 反作弊风险路由：挂载到 /api/admin/risk（需管理员）。
// GET 只读名单不落地；POST /scan 才把异常写入 risk_events 供审计。
const router = Router()
router.use(authAdmin)

// 管理员查看积分 / 首答分异常名单
router.get('/anomalies', async (req, res, next) => {
  try {
    const list = await detectAnomalies({ query })
    res.json({ list })
  } catch (e) { next(e) }
})

// 管理员查看短时间刷分名单
router.get('/rapid', async (req, res, next) => {
  try {
    const list = await detectRapidScores({ query })
    res.json({ list })
  } catch (e) { next(e) }
})

// 触发一次扫描：把两类异常写入 risk_events，返回写入条数
router.post('/scan', async (req, res, next) => {
  try {
    const db = { query }
    const anomalies = await detectAnomalies(db)
    const rapid = await detectRapidScores(db)
    let count = 0
    for (const a of anomalies) {
      await recordRisk(db, { userId: a.userId, kind: 'score_anomaly', detail: { score: a.score, zScore: a.zScore, reason: a.reason } })
      count++
    }
    for (const r of rapid) {
      await recordRisk(db, { userId: r.userId, kind: 'rapid_score', detail: { events: r.events, zScore: r.zScore } })
      count++
    }
    res.json({ count })
  } catch (e) { next(e) }
})

export default router
