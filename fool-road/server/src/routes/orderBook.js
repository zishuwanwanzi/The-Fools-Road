import { Router } from 'express'
import { authUser } from '../middleware/auth.js'
import { pool } from '../db.js'
import { httpError } from '../services/errors.js'
import * as orderBook from '../services/orderBook.js'
import { withIdempotency, storeIdempotencyResponse } from '../services/idempotency.js'

// 订单簿 / 部分成交 / 市价单路由。
// 挂载前缀建议：app.use('/api/market', orderBookRoutes)（挂在 market 微服务，与 /api/gulingge/market 区分）。
// 网关需把 /api/market 前缀反代到 market 微服务（整合方在 gateway.js 加一条 ROUTES）。
const router = Router()
router.use(authUser)

const uid = (req) => Number(req.user.sub)

function parseQty(body) {
  const q = Math.floor(Number(body && body.quantity))
  if (!Number.isFinite(q) || q <= 0) throw httpError('数量必须为正整数', 'BAD_QUANTITY', 400)
  return q
}

// 买卖盘口
router.get('/orderbook', async (req, res, next) => {
  try {
    const itemId = String((req.query || {}).itemId || '')
    if (!itemId) return res.status(400).json({ error: '缺少 itemId', code: 'BAD_ITEM' })
    const depth = Math.max(1, Math.min(50, Math.floor(Number(req.query.depth) || 5)))
    const book = await orderBook.getOrderBook(pool, { itemId, depth })
    res.json({ ok: true, data: book })
  } catch (e) { next(e) }
})

// 幂等写封装（与 gulingge.js 的 idempotentWrite 同款）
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

// 限价部分买入（body: { listingId, quantity }）
router.post('/buy', async (req, res, next) => {
  try {
    const listingId = Number((req.body || {}).listingId)
    if (!Number.isInteger(listingId) || listingId <= 0) return res.status(400).json({ error: '挂单无效', code: 'BAD_LISTING' })
    const quantity = parseQty(req.body)
    await idempotentWrite(req, res, '/market/buy', 'market_buy', (client, txnId) =>
      orderBook.buyListingPartial(client, { buyerId: uid(req), listingId, quantity, txnId })
    )
  } catch (e) { next(e) }
})

// 市价买入（body: { itemId, quantity }）
router.post('/market-buy', async (req, res, next) => {
  try {
    const itemId = String((req.body || {}).itemId || '')
    if (!itemId) return res.status(400).json({ error: '缺少 itemId', code: 'BAD_ITEM' })
    const quantity = parseQty(req.body)
    await idempotentWrite(req, res, '/market/market-buy', 'market_buy', (client, txnId) =>
      orderBook.marketBuy(client, { buyerId: uid(req), itemId, quantity, txnId })
    )
  } catch (e) { next(e) }
})

// 市价卖出（body: { itemId, quantity }）
router.post('/market-sell', async (req, res, next) => {
  try {
    const itemId = String((req.body || {}).itemId || '')
    if (!itemId) return res.status(400).json({ error: '缺少 itemId', code: 'BAD_ITEM' })
    const quantity = parseQty(req.body)
    await idempotentWrite(req, res, '/market/market-sell', 'market_fill', (client, txnId) =>
      orderBook.marketSell(client, { sellerId: uid(req), itemId, quantity, txnId })
    )
  } catch (e) { next(e) }
})

// 限价卖出（body: { itemId, quantity, price }）—— 挂限价卖单，自动撮合买单，剩余进盘口
router.post('/limit-sell', async (req, res, next) => {
  try {
    const itemId = String((req.body || {}).itemId || '')
    if (!itemId) return res.status(400).json({ error: '缺少 itemId', code: 'BAD_ITEM' })
    const quantity = parseQty(req.body)
    const price = Math.floor(Number((req.body || {}).price))
    if (!Number.isFinite(price) || price <= 0) return res.status(400).json({ error: '价格无效', code: 'BAD_PRICE' })
    await idempotentWrite(req, res, '/market/limit-sell', 'limit_sell', (client, txnId) =>
      orderBook.limitSell(client, { sellerId: uid(req), itemId, quantity, price, txnId })
    )
  } catch (e) { next(e) }
})

// 限价买入（body: { itemId, quantity, price }）—— 挂限价买单，自动撮合卖单，剩余进盘口
router.post('/limit-buy', async (req, res, next) => {
  try {
    const itemId = String((req.body || {}).itemId || '')
    if (!itemId) return res.status(400).json({ error: '缺少 itemId', code: 'BAD_ITEM' })
    const quantity = parseQty(req.body)
    const price = Math.floor(Number((req.body || {}).price))
    if (!Number.isFinite(price) || price <= 0) return res.status(400).json({ error: '价格无效', code: 'BAD_PRICE' })
    await idempotentWrite(req, res, '/market/limit-buy', 'limit_buy', (client, txnId) =>
      orderBook.limitBuy(client, { buyerId: uid(req), itemId, quantity, price, txnId })
    )
  } catch (e) { next(e) }
})

export default router
