import { query, queryOne } from '../db.js'
import { httpError } from './errors.js'
import { lockUser, debitLocked, creditLocked, SYSTEM_ACCOUNTS } from './wallet.js'
import { grantItem, consumeItem } from './inventory.js'

// 商店服务：买（扣金币+加物品+写流水）、卖（减物品+加回收金币）。
// 锁顺序固定为：users 行 → shop_items 行 → inventory 行。

export async function listShopItems() {
  const rows = await query(
    `SELECT s.item_id, i.name, i.category, i.career, i.seq, i.rarity,
            s.price, s.daily_limit, s.sold_today, s.unlock_seq
     FROM shop_items s
     JOIN items i ON i.item_id = s.item_id
     WHERE s.active = TRUE
     ORDER BY i.seq DESC, s.price ASC`
  )
  return rows.map((r) => ({
    itemId: r.item_id,
    name: r.name,
    category: r.category,
    career: r.career,
    seq: r.seq,
    rarity: r.rarity,
    price: Number(r.price),
    dailyLimit: r.daily_limit,
    remaining: r.daily_limit == null ? null : Math.max(0, r.daily_limit - r.sold_today),
    unlockSeq: r.unlock_seq
  }))
}

// 购买：已锁定用户行；这里再锁商品行（顺序 users → shop_items）
export async function buyItem(client, { userId, sequence, itemId, qty, txnId }) {
  await lockUser(client, userId)

  const r = await client.query(
    `SELECT s.item_id, s.price, s.daily_limit, s.sold_today, s.unlock_seq, s.active, i.name
     FROM shop_items s
     JOIN items i ON i.item_id = s.item_id
     WHERE s.item_id = $1
     FOR UPDATE OF s`,
    [itemId]
  )
  if (r.rowCount === 0) throw httpError('商品不存在', 'ITEM_NOT_AVAILABLE', 404)
  const s = r.rows[0]
  if (!s.active) throw httpError('商品已下架', 'ITEM_NOT_AVAILABLE', 400)
  if (Number(sequence) > Number(s.unlock_seq)) throw httpError('序列未达到购买门槛', 'SEQUENCE_REQUIRED', 403)
  if (s.daily_limit != null && Number(s.sold_today) + qty > Number(s.daily_limit)) {
    throw httpError('今日限购已售罄', 'DAILY_LIMIT', 400)
  }

  const total = Number(s.price) * qty
  await debitLocked(client, userId, txnId, total, 'shop_buy', SYSTEM_ACCOUNTS.shop, null)
  await grantItem(client, userId, itemId, qty, txnId, 'shop_buy')
  await client.query('UPDATE shop_items SET sold_today = sold_today + $2 WHERE item_id = $1', [itemId, qty])

  return { itemId, name: s.name, qty, unitPrice: Number(s.price), total }
}

// 卖给做市商：回收价 = 买价 50%（向下取整）
export async function sellItem(client, { userId, itemId, qty, txnId }) {
  await lockUser(client, userId)

  const it = await queryOne('SELECT base_price FROM items WHERE item_id = $1', [itemId])
  if (!it) throw httpError('物品不存在', 'ITEM_NOT_AVAILABLE', 404)

  await consumeItem(client, userId, itemId, qty, txnId, 'shop_sell')
  const proceeds = Math.floor(Number(it.base_price) / 2) * qty
  await creditLocked(client, userId, txnId, proceeds, 'shop_sell', SYSTEM_ACCOUNTS.shop, null)

  return { itemId, qty, proceeds }
}
