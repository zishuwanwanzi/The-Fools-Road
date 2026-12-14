import express from 'express'
import cors from 'cors'
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { config } from './config.js'
import { pool } from './db.js'
import { runMigrations } from './migrate.js'
import { runSeed } from './seed.js'
import { startJobs } from './jobs.js'
import { requestLogger } from './middleware/logger.js'
import { rateLimit } from './middleware/rateLimit.js'
import authRoutes from './routes/auth.js'
import adminAuthRoutes from './routes/adminAuth.js'
import leaderboardRoutes from './routes/leaderboard.js'
import adminRoutes from './routes/admin.js'
import publicRoutes from './routes/public.js'
import contentRoutes from './routes/content.js'
import gulinggeRoutes from './routes/gulingge.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const UPLOAD_DIR = path.join(__dirname, '..', 'uploads')

const app = express()
app.use(cors())
app.use(express.json({ limit: '2mb' }))
app.use(requestLogger())

// 上传文件静态服务（头像等）
fs.mkdirSync(UPLOAD_DIR, { recursive: true })
app.use('/uploads', express.static(UPLOAD_DIR))

// 健康检查
app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1')
    res.json({ ok: true, db: 'connected' })
  } catch (e) {
    res.status(500).json({ ok: false, db: 'error', error: e.message })
  }
})

// 鉴权类接口限流：登录/注册/资料/上传，每分钟 60 次
app.use('/api/auth', rateLimit({ windowMs: 60_000, max: 60 }), authRoutes)
app.use('/api/admin-auth', rateLimit({ windowMs: 60_000, max: 30 }), adminAuthRoutes)
app.use('/api/leaderboard', leaderboardRoutes)
app.use('/api/admin', adminRoutes)
app.use('/api/gulingge', gulinggeRoutes)
app.use('/api', contentRoutes)
app.use('/api', publicRoutes)

// 统一 404
app.use((req, res) => {
  res.status(404).json({ error: 'Not Found' })
})

// 统一错误处理：尊重业务错误的 status / code，未知错误一律 500 且不泄漏堆栈
app.use((err, req, res, next) => {
  const status = err.status || 500
  if (status >= 500) console.error(err)
  const body = { error: err.message || 'Internal Server Error' }
  if (err.code) body.code = err.code
  res.status(status).json(body)
})

// 启动前先执行幂等迁移（补齐 first_score 等字段）；迁移失败不阻断启动，
// 但会在日志里留下明确报错，便于排查（此时部分接口仍可能因缺字段报错）
async function start() {
  try {
    await runMigrations()
    console.log('[愚者之路] 数据库迁移完成')
  } catch (e) {
    console.error('[愚者之路] 数据库迁移失败：', e && e.message)
  }
  try {
    const s = await runSeed()
    console.log(`[愚者之路] 物品种子完成：${s.items} 件物品，${s.shop} 件上架`)
  } catch (e) {
    console.error('[愚者之路] 物品种子失败：', e && e.message)
  }
  app.listen(config.port, () => {
    console.log(`[愚者之路] API 服务已启动 http://127.0.0.1:${config.port}`)
    startJobs()
  })
}

start()
