import { Router } from 'express'
import { authUser } from '../middleware/auth.js'
import { pool, withTransaction } from '../db.js'
import { httpError } from '../services/errors.js'
import * as stopOrder from '../services/stopOrder.js'
import * as shortSell from '../services/shortSell.js'
import { withIdempotency, storeIdempotencyResponse } from '../services/idempotency.js'

// 风控订单：止损单 + 做空。挂载前缀 /api/risk-order（挂 core 微服务）。
const router = Router()
router.use(authUser)

const uid = (req) => Number(req.user.sub)

function parseQty(body) {
  const q = Math.floor(Number(body && body.quantity))
  if (!Number.isFinite(q) || q <= 0) throw httpError('数量必须为正整数', 'BAD_QUANTITY', 400)
  return q
}

function parsePrice(body) {
  const p = Math.floor(Number(body && body.price))
  if (!Number.isFinite(p) || p <= 0) throw httpError('价格必须为正整数', 'BAD_PRICE', 400)
  return p
}

// 幂等写封装（与 orderBook.js / gulingge.js 同款）
async function idempotentWrite(req, res, endpoint, type, fn) {
  const key = req.get('Idempotency-Key')
  if (!key) return res.status(400).json({ error: '缺少 Idempotency-Key', code: 'MISSING_IDEMPOTENCY_KEY' })
  const r = await withIdempotency(uid(req), key, endpoint, async (client) => {
    const txn = await client.query(
      "INSERT INTO txns (type, idempotency_key, status) VALUES ($1, $2, 'done') RETURNING id",
      [type, key]
    )
    return fn(client, txn.rows[0].id)
  })
  if (r.replay) return res.json(r.response)
  if (r.conflict) return res.status(409).json({ error: '重复请求处理中，请稍后重试', code: 'DUPLICATE_REQUEST' })
  const payload = { ok: true, data: r.result }
  await storeIdempotencyResponse(uid(req), key, payload)
  res.json(payload)
}

// 挂止损单（body: { itemId, quantity, stopPrice }）
router.post('/stop', async (req, res, next) => {
  try {
    const itemId = String((req.body || {}).itemId || '')
    if (!itemId) return res.status(400).json({ error: '缺少 itemId', code: 'BAD_ITEM' })
    const quantity = parseQty(req.body)
    const stopPrice = parsePrice({ price: (req.body || {}).stopPrice })
    await idempotentWrite(req, res, '/risk-order/stop', 'stop_order', (client, txnId) =>
      stopOrder.createStopOrder(client, { userId: uid(req), itemId, quantity, stopPrice, txnId })
    )
  } catch (e) { next(e) }
})

// 撤止损单（body: { stopOrderId }）
router.post('/stop/cancel', async (req, res, next) => {
  try {
    const stopOrderId = Number((req.body || {}).stopOrderId)
    if (!Number.isInteger(stopOrderId) || stopOrderId <= 0) {
      return res.status(400).json({ error: '止损单无效', code: 'BAD_STOP_ORDER' })
    }
    const r = await withTransaction((client) =>
      stopOrder.cancelStopOrder(client, { userId: uid(req), stopOrderId })
    )
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

// 我的止损单
router.get('/stop', async (req, res, next) => {
  try {
    const list = await stopOrder.listStopOrders(pool, { userId: uid(req) })
    res.json({ ok: true, data: { list } })
  } catch (e) { next(e) }
})

// 做空开仓（body: { itemId, quantity }）
router.post('/short/open', async (req, res, next) => {
  try {
    const itemId = String((req.body || {}).itemId || '')
    if (!itemId) return res.status(400).json({ error: '缺少 itemId', code: 'BAD_ITEM' })
    const quantity = parseQty(req.body)
    await idempotentWrite(req, res, '/risk-order/short/open', 'short_open', (client, txnId) =>
      shortSell.shortOpen(client, { userId: uid(req), itemId, quantity, txnId })
    )
  } catch (e) { next(e) }
})

// 做空平仓（body: { positionId }）
router.post('/short/close', async (req, res, next) => {
  try {
    const positionId = Number((req.body || {}).positionId)
    if (!Number.isInteger(positionId) || positionId <= 0) {
      return res.status(400).json({ error: '仓位无效', code: 'BAD_POSITION' })
    }
    await idempotentWrite(req, res, '/risk-order/short/close', 'short_close', (client, txnId) =>
      shortSell.shortClose(client, { userId: uid(req), positionId, txnId })
    )
  } catch (e) { next(e) }
})

// 我的做空仓位
router.get('/short', async (req, res, next) => {
  try {
    const list = await shortSell.listShortPositions(pool, { userId: uid(req) })
    res.json({ ok: true, data: { list } })
  } catch (e) { next(e) }
})

export default router
