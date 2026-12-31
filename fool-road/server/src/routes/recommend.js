import { Router } from 'express'
import { authUser } from '../middleware/auth.js'
import * as recommend from '../services/recommend.js'
import { similarQuestions } from '../services/similar.js'

const router = Router()
router.use(authUser)

const uid = (req) => Number(req.user.sub)

// 服务层默认使用全局 query（见 services/recommend.js 的 defaultDb），
// 这里显式传 undefined 走默认实现；测试时再注入 mock-client。
const DEFAULT_DB = undefined

// 我最薄弱的学科（含未接触的待学习学科，排最前）
router.get('/weak', async (req, res, next) => {
  try {
    const limit = Number((req.query || {}).limit) > 0 ? Number((req.query || {}).limit) : 3
    const list = await recommend.recommendWeakSubjects(DEFAULT_DB, { userId: uid(req), limit })
    res.json({ ok: true, data: { list } })
  } catch (e) { next(e) }
})

// 推荐某学科下该练的题（?subject= 学科中文名）
router.get('/questions', async (req, res, next) => {
  try {
    const subject = String((req.query || {}).subject || '').trim()
    if (!subject) return res.status(400).json({ error: '缺少 subject 参数', code: 'BAD_SUBJECT' })
    const limit = Number((req.query || {}).limit) > 0 ? Number((req.query || {}).limit) : 10
    const list = await recommend.recommendPracticeQuestions(DEFAULT_DB, { userId: uid(req), subject, limit })
    res.json({ ok: true, data: { list } })
  } catch (e) { next(e) }
})

// 上报一次答题（供推荐系统学习玩家作答，body: { chapterId, quizKey, mode, subject, correct }）
router.post('/answer', async (req, res, next) => {
  try {
    const { chapterId, quizKey, mode, subject, correct } = req.body || {}
    if (!chapterId || !quizKey) return res.status(400).json({ error: '缺少 chapterId 或 quizKey', code: 'BAD_ATTEMPT' })
    await recommend.recordAttempt(DEFAULT_DB, {
      userId: uid(req),
      chapterId: String(chapterId),
      quizKey: String(quizKey),
      mode: mode != null ? String(mode) : null,
      subject: subject != null ? String(subject) : null,
      correct: !!correct
    })
    res.json({ ok: true })
  } catch (e) { next(e) }
})

// 相似题推荐（TF-IDF + 余弦相似度）：从玩家错题本中找与指定错题最相似的其它题
router.get('/similar', async (req, res, next) => {
  try {
    const q = req.query || {}
    const chapterId = String(q.chapterId || '').trim()
    const quizKey = String(q.quizKey || '').trim()
    const mode = String(q.mode || '').trim()
    if (!chapterId || !quizKey || !mode) {
      return res.status(400).json({ error: '缺少 chapterId / quizKey / mode', code: 'BAD_QUERY' })
    }
    const limit = Number(q.limit) > 0 ? Number(q.limit) : 5
    const list = await similarQuestions(DEFAULT_DB, { userId: uid(req), chapterId, quizKey, mode, limit })
    res.json({ ok: true, data: { list } })
  } catch (e) { next(e) }
})

export default router
