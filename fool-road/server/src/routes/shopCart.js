// 购物车 + 订单路由（挂载于 /api，需登录）。
// 购物车：加购/移除/改数量/列表/汇总，均为单语句操作，无需事务。
// 订单：创建与支付走幂等封装（防止超时重试重复扣款/发货），取消走普通事务。
import { Router } from 'express'
import { authUser } from '../middleware/auth.js'
import { withTransaction } from '../db.js'
import { httpError } from '../services/errors.js'
import * as cart from '../services/cart.js'
import * as orders from '../services/orders.js'
import { withIdempotency, storeIdempotencyResponse } from '../services/idempotency.js'

const router = Router()
router.use(authUser)

const uid = (req) => Number(req.user.sub)

// 服务层默认使用全局 query（见 services/cart.js / orders.js 的 defaultDb），
// 这里显式传 undefined 走默认实现；测试时再注入 mock-client。
const DEFAULT_DB = undefined

function parseItemId(body) {
  const id = String((body || {}).itemId || '').trim()
  if (!id) throw httpError('缺少 itemId', 'BAD_ITEM', 400)
  return id
}

function parseQty(body) {
  const q = Math.floor(Number(body && body.quantity))
  if (!Number.isFinite(q) || q <= 0) throw httpError('数量必须为正整数', 'BAD_QUANTITY', 400)
  return q
}

function parseOrderId(params) {
  const id = Number(params && params.id)
  if (!Number.isInteger(id) || id <= 0) throw httpError('订单无效', 'BAD_ORDER', 400)
  return id
}

// 幂等写操作封装（与 gulingge 的 idempotentWrite 一致）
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

// ---- 购物车 ----

router.get('/cart', async (req, res, next) => {
  try {
    const list = await cart.listCart(DEFAULT_DB, { userId: uid(req) })
    res.json({ ok: true, data: { list } })
  } catch (e) { next(e) }
})

router.post('/cart/add', async (req, res, next) => {
  try {
    const itemId = parseItemId(req.body)
    const quantity = parseQty(req.body)
    const r = await cart.addToCart(DEFAULT_DB, { userId: uid(req), itemId, quantity })
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

router.post('/cart/remove', async (req, res, next) => {
  try {
    const itemId = parseItemId(req.body)
    const r = await cart.removeFromCart(DEFAULT_DB, { userId: uid(req), itemId })
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

router.post('/cart/update', async (req, res, next) => {
  try {
    const itemId = parseItemId(req.body)
    const q = Number((req.body || {}).quantity)
    if (!Number.isFinite(q)) throw httpError('数量无效', 'BAD_QUANTITY', 400)
    const r = await cart.updateCartQty(DEFAULT_DB, { userId: uid(req), itemId, quantity: q })
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

router.get('/cart/summary', async (req, res, next) => {
  try {
    const s = await cart.cartSummary(DEFAULT_DB, { userId: uid(req) })
    res.json({ ok: true, data: s })
  } catch (e) { next(e) }
})

// ---- 订单 ----

// 从购物车创建订单（幂等）
router.post('/orders/create', async (req, res, next) => {
  try {
    await idempotentWrite(req, res, '/orders/create', (client, txnId) =>
      orders.createOrderFromCart(client, { userId: uid(req), txnId })
    )
  } catch (e) { next(e) }
})

// 支付订单（幂等）：扣金币 + 发货 + 置 paid
router.post('/orders/:id/pay', async (req, res, next) => {
  try {
    const orderId = parseOrderId(req.params)
    await idempotentWrite(req, res, '/orders/pay', (client, txnId) =>
      orders.payOrder(client, { userId: uid(req), orderId, txnId })
    )
  } catch (e) { next(e) }
})

// 取消待付款订单
router.post('/orders/:id/cancel', async (req, res, next) => {
  try {
    const orderId = parseOrderId(req.params)
    const r = await withTransaction((client) => orders.cancelOrder(client, { userId: uid(req), orderId }))
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

// 我的订单列表（?status=pending|paid|cancelled&limit=）
router.get('/orders', async (req, res, next) => {
  try {
    const status = String((req.query || {}).status || '').trim()
    const limit = Number((req.query || {}).limit)
    const list = await orders.listOrders(DEFAULT_DB, { userId: uid(req), status, limit })
    res.json({ ok: true, data: { list } })
  } catch (e) { next(e) }
})

// 订单详情
router.get('/orders/:id', async (req, res, next) => {
  try {
    const orderId = parseOrderId(req.params)
    const detail = await orders.orderDetail(DEFAULT_DB, { userId: uid(req), orderId })
    res.json({ ok: true, data: detail })
  } catch (e) { next(e) }
})

export default router
