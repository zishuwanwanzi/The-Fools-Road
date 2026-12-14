import { Router } from 'express'
import { query, queryOne } from '../db.js'
import { authUser } from '../middleware/auth.js'
import * as duel from '../services/duel.js'

// 内容服务（对决 / 题库覆盖 / 数值配置），由 core 服务挂载
const router = Router()

// 当前期对决：下发给玩家的题目不含答案与解析
router.get('/duel', async (req, res, next) => {
  try {
    const conf = await duel.getActiveConfig()
    if (!conf) return res.json({ configId: null, endAt: null, questions: [] })
    const questions = await duel.getPublicQuestions(conf.id)
    res.json({
      configId: Number(conf.id),
      endAt: conf.endAt ? new Date(conf.endAt).getTime() : null,
      questions
    })
  } catch (e) { next(e) }
})

// 提交作答：服务端判分后入库（成绩不可由前端指定）
router.post('/duel/submit', authUser, async (req, res, next) => {
  try {
    const { configId, answers, elapsedMs } = req.body || {}
    const cid = Number(configId)
    if (!Number.isInteger(cid) || cid <= 0) return res.status(400).json({ error: '缺少对决期次', code: 'BAD_CONFIG' })
    if (!Array.isArray(answers) || !answers.length) return res.status(400).json({ error: '没有作答内容', code: 'BAD_ANSWERS' })
    const row = await duel.submitResult({ userId: Number(req.user.sub), configId: cid, answers, elapsedMs })
    const mine = await duel.getMyDuelRank(cid, Number(req.user.sub))
    res.json({ ok: true, result: row, myRank: mine ? Number(mine.rank) : null })
  } catch (e) { next(e) }
})

// 题库覆盖：玩家端读取（管理员改题后即时生效）
router.get('/quiz/overrides', async (req, res, next) => {
  try {
    const rows = await query('SELECT chapter_id AS "chapterId", quiz_key AS "quizKey", mode, payload FROM quiz_overrides')
    const ov = {}
    for (const r of rows) {
      ov[r.chapterId] = ov[r.chapterId] || {}
      ov[r.chapterId][r.quizKey] = ov[r.chapterId][r.quizKey] || {}
      ov[r.chapterId][r.quizKey][r.mode || ''] = r.payload
    }
    res.json({ overrides: ov })
  } catch (e) { next(e) }
})

// 数值配置（公开）
router.get('/tuning', async (req, res, next) => {
  try {
    const row = await queryOne("SELECT value FROM admin_config WHERE key='tuning'")
    res.json(row ? row.value : {})
  } catch (e) { next(e) }
})

export default router
