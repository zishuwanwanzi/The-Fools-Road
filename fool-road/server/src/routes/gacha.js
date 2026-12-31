import { Router } from 'express'
import { authUser } from '../middleware/auth.js'
import { query, withTransaction } from '../db.js'
import * as gacha from '../services/gacha.js'

const router = Router()
router.use(authUser)

const uid = (req) => Number(req.user.sub)

// 抽卡信息（保底 / 概率 / 花费）
router.get('/info', async (req, res, next) => {
  try {
    res.json({ ok: true, data: await gacha.getGachaInfo(uid(req)) })
  } catch (e) { next(e) }
})

// 抽卡历史
router.get('/history', async (req, res, next) => {
  try {
    const list = await gacha.listHistory(uid(req))
    res.json({ ok: true, data: { list } })
  } catch (e) { next(e) }
})

// 塔罗收集进度
router.get('/collection', async (req, res, next) => {
  try {
    res.json({ ok: true, data: await gacha.getCollection({ query }, uid(req)) })
  } catch (e) { next(e) }
})

// 单抽
router.post('/pull', async (req, res, next) => {
  try {
    const r = await withTransaction(async (client) => {
      const txn = await client.query("INSERT INTO txns (type, status) VALUES ('gacha_pull', 'done') RETURNING id")
      return gacha.gachaPull(client, { userId: uid(req), count: 1, txnId: txn.rows[0].id })
    })
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

// 十连
router.post('/pull10', async (req, res, next) => {
  try {
    const r = await withTransaction(async (client) => {
      const txn = await client.query("INSERT INTO txns (type, status) VALUES ('gacha_pull', 'done') RETURNING id")
      return gacha.gachaPull(client, { userId: uid(req), count: 10, txnId: txn.rows[0].id })
    })
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

export default router
