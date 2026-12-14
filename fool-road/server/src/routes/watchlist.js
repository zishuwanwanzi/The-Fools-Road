import { Router } from 'express'
import { authUser } from '../middleware/auth.js'
import * as watchlist from '../services/watchlist.js'

const router = Router()
router.use(authUser)

const uid = (req) => Number(req.user.sub)

// 服务层默认使用全局 query（见 services/watchlist.js 的 defaultDb），
// 这里显式传 undefined 走默认实现；测试时再注入 mock-client。
const DEFAULT_DB = undefined

// 我的收藏列表
router.get('/', async (req, res, next) => {
  try {
    const items = await watchlist.listWatchlist(DEFAULT_DB, { userId: uid(req) })
    res.json({ ok: true, data: { items } })
  } catch (e) { next(e) }
})

// 收藏一件物品
router.post('/', async (req, res, next) => {
  try {
    const itemId = String((req.body || {}).itemId || '').trim()
    if (!itemId) return res.status(400).json({ error: '缺少 itemId', code: 'BAD_WATCHLIST' })
    const result = await watchlist.addToWatchlist(DEFAULT_DB, { userId: uid(req), itemId })
    res.json({ ok: true, data: result })
  } catch (e) { next(e) }
})

// 取消收藏
router.delete('/:itemId', async (req, res, next) => {
  try {
    const itemId = String(req.params.itemId || '').trim()
    if (!itemId) return res.status(400).json({ error: '缺少 itemId', code: 'BAD_WATCHLIST' })
    const result = await watchlist.removeFromWatchlist(DEFAULT_DB, { userId: uid(req), itemId })
    res.json({ ok: true, data: result })
  } catch (e) { next(e) }
})

// 判断某物品是否已收藏
router.get('/:itemId/status', async (req, res, next) => {
  try {
    const itemId = String(req.params.itemId || '').trim()
    if (!itemId) return res.status(400).json({ error: '缺少 itemId', code: 'BAD_WATCHLIST' })
    const watchlisted = await watchlist.isWatchlisted(DEFAULT_DB, { userId: uid(req), itemId })
    res.json({ ok: true, data: { itemId, watchlisted } })
  } catch (e) { next(e) }
})

export default router
