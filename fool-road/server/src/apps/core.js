import express from 'express'
import cors from 'cors'
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { config } from '../config.js'
import { runMigrations } from '../migrate.js'
import { runSeed } from '../seed.js'
import { requestLogger } from '../middleware/logger.js'
import { rateLimit } from '../middleware/rateLimit.js'
import authRoutes from '../routes/auth.js'
import adminAuthRoutes from '../routes/adminAuth.js'
import leaderboardRoutes from '../routes/leaderboard.js'
import adminRoutes from '../routes/admin.js'
import contentRoutes from '../routes/content.js'
import taskRoutes from '../routes/tasks.js'
import equipmentRoutes from '../routes/equipment.js'
import gachaRoutes from '../routes/gacha.js'
import friendRoutes from '../routes/friend.js'
import teamRoutes from '../routes/team.js'
import adminSocialRoutes from '../routes/adminSocial.js'
import aiRoutes from '../routes/ai.js'
import wrongBookRoutes from '../routes/wrongBook.js'
import achievementRoutes from '../routes/achievement.js'
import duelRatingRoutes from '../routes/duelRating.js'
import adaptiveRoutes from '../routes/adaptive.js'
import recommendRoutes from '../routes/recommend.js'
import anomalyRoutes from '../routes/anomaly.js'
import learningPathRoutes from '../routes/learningPath.js'
import tickerRoutes from '../routes/ticker.js'
import portfolioRoutes from '../routes/portfolio.js'
import reviewRoutes from '../routes/review.js'
import shopCartRoutes from '../routes/shopCart.js'
import shopCatalogRoutes from '../routes/shopCatalog.js'
import shopExtRoutes from '../routes/shopExt.js'
import watchlistRoutes from '../routes/watchlist.js'
import guildRoutes from '../routes/guild.js'
import duelLiveRoutes from '../routes/duelLive.js'
import { seasonRouter, seasonAdminRouter } from '../routes/season.js'
import uploadRoutes from '../routes/upload.js'
import analyticsRoutes from '../routes/analytics.js'
import riskOrderRoutes from '../routes/riskOrder.js'
import towerRoutes from '../routes/tower.js'

// core 服务：账号/存档/排行榜/对决/题库/管理后台，并负责数据库迁移与种子。
const app = express()
app.use(cors())
app.use(express.json({ limit: '4mb' }))
app.use(requestLogger())

app.get('/api/health', async (req, res) => {
  res.json({ ok: true, service: 'core' })
})

// 上传文件静态服务（头像等）：旧单体曾在 3000 直接提供 /uploads，
// 微服务化后由 core 承接（网关对非市场/社区路径默认转发到 core）。
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads')
fs.mkdirSync(UPLOAD_DIR, { recursive: true })
app.use('/uploads', express.static(UPLOAD_DIR))

app.use('/api/auth', rateLimit({ windowMs: 60_000, max: 60 }), authRoutes)
app.use('/api/admin-auth', rateLimit({ windowMs: 60_000, max: 30 }), adminAuthRoutes)
app.use('/api/leaderboard', leaderboardRoutes)
app.use('/api/admin/social', adminSocialRoutes)
app.use('/api/admin/season', seasonAdminRouter)
app.use('/api/admin/analytics', analyticsRoutes)
app.use('/api/admin/risk', anomalyRoutes)
app.use('/api/admin', adminRoutes)
app.use('/api/tasks', taskRoutes)
app.use('/api/equipment', equipmentRoutes)
app.use('/api/gacha', gachaRoutes)
app.use('/api/friend', friendRoutes)
app.use('/api/team', teamRoutes)
app.use('/api/ai', aiRoutes)
app.use('/api/wrong-book', wrongBookRoutes)
app.use('/api/achievement', achievementRoutes)
app.use('/api/duel', duelRatingRoutes)
app.use('/api/duel-live', duelLiveRoutes)
app.use('/api/adaptive', adaptiveRoutes)
app.use('/api/recommend', recommendRoutes)
app.use('/api/learning-path', learningPathRoutes)
app.use('/api/ticker', tickerRoutes)
app.use('/api/portfolio', portfolioRoutes)
app.use('/api/review', reviewRoutes)
app.use('/api', shopCartRoutes)
app.use('/api/shop', shopCatalogRoutes)
app.use('/api/shop-ext', shopExtRoutes)
app.use('/api/watchlist', watchlistRoutes)
app.use('/api/guild', guildRoutes)
app.use('/api/season', seasonRouter)
app.use('/api/upload', uploadRoutes)
app.use('/api/risk-order', riskOrderRoutes)
app.use('/api/tower', towerRoutes)
app.use('/api', contentRoutes)

app.use((req, res) => res.status(404).json({ error: 'Not Found' }))
app.use((err, req, res, next) => {
  const status = err.status || 500
  if (status >= 500) console.error(err)
  const body = { error: err.message || 'Internal Server Error' }
  if (err.code) body.code = err.code
  res.status(status).json(body)
})

async function start() {
  try {
    await runMigrations()
    console.log('[core] 数据库迁移完成')
  } catch (e) { console.error('[core] 迁移失败：', e && e.message) }
  try {
    const s = await runSeed()
    console.log(`[core] 物品种子完成：${s.items} 件物品，${s.shop} 件上架`)
  } catch (e) { console.error('[core] 种子失败：', e && e.message) }
  app.listen(config.corePort, () => console.log(`[core] 已启动 :${config.corePort}`))
}

start()
