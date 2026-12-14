import { query } from '../db.js'

// 请求日志：记录每个 /api 请求的方法、路径、状态码、耗时与来源 IP。
// 仅内存计数，不阻塞；生产可接日志平台。
let seq = 0

export function requestLogger() {
  return (req, res, next) => {
    const start = process.hrtime.bigint()
    res.on('finish', () => {
      const ms = Number(process.hrtime.bigint() - start) / 1e6
      recordStat(req, res.statusCode, ms)
      const line = `[req #${++seq}] ${req.method} ${req.originalUrl} -> ${res.statusCode} ${ms.toFixed(1)}ms ip=${req.ip}`
      if (res.statusCode >= 500) console.error(line)
      else if (res.statusCode >= 400) console.warn(line)
      else console.log(line)
    })
    next()
  }
}

// 结构化请求统计：按路径聚合调用次数与平均耗时，供 /api/admin/stats 查看
const stats = new Map()

export function recordStat(req, status, ms) {
  const key = `${req.method} ${req.path}`
  const s = stats.get(key) || { count: 0, totalMs: 0, errors: 0 }
  s.count += 1
  s.totalMs += ms
  if (status >= 400) s.errors += 1
  stats.set(key, s)
}

export function getRequestStats() {
  return [...stats.entries()].map(([path, s]) => ({
    path,
    count: s.count,
    avgMs: Math.round(s.totalMs / s.count),
    errors: s.errors
  })).sort((a, b) => b.count - a.count)
}

// 用于 /api/admin/stats 的聚合查询（数据库侧总量）
export async function dbTotals() {
  const users = await query('SELECT count(*)::int AS c FROM users')
  const posts = await query('SELECT count(*)::int AS c FROM posts')
  const trades = await query('SELECT count(*)::int AS c FROM market_trades')
  return { users: users[0].c, posts: posts[0].c, trades: trades[0].c }
}
