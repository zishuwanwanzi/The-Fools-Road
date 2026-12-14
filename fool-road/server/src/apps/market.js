import express from 'express'
import cors from 'cors'
import { config } from '../config.js'
import { requestLogger } from '../middleware/logger.js'
import { startJobs } from '../jobs.js'
import gulinggeRoutes from '../routes/gulingge.js'
import orderBookRoutes from '../routes/orderBook.js'

// market 服务：古灵阁经济系统（金币/商店/交易所/拍卖/晋升）+ 风控 + 定时任务。
const app = express()
app.use(cors())
app.use(express.json({ limit: '2mb' }))
app.use(requestLogger())

app.get('/api/health', async (req, res) => {
  res.json({ ok: true, service: 'market' })
})

app.use('/api/gulingge', gulinggeRoutes)
app.use('/api/market', orderBookRoutes)

app.use((req, res) => res.status(404).json({ error: 'Not Found' }))
app.use((err, req, res, next) => {
  const status = err.status || 500
  if (status >= 500) console.error(err)
  const body = { error: err.message || 'Internal Server Error' }
  if (err.code) body.code = err.code
  res.status(status).json(body)
})

app.listen(config.marketPort, () => {
  console.log(`[market] 已启动 :${config.marketPort}`)
  startJobs()
})
