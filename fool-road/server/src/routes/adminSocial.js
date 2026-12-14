import { Router } from 'express'
import { authAdmin } from '../middleware/auth.js'
import { query } from '../db.js'
import { httpError } from '../services/errors.js'
import * as friend from '../services/friend.js'
import * as team from '../services/team.js'

// 管理端社交管控：查看全部好友关系 / 队伍 / 组队会话，删除好友关系、解散队伍。
const router = Router()
router.use(authAdmin)

// 全部好友关系
router.get('/friends', async (req, res, next) => {
  try {
    const list = await friend.adminListFriendships()
    res.json({ ok: true, data: { list } })
  } catch (e) { next(e) }
})

// 全部队伍
router.get('/teams', async (req, res, next) => {
  try {
    const list = await team.adminListTeams()
    res.json({ ok: true, data: { list } })
  } catch (e) { next(e) }
})

// 全部组队刷题会话
router.get('/sessions', async (req, res, next) => {
  try {
    const list = await team.adminListSessions()
    res.json({ ok: true, data: { list } })
  } catch (e) { next(e) }
})

// 删除好友关系（管控）
router.delete('/friendship/:id', async (req, res, next) => {
  try {
    const r = await friend.adminRemoveFriendship(Number(req.params.id))
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

// 解散队伍（管控）
router.delete('/team/:id', async (req, res, next) => {
  try {
    const r = await team.adminDisbandTeam(Number(req.params.id))
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

// 全部公会（管控）
router.get('/guilds', async (req, res, next) => {
  try {
    const list = await query(
      `SELECT g.id, g.name, g.level, g.total_contribution AS "totalContribution",
              COALESCE(u.nickname, u.account) AS leader,
              (SELECT count(*) FROM guild_members gm WHERE gm.guild_id = g.id)::int AS "memberCount",
              g.created_at AS "createdAt"
       FROM guilds g JOIN users u ON u.id = g.leader_id
       ORDER BY g.total_contribution DESC`
    )
    res.json({ ok: true, data: { list } })
  } catch (e) { next(e) }
})

// 解散公会（管控）
router.delete('/guild/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    const g = await query('SELECT id FROM guilds WHERE id = $1', [id])
    if (!g.length) throw httpError('公会不存在', 'GUILD_NOT_FOUND', 404)
    await query('DELETE FROM guilds WHERE id = $1', [id])
    res.json({ ok: true, data: { guildId: id } })
  } catch (e) { next(e) }
})

export default router
