import express from 'express'
import cors from 'cors'
import { config } from '../config.js'
import { requestLogger } from '../middleware/logger.js'
import publicRoutes from '../routes/public.js'

// community 服务：公告 / 帖子 / 回复 / 点赞 / 站内通知。
const app = express()
app.use(cors())
app.use(express.json({ limit: '2mb' }))
app.use(requestLogger())

app.get('/api/health', async (req, res) => {
  res.json({ ok: true, service: 'community' })
})

app.use('/api', publicRoutes)

app.use((req, res) => res.status(404).json({ error: 'Not Found' }))
app.use((err, req, res, next) => {
  const status = err.status || 500
  if (status >= 500) console.error(err)
  const body = { error: err.message || 'Internal Server Error' }
  if (err.code) body.code = err.code
  res.status(status).json(body)
})

app.listen(config.communityPort, () => console.log(`[community] 已启动 :${config.communityPort}`))
