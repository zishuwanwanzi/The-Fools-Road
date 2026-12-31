import { query } from '../db.js'
import { httpError } from './errors.js'
import { lockUser, creditLocked, debitLocked, SYSTEM_ACCOUNTS } from './wallet.js'
import { consumeItem } from './inventory.js'

// 晋升仪式VIP服务：一次性购买、账号级永久生效。
// 开通后材料齐全时可一键完成晋升仪式（服务端仍校验并扣除配方材料）。
export const ASCENSION_VIP = {
  key: 'ascension_vip',
  name: '晋升仪式VIP服务',
  price: 888
}

// 章节通关金币奖励（对应古灵阁文档第九节数值）
const CHAPTER_REWARDS = {
  chapter1: 200, chapter2: 300, chapter3: 400,
  chapter4: 600, chapter5: 800, chapter6: 1100,
  chapter7: 1500, chapter8: 2000
}

export function chapterRewardAmount(chapterId) {
  return CHAPTER_REWARDS[chapterId] || null
}

// 发章节奖励：每章每用户一次（chapter_rewards 主键天然幂等）
export async function grantChapterReward(client, { userId, chapterId, txnId }) {
  const amount = CHAPTER_REWARDS[chapterId]
  if (!amount) throw httpError('未知章节', 'BAD_CHAPTER', 400)

  await lockUser(client, userId)
  const ins = await client.query(
    `INSERT INTO chapter_rewards (user_id, chapter_id, coins) VALUES ($1, $2, $3)
     ON CONFLICT (user_id, chapter_id) DO NOTHING RETURNING chapter_id`,
    [userId, chapterId, amount]
  )
  if (ins.rowCount === 0) return { alreadyGranted: true, amount: 0 }

  const balance = await creditLocked(client, userId, txnId, amount, 'chapter_reward', SYSTEM_ACCOUNTS.faucet, null)
  return { alreadyGranted: false, amount, balance }
}

// 晋升配方所需物品（服务端从 items 表按 item_id 前缀推导，名称不参与判定）
// 仅取商店在售物品，保证「配方 == 可购买」，排除 compendium 调整后残留的旧物品行
export async function getRequirements(career, seq) {
  return query(
    `SELECT item_id AS "itemId", name, category FROM items
     WHERE item_id LIKE $1
       AND item_id IN (SELECT item_id FROM shop_items WHERE active = TRUE)
     ORDER BY CASE category WHEN 'potion' THEN 0 WHEN 'material' THEN 1 ELSE 2 END, item_id`,
    [`${career}:${seq}:%`]
  )
}

// 晋升消耗：服务端锁定库存，按 item_id 升序逐一扣除（防死锁）
export async function consumeRequirements(client, { userId, career, seq, txnId }) {
  const rows = await client.query(
    `SELECT item_id FROM items
     WHERE item_id LIKE $1
       AND item_id IN (SELECT item_id FROM shop_items WHERE active = TRUE)
     ORDER BY item_id`,
    [`${career}:${seq}:%`]
  )
  if (rows.rowCount === 0) throw httpError('晋升配方不存在', 'NO_REQUIREMENT', 404)

  for (const r of rows.rows) {
    await consumeItem(client, userId, r.item_id, 1, txnId, 'ascension', 'system:consume')
  }
  return rows.rows.map((r) => r.item_id)
}

// 是否已开通晋升仪式VIP服务（db 可为连接池或事务 client）
export async function hasAscensionVip(db, userId) {
  const r = await db.query(
    'SELECT 1 FROM user_services WHERE user_id = $1 AND service_key = $2',
    [userId, ASCENSION_VIP.key]
  )
  return r.rowCount > 0
}

// 开通VIP服务：锁用户行 → 写入服务记录（主键冲突即已开通，天然幂等）→ 扣金币并写复式流水。
// 已开通不重复扣款；余额不足由 debitLocked 抛 INSUFFICIENT_COINS，事务回滚不留服务记录。
export async function purchaseAscensionVip(client, { userId, txnId }) {
  const u = await lockUser(client, userId)
  if (!u) throw httpError('账号不存在', 'USER_NOT_FOUND', 404)
  const ins = await client.query(
    `INSERT INTO user_services (user_id, service_key, price) VALUES ($1, $2, $3)
     ON CONFLICT (user_id, service_key) DO NOTHING RETURNING service_key`,
    [userId, ASCENSION_VIP.key, ASCENSION_VIP.price]
  )
  if (ins.rowCount === 0) return { alreadyOwned: true, name: ASCENSION_VIP.name, price: 0 }
  const balance = await debitLocked(client, userId, txnId, ASCENSION_VIP.price, 'service_buy', SYSTEM_ACCOUNTS.shop, null)
  return { alreadyOwned: false, name: ASCENSION_VIP.name, price: ASCENSION_VIP.price, balance }
}

// VIP一键晋升：先校验VIP权益，再按服务端配方逐一扣除材料（任一不齐则整体回滚）
export async function consumeWithVip(client, { userId, career, seq, txnId }) {
  if (!(await hasAscensionVip(client, userId))) {
    throw httpError('尚未开通晋升仪式VIP服务', 'VIP_REQUIRED', 403)
  }
  const consumed = await consumeRequirements(client, { userId, career, seq, txnId })
  return consumed
}
