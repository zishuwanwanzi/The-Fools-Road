import { Router } from 'express'
import { authUser } from '../middleware/auth.js'
import { pool, withTransaction } from '../db.js'
import * as guild from '../services/guild.js'

// 公会路由：持久化社交组织（会长/长老/成员、贡献、申请审批、排行、公告）。
const router = Router()
router.use(authUser)

const uid = (req) => Number(req.user.sub)

// 创建公会
router.post('/create', async (req, res, next) => {
  try {
    const name = String((req.body || {}).name || '').trim().slice(0, 64) || '未命名公会'
    const motto = String((req.body || {}).motto || '').trim().slice(0, 128)
    const r = await withTransaction((client) => guild.createGuild(client, { userId: uid(req), name, motto }))
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

// 我的公会
router.get('/my', async (req, res, next) => {
  try {
    const r = await guild.myGuild(pool, { userId: uid(req) })
    res.json({ ok: true, data: { guild: r } })
  } catch (e) { next(e) }
})

// 申请入会
router.post('/apply', async (req, res, next) => {
  try {
    const guildId = Number((req.body || {}).guildId)
    if (!Number.isFinite(guildId) || guildId <= 0) return res.status(400).json({ error: '缺少 guildId', code: 'BAD_GUILD' })
    const message = String((req.body || {}).message || '').trim().slice(0, 255)
    const r = await withTransaction((client) => guild.applyGuild(client, { userId: uid(req), guildId, message }))
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

// 入会申请列表（会长/长老）
router.get('/applications', async (req, res, next) => {
  try {
    const list = await guild.listApplications(pool, { userId: uid(req) })
    res.json({ ok: true, data: { list } })
  } catch (e) { next(e) }
})

// 审批入会
router.post('/applications/:id/approve', async (req, res, next) => {
  try {
    const applicationId = Number(req.params.id)
    if (!Number.isFinite(applicationId) || applicationId <= 0) return res.status(400).json({ error: '无效的申请', code: 'BAD_APPLICATION' })
    const approve = !!(req.body || {}).approve
    const r = await withTransaction((client) => guild.approveApplication(client, { userId: uid(req), applicationId, approve }))
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

// 退出公会
router.post('/leave', async (req, res, next) => {
  try {
    const r = await withTransaction((client) => guild.leaveGuild(client, { userId: uid(req) }))
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

// 转让会长
router.post('/transfer', async (req, res, next) => {
  try {
    const targetUserId = Number((req.body || {}).targetUserId)
    if (!Number.isFinite(targetUserId) || targetUserId <= 0) return res.status(400).json({ error: '缺少 targetUserId', code: 'BAD_TARGET' })
    const r = await withTransaction((client) => guild.transferLeader(client, { userId: uid(req), targetUserId }))
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

// 解散公会
router.post('/disband', async (req, res, next) => {
  try {
    const r = await withTransaction((client) => guild.disbandGuild(client, { userId: uid(req) }))
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

// 设置公会公告
router.post('/announcement', async (req, res, next) => {
  try {
    const content = String((req.body || {}).content || '').trim().slice(0, 1000)
    const r = await withTransaction((client) => guild.setAnnouncement(client, { userId: uid(req), content }))
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

// 公会排行
router.get('/rank', async (req, res, next) => {
  try {
    const limit = Number(req.query.limit) || 50
    const list = await guild.guildRank(pool, { limit })
    res.json({ ok: true, data: { list } })
  } catch (e) { next(e) }
})

// 贡献金币
router.post('/contribute', async (req, res, next) => {
  try {
    const amount = Math.floor(Number((req.body || {}).amount))
    if (!Number.isFinite(amount) || amount <= 0) return res.status(400).json({ error: '金额必须为正整数', code: 'BAD_AMOUNT' })
    const r = await withTransaction((client) => guild.contribute(client, { userId: uid(req), amount }))
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

// 我的公会任务进度
router.get('/progress', async (req, res, next) => {
  try {
    const me = await pool.query('SELECT guild_id FROM guild_members WHERE user_id = $1', [uid(req)])
    if (!me.rowCount) return res.status(404).json({ error: '你不在任何公会', code: 'NOT_MEMBER' })
    const guildId = Number(me.rows[0].guild_id)
    const r = await guild.getGuildProgress(pool, { guildId })
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

// 领取阶段奖励
router.post('/claim-stage', async (req, res, next) => {
  try {
    const me = await pool.query('SELECT guild_id FROM guild_members WHERE user_id = $1', [uid(req)])
    if (!me.rowCount) return res.status(404).json({ error: '你不在任何公会', code: 'NOT_MEMBER' })
    const guildId = Number(me.rows[0].guild_id)
    const r = await withTransaction((client) => guild.claimStageReward(client, { userId: uid(req), guildId }))
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

export default router
