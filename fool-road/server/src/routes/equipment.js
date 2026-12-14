import { Router } from 'express'
import { authUser } from '../middleware/auth.js'
import { withTransaction } from '../db.js'
import * as equipment from '../services/equipment.js'

const router = Router()
router.use(authUser)

const uid = (req) => Number(req.user.sub)

// 装备列表
router.get('/', async (req, res, next) => {
  try {
    const list = await equipment.listArtifacts(uid(req))
    res.json({ ok: true, data: { list } })
  } catch (e) { next(e) }
})

// 获得封印物（幂等：每种最多一件）
router.post('/obtain', async (req, res, next) => {
  try {
    const artifactId = String((req.body || {}).artifactId || '')
    if (!artifactId) return res.status(400).json({ error: '缺少 artifactId', code: 'BAD_ARTIFACT' })
    const r = await withTransaction((client) => equipment.obtainArtifact(client, { userId: uid(req), artifactId }))
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

// 强化（消耗金币）
router.post('/:id/enhance', async (req, res, next) => {
  try {
    const instanceId = Number(req.params.id)
    if (!Number.isFinite(instanceId) || instanceId <= 0) return res.status(400).json({ error: '装备编号无效', code: 'BAD_ARTIFACT' })
    const r = await withTransaction(async (client) => {
      const txn = await client.query("INSERT INTO txns (type, status) VALUES ('artifact_enhance', 'done') RETURNING id")
      return equipment.enhance(client, { userId: uid(req), instanceId, txnId: txn.rows[0].id })
    })
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

// 装备/卸下
router.post('/:id/equip', async (req, res, next) => {
  try {
    const instanceId = Number(req.params.id)
    const equipped = !!(req.body || {}).equipped
    const r = await withTransaction((client) => equipment.setEquipped(client, { userId: uid(req), instanceId, equipped }))
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

export default router
