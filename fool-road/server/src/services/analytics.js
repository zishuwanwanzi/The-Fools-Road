// 运营分析看板：DAU / 注册趋势 / 留存 / 漏斗 / 交易趋势 / 答题趋势。
// 全部指标在数据库侧用 date_trunc + GROUP BY 聚合，不把明细拉回 Node 再算。
// db 可注入（测试用 mock-client），默认包装全局 query 返回 { rows, rowCount }（与 recommend.js 同构）。
import { query as dbQuery } from '../db.js'

// 默认 db：包装全局 query，统一返回 { rows, rowCount }，与注入的 mock-client 形状一致
const defaultDb = {
  async query(text, params) {
    const rows = await dbQuery(text, params)
    return { rows, rowCount: rows.length }
  }
}

// 归一化 days：正整数才生效，否则回退默认值
function normDays(days, fallback = 30) {
  const n = Math.floor(Number(days))
  return Number.isFinite(n) && n > 0 ? n : fallback
}

// 取单行标量（rows[0]，无结果返回 null）
async function scalar(db, text, params) {
  const r = await db.query(text, params)
  return r.rows[0] || null
}

// 近 N 天每日活跃用户数。活跃口径：登录活跃（users.last_login_at 落在当日）。
// 用 generate_series 补零，保证返回连续 N 天序列（缺数据的日子返回 0）。
export async function dailyActiveUsers(db = defaultDb, { days = 30 } = {}) {
  const n = normDays(days)
  const r = await db.query(
    `SELECT (CURRENT_DATE - g.i)::text AS day,
            COALESCE(a.active_users, 0)::int AS active_users
     FROM generate_series(0, $1::int - 1) AS g(i)
     LEFT JOIN (
       SELECT date_trunc('day', last_login_at)::date AS day, COUNT(DISTINCT id) AS active_users
       FROM users
       WHERE last_login_at IS NOT NULL
       GROUP BY 1
     ) a ON a.day = CURRENT_DATE - g.i
     ORDER BY 1 ASC`,
    [n]
  )
  return r.rows.map((row) => ({ day: row.day, activeUsers: Number(row.active_users) }))
}

// 近 N 天每日新注册用户数（users.created_at 按日分组，补零序列）。
export async function registrationTrend(db = defaultDb, { days = 30 } = {}) {
  const n = normDays(days)
  const r = await db.query(
    `SELECT (CURRENT_DATE - g.i)::text AS day,
            COALESCE(r.registrations, 0)::int AS registrations
     FROM generate_series(0, $1::int - 1) AS g(i)
     LEFT JOIN (
       SELECT date_trunc('day', created_at)::date AS day, COUNT(*) AS registrations
       FROM users
       WHERE created_at >= CURRENT_DATE - ($1::int - 1)
       GROUP BY 1
     ) r ON r.day = CURRENT_DATE - g.i
     ORDER BY 1 ASC`,
    [n]
  )
  return r.rows.map((row) => ({ day: row.day, registrations: Number(row.registrations) }))
}

// 留存：按注册日（cohort）分组，统计 D1/D3/D7 仍活跃的比例。
// 活跃口径：该日有答题事件（mastery_events）或交易（market_trades 的买家/卖家）。
export async function retention(db = defaultDb, { days = 7 } = {}) {
  const n = normDays(days, 7)
  const r = await db.query(
    `WITH activity AS (
       SELECT user_id, date_trunc('day', created_at)::date AS day FROM mastery_events
       UNION
       SELECT buyer_id AS user_id, date_trunc('day', created_at)::date AS day FROM market_trades WHERE buyer_id IS NOT NULL
       UNION
       SELECT seller_id AS user_id, date_trunc('day', created_at)::date AS day FROM market_trades WHERE seller_id IS NOT NULL
     ),
     days AS (
       SELECT CURRENT_DATE - g.i AS reg_day FROM generate_series(0, $1::int - 1) AS g(i)
     )
     SELECT d.reg_day::text AS reg_day,
            COUNT(DISTINCT u.id)::int AS cohort_size,
            COUNT(DISTINCT CASE WHEN a1.user_id IS NOT NULL THEN u.id END)::int AS d1,
            COUNT(DISTINCT CASE WHEN a3.user_id IS NOT NULL THEN u.id END)::int AS d3,
            COUNT(DISTINCT CASE WHEN a7.user_id IS NOT NULL THEN u.id END)::int AS d7
     FROM days d
     LEFT JOIN users u ON date_trunc('day', u.created_at)::date = d.reg_day
     LEFT JOIN activity a1 ON a1.user_id = u.id AND a1.day = d.reg_day + 1
     LEFT JOIN activity a3 ON a3.user_id = u.id AND a3.day = d.reg_day + 3
     LEFT JOIN activity a7 ON a7.user_id = u.id AND a7.day = d.reg_day + 7
     GROUP BY d.reg_day
     ORDER BY d.reg_day ASC`,
    [n]
  )
  return r.rows.map((row) => {
    const size = Number(row.cohort_size)
    const d1 = Number(row.d1)
    const d3 = Number(row.d3)
    const d7 = Number(row.d7)
    return {
      regDay: row.reg_day,
      cohortSize: size,
      d1,
      d3,
      d7,
      d1Rate: size > 0 ? d1 / size : 0,
      d3Rate: size > 0 ? d3 / size : 0,
      d7Rate: size > 0 ? d7 / size : 0
    }
  })
}

// 漏斗：注册 → 已选职业 → 通关第一章 → 已晋升（sequence < 9）。
// 转化率统一以「注册总数」为分母（占注册用户的百分比）。
export async function funnel(db = defaultDb) {
  const r = await db.query(
    `SELECT COUNT(*)::int AS total_users,
            COUNT(*) FILTER (WHERE profession IS NOT NULL AND profession <> '')::int AS with_profession,
            COUNT(*) FILTER (WHERE EXISTS (
              SELECT 1 FROM chapter_rewards cr WHERE cr.user_id = users.id AND cr.chapter_id = 'chapter1'
            ))::int AS chapter1_cleared,
            COUNT(*) FILTER (WHERE sequence < 9)::int AS promoted
     FROM users`
  )
  const row = r.rows[0] || {}
  const total = Number(row.total_users) || 0
  const stages = [
    { key: 'registered', label: '注册用户', count: total },
    { key: 'profession', label: '已选职业', count: Number(row.with_profession) || 0 },
    { key: 'chapter1', label: '通关第一章', count: Number(row.chapter1_cleared) || 0 },
    { key: 'promoted', label: '已晋升', count: Number(row.promoted) || 0 }
  ]
  return stages.map((s) => ({ ...s, rate: total > 0 ? s.count / total : 0 }))
}

// 近 N 天每日成交额 / 成交量（market_trades 按日聚合，补零序列）。
// 成交额 = SUM(price)（单价之和），成交量 = COUNT(*)（成交笔数）。
export async function tradeTrend(db = defaultDb, { days = 30 } = {}) {
  const n = normDays(days)
  const r = await db.query(
    `SELECT (CURRENT_DATE - g.i)::text AS day,
            COALESCE(t.amount, 0) AS amount,
            COALESCE(t.volume, 0)::int AS volume
     FROM generate_series(0, $1::int - 1) AS g(i)
     LEFT JOIN (
       SELECT date_trunc('day', created_at)::date AS day,
              SUM(price) AS amount,
              COUNT(*) AS volume
       FROM market_trades
       GROUP BY 1
     ) t ON t.day = CURRENT_DATE - g.i
     ORDER BY 1 ASC`,
    [n]
  )
  return r.rows.map((row) => ({ day: row.day, amount: Number(row.amount) || 0, volume: Number(row.volume) || 0 }))
}

// 近 N 天每日答题数（mastery_events 按日 count，补零序列）。
export async function questionTrend(db = defaultDb, { days = 30 } = {}) {
  const n = normDays(days)
  const r = await db.query(
    `SELECT (CURRENT_DATE - g.i)::text AS day,
            COALESCE(q.answers, 0)::int AS answers
     FROM generate_series(0, $1::int - 1) AS g(i)
     LEFT JOIN (
       SELECT date_trunc('day', created_at)::date AS day, COUNT(*) AS answers
       FROM mastery_events
       GROUP BY 1
     ) q ON q.day = CURRENT_DATE - g.i
     ORDER BY 1 ASC`,
    [n]
  )
  return r.rows.map((row) => ({ day: row.day, answers: Number(row.answers) }))
}

// 看板总览：一次返回多个标量（总用户 / 今日新增 / 今日活跃 / 总成交额 / 总答题数 / 当前赛季）。
export async function overview(db = defaultDb) {
  const totalUsers = await scalar(db, 'SELECT COUNT(*)::int AS c FROM users')
  const todayNew = await scalar(db, 'SELECT COUNT(*)::int AS c FROM users WHERE created_at >= CURRENT_DATE')
  const todayActive = await scalar(db, 'SELECT COUNT(DISTINCT id)::int AS c FROM users WHERE last_login_at >= CURRENT_DATE')
  const totalTrade = await scalar(db, 'SELECT COALESCE(SUM(price), 0) AS amount FROM market_trades')
  const totalAnswers = await scalar(db, 'SELECT COUNT(*)::int AS c FROM mastery_events')
  const season = await scalar(
    db,
    `SELECT id, name, start_at AS "startAt", end_at AS "endAt", status
     FROM seasons
     WHERE status = 'active'
     ORDER BY start_at DESC
     LIMIT 1`
  )

  return {
    totalUsers: Number(totalUsers?.c) || 0,
    todayNew: Number(todayNew?.c) || 0,
    todayActive: Number(todayActive?.c) || 0,
    totalTradeAmount: Number(totalTrade?.amount) || 0,
    totalAnswers: Number(totalAnswers?.c) || 0,
    currentSeason: season
      ? { id: Number(season.id), name: season.name, status: season.status, startAt: season.startAt, endAt: season.endAt }
      : null
  }
}
