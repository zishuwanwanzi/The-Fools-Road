import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { query, queryOne } from '../db.js'
import { authAdmin } from '../middleware/auth.js'

const router = Router()
router.use(authAdmin)

const PWD_RE = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d!@#$%^&*]{6,}$/

async function audit(admin, action, detail) {
  try {
    await query(
      'INSERT INTO audit_logs (admin_id, action, detail) VALUES ($1, $2, $3)',
      [admin.account, action, detail || {}]
    )
  } catch (e) { /* 审计失败不阻断主流程 */ }
}

// 前端传毫秒时间戳或 ISO 字符串，统一转 Date
function toTs(v) {
  if (!v) return null
  const n = Number(v)
  return Number.isNaN(n) ? new Date(v) : new Date(n)
}

// ---------- 公告 ----------
router.get('/announcements', async (req, res, next) => {
  try {
    const list = await query(
      'SELECT id, title, content, status, pinned, end_at AS "endAt", created_at AS "createdAt", updated_at AS "updatedAt" FROM announcements ORDER BY pinned DESC, created_at DESC'
    )
    res.json({ list })
  } catch (e) { next(e) }
})

router.post('/announcements', async (req, res, next) => {
  try {
    const { id, title, content, status, pinned, endAt } = req.body || {}
    if (!title || !title.trim()) return res.status(400).json({ error: '标题不能为空' })
    const t = title.trim(), s = status || 'draft', p = !!pinned, e = toTs(endAt)
    if (id) {
      const r = await queryOne('UPDATE announcements SET title=$1, content=$2, status=$3, pinned=$4, end_at=$5, updated_at=now() WHERE id=$6 RETURNING id', [t, content || '', s, p, e, id])
      if (!r) return res.status(404).json({ error: '公告不存在' })
    } else {
      await query('INSERT INTO announcements (title, content, status, pinned, end_at) VALUES ($1,$2,$3,$4,$5)', [t, content || '', s, p, e])
    }
    await audit(req.admin, '公告', { id, title: t, status: s })
    res.json({ ok: true })
  } catch (e) { next(e) }
})

router.delete('/announcements/:id', async (req, res, next) => {
  try {
    await query('DELETE FROM announcements WHERE id=$1', [req.params.id])
    await audit(req.admin, '公告', { id: req.params.id, action: 'delete' })
    res.json({ ok: true })
  } catch (e) { next(e) }
})

// ---------- 社区帖子审核 ----------
router.get('/posts', async (req, res, next) => {
  try {
    const list = await query(
      'SELECT id, account, nickname, content, status, review_remark AS "reviewRemark", reviewed_at AS "reviewedAt", created_at AS "createdAt" FROM posts ORDER BY created_at DESC LIMIT 200'
    )
    res.json({ list })
  } catch (e) { next(e) }
})

router.post('/posts/:id/review', async (req, res, next) => {
  try {
    const { status, remark } = req.body || {}
    if (!['published', 'rejected', 'deleted'].includes(status)) return res.status(400).json({ error: '无效状态' })
    await query('UPDATE posts SET status=$1, review_remark=$2, reviewed_at=now() WHERE id=$3', [status, remark || null, req.params.id])
    await audit(req.admin, '社区审核', { id: req.params.id, status })
    res.json({ ok: true })
  } catch (e) { next(e) }
})

// ---------- 巅峰对决命题 ----------
router.get('/duel', async (req, res, next) => {
  try {
    const conf = await queryOne('SELECT * FROM duel_configs ORDER BY id DESC LIMIT 1')
    if (!conf) return res.json({ status: 'draft', endAt: null, questions: [] })
    const qs = await query('SELECT content FROM duel_questions WHERE config_id=$1 ORDER BY sort_order', [conf.id])
    res.json({ status: conf.status, endAt: conf.end_at ? conf.end_at.getTime() : null, questions: qs.map((q) => q.content) })
  } catch (e) { next(e) }
})

router.put('/duel', async (req, res, next) => {
  try {
    const cfg = req.body || {}
    const status = cfg.status || 'draft'
    const endAt = toTs(cfg.endAt)
    const questions = Array.isArray(cfg.questions) ? cfg.questions : []
    let conf = await queryOne('SELECT id FROM duel_configs ORDER BY id DESC LIMIT 1')
    if (conf) {
      await query('UPDATE duel_configs SET status=$1, end_at=$2, updated_at=now() WHERE id=$3', [status, endAt, conf.id])
    } else {
      conf = await queryOne('INSERT INTO duel_configs (status, end_at) VALUES ($1,$2) RETURNING id', [status, endAt])
    }
    await query('DELETE FROM duel_questions WHERE config_id=$1', [conf.id])
    for (let i = 0; i < questions.length; i++) {
      await query('INSERT INTO duel_questions (config_id, sort_order, content) VALUES ($1,$2,$3)', [conf.id, i, questions[i]])
    }
    await audit(req.admin, '巅峰对决', { status, count: questions.length })
    res.json({ ok: true })
  } catch (e) { next(e) }
})

// ---------- 数值配置 ----------
router.get('/tuning', async (req, res, next) => {
  try {
    const row = await queryOne("SELECT value FROM admin_config WHERE key='tuning'")
    res.json(row ? row.value : {})
  } catch (e) { next(e) }
})

router.put('/tuning', async (req, res, next) => {
  try {
    const value = req.body || {}
    await query("INSERT INTO admin_config (key, value, updated_at) VALUES ('tuning', $1, now()) ON CONFLICT (key) DO UPDATE SET value=$1, updated_at=now()", [value])
    await audit(req.admin, '数值配置', value)
    res.json({ ok: true, value })
  } catch (e) { next(e) }
})

// ---------- 用户封禁 ----------
router.get('/bans', async (req, res, next) => {
  try {
    const bans = await query('SELECT account, ban_reason AS reason, updated_at AS "updatedAt" FROM users WHERE banned = TRUE ORDER BY updated_at DESC')
    res.json({ bans })
  } catch (e) { next(e) }
})

router.post('/bans', async (req, res, next) => {
  try {
    const { account, reason } = req.body || {}
    if (!account) return res.status(400).json({ error: '账号不能为空' })
    const r = await queryOne('UPDATE users SET banned=TRUE, ban_reason=$1, updated_at=now() WHERE account=$2 RETURNING id', [reason || '违规', account])
    if (!r) return res.status(404).json({ error: '账号不存在' })
    await audit(req.admin, '用户封禁', { account, reason: reason || '违规' })
    res.json({ ok: true })
  } catch (e) { next(e) }
})

router.delete('/bans/:account', async (req, res, next) => {
  try {
    await query('UPDATE users SET banned=FALSE, ban_reason=NULL, updated_at=now() WHERE account=$1', [req.params.account])
    await audit(req.admin, '用户解封', { account: req.params.account })
    res.json({ ok: true })
  } catch (e) { next(e) }
})

// ---------- 题库覆盖 ----------
router.get('/overrides', async (req, res, next) => {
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

router.put('/overrides', async (req, res, next) => {
  try {
    const { chapterId, quizKey, mode, quiz } = req.body || {}
    if (!chapterId || !quizKey) return res.status(400).json({ error: '缺少 chapterId / quizKey' })
    const m = mode || ''
    await query(
      'INSERT INTO quiz_overrides (chapter_id, quiz_key, mode, payload, updated_at) VALUES ($1,$2,$3,$4,now()) ON CONFLICT (chapter_id, quiz_key, mode) DO UPDATE SET payload=$4, updated_at=now()',
      [chapterId, quizKey, m, quiz]
    )
    await audit(req.admin, '题库管理', { chapterId, quizKey, mode: m })
    res.json({ ok: true })
  } catch (e) { next(e) }
})

router.delete('/overrides/:chapterId/:quizKey/:mode', async (req, res, next) => {
  try {
    await query('DELETE FROM quiz_overrides WHERE chapter_id=$1 AND quiz_key=$2 AND mode=$3', [req.params.chapterId, req.params.quizKey, req.params.mode || ''])
    await audit(req.admin, '题库管理', { chapterId: req.params.chapterId, quizKey: req.params.quizKey, action: 'restore' })
    res.json({ ok: true })
  } catch (e) { next(e) }
})

// ---------- 正确率统计 ----------
router.get('/question-stats', async (req, res, next) => {
  try {
    const list = await query(
      'SELECT chapter_id AS "chapterId", quiz_key AS "quizKey", mode, subject, question, attempts, correct FROM question_stats ORDER BY chapter_id, quiz_key'
    )
    res.json({ list })
  } catch (e) { next(e) }
})

// ---------- 注册用户列表 / 重置密码 ----------
router.get('/accounts', async (req, res, next) => {
  try {
    const list = await query(
      `SELECT id, account, nickname,
              modern_identity AS "modernIdentity",
              tarot_identity AS "tarotIdentity",
              profession, mode, difficulty, sequence,
              score, first_score AS "firstScore",
              banned, ban_reason AS "banReason",
              last_login_at AS "lastLoginAt",
              created_at AS "createdAt"
       FROM users ORDER BY created_at DESC LIMIT 500`
    )
    res.json({ list })
  } catch (e) { next(e) }
})

router.post('/reset-password', async (req, res, next) => {
  try {
    const { account, password } = req.body || {}
    if (!password || !PWD_RE.test(password)) return res.status(400).json({ error: '密码需 6 位以上，且同时包含字母与数字' })
    const hash = await bcrypt.hash(password, 10)
    const r = await queryOne('UPDATE users SET password_hash=$1, updated_at=now() WHERE account=$2 RETURNING id', [hash, account])
    if (!r) return res.status(404).json({ error: '账号不存在' })
    await audit(req.admin, '重置密码', { account })
    res.json({ ok: true })
  } catch (e) { next(e) }
})

// ---------- 审计日志 ----------
router.get('/audit', async (req, res, next) => {
  try {
    const list = await query('SELECT id, admin_id AS "adminId", action, detail, created_at AS "createdAt" FROM audit_logs ORDER BY created_at DESC LIMIT 500')
    res.json({ list })
  } catch (e) { next(e) }
})

export default router
