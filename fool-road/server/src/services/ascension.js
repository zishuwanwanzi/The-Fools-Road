import { query } from '../db.js'
import { httpError } from './errors.js'
import { lockUser, creditLocked, SYSTEM_ACCOUNTS } from './wallet.js'
import { consumeItem } from './inventory.js'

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
export async function getRequirements(career, seq) {
  return query(
    `SELECT item_id AS "itemId", name, category FROM items
     WHERE item_id LIKE $1
     ORDER BY CASE category WHEN 'potion' THEN 0 WHEN 'material' THEN 1 ELSE 2 END, item_id`,
    [`${career}:${seq}:%`]
  )
}

// 晋升消耗：服务端锁定库存，按 item_id 升序逐一扣除（防死锁）
export async function consumeRequirements(client, { userId, career, seq, txnId }) {
  const rows = await client.query(
    `SELECT item_id FROM items WHERE item_id LIKE $1 ORDER BY item_id`,
    [`${career}:${seq}:%`]
  )
  if (rows.rowCount === 0) throw httpError('晋升配方不存在', 'NO_REQUIREMENT', 404)

  for (const r of rows.rows) {
    await consumeItem(client, userId, r.item_id, 1, txnId, 'ascension', 'system:consume')
  }
  return rows.rows.map((r) => r.item_id)
}
