import { test } from 'node:test'
import assert from 'node:assert/strict'
import { httpError } from '../src/services/errors.js'

test('httpError 携带 message / code / status', () => {
  const e = httpError('金币不足', 'INSUFFICIENT_COINS', 400)
  assert.equal(e.message, '金币不足')
  assert.equal(e.code, 'INSUFFICIENT_COINS')
  assert.equal(e.status, 400)
  assert.ok(e instanceof Error)
})

test('httpError 默认 status 为 400', () => {
  const e = httpError('参数错误', 'BAD_REQUEST')
  assert.equal(e.status, 400)
})

test('httpError 支持 403 / 404 / 429 等 HTTP 状态', () => {
  assert.equal(httpError('禁止', 'FORBIDDEN', 403).status, 403)
  assert.equal(httpError('不存在', 'NOT_FOUND', 404).status, 404)
  assert.equal(httpError('限流', 'RATE_LIMIT', 429).status, 429)
})
