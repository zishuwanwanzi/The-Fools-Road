import { Router } from 'express'
import { query, queryOne } from '../db.js'
import { authUser } from '../middleware/auth.js'

const router = Router()

// 已上线且未过期的公告
router.get('/announcements', async (req, res, next) => {
  try {
    const list = await query(
      "SELECT id, title, content, pinned, end_at AS \"endAt\", created_at AS \"createdAt\" FROM announcements WHERE status='published' AND (end_at IS NULL OR end_at > now()) ORDER BY pinned DESC, created_at DESC"
    )
    res.json({ list })
  } catch (e) { next(e) }
})

// 已发布帖子
router.get('/posts', async (req, res, next) => {
  try {
    const list = await query(
      "SELECT id, account, nickname, content, created_at AS \"createdAt\" FROM posts WHERE status='published' ORDER BY created_at DESC LIMIT 100"
    )
    res.json({ list })
  } catch (e) { next(e) }
})

// 提交帖子（需登录，进入 pending 待审核）
router.post('/posts', authUser, async (req, res, next) => {
  try {
    const { content } = req.body || {}
    if (!content || !content.trim()) return res.status(400).json({ error: '内容不能为空' })
    const user = await queryOne('SELECT account, nickname FROM users WHERE id=$1', [req.user.sub])
    if (!user) return res.status(401).json({ error: '未登录' })
    await query('INSERT INTO posts (account, nickname, content, status) VALUES ($1,$2,$3,$4)', [user.account, user.nickname || '匿名旅人', content.trim(), 'pending'])
    res.json({ ok: true })
  } catch (e) { next(e) }
})

// 已发布且未过期的对决题目
router.get('/duel', async (req, res, next) => {
  try {
    const conf = await queryOne("SELECT * FROM duel_configs WHERE status='published' AND (end_at IS NULL OR end_at > now()) ORDER BY id DESC LIMIT 1")
    if (!conf) return res.json({ questions: [] })
    const qs = await query('SELECT content FROM duel_questions WHERE config_id=$1 ORDER BY sort_order', [conf.id])
    res.json({ questions: qs.map((q) => q.content) })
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
