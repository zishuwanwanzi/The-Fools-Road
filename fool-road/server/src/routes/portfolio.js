// 我的交易中心路由（挂载于 /api/portfolio，需登录）。
// 只读视图：我的单据 / 我的成交 / 我的托管 / 未读成交通知。
import { Router } from 'express'
import { authUser } from '../middleware/auth.js'
import * as portfolio from '../services/portfolio.js'

const router = Router()
router.use(authUser)

const uid = (req) => Number(req.user.sub)

// 服务层默认使用全局 query（见 services/portfolio.js 的 defaultDb），
// 这里显式传 undefined 走默认实现；测试时再注入 mock-client。
const DEFAULT_DB = undefined

const TYPES = ['listing', 'buy_order', 'barter', 'auction']
const STATUSES = ['active', 'sold', 'cancelled', 'expired']

// 我的单据（?type= &status= 白名单筛选，非法值忽略）
router.get('/listings', async (req, res, next) => {
  try {
    const type = TYPES.includes(req.query.type) ? req.query.type : undefined
    const status = STATUSES.includes(req.query.status) ? req.query.status : undefined
    const list = await portfolio.myListings(DEFAULT_DB, { userId: uid(req), type, status })
    res.json({ ok: true, data: { list } })
  } catch (e) { next(e) }
})

// 我的成交（?limit= 默认 50，封顶 100）
router.get('/trades', async (req, res, next) => {
  try {
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50))
    const list = await portfolio.myTrades(DEFAULT_DB, { userId: uid(req), limit })
    res.json({ ok: true, data: { list } })
  } catch (e) { next(e) }
})

// 我的托管（托管物品 + 冻结金币）
router.get('/escrow', async (req, res, next) => {
  try {
    const data = await portfolio.myEscrow(DEFAULT_DB, { userId: uid(req) })
    res.json({ ok: true, data })
  } catch (e) { next(e) }
})

// 未读成交通知数
router.get('/notifications/unread', async (req, res, next) => {
  try {
    const count = await portfolio.unreadCount(DEFAULT_DB, { userId: uid(req) })
    res.json({ ok: true, data: { count } })
  } catch (e) { next(e) }
})

export default router
