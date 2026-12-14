import { query, queryOne } from '../db.js'
import { httpError } from './errors.js'
import { lockUser, transferWithFee, freezeCoins, unfreezeCoins, settleFrozenToSeller } from './wallet.js'
import { escrowItem, unescrowItem, settleEscrow, consumeItem, grantItem } from './inventory.js'
import * as risk from './risk.js'

const FEE_RATE = 5 // 成交统一抽 5%

// 纯函数：手续费（向下取整，避免出现分币）。便于单测与前后端口径一致。
export function calcFee(total) {
  const t = Math.max(0, Math.floor(Number(total) || 0))
  return Math.floor(t * FEE_RATE / 100)
}

// 锁用户并校验交易所序列门槛
async function gateAccess(client, userId) {
  const u = await lockUser(client, userId)
  if (!u) throw httpError('账号不存在', 'USER_NOT_FOUND', 404)
  await risk.assertSequence(client, userId, u.sequence)
  return u
}

// ---- 通用 ----

export async function listMarket(type) {
  const rows = await query(
    `SELECT l.id, l.type, l.item_id AS "itemId", i.name, l.quantity, l.price,
            l.want_item_id AS "wantItemId", wi.name AS "wantItemName",
            l.status, l.expire_at AS "expireAt", l.created_at AS "createdAt",
            COALESCE(u.nickname, u.account) AS seller,
            (SELECT MAX(b.price) FROM auction_bids b WHERE b.listing_id = l.id) AS "topBid",
            (SELECT COUNT(*) FROM auction_bids b WHERE b.listing_id = l.id) AS "bidCount"
     FROM market_listings l
     JOIN items i ON i.item_id = l.item_id
     LEFT JOIN items wi ON wi.item_id = l.want_item_id
     JOIN users u ON u.id = l.seller_id
     WHERE l.status = 'active' AND l.type = $1
       AND (l.expire_at IS NULL OR l.expire_at > now())
     ORDER BY l.created_at DESC
     LIMIT 200`,
    [type]
  )
  return rows.map((r) => ({
    ...r,
    price: Number(r.price),
    topBid: r.topBid == null ? null : Number(r.topBid),
    bidCount: Number(r.bidCount)
  }))
}

async function recordTrade(client, { txnId, listingId, buyerId, sellerId, itemId, quantity, price, fee }) {
  await client.query(
    `INSERT INTO market_trades (txn_id, listing_id, buyer_id, seller_id, item_id, quantity, price, fee)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [txnId, listingId, buyerId, sellerId, itemId, quantity, price, fee]
  )
}

function assertActive(l) {
  if (l.status !== 'active') throw httpError('该单据已成交或已撤单', 'LISTING_NOT_AVAILABLE', 400)
  if (l.expire_at && new Date(l.expire_at) <= new Date()) throw httpError('该单据已过期', 'LISTING_EXPIRED', 400)
}

// ---- 挂单 listing ----

export async function createListing(client, { userId, itemId, quantity, price, expireHours = 48, txnId }) {
  await gateAccess(client, userId)
  await risk.assertPrice(client, userId, itemId, price)
  const expireAt = new Date(Date.now() + expireHours * 3600 * 1000)
  const ins = await client.query(
    `INSERT INTO market_listings (type, seller_id, item_id, quantity, price, status, expire_at)
     VALUES ('listing', $1, $2, $3, $4, 'active', $5) RETURNING id`,
    [userId, itemId, quantity, price, expireAt]
  )
  const listingId = ins.rows[0].id
  await escrowItem(client, userId, itemId, quantity, 'listing', listingId)
  return { listingId, itemId, quantity, price }
}

export async function buyListing(client, { buyerId, listingId, txnId }) {
  const r = await client.query(
    `SELECT id, seller_id, item_id, quantity, price, status, expire_at
     FROM market_listings WHERE id = $1 FOR UPDATE`, [listingId]
  )
  if (!r.rowCount) throw httpError('挂单不存在', 'LISTING_NOT_FOUND', 404)
  const l = r.rows[0]
  assertActive(l)
  if (Number(l.seller_id) === buyerId) throw httpError('不能购买自己的挂单', 'SELF_TRADE', 400)

  const total = Number(l.price) * Number(l.quantity)
  const fee = calcFee(total)
  await gateAccess(client, buyerId)
  await risk.assertDailyLimit(client, buyerId, total)
  await transferWithFee(client, buyerId, Number(l.seller_id), total, fee, txnId, 'market_buy', listingId)
  await risk.watchSpike(client, buyerId, total)
  await settleEscrow(client, 'listing', listingId, buyerId, txnId, 'market_buy')
  await client.query("UPDATE market_listings SET status = 'sold' WHERE id = $1", [listingId])
  await recordTrade(client, { txnId, listingId, buyerId, sellerId: Number(l.seller_id), itemId: l.item_id, quantity: Number(l.quantity), price: total, fee })
  return { listingId, itemId: l.item_id, quantity: Number(l.quantity), total, fee }
}

export async function cancelListing(client, { userId, listingId }) {
  const r = await client.query('SELECT id, seller_id, status FROM market_listings WHERE id = $1 FOR UPDATE', [listingId])
  if (!r.rowCount) throw httpError('挂单不存在', 'LISTING_NOT_FOUND', 404)
  const l = r.rows[0]
  if (Number(l.seller_id) !== userId) throw httpError('只能撤回自己的挂单', 'LISTING_NOT_YOURS', 403)
  if (l.status !== 'active') throw httpError('挂单已成交或已撤单', 'LISTING_NOT_AVAILABLE', 400)
  await unescrowItem(client, 'listing', listingId)
  await client.query("UPDATE market_listings SET status = 'cancelled' WHERE id = $1", [listingId])
  return { listingId }
}

// ---- 求购 buy_order ----

export async function createBuyOrder(client, { userId, itemId, quantity, price, expireHours = 48, txnId }) {
  await gateAccess(client, userId)
  const total = Number(price) * Number(quantity)
  await risk.assertDailyLimit(client, userId, total)
  await freezeCoins(client, userId, total)
  const expireAt = new Date(Date.now() + expireHours * 3600 * 1000)
  const ins = await client.query(
    `INSERT INTO market_listings (type, seller_id, item_id, quantity, price, status, expire_at)
     VALUES ('buy_order', $1, $2, $3, $4, 'active', $5) RETURNING id`,
    [userId, itemId, quantity, price, expireAt]
  )
  return { listingId: ins.rows[0].id, itemId, quantity, price, frozen: total }
}

export async function fillBuyOrder(client, { sellerId, listingId, txnId }) {
  const r = await client.query(
    `SELECT id, seller_id, item_id, quantity, price, status, expire_at
     FROM market_listings WHERE id = $1 FOR UPDATE`, [listingId]
  )
  if (!r.rowCount) throw httpError('求购单不存在', 'LISTING_NOT_FOUND', 404)
  const l = r.rows[0]
  assertActive(l)
  const buyerId = Number(l.seller_id) // 求购单的卖方字段存的是买家
  if (buyerId === sellerId) throw httpError('不能给自己的求购单供货', 'SELF_TRADE', 400)

  const total = Number(l.price) * Number(l.quantity)
  const fee = calcFee(total)

  await gateAccess(client, sellerId)
  await risk.assertDailyLimit(client, sellerId, total - fee)

  // 供货者交物品：user:seller -qty, system:escrow +qty；再转给买家：user:buyer +qty, system:escrow -qty
  await consumeItem(client, sellerId, l.item_id, Number(l.quantity), txnId, 'market_fill', 'system:escrow')
  await grantItem(client, buyerId, l.item_id, Number(l.quantity), txnId, 'market_fill', 'system:escrow')

  // 买家冻结金 → 供货者（净额）+ 系统手续费
  await settleFrozenToSeller(client, buyerId, sellerId, total, fee, txnId, 'market_fill', listingId)

  await client.query("UPDATE market_listings SET status = 'sold' WHERE id = $1", [listingId])
  await recordTrade(client, { txnId, listingId, buyerId, sellerId, itemId: l.item_id, quantity: Number(l.quantity), price: total, fee })
  return { listingId, itemId: l.item_id, quantity: Number(l.quantity), total, fee }
}

export async function cancelBuyOrder(client, { userId, listingId }) {
  const r = await client.query('SELECT id, seller_id, quantity, price, status FROM market_listings WHERE id = $1 FOR UPDATE', [listingId])
  if (!r.rowCount) throw httpError('求购单不存在', 'LISTING_NOT_FOUND', 404)
  const l = r.rows[0]
  if (Number(l.seller_id) !== userId) throw httpError('只能撤回自己的求购单', 'LISTING_NOT_YOURS', 403)
  if (l.status !== 'active') throw httpError('求购单已成交或已撤单', 'LISTING_NOT_AVAILABLE', 400)
  await unfreezeCoins(client, userId, Number(l.price) * Number(l.quantity))
  await client.query("UPDATE market_listings SET status = 'cancelled' WHERE id = $1", [listingId])
  return { listingId }
}

// ---- 易物 barter ----

export async function createBarter(client, { userId, itemId, quantity, wantItemId, txnId }) {
  await gateAccess(client, userId)
  const ins = await client.query(
    `INSERT INTO market_listings (type, seller_id, item_id, quantity, price, want_item_id, status)
     VALUES ('barter', $1, $2, $3, 0, $4, 'active') RETURNING id`,
    [userId, itemId, quantity, wantItemId]
  )
  const listingId = ins.rows[0].id
  await escrowItem(client, userId, itemId, quantity, 'barter', listingId)
  return { listingId, itemId, quantity, wantItemId }
}

export async function acceptBarter(client, { userId, listingId, txnId }) {
  const r = await client.query(
    `SELECT id, seller_id, item_id, quantity, want_item_id, status FROM market_listings WHERE id = $1 FOR UPDATE`,
    [listingId]
  )
  if (!r.rowCount) throw httpError('易物单不存在', 'LISTING_NOT_FOUND', 404)
  const l = r.rows[0]
  assertActive(l)
  const offerer = Number(l.seller_id)
  if (offerer === userId) throw httpError('不能接受自己的易物单', 'SELF_TRADE', 400)
  await gateAccess(client, userId)

  // 接受者提供想换的物品：user:acceptor -qty, system:escrow +qty；转给发起者：user:offerer +qty, system:escrow -qty
  await consumeItem(client, userId, l.want_item_id, Number(l.quantity), txnId, 'barter', 'system:escrow')
  await grantItem(client, offerer, l.want_item_id, Number(l.quantity), txnId, 'barter', 'system:escrow')

  // 发起者托管的物品转给接受者
  await settleEscrow(client, 'barter', listingId, userId, txnId, 'barter')

  await client.query("UPDATE market_listings SET status = 'sold' WHERE id = $1", [listingId])
  await recordTrade(client, { txnId, listingId, buyerId: userId, sellerId: offerer, itemId: l.item_id, quantity: Number(l.quantity), price: 0, fee: 0 })
  return { listingId, itemId: l.item_id, wantItemId: l.want_item_id, quantity: Number(l.quantity) }
}

export async function cancelBarter(client, { userId, listingId }) {
  const r = await client.query('SELECT id, seller_id, status FROM market_listings WHERE id = $1 FOR UPDATE', [listingId])
  if (!r.rowCount) throw httpError('易物单不存在', 'LISTING_NOT_FOUND', 404)
  if (Number(r.rows[0].seller_id) !== userId) throw httpError('只能撤回自己的易物单', 'LISTING_NOT_YOURS', 403)
  if (r.rows[0].status !== 'active') throw httpError('易物单已成交或已撤单', 'LISTING_NOT_AVAILABLE', 400)
  await unescrowItem(client, 'barter', listingId)
  await client.query("UPDATE market_listings SET status = 'cancelled' WHERE id = $1", [listingId])
  return { listingId }
}

// ---- 拍卖 auction ----

export async function createAuction(client, { userId, itemId, quantity, startPrice, endHours = 24, txnId }) {
  await gateAccess(client, userId)
  await risk.assertPrice(client, userId, itemId, startPrice)
  const expireAt = new Date(Date.now() + endHours * 3600 * 1000)
  const ins = await client.query(
    `INSERT INTO market_listings (type, seller_id, item_id, quantity, price, status, expire_at)
     VALUES ('auction', $1, $2, $3, $4, 'active', $5) RETURNING id`,
    [userId, itemId, quantity, startPrice, expireAt]
  )
  const listingId = ins.rows[0].id
  await escrowItem(client, userId, itemId, quantity, 'auction', listingId)
  return { listingId, itemId, quantity, startPrice }
}

export async function bidAuction(client, { bidderId, listingId, price, txnId }) {
  const r = await client.query(
    `SELECT id, seller_id, price AS start_price, status, expire_at FROM market_listings WHERE id = $1 FOR UPDATE`,
    [listingId]
  )
  if (!r.rowCount) throw httpError('拍卖不存在', 'LISTING_NOT_FOUND', 404)
  const l = r.rows[0]
  assertActive(l)
  if (Number(l.seller_id) === bidderId) throw httpError('不能给自己的拍卖出价', 'SELF_TRADE', 400)

  const top = await client.query('SELECT MAX(price) AS m FROM auction_bids WHERE listing_id = $1', [listingId])
  const minBid = (top.rows[0].m == null ? Number(l.start_price) : Number(top.rows[0].m) + 1)
  if (price < minBid) throw httpError(`出价需高于 ${minBid}`, 'BID_TOO_LOW', 400)

  await gateAccess(client, bidderId)
  await risk.assertDailyLimit(client, bidderId, price)

  // 出价即锁定，退回在结算时统一处理
  await freezeCoins(client, bidderId, price)
  await client.query('INSERT INTO auction_bids (listing_id, bidder_id, price) VALUES ($1, $2, $3)', [listingId, bidderId, price])
  return { listingId, price, minBid }
}

export async function cancelAuction(client, { userId, listingId }) {
  const r = await client.query('SELECT id, seller_id, status FROM market_listings WHERE id = $1 FOR UPDATE', [listingId])
  if (!r.rowCount) throw httpError('拍卖不存在', 'LISTING_NOT_FOUND', 404)
  if (Number(r.rows[0].seller_id) !== userId) throw httpError('只能撤回自己的拍卖', 'LISTING_NOT_YOURS', 403)
  if (r.rows[0].status !== 'active') throw httpError('拍卖已成交或已撤单', 'LISTING_NOT_AVAILABLE', 400)
  // 退回所有出价
  const bids = await client.query('SELECT bidder_id, price FROM auction_bids WHERE listing_id = $1', [listingId])
  for (const b of bids.rows) await unfreezeCoins(client, Number(b.bidder_id), Number(b.price))
  await client.query('DELETE FROM auction_bids WHERE listing_id = $1', [listingId])
  await unescrowItem(client, 'auction', listingId)
  await client.query("UPDATE market_listings SET status = 'cancelled' WHERE id = $1", [listingId])
  return { listingId }
}

// 拍卖结算（到点由定时任务调用；无出价则退回物品）
export async function settleAuction(client, listingId) {
  const r = await client.query(
    `SELECT id, seller_id, item_id, quantity, status, expire_at FROM market_listings WHERE id = $1 FOR UPDATE`,
    [listingId]
  )
  if (!r.rowCount) throw httpError('拍卖不存在', 'LISTING_NOT_FOUND', 404)
  const l = r.rows[0]
  if (l.status !== 'active') return { skipped: true }

  const top = await client.query(
    'SELECT id, bidder_id, price FROM auction_bids WHERE listing_id = $1 ORDER BY price DESC, id ASC LIMIT 1',
    [listingId]
  )
  if (!top.rowCount) {
    // 无出价：物品退回，流拍
    await unescrowItem(client, 'auction', listingId)
    await client.query("UPDATE market_listings SET status = 'expired' WHERE id = $1", [listingId])
    return { settled: false, reason: 'no_bids' }
  }

  const win = top.rows[0]
  const winner = Number(win.bidder_id)
  const price = Number(win.price)
  const fee = calcFee(price)
  await settleFrozenToSeller(client, winner, Number(l.seller_id), price, fee, null, 'auction_settle', listingId)
  await settleEscrow(client, 'auction', listingId, winner, null, 'auction_settle')
  // 退回其余所有出价（含赢家自己的更低出价）
  const others = await client.query(
    'SELECT bidder_id, price FROM auction_bids WHERE listing_id = $1 AND id <> $2',
    [listingId, win.id]
  )
  for (const b of others.rows) await unfreezeCoins(client, Number(b.bidder_id), Number(b.price))
  await client.query("UPDATE market_listings SET status = 'sold' WHERE id = $1", [listingId])
  await recordTrade(client, { txnId: null, listingId, buyerId: winner, sellerId: Number(l.seller_id), itemId: l.item_id, quantity: Number(l.quantity), price, fee })
  return { settled: true, winner, price, fee }
}

// ---- 行情 ----

export async function getPrices(itemId) {
  return query(
    `SELECT day, avg_price AS "avgPrice", volume FROM market_prices
     WHERE item_id = $1 ORDER BY day ASC LIMIT 90`,
    [itemId]
  )
}

// 行情快照：把当日 market_trades 聚合写入 market_prices（定时任务调用）
export async function snapshotPrices(client) {
  await client.query(
    `INSERT INTO market_prices (item_id, day, avg_price, volume)
     SELECT item_id, CURRENT_DATE, AVG(price / GREATEST(quantity,1)), SUM(quantity)
     FROM market_trades WHERE created_at::date = CURRENT_DATE
     GROUP BY item_id, CURRENT_DATE
     ON CONFLICT (item_id, day) DO UPDATE SET avg_price = EXCLUDED.avg_price, volume = EXCLUDED.volume`
  )
  const n = await client.query('SELECT count(*)::int AS c FROM market_prices WHERE day = CURRENT_DATE')
  return n.rows[0].c
}
