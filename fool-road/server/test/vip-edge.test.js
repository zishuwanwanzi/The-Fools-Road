import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row } from './helpers/mock-client.js'
import { levelForSpend, vipDiscount, getVipLevel } from '../src/services/vip.js'

// 会员等级边界用例（补 vip.test.js 未覆盖的薄弱点）：
// 累计消费恰好等于阈值（5000/50000）、差 1 不升级、无流水、小数等级向下取整、非法输入收敛。

describe('累计消费阈值边界（getVipLevel）', () => {
  test('累计消费恰好 5000：青铜 level 1', async () => {
    const c = mockClient()
    c.enqueue(row([{ total_spend: '5000' }]))
    const r = await getVipLevel(c, { userId: 7 })
    assert.deepEqual(r, { totalSpend: 5000, level: 1, name: '青铜', discount: 0.98 })
  })

  test('累计消费恰好 50000：黄金 level 3', async () => {
    const c = mockClient()
    c.enqueue(row([{ total_spend: '50000' }]))
    const r = await getVipLevel(c, { userId: 7 })
    assert.deepEqual(r, { totalSpend: 50000, level: 3, name: '黄金', discount: 0.9 })
  })

  test('累计消费 19999：仍为青铜（差 1 不升白银）', async () => {
    const c = mockClient()
    c.enqueue(row([{ total_spend: '19999' }]))
    const r = await getVipLevel(c, { userId: 7 })
    assert.equal(r.level, 1)
    assert.equal(r.name, '青铜')
  })

  test('累计消费 4999：普通（差 1 不升青铜）', async () => {
    const c = mockClient()
    c.enqueue(row([{ total_spend: '4999' }]))
    const r = await getVipLevel(c, { userId: 7 })
    assert.equal(r.level, 0)
    assert.equal(r.discount, 1.0)
  })

  test('total_spend 为 null（无流水）：普通 level 0', async () => {
    const c = mockClient()
    c.enqueue(row([{ total_spend: null }]))
    const r = await getVipLevel(c, { userId: 7 })
    assert.deepEqual(r, { totalSpend: 0, level: 0, name: '普通', discount: 1.0 })
  })
})

describe('纯函数边界', () => {
  test('levelForSpend 字符串输入：\'20000\' → 2，\'abc\' → 0', async () => {
    assert.equal(levelForSpend('20000'), 2)
    assert.equal(levelForSpend('abc'), 0)
  })

  test('vipDiscount 小数等级向下取整：1.5 → 0.98，2.9 → 0.95', async () => {
    assert.equal(vipDiscount(1.5), 0.98)
    assert.equal(vipDiscount(2.9), 0.95)
  })

  test('vipDiscount 非法字符串：收敛到普通 1.0', async () => {
    assert.equal(vipDiscount('abc'), 1.0)
  })
})
