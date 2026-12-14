// 抽卡服务：卡池概率 + 保底 + 抽卡（消耗金币，发放物品，记录历史）。
// 抽卡消耗金币（价值转移），走服务端事务 + 钱包/物品服务（复式记账）。
// 稀有度：普通/稀有/史诗/传说，软保底 + 硬保底提升传说概率。
import { query } from '../db.js'
import { httpError } from './errors.js'
import { debitLocked, SYSTEM_ACCOUNTS } from './wallet.js'
import { grantItem } from './inventory.js'

export const RARITY_ORDER = ['common', 'rare', 'epic', 'legend']
export const RARITY_LABEL = { common: '普通', rare: '稀有', epic: '史诗', legend: '传说' }

// 基础概率（软保底前）
export const BASE_RATES = { common: 0.74, rare: 0.20, epic: 0.05, legend: 0.01 }

export const PULL_COST = 100        // 单抽
export const TEN_PULL_COST = 900    // 十连（9 折）
export const PITY_HARD = 90         // 硬保底：第 90 抽必出传说
export const PITY_SOFT = 60         // 软保底起点：60 抽后传说概率递增

// 纯函数：根据当前保底值抽取稀有度
export function rollRarity(pity, rng = Math.random) {
  if (pity >= PITY_HARD) return 'legend'

  const rates = { ...BASE_RATES }
  if (pity >= PITY_SOFT) {
    // 软保底：每超过 60 一抽，传说概率 +2%，从其他稀有度按比例扣除
    const bonus = (pity - PITY_SOFT + 1) * 0.02
    rates.legend += bonus
    const rest = rates.common + rates.rare + rates.epic
    rates.common -= (bonus * rates.common) / rest
    rates.rare -= (bonus * rates.rare) / rest
    rates.epic -= (bonus * rates.epic) / rest
  }

  const r = rng()
  let acc = 0
  for (const rarity of RARITY_ORDER) {
    acc += rates[rarity]
    if (r < acc) return rarity
  }
  return 'common'
}

// 纯函数：从物品池中按稀有度随机取一件
export function pickItem(items, rarity, rng = Math.random) {
  const pool = items.filter((it) => it.rarity === rarity)
  if (!pool.length) return null
  return pool[Math.floor(rng() * pool.length)]
}

// 抽卡信息：当前保底 / 累计 / 传说次数
export async function getGachaInfo(userId) {
  const row = await query(
    'SELECT pity, total_pulls AS "totalPulls", legend_pulls AS "legendPulls" FROM user_gacha WHERE user_id = $1',
    [userId]
  )
  const info = row[0] || { pity: 0, totalPulls: 0, legendPulls: 0 }
  return {
    pity: Number(info.pity),
    totalPulls: Number(info.totalPulls),
    legendPulls: Number(info.legendPulls),
    hardPity: PITY_HARD,
    softPity: PITY_SOFT,
    pullCost: PULL_COST,
    tenPullCost: TEN_PULL_COST,
    rates: BASE_RATES
  }
}

// 抽卡历史
export async function listHistory(userId, limit = 20) {
  return query(
    'SELECT item_id AS "itemId", item_name AS "itemName", rarity, created_at AS "createdAt" FROM gacha_history WHERE user_id = $1 ORDER BY id DESC LIMIT $2',
    [userId, limit]
  )
}

// 抽卡：count 为 1 或 10，消耗金币，滚动稀有度，发放物品，更新保底
export async function gachaPull(client, { userId, count, txnId, rng = Math.random }) {
  const cost = count === 10 ? TEN_PULL_COST : PULL_COST * count
  const balance = await debitLocked(client, userId, txnId, cost, 'gacha_pull', SYSTEM_ACCOUNTS.shop, null)

  const pg = await client.query('SELECT pity FROM user_gacha WHERE user_id = $1 FOR UPDATE', [userId])
  let pity = pg.rowCount ? Number(pg.rows[0].pity) : 0

  const items = (await client.query('SELECT item_id, name, rarity FROM items')).rows

  const results = []
  let legendCount = 0
  for (let i = 0; i < count; i++) {
    const rarity = rollRarity(pity, rng)
    const item = pickItem(items, rarity, rng)
    if (!item) {
      // 该稀有度无物品，视为普通，保底照常累计
      pity += 1
      continue
    }
    results.push({ rarity, label: RARITY_LABEL[rarity], itemId: item.item_id, name: item.name })

    if (rarity === 'legend') {
      pity = 0
      legendCount += 1
    } else {
      pity += 1
    }

    await grantItem(client, userId, item.item_id, 1, txnId, 'gacha_pull')
    await client.query(
      'INSERT INTO gacha_history (user_id, item_id, item_name, rarity) VALUES ($1, $2, $3, $4)',
      [userId, item.item_id, item.name, rarity]
    )
  }

  await client.query(
    `INSERT INTO user_gacha (user_id, pity, total_pulls, legend_pulls) VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id) DO UPDATE SET
       pity = EXCLUDED.pity,
       total_pulls = user_gacha.total_pulls + $3,
       legend_pulls = user_gacha.legend_pulls + $4`,
    [userId, pity, count, legendCount]
  )

  return { results, cost, balance, pity, legendCount }
}
