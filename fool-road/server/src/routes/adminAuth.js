import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { query, queryOne } from '../db.js'
import { signAdmin, authAdmin } from '../middleware/auth.js'
import { config } from '../config.js'

const router = Router()

const PWD_RE = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d!@#$%^&*]{6,}$/

// 管理员登录失败锁定（内存）
const failMap = new Map()

// 是否已初始化密码
router.get('/status', async (req, res, next) => {
  try {
    const a = await queryOne('SELECT id FROM admins WHERE account = $1', [config.adminAccount])
    res.json({ initialized: !!a })
  } catch (e) { next(e) }
})

// 首次设置初始密码
router.post('/setup', async (req, res, next) => {
  try {
    const { password } = req.body || {}
    if (!password || !PWD_RE.test(password)) return res.status(400).json({ error: '初始密码需 6 位以上，且同时包含字母与数字' })
    const exists = await queryOne('SELECT id FROM admins WHERE account = $1', [config.adminAccount])
    if (exists) return res.status(409).json({ error: '管理员已初始化' })
    const hash = await bcrypt.hash(password, 10)
    const row = await queryOne(
      'INSERT INTO admins (account, password_hash) VALUES ($1, $2) RETURNING *',
      [config.adminAccount, hash]
    )
    res.json({ token: signAdmin(row) })
  } catch (e) { next(e) }
})

// 登录
router.post('/login', async (req, res, next) => {
  try {
    const { account, password } = req.body || {}
    if (!account) return res.status(400).json({ error: '请输入管理员账号' })
    if (account !== config.adminAccount) return res.status(401).json({ error: '管理员账号错误' })

    const left = failMap.get('admin') && Date.now() < failMap.get('admin').lockUntil
      ? Math.ceil((failMap.get('admin').lockUntil - Date.now()) / 60000)
      : 0
    if (left > 0) return res.status(429).json({ error: `连续失败次数过多，已锁定，请 ${left} 分钟后重试` })

    const a = await queryOne('SELECT * FROM admins WHERE account = $1', [account])
    if (!a) return res.status(400).json({ error: '尚未初始化，请先设置初始密码' })

    const ok = await bcrypt.compare(password || '', a.password_hash)
    if (!ok) {
      const count = ((failMap.get('admin') || {}).count || 0) + 1
      if (count >= 5) {
        failMap.set('admin', { count: 0, lockUntil: Date.now() + 15 * 60 * 1000 })
        return res.status(429).json({ error: '连续失败 5 次，已锁定 15 分钟' })
      }
      failMap.set('admin', { count, lockUntil: 0 })
      return res.status(401).json({ error: `密码错误，还可尝试 ${5 - count} 次` })
    }

    failMap.delete('admin')
    res.json({ token: signAdmin(a) })
  } catch (e) { next(e) }
})

// 修改密码（需登录 + 校验旧密码）
router.post('/change-password', authAdmin, async (req, res, next) => {
  try {
    const { oldPassword, newPassword } = req.body || {}
    if (!newPassword || !PWD_RE.test(newPassword)) return res.status(400).json({ error: '新密码需 6 位以上，且同时包含字母与数字' })
    const a = await queryOne('SELECT * FROM admins WHERE account = $1', [config.adminAccount])
    if (!a) return res.status(400).json({ error: '尚未初始化密码' })
    const ok = await bcrypt.compare(oldPassword || '', a.password_hash)
    if (!ok) return res.status(401).json({ error: '旧密码错误' })
    const hash = await bcrypt.hash(newPassword, 10)
    await query('UPDATE admins SET password_hash=$1, updated_at=now() WHERE account=$2', [hash, config.adminAccount])
    res.json({ ok: true })
  } catch (e) { next(e) }
})

export default router
