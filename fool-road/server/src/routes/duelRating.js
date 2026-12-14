import { Router } from 'express'
import { query, withTransaction } from '../db.js'
import { authUser } from '../middleware/auth.js'
import * as duelRating from '../services/duelRating.js'

// 巅峰对决 Elo 匹配与排名。挂载于 /api/duel，全部子路由需登录。
const router = Router()
router.use(authUser)

const uid = (req) => Number(req.user.sub)

// 服务层 db 可注入；读取走全局连接池 query，结算走事务 client
const db = { query }

// 我的 Elo 分
router.get('/rating', async (req, res, next) => {
  try {
    const rating = await duelRating.getRating(db, uid(req))
    res.json({ ok: true, data: { rating } })
  } catch (e) { next(e) }
})

// 匹配：返回与我水平最接近的候选对手列表（分差升序）
router.get('/match', async (req, res, next) => {
  try {
    const limit = Math.max(1, Math.min(100, Math.floor(Number(req.query.limit) || 10)))
    const opponents = await duelRating.findOpponents(db, { userId: uid(req), limit })
    res.json({ ok: true, data: { opponents } })
  } catch (e) { next(e) }
})

// 上报结果：胜者/败者/是否平局，事务内更新双方评分
router.post('/report', async (req, res, next) => {
  try {
    const { winnerId, loserId, draw } = req.body || {}
    const result = await withTransaction((client) =>
      duelRating.reportResult(client, { winnerId, loserId, draw: !!draw })
    )
    res.json({ ok: true, data: result })
  } catch (e) { next(e) }
})

export default router
