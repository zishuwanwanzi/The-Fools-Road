import { Router } from 'express'
import { query, queryOne } from '../db.js'
import { authUser } from '../middleware/auth.js'

// 社区服务（公告 / 帖子 / 回复 / 点赞 / 通知），由 community 服务挂载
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

const BOARDS = ['综合交流', '数据结构', '算法设计', '操作系统', '组成原理', '高等数学', '线性代数', '概率论', '数理统计']
const TAGS = ['提问求助', '经验分享', '讨论', '闲聊']

// 已发布帖子（支持分区筛选，附带点赞数与回复数）
router.get('/posts', async (req, res, next) => {
  try {
    const board = req.query.board || ''
    const params = []
    let where = "p.status='published'"
    if (board && BOARDS.includes(board)) { params.push(board); where += ` AND p.board = $${params.length}` }
    const list = await query(
      `SELECT p.id, p.account, p.nickname, p.board, p.tags, p.content, p.created_at AS "createdAt",
              (SELECT count(*)::int FROM post_likes l WHERE l.post_id = p.id) AS "likes",
              (SELECT count(*)::int FROM post_replies r WHERE r.post_id = p.id AND r.status='published') AS "replies"
       FROM posts p WHERE ${where}
       ORDER BY p.created_at DESC LIMIT 100`,
      params
    )
    res.json({ list, boards: BOARDS, tags: TAGS })
  } catch (e) { next(e) }
})

// 提交帖子（需登录，进入 pending 待审核；含分区与标签）
router.post('/posts', authUser, async (req, res, next) => {
  try {
    const { content, board, tags } = req.body || {}
    if (!content || !content.trim()) return res.status(400).json({ error: '内容不能为空' })
    const b = BOARDS.includes(board) ? board : '综合交流'
    const t = Array.isArray(tags) ? tags.filter((x) => TAGS.includes(x)).slice(0, 3) : []
    const user = await queryOne('SELECT id, account, nickname FROM users WHERE id=$1', [req.user.sub])
    if (!user) return res.status(401).json({ error: '未登录' })
    await query(
      'INSERT INTO posts (user_id, account, nickname, board, tags, content, status) VALUES ($1,$2,$3,$4,$5,$6,$7)',
      [user.id, user.account, user.nickname || '匿名旅人', b, JSON.stringify(t), content.trim(), 'pending']
    )
    res.json({ ok: true })
  } catch (e) { next(e) }
})

// 帖子的已发布回复（含多级 parent）
router.get('/posts/:id/replies', async (req, res, next) => {
  try {
    const list = await query(
      `SELECT id, parent_id AS "parentId", account, nickname, content, created_at AS "createdAt"
       FROM post_replies WHERE post_id = $1 AND status = 'published'
       ORDER BY created_at ASC`,
      [req.params.id]
    )
    res.json({ list })
  } catch (e) { next(e) }
})

// 回复帖子（需登录，进入 pending 待审核）
router.post('/posts/:id/replies', authUser, async (req, res, next) => {
  try {
    const { content, parentId } = req.body || {}
    if (!content || !content.trim()) return res.status(400).json({ error: '回复不能为空' })
    const post = await queryOne('SELECT id, user_id FROM posts WHERE id=$1', [req.params.id])
    if (!post) return res.status(404).json({ error: '帖子不存在' })
    const user = await queryOne('SELECT account, nickname FROM users WHERE id=$1', [req.user.sub])
    if (!user) return res.status(401).json({ error: '未登录' })
    const pid = Number(parentId)
    await query(
      'INSERT INTO post_replies (post_id, parent_id, account, user_id, nickname, content, status) VALUES ($1,$2,$3,$4,$5,$6,$7)',
      [post.id, Number.isInteger(pid) && pid > 0 ? pid : null, user.account, req.user.sub, user.nickname || '匿名旅人', content.trim(), 'pending']
    )
    // 通知帖主
    if (Number(post.user_id) && Number(post.user_id) !== Number(req.user.sub)) {
      await query('INSERT INTO notifications (user_id, kind, post_id, content) VALUES ($1,$2,$3,$4)', [post.user_id, 'reply', post.id, content.trim().slice(0, 50)])
    }
    res.json({ ok: true })
  } catch (e) { next(e) }
})

// 点赞 / 取消点赞（切换）
router.post('/posts/:id/like', authUser, async (req, res, next) => {
  try {
    const post = await queryOne('SELECT id, user_id FROM posts WHERE id=$1', [req.params.id])
    if (!post) return res.status(404).json({ error: '帖子不存在' })
    const ins = await query(
      'INSERT INTO post_likes (post_id, user_id) VALUES ($1,$2) ON CONFLICT (post_id, user_id) DO NOTHING RETURNING post_id',
      [post.id, req.user.sub]
    )
    let liked = true
    if (ins.rowCount === 0) {
      await query('DELETE FROM post_likes WHERE post_id=$1 AND user_id=$2', [post.id, req.user.sub])
      liked = false
    } else if (Number(post.user_id) && Number(post.user_id) !== Number(req.user.sub)) {
      await query('INSERT INTO notifications (user_id, kind, post_id) VALUES ($1,$2,$3)', [post.user_id, 'like', post.id])
    }
    const count = await queryOne('SELECT count(*)::int AS c FROM post_likes WHERE post_id=$1', [post.id])
    res.json({ ok: true, liked, likes: count.c })
  } catch (e) { next(e) }
})

// 我的通知（未读 + 已读）
router.get('/notifications', authUser, async (req, res, next) => {
  try {
    const list = await query(
      `SELECT id, kind, post_id AS "postId", content, read, created_at AS "createdAt"
       FROM notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT 100`,
      [req.user.sub]
    )
    res.json({ list })
  } catch (e) { next(e) }
})

// 标记已读
router.post('/notifications/read', authUser, async (req, res, next) => {
  try {
    await query('UPDATE notifications SET read = TRUE WHERE user_id = $1', [req.user.sub])
    res.json({ ok: true })
  } catch (e) { next(e) }
})

export default router
