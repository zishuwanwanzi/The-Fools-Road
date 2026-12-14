import { httpError } from './errors.js'
import { lockUser, freezeCoins, unfreezeCoins, creditLocked, debitLocked, SYSTEM_ACCOUNTS } from './wallet.js'
import { grantItem, consumeItem } from './inventory.js'
import { marketSell, marketBuy } from './orderBook.js'

// 做空（简化保证金模型）：借物卖、赌跌、买回还券。不做逐日盯市、不计利息。
//
// 现金流约定：
// - 开仓冻结两笔：保证金 M = floor(当前市价 × 数量 × 50%)；卖出净得 P（已扣 5% 手续费）作为买回资金。
// - 平仓：解冻 P → 解冻 M（先解冻以补足高价买回的资金缺口）→ 市价买回 → 还券 → 按公式结算盈亏。
// - 盈亏 = (开仓价 - 买回均价) × 数量：盈利 creditLocked（system:faucet 来源）、亏损 debitLocked（入 system:fee）。
//   该盈亏是「保证金对赌」口径，与真实买卖价差存在手续费口径差异，属任务定义的简化模型。
// - 爆仓：浮亏 = (当前价 - 开仓价) × 数量 >= 保证金时，没收保证金（直接扣 coins_frozen，写流水）+ 市价买回还券。

async function gateAccess(client, userId) {
  const u = await lockUser(client, userId)
  if (!u) throw httpError('账号不存在', 'USER_NOT_FOUND', 404)
  return u
}

function assertQty(quantity) {
  if (!Number.isInteger(quantity) || quantity <= 0) throw httpError('数量必须为正整数', 'BAD_QUANTITY', 400)
}

// 当前市价：market_trades 最新成交单价，无成交则回退 items.base_price
async function currentPrice(client, itemId) {
  const t = await client.query(
    'SELECT price / GREATEST(quantity, 1) AS unit FROM market_trades WHERE item_id = $1 ORDER BY created_at DESC, id DESC LIMIT 1',
    [itemId]
  )
  if (t.rowCount) return Number(t.rows[0].unit)
  const i = await client.query('SELECT base_price FROM items WHERE item_id = $1', [itemId])
  if (!i.rowCount) throw httpError('物品不存在', 'ITEM_NOT_FOUND', 404)
  return Number(i.rows[0].base_price)
}

// 没收冻结保证金：coins_frozen 直接扣减并写复式流水（不动 coins），用于爆仓「保证金清零」
async function forfeitFrozen(client, userId, amount, txnId, reason, sysAccount, refId) {
  const r = await client.query('SELECT coins_frozen FROM users WHERE id = $1 FOR UPDATE', [userId])
  if (!r.rowCount) throw httpError('账号不存在', 'USER_NOT_FOUND', 404)
  if (Number(r.rows[0].coins_frozen) < amount) throw httpError('冻结保证金不足', 'INSUFFICIENT_FROZEN', 400)
  await client.query('UPDATE users SET coins_frozen = coins_frozen - $2 WHERE id = $1', [userId, amount])
  await client.query(
    'INSERT INTO coin_ledger (txn_id, account, delta, reason, ref_id) VALUES ($1, $2, $3, $4, $5)',
    [txnId, `user:${userId}`, -amount, reason, refId === undefined ? null : refId]
  )
  await client.query(
    'INSERT INTO coin_ledger (txn_id, account, delta, reason, ref_id) VALUES ($1, $2, $3, $4, $5)',
    [txnId, sysAccount, amount, reason, refId === undefined ? null : refId]
  )
}

// 开仓：冻结保证金 → 系统借券 → 市价卖出 → 冻结卖出净得作为买回资金
export async function shortOpen(client, { userId, itemId, quantity, txnId }) {
  assertQty(quantity)
  await gateAccess(client, userId)

  const entryPrice = await currentPrice(client, itemId)
  const margin = Math.floor(entryPrice * quantity * 50 / 100)
  if (margin <= 0) throw httpError('当前无有效市价，无法开仓', 'NO_MARKET_PRICE', 400)

  await freezeCoins(client, userId, margin)
  await grantItem(client, userId, itemId, quantity, txnId, 'short_open', 'system:short')

  const sell = await marketSell(client, { sellerId: userId, itemId, quantity, txnId })
  if (sell.filled < quantity) throw httpError('市价卖单不足，无法足额开仓', 'SHORT_FILL_INSUFFICIENT', 400)

  const sellProceeds = sell.totalProceeds - sell.fee
  await freezeCoins(client, userId, sellProceeds)

  const ins = await client.query(
    `INSERT INTO short_positions (user_id, item_id, quantity, entry_price, margin, sell_proceeds)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [userId, itemId, quantity, entryPrice, margin, sellProceeds]
  )
  return { positionId: ins.rows[0].id, entryPrice, margin, sellProceeds }
}

// 平仓：解冻卖出所得 + 保证金 → 市价买回 → 还券 → 结算盈亏
export async function shortClose(client, { userId, positionId, txnId }) {
  const r = await client.query('SELECT * FROM short_positions WHERE id = $1 FOR UPDATE', [positionId])
  if (!r.rowCount) throw httpError('仓位不存在', 'SHORT_POSITION_NOT_FOUND', 404)
  const p = r.rows[0]
  if (Number(p.user_id) !== userId) throw httpError('只能平自己的仓位', 'SHORT_NOT_YOURS', 403)
  if (p.status !== 'open') throw httpError('仓位已平仓', 'SHORT_NOT_OPEN', 400)

  const quantity = Number(p.quantity)
  const entryPrice = Number(p.entry_price)
  const margin = Number(p.margin)
  const sellProceeds = Number(p.sell_proceeds)

  await unfreezeCoins(client, userId, sellProceeds)
  await unfreezeCoins(client, userId, margin)

  const buy = await marketBuy(client, { buyerId: userId, itemId: p.item_id, quantity, txnId })
  if (buy.filled < quantity) throw httpError('市价买单不足，无法足额平仓', 'SHORT_FILL_INSUFFICIENT', 400)
  const closedPrice = buy.avgPrice

  await consumeItem(client, userId, p.item_id, quantity, txnId, 'short_close', 'system:short')

  const profit = (entryPrice - closedPrice) * quantity
  if (profit > 0) {
    await creditLocked(client, userId, txnId, profit, 'short_profit', SYSTEM_ACCOUNTS.faucet, positionId)
  } else if (profit < 0) {
    await debitLocked(client, userId, txnId, -profit, 'short_loss', SYSTEM_ACCOUNTS.fee, positionId)
  }

  await client.query("UPDATE short_positions SET status = 'closed', closed_at = now() WHERE id = $1", [positionId])
  return { profit, closedPrice }
}

// 爆仓：浮亏 >= 保证金时强制平仓（保证金清零 + 市价买回还券），status='liquidated'
export async function liquidateShort(client, { positionId }) {
  const r = await client.query('SELECT * FROM short_positions WHERE id = $1 FOR UPDATE', [positionId])
  if (!r.rowCount) throw httpError('仓位不存在', 'SHORT_POSITION_NOT_FOUND', 404)
  const p = r.rows[0]
  if (p.status !== 'open') return { liquidated: false }

  const userId = Number(p.user_id)
  const quantity = Number(p.quantity)
  const entryPrice = Number(p.entry_price)
  const margin = Number(p.margin)
  const sellProceeds = Number(p.sell_proceeds)

  const cur = await currentPrice(client, p.item_id)
  const floatingLoss = (cur - entryPrice) * quantity
  if (floatingLoss < margin) return { liquidated: false }

  // 保证金清零：从冻结中直接没收（写复式流水）
  await forfeitFrozen(client, userId, margin, null, 'short_liquidate', SYSTEM_ACCOUNTS.fee, positionId)

  // 解冻卖出所得，市价买回还券
  await unfreezeCoins(client, userId, sellProceeds)
  const buy = await marketBuy(client, { buyerId: userId, itemId: p.item_id, quantity, txnId: null })
  if (buy.filled < quantity) throw httpError('市价买单不足，无法爆仓平仓', 'SHORT_FILL_INSUFFICIENT', 400)
  await consumeItem(client, userId, p.item_id, quantity, null, 'short_liquidate', 'system:short')

  await client.query("UPDATE short_positions SET status = 'liquidated', closed_at = now() WHERE id = $1", [positionId])
  return { liquidated: true, closedPrice: buy.avgPrice }
}

// 我的仓位
export async function listShortPositions(db, { userId }) {
  const r = await db.query(
    `SELECT p.id AS "positionId", p.item_id AS "itemId", i.name, p.quantity,
            p.entry_price AS "entryPrice", p.margin, p.sell_proceeds AS "sellProceeds",
            p.status, p.opened_at AS "openedAt", p.closed_at AS "closedAt"
     FROM short_positions p
     JOIN items i ON i.item_id = p.item_id
     WHERE p.user_id = $1
     ORDER BY p.opened_at DESC`,
    [userId]
  )
  return (r.rows || []).map((r) => ({
    ...r,
    quantity: Number(r.quantity),
    entryPrice: Number(r.entryPrice),
    margin: Number(r.margin),
    sellProceeds: Number(r.sellProceeds)
  }))
}
