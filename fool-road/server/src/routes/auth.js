import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { query, queryOne } from '../db.js'
import { signUser, authUser } from '../middleware/auth.js'

const router = Router()

const ACCOUNT_RE = /^[A-Za-z0-9_@.\u4e00-\u9fa5-]{6,20}$/
const PWD_RE = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d!@#$%^&*]{6,}$/

function publicUser(u) {
  return {
    id: u.id,
    account: u.account,
    nickname: u.nickname,
    modernIdentity: u.modern_identity,
    tarotIdentity: u.tarot_identity,
    profession: u.profession,
    mode: u.mode,
    difficulty: u.difficulty,
    sequence: u.sequence,
    score: u.score,
    firstScore: u.first_score
  }
}

// 登录失败锁定（单进程内存，单实例够用；多实例需换成 Redis/表）
const failMap = new Map()

function checkLock(account) {
  const f = failMap.get(account)
  if (f && Date.now() < f.lockUntil) {
    return Math.ceil((f.lockUntil - Date.now()) / 60000)
  }
  return 0
}

// 注册
router.post('/register', async (req, res, next) => {
  try {
    const { account, password } = req.body || {}
    if (!account || !ACCOUNT_RE.test(account)) return res.status(400).json({ error: '账号格式不正确（6-20 位）' })
    if (!password || !PWD_RE.test(password)) return res.status(400).json({ error: '密码需 6 位以上，且同时包含字母与数字' })
    const exists = await queryOne('SELECT id FROM users WHERE account = $1', [account])
    if (exists) return res.status(409).json({ error: '该账号已被注册，请直接登录' })

    const hash = await bcrypt.hash(password, 10)
    const row = await queryOne(
      'INSERT INTO users (account, password_hash) VALUES ($1, $2) RETURNING *',
      [account, hash]
    )
    res.json({ token: signUser(row), user: publicUser(row) })
  } catch (e) { next(e) }
})

// 登录
router.post('/login', async (req, res, next) => {
  try {
    const { account, password } = req.body || {}
    if (!account || !password) return res.status(400).json({ error: '请输入账号和密码' })

    const left = checkLock(account)
    if (left > 0) return res.status(429).json({ error: `连续失败次数过多，账号已锁定，请 ${left} 分钟后重试` })

    const user = await queryOne('SELECT * FROM users WHERE account = $1', [account])
    const ok = user && (await bcrypt.compare(password, user.password_hash))
    if (!ok) {
      const count = ((failMap.get(account) || {}).count || 0) + 1
      if (count >= 5) {
        failMap.set(account, { count: 0, lockUntil: Date.now() + 15 * 60 * 1000 })
        return res.status(429).json({ error: '连续失败 5 次，账号已锁定 15 分钟' })
      }
      failMap.set(account, { count, lockUntil: 0 })
      return res.status(401).json({ error: `账号或密码错误，还可尝试 ${5 - count} 次` })
    }

    failMap.delete(account)
    if (user.banned) return res.status(403).json({ error: '该账号已被封禁' + (user.ban_reason ? '：' + user.ban_reason : '') })
    await query('UPDATE users SET last_login_at = now() WHERE id = $1', [user.id])
    res.json({ token: signUser(user), user: publicUser(user) })
  } catch (e) { next(e) }
})

// 当前用户资料
router.get('/me', authUser, async (req, res, next) => {
  try {
    const user = await queryOne('SELECT * FROM users WHERE id = $1', [req.user.sub])
    if (!user) return res.status(401).json({ error: '账号不存在' })
    res.json({ user: publicUser(user) })
  } catch (e) { next(e) }
})

// 更新资料（创建角色 / 推进进度时调用）
router.put('/profile', authUser, async (req, res, next) => {
  try {
    const allowed = ['nickname', 'modernIdentity', 'tarotIdentity', 'profession', 'mode', 'difficulty', 'sequence']
    const b = req.body || {}
    const fields = []
    const values = []
    let i = 1
    for (const k of allowed) {
      const col = {
        nickname: 'nickname', modernIdentity: 'modern_identity', tarotIdentity: 'tarot_identity',
        profession: 'profession', mode: 'mode', difficulty: 'difficulty', sequence: 'sequence'
      }[k]
      if (b[k] !== undefined) { fields.push(`${col} = $${i++}`); values.push(b[k]) }
    }
    // 积分只增不减（服务端取较大值），达分时间在真正增长时才刷新
    if (b.score !== undefined) {
      const s = Math.max(0, Math.floor(Number(b.score) || 0))
      fields.push(`score = GREATEST(score, $${i})`); values.push(s); i++
      fields.push(`score_updated_at = CASE WHEN $${i} > score THEN now() ELSE score_updated_at END`); values.push(s); i++
    }
    // 第一次作答总分：同样只增不减
    if (b.firstScore !== undefined) {
      const s = Math.max(0, Math.floor(Number(b.firstScore) || 0))
      fields.push(`first_score = GREATEST(first_score, $${i})`); values.push(s); i++
    }
    if (!fields.length) return res.status(400).json({ error: '无更新内容' })
    fields.push('updated_at = now()')
    values.push(req.user.sub)
    const row = await queryOne(
      `UPDATE users SET ${fields.join(', ')} WHERE id = $${i} RETURNING *`,
      values
    )
    if (!row) return res.status(404).json({ error: '账号不存在' })
    res.json({ user: publicUser(row) })
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: '该昵称已被占用' })
    next(e)
  }
})

// 上报单题作答结果（全服正确率聚合，管理员「学习分析」数据来源）
router.post('/question-stat', authUser, async (req, res, next) => {
  try {
    const { chapterId, quizKey, mode, subject, question, ok } = req.body || {}
    if (!chapterId || !chapterId.startsWith('chapter') || !quizKey) {
      return res.status(400).json({ error: '缺少题目标识' })
    }
    const m = mode === 'fun' ? 'fun' : 'learn'
    await query(
      `INSERT INTO question_stats (chapter_id, quiz_key, mode, subject, question, attempts, correct, updated_at)
       VALUES ($1, $2, $3, $4, $5, 1, $6, now())
       ON CONFLICT (chapter_id, quiz_key, mode)
       DO UPDATE SET
         subject = COALESCE(question_stats.subject, EXCLUDED.subject),
         question = COALESCE(question_stats.question, EXCLUDED.question),
         attempts = question_stats.attempts + 1,
         correct = question_stats.correct + EXCLUDED.correct,
         updated_at = now()`,
      [chapterId, quizKey, m, subject || '', question || '', ok ? 1 : 0]
    )
    res.json({ ok: true })
  } catch (e) { next(e) }
})

export default router
