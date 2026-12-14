import { query } from '../db.js'

// 反作弊异常检测：基于 z-score（标准分）识别刷分异常。
// 纯统计层，只读 users / score_events、写 risk_events，玩家无感知。
// db 可注入（默认 db.js 的 query），测试用 mock-client 白盒驱动。

// 归一化 db.query 的返回值：mock-client 返回 { rows }，db.js 的 query 返回数组。
function rowsOf(r) {
  return Array.isArray(r) ? r : (r && r.rows) || []
}

// 四舍五入到千分位，避免浮点噪声污染 JSON。
function round(n) {
  return Math.round(n * 1000) / 1000
}

// 总体标准差（除以 n），z-score 的标准口径。
function stats(values) {
  const n = values.length
  if (!n) return { mean: 0, std: 0 }
  const mean = values.reduce((a, b) => a + b, 0) / n
  const variance = values.reduce((a, b) => a + (b - mean) ** 2, 0) / n
  return { mean, std: Math.sqrt(variance) }
}

// 标准分：值偏离均值多少个标准差。std 为 0（样本无差异）时返回 0，避免除零。
export function zScore(value, mean, std) {
  if (!std) return 0
  return (value - mean) / std
}

// 积分 / 首答分异常检测：读全量用户，分别对 score、first_score 求 z-score，
// 偏离均值超过 threshold 倍标准差者进入风险名单。
export async function detectAnomalies(db = { query }, { threshold = 3 } = {}) {
  const r = await db.query('SELECT id, account, score, first_score FROM users')
  const users = rowsOf(r)
  const scores = users.map((u) => Number(u.score) || 0)
  const firsts = users.map((u) => Number(u.first_score) || 0)
  const s = stats(scores)
  const f = stats(firsts)

  const names = { score: '积分', first_score: '首答分' }
  const out = []
  for (const u of users) {
    const score = Number(u.score) || 0
    const first = Number(u.first_score) || 0
    const zs = zScore(score, s.mean, s.std)
    const zf = zScore(first, f.mean, f.std)

    const flagged = []
    if (Math.abs(zs) > threshold) flagged.push({ metric: 'score', z: zs })
    if (Math.abs(zf) > threshold) flagged.push({ metric: 'first_score', z: zf })
    if (!flagged.length) continue

    // 取偏离最大的一个作为代表 z 值，reason 汇总全部异常维度
    flagged.sort((a, b) => Math.abs(b.z) - Math.abs(a.z))
    const reason = flagged.map((x) => `${names[x.metric]}${x.z > 0 ? '偏高' : '偏低'}`).join('、')
    out.push({
      userId: Number(u.id),
      account: u.account || '',
      score,
      zScore: round(flagged[0].z),
      reason
    })
  }
  return out
}

// 短时间窗口内得分事件爆发检测：按用户聚合最近 windowMs 内的事件数，
// 事件数 z-score 超过 threshold 且绝对数量 ≥ minEvents 者进入风险名单。
// 注意：z-score 是相对指标，若全服均匀刷分，事件数齐高会压低 z 值而漏报，
// minEvents 作为绝对下限只抑制噪声、不单独触发。
export async function detectRapidScores(db = { query }, { windowMs = 60000, minEvents = 20, threshold = 3 } = {}) {
  const cutoff = new Date(Date.now() - windowMs)
  const r = await db.query(
    `SELECT e.user_id AS user_id, count(*)::int AS events, COALESCE(u.account, '') AS account
     FROM score_events e
     LEFT JOIN users u ON u.id = e.user_id
     WHERE e.created_at >= $1
     GROUP BY e.user_id, u.account`,
    [cutoff]
  )
  const rows = rowsOf(r)
  const counts = rows.map((x) => Number(x.events) || 0)
  const s = stats(counts)

  const out = []
  for (const x of rows) {
    const events = Number(x.events) || 0
    if (events < minEvents) continue
    const z = zScore(events, s.mean, s.std)
    if (z > threshold) {
      out.push({ userId: Number(x.user_id), account: x.account || '', events, zScore: round(z) })
    }
  }
  return out
}

// 写风险事件（risk_events 已存在：user_id / kind / detail JSONB），用于审计留痕。
export async function recordRisk(db = { query }, { userId, kind, detail }) {
  await db.query(
    'INSERT INTO risk_events (user_id, kind, detail) VALUES ($1, $2, $3)',
    [userId, kind, JSON.stringify(detail || {})]
  )
}
