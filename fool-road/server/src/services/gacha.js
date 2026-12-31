// 抽卡服务：塔罗牌收集卡池 + 保底 + 抽卡（消耗金币，记录历史）。
// 抽卡消耗金币（价值转移），走服务端事务 + 钱包服务（复式记账）。
// 卡池为 22 张大阿卡纳（排除玩家本命牌），抽到重复牌按稀有度折算金币返还（faucet 产出）。
import { query } from '../db.js'
import { debitLocked, creditLocked, SYSTEM_ACCOUNTS } from './wallet.js'

export const RARITY_ORDER = ['common', 'rare', 'epic', 'legend']
export const RARITY_LABEL = { common: '普通', rare: '稀有', epic: '史诗', legend: '传说' }

// 基础概率（软保底前）：塔罗牌稀有，高稀有度概率刻意压低。
// 传说 0.3%、史诗 2.7%、稀有 15%、普通 82%（合计 1）。
export const BASE_RATES = { common: 0.82, rare: 0.15, epic: 0.027, legend: 0.003 }

export const PULL_COST = 100        // 单抽
export const TEN_PULL_COST = 900    // 十连（9 折）
export const PITY_HARD = 90         // 硬保底：第 90 抽必出传说
export const PITY_SOFT = 60         // 软保底起点：60 抽后传说概率递增

// 塔罗牌池：22 张大阿卡纳，按牌面地位分四档稀有度。
// 与前端 src/data/tarot.js 的 22 张牌一一对应（前端持图，服务端只记编号/名称/稀有度）。
export const TAROT_POOL = [
  { num: 0, name: '愚者', rarity: 'legend' },
  { num: 21, name: '世界', rarity: 'legend' },
  { num: 10, name: '命运之轮', rarity: 'epic' },
  { num: 15, name: '恶魔', rarity: 'epic' },
  { num: 16, name: '塔', rarity: 'epic' },
  { num: 20, name: '审判', rarity: 'epic' },
  { num: 1, name: '魔术师', rarity: 'rare' },
  { num: 2, name: '女祭司', rarity: 'rare' },
  { num: 3, name: '皇后', rarity: 'rare' },
  { num: 4, name: '皇帝', rarity: 'rare' },
  { num: 5, name: '教皇', rarity: 'rare' },
  { num: 13, name: '死神', rarity: 'rare' },
  { num: 6, name: '恋人', rarity: 'common' },
  { num: 7, name: '战车', rarity: 'common' },
  { num: 8, name: '力量', rarity: 'common' },
  { num: 9, name: '隐者', rarity: 'common' },
  { num: 11, name: '正义', rarity: 'common' },
  { num: 12, name: '倒吊人', rarity: 'common' },
  { num: 14, name: '节制', rarity: 'common' },
  { num: 17, name: '星星', rarity: 'common' },
  { num: 18, name: '月亮', rarity: 'common' },
  { num: 19, name: '太阳', rarity: 'common' }
]

// 重复牌折算金币（返还到钱包，算 faucet 产出）：稀有度越高折算越多
export const DUP_REFUND = { common: 15, rare: 50, epic: 150, legend: 600 }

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

// 纯函数：从池中按稀有度随机取一件（池元素需含 rarity 字段）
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
    rates: BASE_RATES,
    totalTarot: TAROT_POOL.length
  }
}

// 抽卡历史
export async function listHistory(userId, limit = 20) {
  return query(
    'SELECT item_id AS "itemId", item_name AS "itemName", rarity, created_at AS "createdAt" FROM gacha_history WHERE user_id = $1 ORDER BY id DESC LIMIT $2',
    [userId, limit]
  )
}

// 塔罗收集进度：{ 0: 2, 21: 1 }（键为大阿卡纳编号，值为累计抽到次数）
// db 可注入：路由传 { query }，测试传 mock client
export async function getCollection(db, userId) {
  const rows = await db.query(
    `SELECT item_id, COUNT(*)::int AS count
     FROM gacha_history
     WHERE user_id = $1 AND item_id LIKE 'tarot:%'
     GROUP BY item_id`,
    [userId]
  )
  const collection = {}
  // query() 返回数组，mock-client 返回 { rows }，两者都兼容
  for (const r of (Array.isArray(rows) ? rows : (rows && rows.rows) || [])) {
    const num = Number(String(r.item_id).replace('tarot:', ''))
    if (Number.isInteger(num)) collection[num] = Number(r.count)
  }
  return { collection }
}

// 抽卡：count 为 1 或 10，消耗金币，滚动稀有度，收集塔罗牌，更新保底。
// 排除本命牌（玩家开局即拥有）；抽到已拥有的牌自动折算金币返还。
export async function gachaPull(client, { userId, count, txnId, rng = Math.random }) {
  const cost = count === 10 ? TEN_PULL_COST : PULL_COST * count
  let balance = await debitLocked(client, userId, txnId, cost, 'gacha_pull', SYSTEM_ACCOUNTS.shop, null)

  const pg = await client.query('SELECT pity FROM user_gacha WHERE user_id = $1 FOR UPDATE', [userId])
  let pity = pg.rowCount ? Number(pg.rows[0].pity) : 0

  // 本命牌不进卡池
  const idr = await client.query('SELECT tarot_identity FROM users WHERE id = $1', [userId])
  const mainCard = idr.rowCount ? idr.rows[0].tarot_identity : null
  const pool = TAROT_POOL.filter((t) => t.name !== mainCard)

  const results = []
  let legendCount = 0
  let refundTotal = 0
  for (let i = 0; i < count; i++) {
    const rarity = rollRarity(pity, rng)
    const card = pickItem(pool, rarity, rng)
    if (!card) {
      // 该稀有度无牌可抽，保底照常累计
      pity += 1
      continue
    }
    const itemId = `tarot:${card.num}`

    // 是否已拥有（重复牌 → 折算金币返还）
    const dup = await client.query(
      'SELECT 1 FROM gacha_history WHERE user_id = $1 AND item_id = $2 LIMIT 1',
      [userId, itemId]
    )
    let refund = 0
    if (dup.rowCount > 0) {
      refund = DUP_REFUND[rarity] || 0
      // ref_id 是 BIGINT 列：传塔罗编号（数字），不能传 'tarot:6' 字符串，否则整笔事务回滚
      balance = await creditLocked(client, userId, txnId, refund, 'gacha_dup_refund', SYSTEM_ACCOUNTS.faucet, card.num)
      refundTotal += refund
    }

    results.push({ rarity, label: RARITY_LABEL[rarity], itemId, num: card.num, name: card.name, dup: refund > 0, refund })

    if (rarity === 'legend') {
      pity = 0
      legendCount += 1
    } else {
      pity += 1
    }

    await client.query(
      'INSERT INTO gacha_history (user_id, item_id, item_name, rarity) VALUES ($1, $2, $3, $4)',
      [userId, itemId, card.name, rarity]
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

  return { results, cost, balance, pity, legendCount, refundTotal }
}
