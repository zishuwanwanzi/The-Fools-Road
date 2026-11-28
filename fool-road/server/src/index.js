import express from 'express'
import cors from 'cors'
import { config } from './config.js'
import { pool } from './db.js'
import { runMigrations } from './migrate.js'
import authRoutes from './routes/auth.js'
import adminAuthRoutes from './routes/adminAuth.js'
import leaderboardRoutes from './routes/leaderboard.js'
import adminRoutes from './routes/admin.js'
import publicRoutes from './routes/public.js'

const app = express()
app.use(cors())
app.use(express.json())

// 健康检查
app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1')
    res.json({ ok: true, db: 'connected' })
  } catch (e) {
    res.status(500).json({ ok: false, db: 'error', error: e.message })
  }
})

app.use('/api/auth', authRoutes)
app.use('/api/admin-auth', adminAuthRoutes)
app.use('/api/leaderboard', leaderboardRoutes)
app.use('/api/admin', adminRoutes)
app.use('/api', publicRoutes)

// 统一 404
app.use((req, res) => {
  res.status(404).json({ error: 'Not Found' })
})

// 统一错误处理
app.use((err, req, res, next) => {
  console.error(err)
  res.status(500).json({ error: err.message || 'Internal Server Error' })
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
  app.listen(config.port, () => {
    console.log(`[愚者之路] API 服务已启动 http://127.0.0.1:${config.port}`)
  })
}

start()
