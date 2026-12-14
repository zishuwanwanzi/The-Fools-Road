// 电商扩展路由（挂载于 /api/shop-ext，需登录）：
// 优惠券领取/查询、秒杀列表/抢购、会员等级。
// 写操作（领取、抢购）走幂等封装，防止超时重试重复扣减/发货。
import { Router } from 'express'
import { authUser } from '../middleware/auth.js'
import { pool } from '../db.js'
import { httpError } from '../services/errors.js'
import * as coupon from '../services/coupon.js'
import * as flash from '../services/flashSale.js'
import * as vip from '../services/vip.js'
import { withIdempotency, storeIdempotencyResponse } from '../services/idempotency.js'

const router = Router()
router.use(authUser)

const uid = (req) => Number(req.user.sub)

function parseQty(body) {
  const q = Math.floor(Number(body && body.quantity))
  if (!Number.isFinite(q) || q <= 0) throw httpError('数量必须为正整数', 'BAD_QUANTITY', 400)
  return q
}

function parseId(body, field) {
  const id = Number((body || {})[field])
  if (!Number.isInteger(id) || id <= 0) throw httpError(`${field} 无效`, 'BAD_ID', 400)
  return id
}

// 幂等写操作封装（与 shopCart / gulingge 的 idempotentWrite 一致）
async function idempotentWrite(req, res, endpoint, fn) {
  const key = req.get('Idempotency-Key')
  if (!key) return res.status(400).json({ error: '缺少 Idempotency-Key', code: 'MISSING_IDEMPOTENCY_KEY' })
  const r = await withIdempotency(uid(req), key, endpoint, async (client) => {
    const txn = await client.query(
      "INSERT INTO txns (type, idempotency_key, status) VALUES ($1, $2, 'done') RETURNING id",
      [endpoint.slice(1).replace(/\//g, '_').slice(0, 32), key]
    )
    return fn(client, txn.rows[0].id)
  })
  if (r.replay) return res.json(r.response)
  if (r.conflict) return res.status(409).json({ error: '重复请求处理中，请稍后重试', code: 'DUPLICATE_REQUEST' })
  const payload = { ok: true, data: r.result }
  await storeIdempotencyResponse(uid(req), key, payload)
  res.json(payload)
}

// GET /coupons —— 可领取券列表
router.get('/coupons', async (req, res, next) => {
  try {
    const list = await coupon.listCoupons(pool)
    res.json({ ok: true, data: { list } })
  } catch (e) { next(e) }
})

// POST /coupons/claim —— 领取（幂等；UNIQUE(user_id,coupon_id) 天然防重复领取）
router.post('/coupons/claim', async (req, res, next) => {
  try {
    const couponId = parseId(req.body, 'couponId')
    const key = req.get('Idempotency-Key')
    if (!key) return res.status(400).json({ error: '缺少 Idempotency-Key', code: 'MISSING_IDEMPOTENCY_KEY' })
    const r = await withIdempotency(uid(req), key, '/coupons/claim', (client) =>
      coupon.claimCoupon(client, { userId: uid(req), couponId })
    )
    if (r.replay) return res.json(r.response)
    if (r.conflict) return res.status(409).json({ error: '重复请求处理中，请稍后重试', code: 'DUPLICATE_REQUEST' })
    const payload = { ok: true, data: r.result }
    await storeIdempotencyResponse(uid(req), key, payload)
    res.json(payload)
  } catch (e) { next(e) }
})

// GET /coupons/my —— 我的券
router.get('/coupons/my', async (req, res, next) => {
  try {
    const list = await coupon.myCoupons(pool, { userId: uid(req) })
    res.json({ ok: true, data: { list } })
  } catch (e) { next(e) }
})

// GET /flash-sales —— 进行中的秒杀
router.get('/flash-sales', async (req, res, next) => {
  try {
    const list = await flash.listFlashSales(pool)
    res.json({ ok: true, data: { list } })
  } catch (e) { next(e) }
})

// POST /flash-sales/buy —— 秒杀抢购（幂等，防超卖）
router.post('/flash-sales/buy', async (req, res, next) => {
  try {
    const flashId = parseId(req.body, 'flashId')
    const quantity = parseQty(req.body)
    await idempotentWrite(req, res, '/flash-sales/buy', (client, txnId) =>
      flash.flashBuy(client, { userId: uid(req), flashId, quantity, txnId })
    )
  } catch (e) { next(e) }
})

// GET /vip —— 会员等级与折扣
router.get('/vip', async (req, res, next) => {
  try {
    const data = await vip.getVipLevel(pool, { userId: uid(req) })
    res.json({ ok: true, data })
  } catch (e) { next(e) }
})

export default router
