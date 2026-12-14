// 限流：滑动窗口计数器（单实例内存实现；多实例需换 Redis）。
// 按「IP + 路由前缀」计数，超限返回 429。
// 用法：app.use('/api/auth', rateLimit({ windowMs: 60_000, max: 30 }), authRoutes)

const buckets = new Map()

export function rateLimit({ windowMs = 60_000, max = 60, keyFn } = {}) {
  return (req, res, next) => {
    const ip = req.ip || 'unknown'
    const key = keyFn ? keyFn(req) : `${ip}:${req.baseUrl}${req.path}`
    const now = Date.now()

    const b = buckets.get(key) || { start: now, count: 0 }
    if (now - b.start >= windowMs) {
      b.start = now
      b.count = 0
    }
    b.count += 1
    buckets.set(key, b)

    if (b.count > max) {
      res.set('Retry-After', String(Math.ceil((b.start + windowMs - now) / 1000)))
      return res.status(429).json({ error: '请求过于频繁，请稍后再试', code: 'RATE_LIMITED' })
    }

    // 防止 Map 无限增长：超过 50000 个键时清理过期桶
    if (buckets.size > 50000) {
      for (const [k, v] of buckets) {
        if (now - v.start >= windowMs) buckets.delete(k)
      }
    }
    next()
  }
}
