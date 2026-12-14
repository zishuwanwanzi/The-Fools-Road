// 交易评价路由（挂载于 /api/review，需登录）。
// POST / 评价一笔成交；GET /item/:itemId 物品评价 + 汇总；GET /seller/:sellerId 卖家信誉。
import { Router } from 'express'
import { authUser } from '../middleware/auth.js'
import * as review from '../services/review.js'

const router = Router()
router.use(authUser)

const uid = (req) => Number(req.user.sub)

// 服务层默认使用全局 query（见 services/review.js 的 defaultDb），
// 这里显式传 undefined 走默认实现；测试时再注入 mock-client。
const DEFAULT_DB = undefined

// 评价一笔成交（body: { tradeId, rating, comment }）
router.post('/', async (req, res, next) => {
  try {
    const { tradeId, rating, comment } = req.body || {}
    const data = await review.createReview(DEFAULT_DB, {
      reviewerId: uid(req),
      tradeId,
      rating,
      comment
    })
    res.json({ ok: true, data })
  } catch (e) { next(e) }
})

// 物品评价列表 + 汇总（?limit= 默认 20，封顶 100）
router.get('/item/:itemId', async (req, res, next) => {
  try {
    const itemId = req.params.itemId
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20))
    const [reviews, summary] = await Promise.all([
      review.listReviews(DEFAULT_DB, { itemId, limit }),
      review.ratingSummary(DEFAULT_DB, { itemId })
    ])
    res.json({ ok: true, data: { list: reviews.list, avg: reviews.avg, summary } })
  } catch (e) { next(e) }
})

// 卖家信誉分
router.get('/seller/:sellerId', async (req, res, next) => {
  try {
    const sellerId = Number(req.params.sellerId)
    const data = await review.sellerRating(DEFAULT_DB, { sellerId })
    res.json({ ok: true, data })
  } catch (e) { next(e) }
})

export default router
