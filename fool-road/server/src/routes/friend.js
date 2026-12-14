import { Router } from 'express'
import { authUser } from '../middleware/auth.js'
import { withTransaction } from '../db.js'
import * as friend from '../services/friend.js'

const router = Router()
router.use(authUser)

const uid = (req) => Number(req.user.sub)

// 搜索用户（添加好友用）
router.get('/search', async (req, res, next) => {
  try {
    const list = await friend.searchUsers(req.query.q)
    res.json({ ok: true, data: { list } })
  } catch (e) { next(e) }
})

// 好友列表
router.get('/', async (req, res, next) => {
  try {
    const list = await friend.listFriends(uid(req))
    res.json({ ok: true, data: { list } })
  } catch (e) { next(e) }
})

// 收到的好友申请
router.get('/requests', async (req, res, next) => {
  try {
    const list = await friend.listRequests(uid(req))
    res.json({ ok: true, data: { list } })
  } catch (e) { next(e) }
})

// 发送好友申请
router.post('/request', async (req, res, next) => {
  try {
    const toUserId = Number((req.body || {}).toUserId)
    if (!Number.isFinite(toUserId) || toUserId <= 0) return res.status(400).json({ error: '缺少 toUserId', code: 'BAD_USER' })
    const r = await friend.sendRequest(uid(req), toUserId)
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

// 接受申请
router.post('/accept', async (req, res, next) => {
  try {
    const requestId = Number((req.body || {}).requestId)
    if (!Number.isFinite(requestId) || requestId <= 0) return res.status(400).json({ error: '缺少 requestId', code: 'BAD_REQUEST' })
    const r = await withTransaction((client) => friend.acceptRequest(client, uid(req), requestId))
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

// 拒绝申请
router.post('/reject', async (req, res, next) => {
  try {
    const requestId = Number((req.body || {}).requestId)
    const r = await friend.rejectRequest(uid(req), requestId)
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

// 删除好友
router.delete('/:friendId', async (req, res, next) => {
  try {
    const r = await friend.removeFriend(uid(req), Number(req.params.friendId))
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

export default router
