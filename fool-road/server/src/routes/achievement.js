import { Router } from 'express'
import { authUser } from '../middleware/auth.js'
import * as achievement from '../services/achievement.js'

const router = Router()
router.use(authUser)

const uid = (req) => Number(req.user.sub)

// 服务层默认使用全局 query（见 services/achievement.js 的 defaultDb），
// 这里显式传 undefined 走默认实现；测试时再注入 mock-client。
const DEFAULT_DB = undefined

// 我的成就清单（10 个成就 + 解锁状态 + 已解锁数量）
router.get('/', async (req, res, next) => {
  try {
    const data = await achievement.list(DEFAULT_DB, { userId: uid(req) })
    res.json({ ok: true, data })
  } catch (e) { next(e) }
})

// 上报一次成就解锁（body: { achievementId }）。
// 不在此校验 id 是否合法，由 service 抛 UNKNOWN_ACHIEVEMENT。
router.post('/unlock', async (req, res, next) => {
  try {
    const { achievementId } = req.body || {}
    if (!achievementId) return res.status(400).json({ error: '缺少 achievementId', code: 'BAD_ACHIEVEMENT' })
    const data = await achievement.unlock(DEFAULT_DB, { userId: uid(req), achievementId: String(achievementId) })
    res.json({ ok: true, data })
  } catch (e) { next(e) }
})

export default router
