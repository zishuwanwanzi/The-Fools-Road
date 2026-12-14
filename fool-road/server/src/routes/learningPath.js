import { Router } from 'express'
import { authUser } from '../middleware/auth.js'
import { KNOWLEDGE_POINTS } from '../services/ai/mastery.js'
import { KNOWLEDGE_GRAPH, planPath } from '../services/learningPath.js'

const router = Router()
router.use(authUser)

const uid = (req) => Number(req.user.sub)

// 我的学习路径：需补强的学科按「前置先学 + 最薄弱优先」排序
router.get('/', async (req, res, next) => {
  try {
    const path = await planPath(undefined, { userId: uid(req) })
    res.json({ ok: true, data: { path } })
  } catch (e) { next(e) }
})

// 知识图谱：8 学科 + 依赖边，供藏书室展示
router.get('/graph', async (req, res, next) => {
  try {
    const nodes = KNOWLEDGE_POINTS.map((k) => ({ kpId: k.kpId, name: k.name, career: k.career }))
    const edges = []
    for (const [from, deps] of Object.entries(KNOWLEDGE_GRAPH)) {
      for (const { to, weight } of deps) edges.push({ from, to, weight })
    }
    res.json({ ok: true, data: { nodes, edges } })
  } catch (e) { next(e) }
})

export default router
