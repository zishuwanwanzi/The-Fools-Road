import { Router } from 'express'
import { authUser } from '../middleware/auth.js'
import { withTransaction } from '../db.js'
import * as tower from '../services/tower.js'

const router = Router()
router.use(authUser)

const uid = (req) => Number(req.user.sub)

const DEFAULT_DB = undefined

// 我的爬塔进度：最高已通关层 + 累计通关次数
router.get('/progress', async (req, res, next) => {
  try {
    const data = await tower.getProgress(DEFAULT_DB, uid(req))
    res.json({ ok: true, data })
  } catch (e) { next(e) }
})

// 上报一次通关：body { floor }（正整数）。
// 首次通关该层发金币，返回 rewardCoins（重刷为 0）与最新余额。
router.post('/clear', async (req, res, next) => {
  try {
    const floor = tower.ensureFloorValid((req.body || {}).floor)
    const data = await withTransaction(async (client) => {
      const txn = await client.query(
        "INSERT INTO txns (type, status) VALUES ('tower_clear', 'done') RETURNING id"
      )
      return tower.reportClear(client, { userId: uid(req), floor, txnId: txn.rows[0].id })
    })
    res.json({ ok: true, data })
  } catch (e) { next(e) }
})

export default router
