import { query } from '../db.js'
import { config } from '../config.js'
import { callMl } from './ai/client.js'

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

// ===== AI 异常检测（隔离森林 / LOF，本次接入）=====
// 按列 z-score 标准化：消除量纲差异；某列无波动（std=0）时该列置 0，
// 避免全零列干扰隔离森林/LOF 的距离计算。
export function standardizeColumns(rows) {
  const n = rows.length
  if (!n) return []
  const d = rows[0].length
  const means = []
  const stds = []
  for (let j = 0; j < d; j++) {
    let sum = 0
    for (const r of rows) sum += Number(r[j]) || 0
    const mean = sum / n
    let sq = 0
    for (const r of rows) {
      const x = (Number(r[j]) || 0) - mean
      sq += x * x
    }
    means.push(mean)
    stds.push(Math.sqrt(sq / n))
  }
  return rows.map((r) => r.map((x, j) => (stds[j] ? ((Number(x) || 0) - means[j]) / stds[j] : 0)))
}

// 调 Python /anomaly/detect；阈值收敛在 Node 侧显式给出，
// 避免 /anomaly/detect 因 contamination 固定比例把正常账号也标成异常。
async function mlDetectAnomalies(points, method) {
  const data = await callMl(config.mlUrl, '/anomaly/detect', {
    points,
    method,
    threshold: method === 'lof' ? 1.5 : 0.6,
    contamination: 0.1,
    seed: 42
  }, 3000)
  return {
    scores: Array.isArray(data.scores) ? data.scores : [],
    labels: Array.isArray(data.labels) ? data.labels : []
  }
}

// AI 异常检测：读取玩家积分 / 首答分 / 得分事件总数，标准化后交给 Python 隔离森林或 LOF。
// 仅返回被判定为异常的账号，供管理员排查；不直接写库（由路由决定是否落 risk_events）。
export async function detectAiAnomalies(db = { query }, { method = 'isolation', detect = mlDetectAnomalies } = {}) {
  const r = await db.query(
    `SELECT u.id, u.account, u.score, u.first_score, COALESCE(e.events, 0) AS events
     FROM users u
     LEFT JOIN (
       SELECT user_id, count(*)::int AS events FROM score_events GROUP BY user_id
     ) e ON e.user_id = u.id
     ORDER BY u.id`
  )
  const users = rowsOf(r)
  if (users.length < 3) return []
  const raw = users.map((u) => [Number(u.score) || 0, Number(u.first_score) || 0, Number(u.events) || 0])
  const points = standardizeColumns(raw)
  const res = await detect(points, method)
  const labels = res.labels || []
  const scores = res.scores || []
  const out = []
  for (let i = 0; i < users.length; i++) {
    if (Number(labels[i]) !== 1) continue
    const u = users[i]
    out.push({
      userId: Number(u.id),
      account: u.account || '',
      score: Number(u.score) || 0,
      firstScore: Number(u.first_score) || 0,
      events: Number(u.events) || 0,
      anomalyScore: round(Number(scores[i]) || 0),
      method
    })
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
