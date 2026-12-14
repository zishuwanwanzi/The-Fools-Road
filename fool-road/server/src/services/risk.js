import { query, queryOne } from '../db.js'
import { httpError } from './errors.js'

// 交易所风控：序列门槛、单日限额、价格操纵预警、金额暴涨告警、同 IP 关联检测。
// 配置存 admin_config 的 market_risk，带 30 秒缓存。

const DEFAULTS = {
  minSequence: 9,            // 进入交易所的最低序列（数字越小越高；9=不设门槛）
  dailyTradeLimit: 100,      // 单日成交次数上限
  dailyAmountLimit: 100000,  // 单日成交金额上限（金币）
  priceDeviation: 5,         // 挂单价允许偏离近期均价的倍数
  ledgerSpikeThreshold: 100000 // 单笔金币变动告警阈值
}

let cache = { at: 0, cfg: null }

export async function getRiskConfig() {
  const now = Date.now()
  if (cache.cfg && now - cache.at < 30000) return cache.cfg
  const row = await queryOne("SELECT value FROM admin_config WHERE key = 'market_risk'")
  const cfg = { ...DEFAULTS, ...(row && row.value ? row.value : {}) }
  cache = { at: now, cfg }
  return cfg
}

// 管理员改配置后立即失效缓存
export function clearRiskCache() {
  cache = { at: 0, cfg: null }
}

// 风控事件用独立连接（autocommit），不随业务事务回滚——被拦截的尝试也要留痕。
export async function recordRisk(userId, kind, detail) {
  await query(
    'INSERT INTO risk_events (user_id, kind, detail) VALUES ($1, $2, $3)',
    [userId, kind, JSON.stringify(detail || {})]
  )
}

// 序列门槛：sequence <= minSequence 才可交易
export async function assertSequence(client, userId, sequence) {
  const cfg = await getRiskConfig()
  if (sequence > cfg.minSequence) {
    await recordRisk(userId, 'sequence_gate', { sequence, min: cfg.minSequence })
    throw httpError(`需达到序列 ${cfg.minSequence} 才能进入交易所`, 'SEQUENCE_REQUIRED', 403)
  }
}

// 单日限额：成交次数 + 成交金额
export async function assertDailyLimit(client, userId, amount) {
  const cfg = await getRiskConfig()
  const r = await client.query(
    `SELECT count(*)::int AS c, COALESCE(sum(price), 0)::bigint AS amt
     FROM market_trades
     WHERE (buyer_id = $1 OR seller_id = $1) AND created_at::date = CURRENT_DATE`,
    [userId]
  )
  const c = r.rows[0].c
  const amt = Number(r.rows[0].amt)
  if (c + 1 > cfg.dailyTradeLimit) {
    await recordRisk(userId, 'daily_limit', { kind: 'count', current: c, limit: cfg.dailyTradeLimit })
    throw httpError('今日交易次数已达上限', 'DAILY_TRADE_LIMIT', 429)
  }
  if (amt + amount > cfg.dailyAmountLimit) {
    await recordRisk(userId, 'daily_limit', { kind: 'amount', current: amt, limit: cfg.dailyAmountLimit })
    throw httpError('今日交易金额已达上限', 'DAILY_AMOUNT_LIMIT', 429)
  }
}

// 价格操纵预警：挂单价偏离近期均价过多
export async function assertPrice(client, userId, itemId, price) {
  const cfg = await getRiskConfig()
  const avg = await client.query(
    'SELECT avg_price::bigint AS a FROM market_prices WHERE item_id = $1 ORDER BY day DESC LIMIT 1',
    [itemId]
  )
  if (!avg.rowCount || Number(avg.rows[0].a) <= 0) return
  if (price > Number(avg.rows[0].a) * cfg.priceDeviation) {
    await recordRisk(userId, 'price_anomaly', { itemId, price, avg: Number(avg.rows[0].a) })
    throw httpError('挂单价异常偏高，已被风控拦截', 'PRICE_ANOMALY', 400)
  }
}

// 金额暴涨告警：不阻断，仅记录
export async function watchSpike(client, userId, amount) {
  const cfg = await getRiskConfig()
  if (amount >= cfg.ledgerSpikeThreshold) {
    await recordRisk(userId, 'amount_spike', { amount, threshold: cfg.ledgerSpikeThreshold })
  }
}

// 同 IP 关联：返回与该用户最近登录 IP 相同的账号（供管理员排查）
export async function sameIpAccounts(userId) {
  return query(
    `SELECT u2.id, u2.account, u2.nickname, u2.last_login_ip AS ip
     FROM users u1 JOIN users u2 ON u2.last_login_ip = u1.last_login_ip AND u2.id <> u1.id
     WHERE u1.id = $1 AND u1.last_login_ip IS NOT NULL`,
    [userId]
  )
}
