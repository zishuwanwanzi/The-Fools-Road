import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { query, queryOne, withTransaction } from '../db.js'
import { signUser, authUser } from '../middleware/auth.js'
import { requestReset, verifyReset } from '../services/passwordReset.js'
import { ensureWelcomeBonus } from '../services/wallet.js'
import { grantItem } from '../services/inventory.js'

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
    firstScore: u.first_score,
    // 管理端一次性下发的失控值（非 null 时玩家端应立即应用并回执清空）
    controlOverride: u.control_override != null ? Number(u.control_override) : null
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
    const row = await withTransaction(async (client) => {
      const u = await client.query(
        'INSERT INTO users (account, password_hash, last_login_ip) VALUES ($1, $2, $3) RETURNING *',
        [account, hash, req.ip]
      )
      // 开户礼：复式记账（用户 +、系统 faucet −），幂等
      await ensureWelcomeBonus(client, u.rows[0].id)
      return u.rows[0]
    })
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
    await query('UPDATE users SET last_login_at = now(), last_login_ip = $2 WHERE id = $1', [user.id, req.ip])
    // 存量玩家补发开户礼：失败只记日志，不阻断登录
    try { await withTransaction((client) => ensureWelcomeBonus(client, user.id)) } catch (e) { console.error('开户礼补发失败', user.id, e) }
    res.json({ token: signUser(user), user: publicUser(user) })
  } catch (e) { next(e) }
})

// 找回密码：发送验证码（无邮件依赖，验证码走服务端日志；开发环境返回便于调试）
router.post('/forgot', async (req, res, next) => {
  try {
    const { account } = req.body || {}
    res.json(await requestReset(null, { account }))
  } catch (e) { next(e) }
})

// 重置密码：校验验证码并更新密码（更新走事务，保证原子）
router.post('/reset', async (req, res, next) => {
  try {
    const { account, code, newPassword } = req.body || {}
    await withTransaction((client) => verifyReset(client, { account, code, newPassword }))
    res.json({ ok: true })
  } catch (e) { next(e) }
})

// 当前用户资料
router.get('/me', authUser, async (req, res, next) => {
  try {
    const user = await queryOne('SELECT * FROM users WHERE id = $1', [req.user.sub])
    if (!user) return res.status(401).json({ error: '账号不存在' })
    // 存量玩家补发开户礼：进任何调用 /me 的页面（源堡等）都触发，无需重新登录。
    // 失败只记日志，不阻断资料读取。
    try { await withTransaction((client) => ensureWelcomeBonus(client, user.id)) } catch (e) { console.error('开户礼补发失败', user.id, e) }
    res.json({ user: publicUser(user) })
  } catch (e) { next(e) }
})

// 失控值下发回执：玩家端应用 controlOverride 后调用，清空一次性标记（幂等）
router.post('/control-override/ack', authUser, async (req, res, next) => {
  try {
    await query('UPDATE users SET control_override = NULL WHERE id = $1', [req.user.sub])
    res.json({ ok: true })
  } catch (e) { next(e) }
})

// 云存档：读取整份游戏状态（换设备/清缓存后恢复）
router.get('/save', authUser, async (req, res, next) => {
  try {
    const row = await queryOne('SELECT progress, data, updated_at AS "updatedAt" FROM saves WHERE user_id = $1', [req.user.sub])
    if (!row) return res.json({ save: null })
    res.json({ save: { progress: row.progress, data: row.data, updatedAt: row.updatedAt } })
  } catch (e) { next(e) }
})

// 云存档：上传整份游戏状态（幂等 upsert，最后写入者生效）
router.put('/save', authUser, async (req, res, next) => {
  try {
    const data = (req.body || {}).data
    const progress = String((req.body || {}).progress || 'opening')
    if (typeof data !== 'object' || data === null || Array.isArray(data)) {
      return res.status(400).json({ error: '存档数据格式不正确', code: 'BAD_SAVE' })
    }
    await query(
      `INSERT INTO saves (user_id, progress, data, updated_at)
       VALUES ($1, $2, $3, now())
       ON CONFLICT (user_id) DO UPDATE SET progress = EXCLUDED.progress, data = EXCLUDED.data, updated_at = now()`,
      [req.user.sub, progress, JSON.stringify(data)]
    )
    res.json({ ok: true })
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

    // 首次选定职业时，额外发放新手材料包（该职业序列 8 的全部辅助材料），
    // 保证玩家第一次打开背包不是空的，也只需要补买魔药与主材料即可完成首次晋升。
    const row = await withTransaction(async (client) => {
      const before = await client.query('SELECT profession FROM users WHERE id = $1 FOR UPDATE', [req.user.sub])
      const r = await client.query(
        `UPDATE users SET ${fields.join(', ')} WHERE id = $${i} RETURNING *`,
        values
      )
      const firstPick = b.profession && !(before.rows[0] && before.rows[0].profession)
      if (firstPick) {
        const auxItems = await client.query(
          `SELECT item_id FROM items
           WHERE career = $1 AND seq = 8 AND category = 'material' AND item_id LIKE '%:aux:%'
           ORDER BY item_id`,
          [b.profession]
        )
        if (auxItems.rowCount) {
          const txn = await client.query(
            "INSERT INTO txns (type, status) VALUES ('starter_pack', 'done') RETURNING id"
          )
          for (const it of auxItems.rows) {
            await grantItem(client, req.user.sub, it.item_id, 1, txn.rows[0].id, 'starter_pack', 'system:faucet')
          }
        }
      }
      return r.rows[0]
    })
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

// 积分流水：记录一次得分事件（客户端上报分值，服务端落流水做审计）。
// 注意：分值仍由客户端计算上报（服务端以 GREATEST 取大，见 /profile），本接口只补审计流水，
// 使 score_events 表真正有数据、排行榜积分可追溯每次得分来源。
router.post('/score-event', authUser, async (req, res, next) => {
  try {
    const { eventType, points, chapterId, quizKey, mode } = req.body || {}
    const p = Math.max(0, Math.floor(Number(points) || 0))
    if (p <= 0) return res.status(400).json({ error: '积分无效', code: 'BAD_POINTS' })
    const et = String(eventType || 'quiz').slice(0, 32)
    await query(
      'INSERT INTO score_events (user_id, event_type, points, meta) VALUES ($1, $2, $3, $4)',
      [req.user.sub, et, p, JSON.stringify({ chapterId: chapterId || null, quizKey: quizKey || null, mode: mode || null })]
    )
    res.json({ ok: true })
  } catch (e) { next(e) }
})

// 头像上传（base64 dataURL 编码，服务端解码落盘，限制 512KB 与图片类型）
router.post('/avatar', authUser, async (req, res, next) => {
  try {
    const { data } = req.body || {}
    if (typeof data !== 'string' || !data.startsWith('data:image/')) {
      return res.status(400).json({ error: '头像需为图片 dataURL', code: 'BAD_AVATAR' })
    }
    const m = data.match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,(.+)$/)
    if (!m) return res.status(400).json({ error: '仅支持 png/jpeg/webp/gif', code: 'BAD_AVATAR' })
    const buf = Buffer.from(m[2], 'base64')
    if (buf.length > 512 * 1024) return res.status(400).json({ error: '头像不能超过 512KB', code: 'AVATAR_TOO_LARGE' })

    const ext = m[1] === 'jpeg' ? 'jpg' : m[1]
    const filename = `avatar-${req.user.sub}-${Date.now()}.${ext}`
    const { writeFile } = await import('node:fs/promises')
    const { default: path } = await import('node:path')
    const { fileURLToPath } = await import('node:url')
    const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'uploads')
    const { mkdir } = await import('node:fs/promises')
    await mkdir(dir, { recursive: true })
    await writeFile(path.join(dir, filename), buf)

    const url = `/uploads/${filename}`
    await query('UPDATE users SET avatar=$1, updated_at=now() WHERE id=$2', [url, req.user.sub])
    res.json({ ok: true, avatar: url })
  } catch (e) { next(e) }
})

export default router
