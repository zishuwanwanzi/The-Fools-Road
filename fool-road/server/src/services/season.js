import { query as dbQuery } from '../db.js'
import { httpError } from './errors.js'
import { creditLocked, SYSTEM_ACCOUNTS } from './wallet.js'

// 赛季服务：排行榜分赛季，赛季结束时把当前榜单快照到 season_rankings，历史赛季可回看。
// 设计要点：
// 1. 排序规则与 leaderboard.js 完全一致（SORT），不得改动，否则与总榜口径不一致；
// 2. active 赛季实时读 users（实时榜单），ended 赛季读 season_rankings 快照（固化榜单）；
// 3. 结算只快照前 100 名，标记 status='ended'、end_at=now()；
// 4. 读操作注入 db（默认包装全局 query），写操作接收事务 client，便于白盒单测与定时任务调用。

// 排序规则：第一次作答总分降序 -> 积分降序 -> 序列高者(值小)靠前 -> 达分时间早者 -> 注册早者
const SORT = 'first_score DESC, score DESC, sequence ASC, score_updated_at ASC NULLS LAST, created_at ASC'

// 赛季奖励阶梯（rank 区间 → 金币）：只发前 100 名，rank>100 为 0。
// 后续可迁到 admin_config 热配，届时本表作为默认兜底。
const SEASON_REWARD_TIERS = [
  { max: 1, coins: 5000 },   // 第 1 名
  { max: 3, coins: 3000 },   // 第 2~3 名
  { max: 10, coins: 1000 },  // 第 4~10 名
  { max: 100, coins: 200 }   // 第 11~100 名
]

// 按名次返回奖励金币（纯函数，便于单测）
export function seasonRewardCoins(rank) {
  const r = Number(rank)
  if (!Number.isInteger(r) || r < 1) return 0
  for (const tier of SEASON_REWARD_TIERS) {
    if (r <= tier.max) return tier.coins
  }
  return 0
}

// 默认 db：包装全局 query，统一返回 { rows, rowCount }，与注入的 mock-client 形状一致
const defaultDb = {
  async query(text, params) {
    const rows = await dbQuery(text, params)
    return { rows, rowCount: rows.length }
  }
}

// 数据库行 → 赛季对象（snake_case → camelCase）
function toSeason(row) {
  return {
    id: Number(row.id),
    name: row.name,
    startAt: row.start_at,
    endAt: row.end_at,
    status: row.status,
    createdAt: row.created_at
  }
}

// 当前 active 赛季（没有则返回 null）
export async function getCurrentSeason(db = defaultDb) {
  const r = await db.query(
    `SELECT id, name, start_at, end_at, status, created_at
     FROM seasons WHERE status = 'active' ORDER BY id DESC LIMIT 1`
  )
  return r.rows[0] ? toSeason(r.rows[0]) : null
}

// 全部赛季（含历史），按 start_at 倒序
export async function listSeasons(db = defaultDb) {
  const r = await db.query(
    'SELECT id, name, start_at, end_at, status, created_at FROM seasons ORDER BY start_at DESC, id DESC'
  )
  return r.rows.map(toSeason)
}

// 赛季排行榜：active 实时读 users，ended 读快照。返回 { season, list }
export async function getLeaderboard(db = defaultDb, { seasonId, type = 'overall', career }) {
  const seasonRow = await db.query(
    'SELECT id, name, start_at, end_at, status, created_at FROM seasons WHERE id = $1',
    [seasonId]
  )
  if (seasonRow.rowCount === 0) throw httpError('赛季不存在', 'SEASON_NOT_FOUND', 404)
  const season = toSeason(seasonRow.rows[0])

  let list = []
  if (season.status === 'active') {
    // 实时榜：沿用 leaderboard.js 的 SORT + type 过滤 + banned=FALSE + LIMIT 100
    const params = []
    let sql = `
      SELECT id, COALESCE(nickname, account) AS nickname, tarot_identity AS "tarotIdentity", profession, sequence, first_score AS "firstScore", score, created_at AS "createdAt"
      FROM users
      WHERE banned = FALSE
    `
    if (type === 'career' && career) {
      params.push(career)
      sql += ` AND profession = $${params.length}`
    }
    sql += ` ORDER BY ${SORT} LIMIT 100`
    const rows = await db.query(sql, params)
    list = rows.rows.map((r) => ({
      id: Number(r.id),
      nickname: r.nickname,
      tarotIdentity: r.tarotIdentity || '',
      profession: r.profession || '—',
      sequence: r.sequence == null ? null : Number(r.sequence),
      firstScore: Number(r.firstScore),
      score: Number(r.score),
      createdAt: r.createdAt
    }))
  } else {
    // 已结算：读快照，按 rank 排序
    const rows = await db.query(
      `SELECT user_id AS id, nickname, profession, sequence, rank, score, first_score AS "firstScore"
       FROM season_rankings WHERE season_id = $1 ORDER BY rank`,
      [seasonId]
    )
    list = rows.rows.map((r) => ({
      id: Number(r.id),
      nickname: r.nickname,
      profession: r.profession || '—',
      sequence: r.sequence == null ? null : Number(r.sequence),
      rank: Number(r.rank),
      score: Number(r.score),
      firstScore: Number(r.first_score)
    }))
  }
  return { season, list }
}

// 发放赛季奖励：读 season_rankings 快照（按 rank 排序），按名次给前 100 名发金币，
// 逐用户 creditLocked 入账（system:faucet 产出），并写 season_rewards 幂等记录。
// 幂等：先 INSERT season_rewards ON CONFLICT (season_id, user_id) DO NOTHING 抢占名额，
// 仅插入成功（rowCount=1）者才入账；重复结算时已存在用户被跳过、不重复发。
// txnId 由调用方（settleSeason）在事务内创建，供 coin_ledger 关联。
export async function grantSeasonRewards(client, { seasonId, txnId }) {
  const snap = await client.query(
    `SELECT user_id, rank FROM season_rankings WHERE season_id = $1 ORDER BY rank`,
    [seasonId]
  )

  let granted = 0
  let totalCoins = 0
  for (const r of snap.rows) {
    const rank = Number(r.rank)
    const coins = seasonRewardCoins(rank)
    if (coins <= 0) continue

    // 抢占幂等名额：已存在则 DO NOTHING（返回 0 行），跳过不重复发
    const ins = await client.query(
      `INSERT INTO season_rewards (season_id, user_id, rank, coins)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (season_id, user_id) DO NOTHING
       RETURNING id`,
      [seasonId, r.user_id, rank, coins]
    )
    if (ins.rowCount === 0) continue

    await creditLocked(client, r.user_id, txnId, coins, 'season_reward', SYSTEM_ACCOUNTS.faucet, seasonId)
    granted += 1
    totalCoins += coins
  }
  return { granted, totalCoins }
}

// 结算赛季：把当前 users 排行榜（SORT 排序，前 100）快照到 season_rankings，
// 并标记 status='ended'、end_at=now()。幂等：已 ended 的赛季直接跳过。
// 标记结束后调用 grantSeasonRewards 发放前 100 名奖励。
// 供管理员结束接口与定时任务调用（client 为事务连接）。
export async function settleSeason(client, { seasonId }) {
  const s = await client.query('SELECT id, status FROM seasons WHERE id = $1', [seasonId])
  if (s.rowCount === 0) throw httpError('赛季不存在', 'SEASON_NOT_FOUND', 404)
  if (s.rows[0].status === 'ended') return { seasonId: Number(seasonId), settled: false, skipped: true }

  // 清空旧快照，保证快照与当前榜单一致
  await client.query('DELETE FROM season_rankings WHERE season_id = $1', [seasonId])

  // 前 100 名按 SORT 排序后快照（ROW_NUMBER 计算全局名次）
  const ins = await client.query(
    `INSERT INTO season_rankings (season_id, user_id, rank, score, first_score, nickname, profession, sequence)
     SELECT $1, id, ROW_NUMBER() OVER (ORDER BY ${SORT}), score, first_score, COALESCE(nickname, account), profession, sequence
     FROM users
     WHERE banned = FALSE
     ORDER BY ${SORT}
     LIMIT 100`,
    [seasonId]
  )

  await client.query(`UPDATE seasons SET status = 'ended', end_at = now() WHERE id = $1`, [seasonId])

  // 结算后发奖励：先建流水事务号（season_settle），再按快照名次逐用户发金币
  const txn = await client.query(
    "INSERT INTO txns (type, status) VALUES ('season_settle', 'done') RETURNING id"
  )
  await grantSeasonRewards(client, { seasonId, txnId: txn.rows[0].id })

  return { seasonId: Number(seasonId), settled: true, count: ins.rowCount }
}

// 对外结束接口：等价于 settleSeason
export async function endSeason(client, { seasonId }) {
  return settleSeason(client, { seasonId })
}

// 创建新赛季：若已有 active 赛季，先结束并结算旧赛季，再写入新赛季（status='active'）
export async function createSeason(client, { name }) {
  const n = String(name || '').trim()
  if (!n) throw httpError('赛季名称不能为空', 'SEASON_NAME_REQUIRED', 400)

  const active = await client.query(
    "SELECT id FROM seasons WHERE status = 'active' ORDER BY id DESC LIMIT 1"
  )
  if (active.rowCount > 0) {
    await settleSeason(client, { seasonId: active.rows[0].id })
  }

  const dup = await client.query('SELECT 1 FROM seasons WHERE name = $1', [n])
  if (dup.rowCount > 0) throw httpError('赛季名称已存在', 'SEASON_NAME_EXISTS', 400)

  const ins = await client.query(
    "INSERT INTO seasons (name, status, start_at) VALUES ($1, 'active', now()) RETURNING id",
    [n]
  )
  return { seasonId: Number(ins.rows[0].id), name: n }
}
