import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import bcrypt from 'bcryptjs'
import { mockClient, row } from './helpers/mock-client.js'
import { requestReset, verifyReset, RESET_MAX_ATTEMPTS } from '../src/services/passwordReset.js'

// 测试按开发态处理：验证码随响应返回，便于断言 6 位数字
process.env.NODE_ENV = 'test'

// 包装 mock-client，暴露 requestReset 需要的 queryOne / query（共用同一调用队列）
function mockDb() {
  const c = mockClient()
  return {
    calls: c.calls,
    enqueue(result) { c.enqueue(result) },
    async query(text, params) { return c.query(text, params) },
    async queryOne(text, params) {
      const r = await c.query(text, params)
      return r.rows[0] || null
    }
  }
}

// 构造一条未使用、未过期的 password_resets 记录
function resetRow(over = {}) {
  return {
    id: 1,
    account: 'fool_408',
    code: '123456',
    expires_at: new Date(Date.now() + 5 * 60 * 1000),
    attempts: 0,
    used: false,
    ...over
  }
}

describe('requestReset 请求找回密码验证码', () => {
  test('生成 6 位验证码并 UPSERT（开发环境返回验证码）', async () => {
    const db = mockDb()
    db.enqueue(row([{ id: 1 }]))          // 账号存在
    db.enqueue({ rows: [], rowCount: 1 }) // UPSERT 成功

    const r = await requestReset(db, { account: 'fool_408' })
    assert.equal(r.sent, true)
    assert.match(r.code, /^\d{6}$/)

    // UPSERT 使用正确的 account / code，且重置 attempts 与 used
    const upsert = db.calls.find((q) => q.text.includes('ON CONFLICT (account)'))
    assert.ok(upsert, '应执行 password_resets 的 UPSERT')
    assert.equal(upsert.params[0], 'fool_408')
    assert.match(upsert.params[1], /^\d{6}$/)
  })

  test('账号不存在抛 ACCOUNT_NOT_FOUND，不写记录', async () => {
    const db = mockDb()
    db.enqueue({ rows: [], rowCount: 0 }) // queryOne 返回 null

    await assert.rejects(
      () => requestReset(db, { account: 'ghost' }),
      (e) => e.code === 'ACCOUNT_NOT_FOUND' && e.status === 404
    )
    assert.equal(db.calls.length, 1) // 仅查账号，未 UPSERT
  })

  test('生产环境不返回验证码明文', async () => {
    const prev = process.env.NODE_ENV
    process.env.NODE_ENV = 'production'
    try {
      const db = mockDb()
      db.enqueue(row([{ id: 1 }]))
      db.enqueue({ rows: [], rowCount: 1 })
      const r = await requestReset(db, { account: 'fool_408' })
      assert.equal(r.sent, true)
      assert.equal(r.code, null)
    } finally {
      process.env.NODE_ENV = prev
    }
  })
})

describe('verifyReset 校验验证码并重置密码', () => {
  test('校验成功：更新密码哈希（复用 bcryptjs）', async () => {
    const c = mockClient()
    c.enqueue(row([resetRow()]))          // SELECT 记录
    c.enqueue({ rows: [], rowCount: 1 })  // UPDATE users
    c.enqueue({ rows: [], rowCount: 1 })  // UPDATE password_resets used
    c.enqueue({ rows: [], rowCount: 1 })  // DELETE

    const r = await verifyReset(c, { account: 'fool_408', code: '123456', newPassword: 'newpass123' })
    assert.deepEqual(r, { ok: true })

    const upd = c.calls.find((q) => q.text.includes('UPDATE users SET password_hash'))
    assert.ok(upd, '应更新 users.password_hash')
    assert.equal(upd.params[0], 'fool_408')
    assert.notEqual(upd.params[1], 'newpass123')
    assert.ok(await bcrypt.compare('newpass123', upd.params[1]), '新密码哈希应可通过 bcrypt 校验')
  })

  test('成功后 used=true 且删除记录', async () => {
    const c = mockClient()
    c.enqueue(row([resetRow()]))
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 1 })

    await verifyReset(c, { account: 'fool_408', code: '123456', newPassword: 'newpass123' })

    assert.ok(c.calls.some((q) => q.text.includes('UPDATE password_resets SET used = TRUE')), '应标记 used=true')
    assert.ok(c.calls.some((q) => q.text.includes('DELETE FROM password_resets')), '应删除该记录')
  })

  test('验证码错误 attempts+1，抛 INVALID_CODE', async () => {
    const c = mockClient()
    c.enqueue(row([resetRow()]))
    c.enqueue({ rows: [], rowCount: 1 }) // UPDATE attempts

    await assert.rejects(
      () => verifyReset(c, { account: 'fool_408', code: '000000', newPassword: 'newpass123' }),
      (e) => e.code === 'INVALID_CODE' && e.status === 400
    )
    const upd = c.calls.find((q) => q.text.includes('SET attempts'))
    assert.ok(upd, '应累加 attempts')
    assert.deepEqual(upd.params, ['fool_408', 1])
  })

  test('过期抛 CODE_EXPIRED，不写库', async () => {
    const c = mockClient()
    c.enqueue(row([resetRow({ expires_at: new Date(Date.now() - 1000) })]))

    await assert.rejects(
      () => verifyReset(c, { account: 'fool_408', code: '123456', newPassword: 'newpass123' }),
      (e) => e.code === 'CODE_EXPIRED' && e.status === 400
    )
    assert.equal(c.calls.length, 1) // 仅 SELECT，未再写库
  })

  test('已超 5 次：抛 TOO_MANY_ATTEMPTS 并作废记录', async () => {
    const c = mockClient()
    c.enqueue(row([resetRow({ attempts: RESET_MAX_ATTEMPTS })]))
    c.enqueue({ rows: [], rowCount: 1 }) // UPDATE used=true

    await assert.rejects(
      () => verifyReset(c, { account: 'fool_408', code: '123456', newPassword: 'newpass123' }),
      (e) => e.code === 'TOO_MANY_ATTEMPTS' && e.status === 429
    )
    assert.ok(c.calls.some((q) => q.text.includes('SET used = TRUE')), '应作废记录')
  })

  test('连续错到第 5 次：attempts 记满并作废 used=true', async () => {
    const c = mockClient()
    c.enqueue(row([resetRow({ attempts: RESET_MAX_ATTEMPTS - 1 })]))
    c.enqueue({ rows: [], rowCount: 1 }) // UPDATE attempts=5, used=true

    await assert.rejects(
      () => verifyReset(c, { account: 'fool_408', code: '000000', newPassword: 'newpass123' }),
      (e) => e.code === 'TOO_MANY_ATTEMPTS'
    )
    const upd = c.calls.find((q) => q.text.includes('SET attempts') && q.text.includes('used = TRUE'))
    assert.ok(upd, '第 5 次失败应同时写 attempts 与 used')
    assert.deepEqual(upd.params, ['fool_408', RESET_MAX_ATTEMPTS])
  })
})

describe('verifyReset 边界：记录状态与尝试次数', () => {
  test('requestReset 空账号：抛 BAD_ACCOUNT 不触库', async () => {
    const db = mockDb()
    await assert.rejects(() => requestReset(db, { account: '' }), (e) => e.code === 'BAD_ACCOUNT')
    assert.equal(db.calls.length, 0)
  })

  test('verifyReset 参数缺失：抛 BAD_REQUEST', async () => {
    const c = mockClient()
    await assert.rejects(
      () => verifyReset(c, { account: 'fool_408', code: '123456' }), // 缺 newPassword
      (e) => e.code === 'BAD_REQUEST'
    )
    assert.equal(c.calls.length, 0)
  })

  test('verifyReset 记录不存在：抛 INVALID_CODE', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })
    await assert.rejects(
      () => verifyReset(c, { account: 'fool_408', code: '123456', newPassword: 'x' }),
      (e) => e.code === 'INVALID_CODE'
    )
  })

  test('verifyReset 已使用的记录：抛 INVALID_CODE', async () => {
    const c = mockClient()
    c.enqueue(row([resetRow({ used: true })]))
    await assert.rejects(
      () => verifyReset(c, { account: 'fool_408', code: '123456', newPassword: 'x' }),
      (e) => e.code === 'INVALID_CODE'
    )
    assert.equal(c.calls.length, 1)
  })

  test('verifyReset 第 4 次失败：attempts 记 4 且不置 used', async () => {
    const c = mockClient()
    c.enqueue(row([resetRow({ attempts: 3 })]))
    c.enqueue({ rows: [], rowCount: 1 }) // UPDATE attempts=4
    await assert.rejects(
      () => verifyReset(c, { account: 'fool_408', code: '000000', newPassword: 'x' }),
      (e) => e.code === 'INVALID_CODE' && e.status === 400
    )
    const upd = c.calls.find((q) => q.text.includes('SET attempts'))
    assert.deepEqual(upd.params, ['fool_408', 4])
    assert.doesNotMatch(upd.text, /used/)
  })

  test('重置成功后旧码失效：再次校验抛 INVALID_CODE', async () => {
    // 第一次成功：作废并删除记录
    const c1 = mockClient()
    c1.enqueue(row([resetRow()]))
    c1.enqueue({ rows: [], rowCount: 1 }) // UPDATE users
    c1.enqueue({ rows: [], rowCount: 1 }) // UPDATE used
    c1.enqueue({ rows: [], rowCount: 1 }) // DELETE
    const r = await verifyReset(c1, { account: 'fool_408', code: '123456', newPassword: 'newpass123' })
    assert.deepEqual(r, { ok: true })
    assert.ok(c1.calls.some((q) => q.text.includes('DELETE FROM password_resets')))

    // 记录已删除：旧码再次使用找不到记录
    const c2 = mockClient()
    c2.enqueue({ rows: [], rowCount: 0 })
    await assert.rejects(
      () => verifyReset(c2, { account: 'fool_408', code: '123456', newPassword: 'again123' }),
      (e) => e.code === 'INVALID_CODE'
    )
  })
})
