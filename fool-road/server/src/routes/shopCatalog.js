import { Router } from 'express'
import { authUser } from '../middleware/auth.js'
import { pool } from '../db.js'
import * as catalog from '../services/shopCatalog.js'

// 商品目录路由：电商化商品浏览（筛选/搜索/排序/限时折扣）。
// 挂载在 /api/shop，与 /api/gulingge/shop 的买/卖结算区分——这里只读浏览，不产生价值变动。

const router = Router()
router.use(authUser)

const SORTS = ['price_asc', 'price_desc', 'seq_desc', 'newest']

// 解析正整数查询参数；非法/缺失返回 undefined（不参与筛选）
function intParam(v) {
  if (v === undefined || v === null || v === '') return undefined
  const n = Number(v)
  return Number.isInteger(n) ? n : undefined
}

// 解析字符串查询参数；空白返回 undefined
function strParam(v) {
  const s = String(v || '').trim()
  return s || undefined
}

// GET /api/shop/items —— 增强商品列表
router.get('/items', async (req, res, next) => {
  try {
    const sort = SORTS.includes(req.query.sort) ? req.query.sort : 'seq_desc'
    const limit = intParam(req.query.limit)
    const list = await catalog.listShopItems(pool, {
      category: strParam(req.query.category),
      career: strParam(req.query.career),
      seq: intParam(req.query.seq),
      rarity: strParam(req.query.rarity),
      search: strParam(req.query.search),
      sort,
      limit: limit ? Math.min(limit, 100) : undefined
    })
    res.json({ ok: true, data: { list } })
  } catch (e) { next(e) }
})

// GET /api/shop/categories —— 筛选枚举
router.get('/categories', async (req, res, next) => {
  try {
    const data = await catalog.listCategories(pool)
    res.json({ ok: true, data })
  } catch (e) { next(e) }
})

// GET /api/shop/discounts —— 限时折扣区
router.get('/discounts', async (req, res, next) => {
  try {
    const limit = intParam(req.query.limit)
    const list = await catalog.getDiscounts(pool, { limit: limit ? Math.min(limit, 100) : undefined })
    res.json({ ok: true, data: { list } })
  } catch (e) { next(e) }
})

export default router
