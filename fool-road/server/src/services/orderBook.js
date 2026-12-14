import { httpError } from './errors.js'
import { calcFee } from './market.js'
import { lockUser, transferWithFee, settleFrozenToSeller, freezeCoins } from './wallet.js'
import { consumeItem, grantItem, escrowItem } from './inventory.js'

// 订单簿 + 部分成交 + 市价单（股票交易所核心，玩家无感知）。
//
// 设计约定：
// - 复用 market.js 的 calcFee（5% 向下取整）、lockUser / transferWithFee / settleFrozenToSeller。
// - market.js 的 gateAccess / recordTrade 未导出，这里在文件内本地复刻（不依赖共享连接，可用 mock client 白盒测试）。
// - 锁顺序固定：users → market_listings → inventory（买家/卖家先锁用户行，再锁挂单行，最后锁托管/库存行）。
// - 金额、数量全部整数（BIGINT / INTEGER），不使用小数。
//
// 注意：序列门槛（risk.assertSequence）、单日限额（risk.assertDailyLimit）依赖共享连接 getRiskConfig，
// 不在本服务层内调用——如需按管理员配置做风控，请在路由层（整合方）补充校验。

// 锁用户并校验存在（序列门槛留待路由层处理）
async function gateAccess(client, userId) {
  const u = await lockUser(client, userId)
  if (!u) throw httpError('账号不存在', 'USER_NOT_FOUND', 404)
  return u
}

// 复刻 market.js 的 recordTrade（未导出）：price 字段存成交总价，fee 存手续费
async function recordTrade(client, { txnId, listingId, buyerId, sellerId, itemId, quantity, price, fee }) {
  await client.query(
    `INSERT INTO market_trades (txn_id, listing_id, buyer_id, seller_id, item_id, quantity, price, fee)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [txnId, listingId, buyerId, sellerId, itemId, quantity, price, fee]
  )
}

// 复刻 inventory.js 的 insertItemLedger（未导出）
async function insertItemLedger(client, txnId, account, itemId, delta, reason, refId) {
  await client.query(
    `INSERT INTO item_ledger (txn_id, account, item_id, delta, reason, ref_id)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [txnId, account, itemId, delta, reason, refId === undefined ? null : refId]
  )
}

function assertActive(l) {
  if (l.status !== 'active') throw httpError('该单据已成交或已撤单', 'LISTING_NOT_AVAILABLE', 400)
  if (l.expire_at && new Date(l.expire_at) <= new Date()) throw httpError('该单据已过期', 'LISTING_EXPIRED', 400)
}

// 已成交数量（老数据没有 filled_qty 列时按 0 兜底）
function filledOf(l) {
  return Number(l.filled_qty == null ? 0 : l.filled_qty)
}

// 剩余可成交数量 = 挂单数量 - 已部分成交数量
function remainingOf(l) {
  return Number(l.quantity) - filledOf(l)
}

// 部分结算托管：escrow 扣减 qty → 买家 +qty，写复式物品流水（user:seller -qty, user:buyer +qty）。
// 现有 settleEscrow 只支持整单结算（删除整行托管并全量转给买家），故在 orderBook 内部实现部分结算。
async function partialSettleEscrow(client, refType, refId, buyerId, qty, txnId, reason) {
  const r = await client.query(
    'SELECT user_id AS seller, item_id, quantity FROM escrow_items WHERE ref_type = $1 AND ref_id = $2 FOR UPDATE',
    [refType, refId]
  )
  if (!r.rowCount) throw httpError('托管物品不存在', 'ESCROW_NOT_FOUND', 404)
  const e = r.rows[0]
  const held = Number(e.quantity)
  if (qty > held) throw httpError('托管物品不足', 'ESCROW_NOT_ENOUGH', 400)
  if (qty === held) {
    await client.query('DELETE FROM escrow_items WHERE ref_type = $1 AND ref_id = $2', [refType, refId])
  } else {
    await client.query('UPDATE escrow_items SET quantity = quantity - $3 WHERE ref_type = $1 AND ref_id = $2', [refType, refId, qty])
  }
  await insertItemLedger(client, txnId, `user:${e.seller}`, e.item_id, -qty, reason, null)
  await insertItemLedger(client, txnId, `user:${buyerId}`, e.item_id, qty, reason, null)
  await client.query(
    `INSERT INTO inventory (user_id, item_id, quantity) VALUES ($1, $2, $3)
     ON CONFLICT (user_id, item_id) DO UPDATE SET quantity = inventory.quantity + EXCLUDED.quantity`,
    [buyerId, e.item_id, qty]
  )
  return e
}

// 更新挂单部分成交后的计数与状态：买满则 sold，否则保持 active 并累加 filled_qty
async function markFilled(client, listingId, quantity, filledNew, originalQty) {
  if (filledNew >= Number(originalQty)) {
    await client.query("UPDATE market_listings SET filled_qty = quantity, status = 'sold' WHERE id = $1", [listingId])
  } else {
    await client.query('UPDATE market_listings SET filled_qty = filled_qty + $2 WHERE id = $1', [listingId, quantity])
  }
}

// ---- 盘口 ----

// 买卖五档：卖盘（type='listing'）按价格升序聚合（卖一最便宜）；买盘（type='buy_order'）按价格降序聚合（买一最贵）。
// quantity 聚合同价挂单并扣除已部分成交部分。db 需提供 .query(text, params) -> { rows }（生产传 pool，测试传 mockClient）。
export async function getOrderBook(db, { itemId, depth = 5 }) {
  const n = Math.max(1, Math.min(50, Math.floor(Number(depth) || 5)))
  const asks = await db.query(
    `SELECT price, SUM(quantity - COALESCE(filled_qty, 0)) AS quantity
     FROM market_listings
     WHERE type = 'listing' AND item_id = $1 AND status = 'active'
       AND (expire_at IS NULL OR expire_at > now())
     GROUP BY price
     ORDER BY price ASC
     LIMIT $2`,
    [itemId, n]
  )
  const bids = await db.query(
    `SELECT price, SUM(quantity - COALESCE(filled_qty, 0)) AS quantity
     FROM market_listings
     WHERE type = 'buy_order' AND item_id = $1 AND status = 'active'
       AND (expire_at IS NULL OR expire_at > now())
     GROUP BY price
     ORDER BY price DESC
     LIMIT $2`,
    [itemId, n]
  )
  const map = (result) => (result.rows || [])
    .map((r) => ({ price: Number(r.price), quantity: Number(r.quantity) }))
    .filter((r) => r.quantity > 0)
  return { asks: map(asks), bids: map(bids) }
}

// ---- 限价部分买入 ----

// 部分成交买入挂单：quantity <= 剩余数量（quantity - filled_qty）。
// 结算 quantity 部分：transferWithFee（手续费按 quantity*price 算）+ partialSettleEscrow。
// 若 quantity == 剩余数量则 listing 变 sold，否则保持 active 且 filled_qty += quantity。
export async function buyListingPartial(client, { buyerId, listingId, quantity, txnId }) {
  if (!Number.isInteger(quantity) || quantity <= 0) throw httpError('数量必须为正整数', 'BAD_QUANTITY', 400)
  await gateAccess(client, buyerId)

  const r = await client.query(
    `SELECT id, seller_id, item_id, quantity, price, status, expire_at, COALESCE(filled_qty, 0) AS filled_qty
     FROM market_listings WHERE id = $1 FOR UPDATE`,
    [listingId]
  )
  if (!r.rowCount) throw httpError('挂单不存在', 'LISTING_NOT_FOUND', 404)
  const l = r.rows[0]
  assertActive(l)
  if (Number(l.seller_id) === buyerId) throw httpError('不能购买自己的挂单', 'SELF_TRADE', 400)
  const remaining = remainingOf(l)
  if (quantity > remaining) throw httpError('购买数量超过剩余数量', 'LISTING_NOT_ENOUGH', 400)

  const total = Number(l.price) * quantity
  const fee = calcFee(total)
  await transferWithFee(client, buyerId, Number(l.seller_id), total, fee, txnId, 'market_buy', listingId)
  await partialSettleEscrow(client, 'listing', listingId, buyerId, quantity, txnId, 'market_buy')

  const filledNew = filledOf(l) + quantity
  await markFilled(client, listingId, quantity, filledNew, l.quantity)
  await recordTrade(client, { txnId, listingId, buyerId, sellerId: Number(l.seller_id), itemId: l.item_id, quantity, price: total, fee })

  return {
    listingId,
    itemId: l.item_id,
    quantity,
    unitPrice: Number(l.price),
    total,
    fee,
    filled: filledNew,
    status: filledNew >= Number(l.quantity) ? 'sold' : 'active'
  }
}

// ---- 市价单 ----

// 读取某物品当前可成交的对手单（卖盘/买盘），按最优价排序并锁定。
async function lockCounterOffers(client, type, itemId) {
  const order = type === 'listing' ? 'price ASC' : 'price DESC'
  const r = await client.query(
    `SELECT id, seller_id, item_id, quantity, price, status, expire_at, COALESCE(filled_qty, 0) AS filled_qty
     FROM market_listings
     WHERE type = $1 AND item_id = $2 AND status = 'active'
       AND (expire_at IS NULL OR expire_at > now())
     ORDER BY ${order}, id ASC
     FOR UPDATE`,
    [type, itemId]
  )
  return r.rows
}

// 市价买入：按卖一~卖五依次吃单（从最便宜挂单开始，逐个部分成交），直到买够 quantity 或没有对手单。
// 未用金币不额外冻结，只按实际成交扣款（transferWithFee 逐笔结算）。
export async function marketBuy(client, { buyerId, itemId, quantity, txnId }) {
  if (!Number.isInteger(quantity) || quantity <= 0) throw httpError('数量必须为正整数', 'BAD_QUANTITY', 400)
  const u = await gateAccess(client, buyerId)
  const rows = await lockCounterOffers(client, 'listing', itemId)

  // 计划：跳过自己的挂单，从最便宜开始吃
  let need = quantity
  const plan = []
  for (const l of rows) {
    if (need <= 0) break
    if (Number(l.seller_id) === buyerId) continue
    const remaining = remainingOf(l)
    if (remaining <= 0) continue
    const take = Math.min(need, remaining)
    plan.push({ l, take })
    need -= take
  }
  const filled = quantity - need
  if (filled === 0) throw httpError('当前无可成交卖单', 'NO_MARKET_OFFERS', 400)

  const totalCost = plan.reduce((s, p) => s + Number(p.l.price) * p.take, 0)
  const fee = plan.reduce((s, p) => s + calcFee(Number(p.l.price) * p.take), 0)
  if (u.coins < totalCost) throw httpError('金币不足', 'INSUFFICIENT_COINS', 400)

  for (const p of plan) {
    const total = Number(p.l.price) * p.take
    const f = calcFee(total)
    await transferWithFee(client, buyerId, Number(p.l.seller_id), total, f, txnId, 'market_buy', p.l.id)
    await partialSettleEscrow(client, 'listing', p.l.id, buyerId, p.take, txnId, 'market_buy')
    await markFilled(client, p.l.id, p.take, filledOf(p.l) + p.take, p.l.quantity)
    await recordTrade(client, { txnId, listingId: p.l.id, buyerId, sellerId: Number(p.l.seller_id), itemId, quantity: p.take, price: total, fee: f })
  }

  const avgPrice = filled > 0 ? Math.floor(totalCost / filled) : 0
  return {
    filled,
    avgPrice,
    totalCost,
    fee,
    executions: plan.map((p) => ({ listingId: p.l.id, quantity: p.take, price: Number(p.l.price) }))
  }
}

// 市价卖出：按买一~买五依次成交（填求购单，从最贵求购价开始），直到卖够 quantity 或没有对手单。
// 未卖出的物品留在卖家背包；买家冻结金经 settleFrozenToSeller 结算。
export async function marketSell(client, { sellerId, itemId, quantity, txnId }) {
  if (!Number.isInteger(quantity) || quantity <= 0) throw httpError('数量必须为正整数', 'BAD_QUANTITY', 400)
  await gateAccess(client, sellerId)
  const rows = await lockCounterOffers(client, 'buy_order', itemId)

  // 计划：跳过自己的求购单，从最贵求购价开始供货
  let need = quantity
  const plan = []
  for (const l of rows) {
    if (need <= 0) break
    const buyerId = Number(l.seller_id) // 求购单的 seller_id 字段存的是买家
    if (buyerId === sellerId) continue
    const remaining = remainingOf(l)
    if (remaining <= 0) continue
    const take = Math.min(need, remaining)
    plan.push({ l, buyerId, take })
    need -= take
  }
  const filled = quantity - need
  if (filled === 0) throw httpError('当前无可成交求购单', 'NO_MARKET_OFFERS', 400)

  const totalProceeds = plan.reduce((s, p) => s + Number(p.l.price) * p.take, 0)
  const fee = plan.reduce((s, p) => s + calcFee(Number(p.l.price) * p.take), 0)

  for (const p of plan) {
    const total = Number(p.l.price) * p.take
    const f = calcFee(total)
    // 供货者交物品：user:seller -qty, system:escrow +qty；再转给买家：user:buyer +qty, system:escrow -qty
    // consumeItem / grantItem 天然支持部分数量，无需扩展 inventory.js
    await consumeItem(client, sellerId, itemId, p.take, txnId, 'market_fill', 'system:escrow')
    await grantItem(client, p.buyerId, itemId, p.take, txnId, 'market_fill', 'system:escrow')
    // 买家冻结金 → 供货者（净额）+ 系统手续费
    await settleFrozenToSeller(client, p.buyerId, sellerId, total, f, txnId, 'market_fill', p.l.id)
    await markFilled(client, p.l.id, p.take, filledOf(p.l) + p.take, p.l.quantity)
    await recordTrade(client, { txnId, listingId: p.l.id, buyerId: p.buyerId, sellerId, itemId, quantity: p.take, price: total, fee: f })
  }

  const avgPrice = filled > 0 ? Math.floor(totalProceeds / filled) : 0
  return {
    filled,
    avgPrice,
    totalProceeds,
    fee,
    executions: plan.map((p) => ({ listingId: p.l.id, quantity: p.take, price: Number(p.l.price) }))
  }
}

// ---- 限价单（撮合引擎） ----

// 校验限价为正整数，防止负数/NaN/小数导致撮合或冻结出错
function assertPrice(price) {
  if (!Number.isInteger(price) || price <= 0) throw httpError('价格必须为正整数', 'BAD_PRICE', 400)
}

// 锁定买单簿中 price >= 我卖价 的求购单（被动方），价格降序、时间升序。
async function lockBuyOrdersAtOrAbove(client, itemId, price) {
  const r = await client.query(
    `SELECT id, seller_id, item_id, quantity, price, status, expire_at, COALESCE(filled_qty, 0) AS filled_qty
     FROM market_listings
     WHERE type = 'buy_order' AND item_id = $1 AND status = 'active'
       AND price >= $2
       AND (expire_at IS NULL OR expire_at > now())
     ORDER BY price DESC, id ASC
     FOR UPDATE`,
    [itemId, price]
  )
  return r.rows
}

// 锁定卖单簿中 price <= 我买价 的挂单（被动方），价格升序、时间升序。
async function lockSellOrdersAtOrBelow(client, itemId, price) {
  const r = await client.query(
    `SELECT id, seller_id, item_id, quantity, price, status, expire_at, COALESCE(filled_qty, 0) AS filled_qty
     FROM market_listings
     WHERE type = 'listing' AND item_id = $1 AND status = 'active'
       AND price <= $2
       AND (expire_at IS NULL OR expire_at > now())
     ORDER BY price ASC, id ASC
     FOR UPDATE`,
    [itemId, price]
  )
  return r.rows
}

// 限价卖出：先撮合「price >= 我卖价」的求购单（成交价取对方求购价，即被动方价格），
// 剩余部分挂成 listing（限价卖单）进卖单簿并托管物品。
export async function limitSell(client, { sellerId, itemId, quantity, price, txnId }) {
  if (!Number.isInteger(quantity) || quantity <= 0) throw httpError('数量必须为正整数', 'BAD_QUANTITY', 400)
  assertPrice(price)
  await gateAccess(client, sellerId)
  const rows = await lockBuyOrdersAtOrAbove(client, itemId, price)

  // 计划：跳过自己的求购单，从最贵求购价开始供货
  let need = quantity
  const plan = []
  for (const l of rows) {
    if (need <= 0) break
    const buyerId = Number(l.seller_id) // 求购单的 seller_id 字段存的是买家
    if (buyerId === sellerId) continue
    const remaining = remainingOf(l)
    if (remaining <= 0) continue
    const take = Math.min(need, remaining)
    plan.push({ l, buyerId, take })
    need -= take
  }
  const filled = quantity - need
  const totalProceeds = plan.reduce((s, p) => s + Number(p.l.price) * p.take, 0)

  for (const p of plan) {
    const total = Number(p.l.price) * p.take
    const f = calcFee(total)
    // 供货者交物品：user:seller -qty, system:escrow +qty；再转给买家：user:buyer +qty, system:escrow -qty
    await consumeItem(client, sellerId, itemId, p.take, txnId, 'limit_sell_fill', 'system:escrow')
    await grantItem(client, p.buyerId, itemId, p.take, txnId, 'limit_sell_fill', 'system:escrow')
    // 买家冻结金 → 供货者（净额）+ 系统手续费
    await settleFrozenToSeller(client, p.buyerId, sellerId, total, f, txnId, 'limit_sell_fill', p.l.id)
    await markFilled(client, p.l.id, p.take, filledOf(p.l) + p.take, p.l.quantity)
    await recordTrade(client, { txnId, listingId: p.l.id, buyerId: p.buyerId, sellerId, itemId, quantity: p.take, price: total, fee: f })
  }

  // 剩余挂成限价卖单：托管物品进卖单簿
  const remaining = need
  if (remaining > 0) {
    const expireAt = new Date(Date.now() + 48 * 3600 * 1000)
    const ins = await client.query(
      `INSERT INTO market_listings (type, seller_id, item_id, quantity, price, status, expire_at)
       VALUES ('listing', $1, $2, $3, $4, 'active', $5) RETURNING id`,
      [sellerId, itemId, remaining, price, expireAt]
    )
    await escrowItem(client, sellerId, itemId, remaining, 'listing', ins.rows[0].id)
  }

  const avgPrice = filled > 0 ? Math.floor(totalProceeds / filled) : 0
  return {
    filled,
    remaining,
    avgPrice,
    executions: plan.map((p) => ({ listingId: p.l.id, quantity: p.take, price: Number(p.l.price) }))
  }
}

// 限价买入：先撮合「price <= 我买价」的卖单（成交价取对方卖价，即被动方价格），
// 剩余部分挂成 buy_order（限价买单）进买单簿并冻结金币。
export async function limitBuy(client, { buyerId, itemId, quantity, price, txnId }) {
  if (!Number.isInteger(quantity) || quantity <= 0) throw httpError('数量必须为正整数', 'BAD_QUANTITY', 400)
  assertPrice(price)
  const u = await gateAccess(client, buyerId)
  const rows = await lockSellOrdersAtOrBelow(client, itemId, price)

  // 计划：跳过自己的卖单，从最便宜卖价开始吃单
  let need = quantity
  const plan = []
  for (const l of rows) {
    if (need <= 0) break
    if (Number(l.seller_id) === buyerId) continue
    const remaining = remainingOf(l)
    if (remaining <= 0) continue
    const take = Math.min(need, remaining)
    plan.push({ l, take })
    need -= take
  }
  const filled = quantity - need
  const totalCost = plan.reduce((s, p) => s + Number(p.l.price) * p.take, 0)

  // 已成交扣款 + 剩余冻结必须一次校验余额（剩余按我方限价冻结）
  const remaining = need
  const needTotal = totalCost + remaining * Number(price)
  if (u.coins < needTotal) throw httpError('金币不足', 'INSUFFICIENT_COINS', 400)

  for (const p of plan) {
    const total = Number(p.l.price) * p.take
    const f = calcFee(total)
    await transferWithFee(client, buyerId, Number(p.l.seller_id), total, f, txnId, 'limit_buy_fill', p.l.id)
    await partialSettleEscrow(client, 'listing', p.l.id, buyerId, p.take, txnId, 'limit_buy_fill')
    await markFilled(client, p.l.id, p.take, filledOf(p.l) + p.take, p.l.quantity)
    await recordTrade(client, { txnId, listingId: p.l.id, buyerId, sellerId: Number(p.l.seller_id), itemId, quantity: p.take, price: total, fee: f })
  }

  // 剩余挂成限价买单：冻结金币进买单簿
  if (remaining > 0) {
    const expireAt = new Date(Date.now() + 48 * 3600 * 1000)
    const ins = await client.query(
      `INSERT INTO market_listings (type, seller_id, item_id, quantity, price, status, expire_at)
       VALUES ('buy_order', $1, $2, $3, $4, 'active', $5) RETURNING id`,
      [buyerId, itemId, remaining, price, expireAt]
    )
    await freezeCoins(client, buyerId, remaining * Number(price))
  }

  const avgPrice = filled > 0 ? Math.floor(totalCost / filled) : 0
  return {
    filled,
    remaining,
    avgPrice,
    executions: plan.map((p) => ({ listingId: p.l.id, quantity: p.take, price: Number(p.l.price) }))
  }
}
