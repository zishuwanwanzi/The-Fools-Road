// 秒杀服务：进行中的秒杀列表 + 抢购。
// 抢购写操作只依赖传入 client（锁用户 → 锁秒杀行 → 校验 → 扣款 → 发货 → sold 累加），
// SELECT ... FOR UPDATE + sold + quantity <= stock 防超卖；只读列表 db 可注入。

import { httpError } from './errors.js'
import { lockUser, debitLocked, SYSTEM_ACCOUNTS } from './wallet.js'
import { grantItem } from './inventory.js'

// 行 → 秒杀对象
function toFlash(f) {
  return {
    id: Number(f.id),
    itemId: f.item_id,
    name: f.name,
    flashPrice: Number(f.flash_price),
    stock: Number(f.stock),
    sold: Number(f.sold),
    remaining: Math.max(0, Number(f.stock) - Number(f.sold)),
    startAt: f.start_at,
    endAt: f.end_at,
    active: f.active
  }
}

// 进行中的秒杀：生效、在时间窗口内、未售罄，按结束时间升序（快结束的靠前）
export async function listFlashSales(db) {
  const r = await db.query(
    `SELECT f.id, f.item_id, i.name, f.flash_price, f.stock, f.sold, f.start_at, f.end_at, f.active
     FROM flash_sales f
     JOIN items i ON i.item_id = f.item_id
     WHERE f.active = TRUE AND f.start_at <= now() AND f.end_at > now()
       AND f.sold < f.stock
     ORDER BY f.end_at ASC, f.id ASC`
  )
  return r.rows.map(toFlash)
}

// 秒杀抢购：锁 flash 行校验时间窗口与库存（防超卖），扣金币按 flash_price，发货，sold+quantity。
export async function flashBuy(client, { userId, flashId, quantity, txnId }) {
  const q = Math.floor(Number(quantity))
  if (!Number.isFinite(q) || q <= 0) throw httpError('数量必须为正整数', 'BAD_QUANTITY', 400)

  await lockUser(client, userId)

  const r = await client.query(
    `SELECT id, item_id, flash_price, stock, sold, start_at, end_at, active
     FROM flash_sales WHERE id = $1 FOR UPDATE`,
    [flashId]
  )
  if (r.rowCount === 0) throw httpError('秒杀不存在', 'FLASH_NOT_FOUND', 404)
  const f = r.rows[0]
  if (!f.active) throw httpError('秒杀已下架', 'FLASH_NOT_AVAILABLE', 400)

  const now = Date.now()
  if (new Date(f.start_at).getTime() > now) throw httpError('秒杀未开始', 'FLASH_NOT_STARTED', 400)
  if (new Date(f.end_at).getTime() <= now) throw httpError('秒杀已结束', 'FLASH_ENDED', 400)
  if (Number(f.sold) + q > Number(f.stock)) throw httpError('秒杀已售罄', 'SOLD_OUT', 400)

  const unitPrice = Number(f.flash_price)
  const total = unitPrice * q
  await debitLocked(client, userId, txnId, total, 'flash_buy', SYSTEM_ACCOUNTS.shop, flashId)
  await grantItem(client, userId, f.item_id, q, txnId, 'flash_buy')
  await client.query('UPDATE flash_sales SET sold = sold + $2 WHERE id = $1', [flashId, q])

  return { flashId: Number(f.id), itemId: f.item_id, quantity: q, unitPrice, total }
}
