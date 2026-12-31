import { Router } from 'express'
import { authUser } from '../middleware/auth.js'
import { pool, withTransaction } from '../db.js'
import * as team from '../services/team.js'

const router = Router()
router.use(authUser)

const uid = (req) => Number(req.user.sub)

// 搜索/浏览可加入的队伍（?q=队伍名关键字）
router.get('/list', async (req, res, next) => {
  try {
    const q = String((req.query || {}).q || '').trim()
    const limit = Number((req.query || {}).limit) > 0 ? Number((req.query || {}).limit) : 20
    const list = await team.listTeams(pool, { q, limit })
    res.json({ ok: true, data: { list } })
  } catch (e) { next(e) }
})

// 我的队伍
router.get('/my', async (req, res, next) => {
  try {
    const r = await team.myTeam(uid(req))
    res.json({ ok: true, data: { team: r } })
  } catch (e) { next(e) }
})

// 创建队伍
router.post('/create', async (req, res, next) => {
  try {
    const name = String((req.body || {}).name || '').trim().slice(0, 64) || '未命名队伍'
    const r = await withTransaction((client) => team.createTeam(client, uid(req), name))
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

// 加入队伍
router.post('/join', async (req, res, next) => {
  try {
    const teamId = Number((req.body || {}).teamId)
    if (!Number.isFinite(teamId) || teamId <= 0) return res.status(400).json({ error: '缺少 teamId', code: 'BAD_TEAM' })
    const r = await withTransaction((client) => team.joinTeam(client, uid(req), teamId))
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

// 退出队伍
router.post('/leave', async (req, res, next) => {
  try {
    const teamId = Number((req.body || {}).teamId)
    const r = await withTransaction((client) => team.leaveTeam(client, uid(req), teamId))
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

// 解散队伍
router.post('/disband', async (req, res, next) => {
  try {
    const teamId = Number((req.body || {}).teamId)
    const r = await withTransaction((client) => team.disbandTeam(client, uid(req), teamId))
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

// 开始组队刷题闯关
router.post('/session/start', async (req, res, next) => {
  try {
    const teamId = Number((req.body || {}).teamId)
    const target = Number((req.body || {}).target)
    const r = await withTransaction((client) => team.startSession(client, uid(req), teamId, target))
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

// 提交答题结果
router.post('/session/answer', async (req, res, next) => {
  try {
    const { teamId, sessionId, correct } = req.body || {}
    const r = await withTransaction((client) =>
      team.submitAnswer(client, { userId: uid(req), teamId: Number(teamId), sessionId: Number(sessionId), correct: !!correct })
    )
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

// 当前闯关
router.get('/session', async (req, res, next) => {
  try {
    const teamId = Number(req.query.teamId)
    const r = await team.currentSession(teamId)
    res.json({ ok: true, data: { session: r } })
  } catch (e) { next(e) }
})

export default router
