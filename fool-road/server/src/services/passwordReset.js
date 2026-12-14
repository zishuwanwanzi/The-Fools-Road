import bcrypt from 'bcryptjs'
import { randomInt } from 'node:crypto'
import { query, queryOne } from '../db.js'
import { httpError } from './errors.js'

// 找回密码验证码：15 分钟有效、最多尝试 5 次，超限即作废
export const RESET_CODE_TTL_MINUTES = 15
export const RESET_MAX_ATTEMPTS = 5

// 生成 6 位数字验证码（crypto 随机，避免可预测）
function genCode() {
  return String(randomInt(0, 1000000)).padStart(6, '0')
}

// 请求找回密码：校验账号存在，UPSERT 验证码记录，日志模拟「发送」验证码
// db 可注入（生产传默认 db 模块，测试传 mock），写操作走 db.query
export async function requestReset(db, { account } = {}) {
  const d = db || { query, queryOne }
  if (!account) throw httpError('请输入账号', 'BAD_ACCOUNT', 400)

  const exists = await d.queryOne('SELECT id FROM users WHERE account = $1', [account])
  if (!exists) throw httpError('该账号不存在', 'ACCOUNT_NOT_FOUND', 404)

  const code = genCode()
  await d.query(
    `INSERT INTO password_resets (account, code, expires_at, attempts, used)
     VALUES ($1, $2, now() + interval '${RESET_CODE_TTL_MINUTES} minutes', 0, FALSE)
     ON CONFLICT (account) DO UPDATE SET
       code = EXCLUDED.code,
       expires_at = EXCLUDED.expires_at,
       attempts = 0,
       used = FALSE`,
    [account, code]
  )

  // 无邮件依赖：验证码由服务端日志「模拟发送」，演示/测试可从日志取码
  console.log(`[验证码] 账号 ${account} 的验证码：${code}`)
  const isDev = process.env.NODE_ENV !== 'production'
  return { sent: true, code: isDev ? code : null }
}

// 校验验证码并重置密码（在事务内调用，client 为事务连接）
export async function verifyReset(client, { account, code, newPassword } = {}) {
  if (!account || !code || !newPassword) throw httpError('参数不完整', 'BAD_REQUEST', 400)

  const r = await client.query('SELECT * FROM password_resets WHERE account = $1', [account])
  const rec = r.rows[0] || null

  // 记录不存在 / 已使用：视为无效验证码
  if (!rec) throw httpError('验证码无效，请重新获取', 'INVALID_CODE', 400)
  if (rec.used) throw httpError('验证码已失效，请重新获取', 'INVALID_CODE', 400)

  // 已过期
  if (new Date(rec.expires_at).getTime() < Date.now()) {
    throw httpError('验证码已过期，请重新获取', 'CODE_EXPIRED', 400)
  }

  // 尝试次数已用尽：作废记录
  if (rec.attempts >= RESET_MAX_ATTEMPTS) {
    await client.query('UPDATE password_resets SET used = TRUE WHERE account = $1', [account])
    throw httpError('尝试次数过多，验证码已作废，请重新获取', 'TOO_MANY_ATTEMPTS', 429)
  }

  // 验证码不匹配：累加尝试次数，达到上限即作废
  if (String(rec.code) !== String(code)) {
    const next = rec.attempts + 1
    if (next >= RESET_MAX_ATTEMPTS) {
      await client.query('UPDATE password_resets SET attempts = $2, used = TRUE WHERE account = $1', [account, next])
      throw httpError('尝试次数过多，验证码已作废，请重新获取', 'TOO_MANY_ATTEMPTS', 429)
    }
    await client.query('UPDATE password_resets SET attempts = $2 WHERE account = $1', [account, next])
    throw httpError('验证码错误', 'INVALID_CODE', 400)
  }

  // 验证通过：更新密码哈希（复用 bcryptjs 同 register），作废并删除记录
  const hash = await bcrypt.hash(newPassword, 10)
  await client.query('UPDATE users SET password_hash = $2, updated_at = now() WHERE account = $1', [account, hash])
  await client.query('UPDATE password_resets SET used = TRUE WHERE account = $1', [account])
  await client.query('DELETE FROM password_resets WHERE account = $1', [account])
  return { ok: true }
}
