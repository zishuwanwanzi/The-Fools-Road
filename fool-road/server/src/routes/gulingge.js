import { Router } from 'express'
import { authUser } from '../middleware/auth.js'
import { query, queryOne, withTransaction } from '../db.js'
import { httpError } from '../services/errors.js'
import * as wallet from '../services/wallet.js'
import * as shop from '../services/shop.js'
import * as ascension from '../services/ascension.js'
import * as market from '../services/market.js'
import { withIdempotency, storeIdempotencyResponse } from '../services/idempotency.js'

const router = Router()
router.use(authUser)

const uid = (req) => Number(req.user.sub)

function parseQty(body) {
  const q = Math.floor(Number(body && body.quantity))
  if (!Number.isFinite(q) || q <= 0) throw httpError('数量必须为正整数', 'BAD_QUANTITY', 400)
  return q
}
function parseAmount(body) {
  const a = Math.floor(Number(body && body.amount))
  if (!Number.isFinite(a) || a <= 0) throw httpError('金额必须为正整数', 'BAD_AMOUNT', 400)
  return a
}

// 钱包：三处余额
router.get('/wallet', async (req, res, next) => {
  try {
    const w = await wallet.getWallet(uid(req))
    res.json({ ok: true, data: w })
  } catch (e) { next(e) }
})

// 背包
router.get('/inventory', async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT i.item_id AS "itemId", i.name, i.category, i.career, i.seq, i.rarity, inv.quantity
       FROM inventory inv
       JOIN items i ON i.item_id = inv.item_id
       WHERE inv.user_id = $1 AND inv.quantity > 0
       ORDER BY i.seq DESC, i.name`,
      [uid(req)]
    )
    res.json({ ok: true, data: { list: rows } })
  } catch (e) { next(e) }
})

// 商品列表
router.get('/shop/items', async (req, res, next) => {
  try {
    const list = await shop.listShopItems()
    res.json({ ok: true, data: { list } })
  } catch (e) { next(e) }
})

// 购买（幂等）
router.post('/shop/buy', async (req, res, next) => {
  try {
    const key = req.get('Idempotency-Key')
    if (!key) return res.status(400).json({ error: '缺少 Idempotency-Key', code: 'MISSING_IDEMPOTENCY_KEY' })
    const itemId = String((req.body || {}).itemId || '')
    const qty = parseQty(req.body)
    if (!itemId) return res.status(400).json({ error: '缺少 itemId', code: 'BAD_ITEM' })

    const r = await withIdempotency(uid(req), key, '/shop/buy', async (client) => {
      const u = await client.query('SELECT sequence FROM users WHERE id = $1 FOR UPDATE', [uid(req)])
      const txn = await client.query(
        "INSERT INTO txns (type, idempotency_key, status) VALUES ('shop_buy', $1, 'done') RETURNING id",
        [key]
      )
      return shop.buyItem(client, {
        userId: uid(req),
        sequence: Number(u.rows[0].sequence),
        itemId, qty,
        txnId: txn.rows[0].id
      })
    })

    if (r.replay) return res.json(r.response)
    if (r.conflict) return res.status(409).json({ error: '重复请求处理中，请稍后重试', code: 'DUPLICATE_REQUEST' })
    const payload = { ok: true, data: r.result }
    await storeIdempotencyResponse(uid(req), key, payload)
    res.json(payload)
  } catch (e) { next(e) }
})

// 卖给做市商（幂等）
router.post('/shop/sell', async (req, res, next) => {
  try {
    const key = req.get('Idempotency-Key')
    if (!key) return res.status(400).json({ error: '缺少 Idempotency-Key', code: 'MISSING_IDEMPOTENCY_KEY' })
    const itemId = String((req.body || {}).itemId || '')
    const qty = parseQty(req.body)
    if (!itemId) return res.status(400).json({ error: '缺少 itemId', code: 'BAD_ITEM' })

    const r = await withIdempotency(uid(req), key, '/shop/sell', async (client) => {
      const txn = await client.query(
        "INSERT INTO txns (type, idempotency_key, status) VALUES ('shop_sell', $1, 'done') RETURNING id",
        [key]
      )
      return shop.sellItem(client, { userId: uid(req), itemId, qty, txnId: txn.rows[0].id })
    })

    if (r.replay) return res.json(r.response)
    if (r.conflict) return res.status(409).json({ error: '重复请求处理中，请稍后重试', code: 'DUPLICATE_REQUEST' })
    const payload = { ok: true, data: r.result }
    await storeIdempotencyResponse(uid(req), key, payload)
    res.json(payload)
  } catch (e) { next(e) }
})

// 金库存取
router.post('/bank/deposit', async (req, res, next) => {
  try {
    const amount = parseAmount(req.body)
    const r = await withTransaction((client) => wallet.deposit(client, uid(req), amount))
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

router.post('/bank/withdraw', async (req, res, next) => {
  try {
    const amount = parseAmount(req.body)
    const r = await withTransaction((client) => wallet.withdraw(client, uid(req), amount))
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

// 流水（游标分页：before 传上一页最后一条的 id）
router.get('/bank/ledger', async (req, res, next) => {
  try {
    const before = Number(req.query.before) || null
    const limit = Math.min(100, Number(req.query.limit) || 20)
    const rows = await query(
      `SELECT id, account, delta, balance_after AS "balanceAfter", reason, ref_id AS "refId", created_at AS "createdAt"
       FROM coin_ledger
       WHERE account = $1 ${before ? 'AND id < $3' : ''}
       ORDER BY id DESC LIMIT $2`,
      before ? [`user:${uid(req)}`, limit, before] : [`user:${uid(req)}`, limit]
    )
    res.json({ ok: true, data: { list: rows } })
  } catch (e) { next(e) }
})

// 章节通关奖励（每章一次，幂等）
router.post('/reward/chapter', async (req, res, next) => {
  try {
    const chapterId = String((req.body || {}).chapterId || '')
    if (!/^chapter[1-8]$/.test(chapterId)) {
      return res.status(400).json({ error: '章节无效', code: 'BAD_CHAPTER' })
    }
    const r = await withTransaction(async (client) => {
      const txn = await client.query(
        "INSERT INTO txns (type, status) VALUES ('chapter_reward', 'done') RETURNING id"
      )
      return ascension.grantChapterReward(client, { userId: uid(req), chapterId, txnId: txn.rows[0].id })
    })
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

// 晋升配方查询（服务端权威，返回 itemId + name）
router.get('/ascension/requirements', async (req, res, next) => {
  try {
    const career = String(req.query.career || '')
    const seq = Number(req.query.seq)
    if (!career || !Number.isInteger(seq)) {
      return res.status(400).json({ error: '缺少职业或序列', code: 'BAD_QUERY' })
    }
    const list = await ascension.getRequirements(career, seq)
    res.json({ ok: true, data: { list } })
  } catch (e) { next(e) }
})

// 晋升材料消耗（服务端权威扣除）
router.post('/ascension/consume', async (req, res, next) => {
  try {
    const career = String((req.body || {}).career || '')
    const seq = Number((req.body || {}).seq)
    if (!career || !Number.isInteger(seq)) {
      return res.status(400).json({ error: '缺少职业或序列', code: 'BAD_QUERY' })
    }
    const r = await withTransaction(async (client) => {
      const txn = await client.query(
        "INSERT INTO txns (type, status) VALUES ('ascension', 'done') RETURNING id"
      )
      const consumed = await ascension.consumeRequirements(client, { userId: uid(req), career, seq, txnId: txn.rows[0].id })
      return { consumed }
    })
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

// 交易所列表（按 type 筛选：listing/buy_order/barter/auction）
router.get('/market/listings', async (req, res, next) => {
  try {
    const type = ['listing', 'buy_order', 'barter', 'auction'].includes(req.query.type) ? req.query.type : 'listing'
    const list = await market.listMarket(type)
    res.json({ ok: true, data: { list } })
  } catch (e) { next(e) }
})

// 挂单（托管物品）
router.post('/market/list', async (req, res, next) => {
  try {
    const key = req.get('Idempotency-Key')
    if (!key) return res.status(400).json({ error: '缺少 Idempotency-Key', code: 'MISSING_IDEMPOTENCY_KEY' })
    const itemId = String((req.body || {}).itemId || '')
    const quantity = parseQty(req.body)
    const price = parseAmount({ amount: (req.body || {}).price })
    const expireHours = Math.max(1, Math.min(720, Number((req.body || {}).expireHours) || 48))

    const r = await withIdempotency(uid(req), key, '/market/list', async (client) => {
      const txn = await client.query(
        "INSERT INTO txns (type, idempotency_key, status) VALUES ('market_list', $1, 'done') RETURNING id",
        [key]
      )
      return market.createListing(client, { userId: uid(req), itemId, quantity, price, expireHours, txnId: txn.rows[0].id })
    })
    if (r.replay) return res.json(r.response)
    if (r.conflict) return res.status(409).json({ error: '重复请求处理中，请稍后重试', code: 'DUPLICATE_REQUEST' })
    const payload = { ok: true, data: r.result }
    await storeIdempotencyResponse(uid(req), key, payload)
    res.json(payload)
  } catch (e) { next(e) }
})

// 买挂单
router.post('/market/buy', async (req, res, next) => {
  try {
    const key = req.get('Idempotency-Key')
    if (!key) return res.status(400).json({ error: '缺少 Idempotency-Key', code: 'MISSING_IDEMPOTENCY_KEY' })
    const listingId = Number((req.body || {}).listingId)
    if (!Number.isInteger(listingId) || listingId <= 0) return res.status(400).json({ error: '挂单无效', code: 'BAD_LISTING' })

    const r = await withIdempotency(uid(req), key, '/market/buy', async (client) => {
      const txn = await client.query(
        "INSERT INTO txns (type, idempotency_key, status) VALUES ('market_buy', $1, 'done') RETURNING id",
        [key]
      )
      return market.buyListing(client, { buyerId: uid(req), listingId, txnId: txn.rows[0].id })
    })
    if (r.replay) return res.json(r.response)
    if (r.conflict) return res.status(409).json({ error: '重复请求处理中，请稍后重试', code: 'DUPLICATE_REQUEST' })
    const payload = { ok: true, data: r.result }
    await storeIdempotencyResponse(uid(req), key, payload)
    res.json(payload)
  } catch (e) { next(e) }
})

// 撤单（退回托管物品）
router.post('/market/cancel', async (req, res, next) => {
  try {
    const listingId = Number((req.body || {}).listingId)
    if (!Number.isInteger(listingId) || listingId <= 0) return res.status(400).json({ error: '挂单无效', code: 'BAD_LISTING' })
    const r = await withTransaction(async (client) => {
      const txn = await client.query(
        "INSERT INTO txns (type, status) VALUES ('market_cancel', 'done') RETURNING id"
      )
      return market.cancelListing(client, { userId: uid(req), listingId, txnId: txn.rows[0].id })
    })
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

// 幂等写操作的公共封装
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

// 求购单：创建 / 供货 / 撤单
router.post('/market/buy-order', async (req, res, next) => {
  try {
    const itemId = String((req.body || {}).itemId || '')
    const quantity = parseQty(req.body)
    const price = parseAmount({ amount: (req.body || {}).price })
    await idempotentWrite(req, res, '/market/buy-order', (client, txnId) =>
      market.createBuyOrder(client, { userId: uid(req), itemId, quantity, price, txnId })
    )
  } catch (e) { next(e) }
})

router.post('/market/buy-order/fill', async (req, res, next) => {
  try {
    const listingId = Number((req.body || {}).listingId)
    if (!Number.isInteger(listingId) || listingId <= 0) return res.status(400).json({ error: '求购单无效', code: 'BAD_LISTING' })
    await idempotentWrite(req, res, '/market/buy-order/fill', (client, txnId) =>
      market.fillBuyOrder(client, { sellerId: uid(req), listingId, txnId })
    )
  } catch (e) { next(e) }
})

router.post('/market/buy-order/cancel', async (req, res, next) => {
  try {
    const listingId = Number((req.body || {}).listingId)
    const r = await withTransaction((client) => market.cancelBuyOrder(client, { userId: uid(req), listingId }))
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

// 易物：发起 / 接受 / 撤单
router.post('/market/barter', async (req, res, next) => {
  try {
    const itemId = String((req.body || {}).itemId || '')
    const wantItemId = String((req.body || {}).wantItemId || '')
    const quantity = parseQty(req.body)
    if (!itemId || !wantItemId) return res.status(400).json({ error: '缺少物品', code: 'BAD_ITEM' })
    await idempotentWrite(req, res, '/market/barter', (client, txnId) =>
      market.createBarter(client, { userId: uid(req), itemId, quantity, wantItemId, txnId })
    )
  } catch (e) { next(e) }
})

router.post('/market/barter/accept', async (req, res, next) => {
  try {
    const listingId = Number((req.body || {}).listingId)
    await idempotentWrite(req, res, '/market/barter/accept', (client, txnId) =>
      market.acceptBarter(client, { userId: uid(req), listingId, txnId })
    )
  } catch (e) { next(e) }
})

router.post('/market/barter/cancel', async (req, res, next) => {
  try {
    const listingId = Number((req.body || {}).listingId)
    const r = await withTransaction((client) => market.cancelBarter(client, { userId: uid(req), listingId }))
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

// 拍卖：发布 / 出价 / 撤单
router.post('/market/auction', async (req, res, next) => {
  try {
    const itemId = String((req.body || {}).itemId || '')
    const quantity = parseQty(req.body)
    const startPrice = parseAmount({ amount: (req.body || {}).startPrice })
    const endHours = Math.max(1, Math.min(168, Number((req.body || {}).endHours) || 24))
    await idempotentWrite(req, res, '/market/auction', (client, txnId) =>
      market.createAuction(client, { userId: uid(req), itemId, quantity, startPrice, endHours, txnId })
    )
  } catch (e) { next(e) }
})

router.post('/market/auction/bid', async (req, res, next) => {
  try {
    const listingId = Number((req.body || {}).listingId)
    const price = parseAmount({ amount: (req.body || {}).price })
    await idempotentWrite(req, res, '/market/auction/bid', (client, txnId) =>
      market.bidAuction(client, { bidderId: uid(req), listingId, price, txnId })
    )
  } catch (e) { next(e) }
})

router.post('/market/auction/cancel', async (req, res, next) => {
  try {
    const listingId = Number((req.body || {}).listingId)
    const r = await withTransaction((client) => market.cancelAuction(client, { userId: uid(req), listingId }))
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

// 行情
router.get('/market/prices/:itemId', async (req, res, next) => {
  try {
    const list = await market.getPrices(req.params.itemId)
    res.json({ ok: true, data: { list } })
  } catch (e) { next(e) }
})

export default router
