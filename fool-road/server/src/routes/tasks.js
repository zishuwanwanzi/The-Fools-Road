import { Router } from 'express'
import { authUser } from '../middleware/auth.js'
import { withTransaction } from '../db.js'
import * as task from '../services/task.js'

const router = Router()
router.use(authUser)

const uid = (req) => Number(req.user.sub)

// 任务列表 + 进度
router.get('/', async (req, res, next) => {
  try {
    const list = await task.listTasks(uid(req))
    res.json({ ok: true, data: { list } })
  } catch (e) { next(e) }
})

// 上报游戏事件（答对/通关/晋升/连击/购买），累加匹配任务进度
router.post('/event', async (req, res, next) => {
  try {
    const { event, param, count } = req.body || {}
    if (!event) return res.status(400).json({ error: '缺少 event', code: 'BAD_EVENT' })
    await task.reportEvent(uid(req), String(event), param ? String(param) : null, Math.floor(Number(count) || 1))
    res.json({ ok: true })
  } catch (e) { next(e) }
})

// 领取任务奖励
router.post('/:taskId/claim', async (req, res, next) => {
  try {
    const taskId = req.params.taskId
    const r = await withTransaction(async (client) => {
      const txn = await client.query(
        "INSERT INTO txns (type, status) VALUES ('task_reward', 'done') RETURNING id"
      )
      return task.claimTask(client, { userId: uid(req), taskId, txnId: txn.rows[0].id })
    })
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

export default router
