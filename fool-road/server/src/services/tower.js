// 无尽试炼（爬塔）进度 + 通关金币发放。
// 进度以「最高已通关层」为准：通关第 N 层后即可挑战第 N+1 层，
// highest_floor 只增不减（GREATEST 语义）。
// 金币：仅首次通关该层（floor > 原 highest_floor）时发放，重刷已通关层不发，
// 防止反复刷同一层刷金币。金额由怪物配置决定（服务端唯一真相源）。
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { query as dbQuery } from '../db.js'
import { creditLocked, SYSTEM_ACCOUNTS } from './wallet.js'
import { httpError } from './errors.js'

// 默认 db：包装全局 query，统一返回 { rows, rowCount }，与注入的 mock-client 行为一致
const defaultDb = {
  async query(text, params) {
    const rows = await dbQuery(text, params)
    return { rows, rowCount: rows.length }
  }
}

// 楼层 → 金币映射（首次通关发放额）。数据源是怪物配置（与前端 data/monsters.js 同源），
// 生产机无 ../src/data，故从 server/data/ 加载，回退到仓库内 src/data。
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const MONSTERS_CANDIDATES = [
  path.join(__dirname, '..', '..', 'data', 'monsters.js'),
  path.join(__dirname, '..', '..', '..', 'src', 'data', 'monsters.js')
]

let FLOOR_COINS = null

async function loadFloorCoins() {
  if (FLOOR_COINS) return FLOOR_COINS
  let monstersModule = null
  for (const p of MONSTERS_CANDIDATES) {
    if (existsSync(p)) { monstersModule = await import(pathToFileURL(p).href); break }
  }
  const monsters = monstersModule ? monstersModule.monsters : []
  // 复刻前端 data/tower.js 的难度排序：序列数字越小越强（9→0），同序列按血量递增
  const sorted = [...monsters].sort((a, b) => {
    if (a.seq !== b.seq) return b.seq - a.seq
    return a.hp - b.hp
  })
  FLOOR_COINS = {}
  sorted.forEach((m, i) => {
    const floor = i + 1
    const rewardMult = 1 + Math.floor(i / 5) * 0.2
    FLOOR_COINS[floor] = Math.round((m.coins || 0) * rewardMult)
  })
  return FLOOR_COINS
}

// 读取玩家爬塔进度（无记录时返回初始值）
export async function getProgress(db = defaultDb, userId) {
  const r = await db.query(
    'SELECT highest_floor, total_clears FROM tower_progress WHERE user_id = $1',
    [userId]
  )
  const row = r.rows[0]
  return {
    highestFloor: row ? Number(row.highest_floor) : 0,
    totalClears: row ? Number(row.total_clears) : 0
  }
}

// 上报一次通关（事务内）：highest_floor 取 GREATEST 只升不降，total_clears 累计 +1。
// 仅首次通关（floor > 原 highest_floor）发放金币，返回 { highestFloor, totalClears, rewardCoins, balance }。
export async function reportClear(client, { userId, floor, txnId }) {
  const coinsMap = await loadFloorCoins()
  const prev = await client.query(
    'SELECT highest_floor FROM tower_progress WHERE user_id = $1 FOR UPDATE',
    [userId]
  )
  const prevHighest = prev.rowCount ? Number(prev.rows[0].highest_floor) : 0

  const firstClear = floor > prevHighest
  const rewardCoins = firstClear ? (coinsMap[floor] || 0) : 0

  const r = await client.query(
    `INSERT INTO tower_progress (user_id, highest_floor, total_clears)
     VALUES ($1, $2, 1)
     ON CONFLICT (user_id) DO UPDATE SET
       highest_floor = GREATEST(tower_progress.highest_floor, EXCLUDED.highest_floor),
       total_clears  = tower_progress.total_clears + 1,
       updated_at    = now()
     RETURNING highest_floor, total_clears`,
    [userId, floor]
  )
  const row = r.rows[0]

  // 首次通关发金币（复式记账：用户 +、系统 faucet −）
  let balance = null
  if (rewardCoins > 0) {
    balance = await creditLocked(client, userId, txnId, rewardCoins, 'tower_clear', SYSTEM_ACCOUNTS.faucet, null)
  }

  return {
    highestFloor: Number(row.highest_floor),
    totalClears: Number(row.total_clears),
    rewardCoins,
    balance
  }
}

// 楼层不存在时抛错（供路由校验）
export function ensureFloorValid(floor) {
  const f = Math.floor(Number(floor))
  if (!Number.isFinite(f) || f <= 0) {
    throw httpError('楼层必须为正整数', 'BAD_FLOOR', 400)
  }
  return f
}
