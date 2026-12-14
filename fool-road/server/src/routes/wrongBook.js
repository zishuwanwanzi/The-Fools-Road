import { Router } from 'express'
import { authUser } from '../middleware/auth.js'
import * as wrongBook from '../services/wrongBook.js'

const router = Router()
router.use(authUser)

const uid = (req) => Number(req.user.sub)

// 服务层默认使用全局 query（见 services/wrongBook.js 的 defaultDb），
// 这里显式传 undefined 走默认实现；测试时再注入 mock-client。
const DEFAULT_DB = undefined

// 我的错题本（支持 ?subject= 学科筛选）
router.get('/', async (req, res, next) => {
  try {
    const subject = String((req.query || {}).subject || '').trim() || null
    const cards = await wrongBook.list(DEFAULT_DB, { userId: uid(req), subject })
    res.json({ ok: true, data: { cards } })
  } catch (e) { next(e) }
})

// 到期需复习的错题
router.get('/due', async (req, res, next) => {
  try {
    const cards = await wrongBook.dueCards(DEFAULT_DB, { userId: uid(req) })
    res.json({ ok: true, data: { cards } })
  } catch (e) { next(e) }
})

// 记录一次错题（带完整题目，供重做时本地判分）
router.post('/record', async (req, res, next) => {
  try {
    const { chapterId, quizKey, mode, subject, question, options, answer, explain, type } = req.body || {}
    if (!chapterId || !quizKey) return res.status(400).json({ error: '缺少 chapterId 或 quizKey', code: 'BAD_WRONG_BOOK' })
    const card = await wrongBook.recordWrong(DEFAULT_DB, {
      userId: uid(req),
      chapterId: String(chapterId),
      quizKey: String(quizKey),
      mode: mode != null ? String(mode) : null,
      subject: subject != null ? String(subject) : null,
      question: question != null ? String(question) : null,
      options: Array.isArray(options) ? options : [],
      answer: answer != null ? answer : null,
      explain: explain != null ? String(explain) : '',
      type: type != null ? String(type) : 'choice'
    })
    res.json({ ok: true, data: { card } })
  } catch (e) { next(e) }
})

// 复习一次错题
router.post('/review', async (req, res, next) => {
  try {
    const { chapterId, quizKey, mode, correct } = req.body || {}
    if (!chapterId || !quizKey) return res.status(400).json({ error: '缺少 chapterId 或 quizKey', code: 'BAD_WRONG_BOOK' })
    const card = await wrongBook.review(DEFAULT_DB, {
      userId: uid(req),
      chapterId: String(chapterId),
      quizKey: String(quizKey),
      mode: mode != null ? String(mode) : null,
      correct: !!correct
    })
    res.json({ ok: true, data: { card } })
  } catch (e) { next(e) }
})

// 手动标记掌握
router.post('/mastered', async (req, res, next) => {
  try {
    const { chapterId, quizKey, mode } = req.body || {}
    if (!chapterId || !quizKey) return res.status(400).json({ error: '缺少 chapterId 或 quizKey', code: 'BAD_WRONG_BOOK' })
    const card = await wrongBook.markMastered(DEFAULT_DB, {
      userId: uid(req),
      chapterId: String(chapterId),
      quizKey: String(quizKey),
      mode: mode != null ? String(mode) : null
    })
    res.json({ ok: true, data: { card } })
  } catch (e) { next(e) }
})

export default router
