import { Router } from 'express'
import { authUser } from '../middleware/auth.js'
import * as mastery from '../services/ai/mastery.js'

const router = Router()
const uid = (req) => Number(req.user.sub)

// 知识点列表（8 门学科，登录可见）
router.get('/knowledge-points', authUser, async (req, res, next) => {
  try {
    res.json({ ok: true, data: { points: mastery.listKnowledgePoints() } })
  } catch (e) { next(e) }
})

// 我的掌握度（各知识点 DKT 预测掌握度）
router.get('/mastery', authUser, async (req, res, next) => {
  try {
    const r = await mastery.getMastery(uid(req))
    res.json({ ok: true, data: { mastery: r } })
  } catch (e) { next(e) }
})

// 记录一次答题并更新掌握度（body: { kpId, correct }）
router.post('/mastery/record', authUser, async (req, res, next) => {
  try {
    const kpId = String((req.body || {}).kpId || '')
    const correct = !!((req.body || {}).correct)
    const r = await mastery.recordInteraction({ userId: uid(req), kpId, correct })
    res.json({ ok: true, data: { mastery: r } })
  } catch (e) { next(e) }
})

export default router
