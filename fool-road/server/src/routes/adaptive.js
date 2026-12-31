// 自适应出题路由（挂载于 /api/adaptive，需登录）。
// 玩家端只感知「下一题难度是否合适」，服务端用 IRT 在后台估计能力并选难度。
import { Router } from 'express'
import { authUser } from '../middleware/auth.js'
import * as adaptive from '../services/adaptive.js'
import { irtProbability } from '../services/ai/irt.js'

const router = Router()
router.use(authUser)

const uid = (req) => Number(req.user.sub)

// 我的各学科能力（IRT 估计的 theta，8 门学科，缺记录为 0）
router.get('/ability', async (req, res, next) => {
  try {
    const ability = await adaptive.listAbilities(undefined, { userId: uid(req) })
    res.json({ ok: true, data: { ability } })
  } catch (e) { next(e) }
})

// 上报一题结果，更新能力并返回新 theta
router.post('/answer', async (req, res, next) => {
  try {
    const body = req.body || {}
    const subject = String(body.subject || '').trim()
    const difficulty = Number(body.difficulty)
    if (!subject) return res.status(400).json({ error: '缺少 subject', code: 'BAD_SUBJECT' })
    if (!Number.isFinite(difficulty)) return res.status(400).json({ error: '缺少 difficulty', code: 'BAD_DIFFICULTY' })
    const r = await adaptive.updateAbility(undefined, { userId: uid(req), subject, difficulty, correct: !!body.correct })
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

// 建议下一题难度（difficulties 为逗号分隔的难度列表）
router.get('/next', async (req, res, next) => {
  try {
    const subject = String(req.query.subject || '').trim()
    const difficulties = String(req.query.difficulties || '')
      .split(',')
      .map((s) => Number(s.trim()))
      .filter(Number.isFinite)
    if (!subject) return res.status(400).json({ error: '缺少 subject', code: 'BAD_SUBJECT' })
    if (!difficulties.length) return res.status(400).json({ error: '缺少 difficulties', code: 'BAD_DIFFICULTIES' })
    const difficulty = await adaptive.selectDifficulty(undefined, { userId: uid(req), subject, difficulties })
    // 同时返回该难度下的预估答对概率，供前端展示「智推难度 · 答对率约 X%」
    const theta = await adaptive.getAbility(undefined, { userId: uid(req), subject })
    const probability = Math.round(irtProbability(theta, difficulty) * 10000) / 10000
    res.json({ ok: true, data: { difficulty, probability } })
  } catch (e) { next(e) }
})

export default router
