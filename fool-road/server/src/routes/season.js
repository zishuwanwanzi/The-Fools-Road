import { Router } from 'express'
import { withTransaction } from '../db.js'
import { authAdmin } from '../middleware/auth.js'
import * as season from '../services/season.js'

// 赛季路由：拆成两个 router 导出，玩家榜公开（与 /api/leaderboard 一致，无需登录），
// 管理员操作需 authAdmin。
//
// 挂载方式（在 apps/core.js 中，/api/admin 之前挂即可）：
//   app.use('/api/season', seasonRouter)
//   app.use('/api/admin/season', seasonAdminRouter)
// 注意 /api/admin/season 需挂在 /api/admin 之前，避免被 /api/admin 兜底截获（若存在通配路由）。

// 玩家榜：GET /api/season/current | /list | /:id/leaderboard
export const seasonRouter = Router()

// 当前赛季
seasonRouter.get('/current', async (req, res, next) => {
  try {
    const current = await season.getCurrentSeason()
    res.json({ season: current })
  } catch (e) { next(e) }
})

// 赛季列表（含历史），玩家据此展示「本赛季 / 上赛季」
seasonRouter.get('/list', async (req, res, next) => {
  try {
    const list = await season.listSeasons()
    res.json({ list })
  } catch (e) { next(e) }
})

// 某赛季排行榜：type=overall/career，career 仅职业分榜时传
seasonRouter.get('/:id/leaderboard', async (req, res, next) => {
  try {
    const seasonId = Number(req.params.id)
    if (!Number.isInteger(seasonId) || seasonId <= 0) return res.status(400).json({ error: '无效的赛季 id' })
    const type = req.query.type || 'overall'
    const career = req.query.career || ''
    const data = await season.getLeaderboard(undefined, { seasonId, type, career })
    res.json(data)
  } catch (e) { next(e) }
})

// 管理员操作：POST /api/admin/season（创建）| /api/admin/season/end（结束）
export const seasonAdminRouter = Router()
seasonAdminRouter.use(authAdmin)

seasonAdminRouter.post('/', async (req, res, next) => {
  try {
    const { name } = req.body || {}
    const result = await withTransaction((client) => season.createSeason(client, { name }))
    res.json({ ok: true, data: result })
  } catch (e) { next(e) }
})

seasonAdminRouter.post('/end', async (req, res, next) => {
  try {
    const { seasonId } = req.body || {}
    const result = await withTransaction((client) => season.settleSeason(client, { seasonId }))
    res.json({ ok: true, data: result })
  } catch (e) { next(e) }
})

export default seasonRouter
