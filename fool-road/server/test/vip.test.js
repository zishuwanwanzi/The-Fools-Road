import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row } from './helpers/mock-client.js'
import { levelForSpend, vipDiscount, getVipLevel, VIP_NAMES } from '../src/services/vip.js'

// 会员/消费等级白盒测试：等级阈值、折扣计算、累计消费推导。

describe('等级阈值 levelForSpend', () => {
  test('0/5000/20000/50000 分档正确', async () => {
    assert.equal(levelForSpend(0), 0)
    assert.equal(levelForSpend(4999), 0)
    assert.equal(levelForSpend(5000), 1)
    assert.equal(levelForSpend(19999), 1)
    assert.equal(levelForSpend(20000), 2)
    assert.equal(levelForSpend(49999), 2)
    assert.equal(levelForSpend(50000), 3)
    assert.equal(levelForSpend(999999), 3)
  })

  test('负数/非法输入收敛到 0', async () => {
    assert.equal(levelForSpend(-100), 0)
    assert.equal(levelForSpend(NaN), 0)
  })
})

describe('等级折扣 vipDiscount', () => {
  test('普通/青铜/白银/黄金折扣率', async () => {
    assert.equal(vipDiscount(0), 1.0)
    assert.equal(vipDiscount(1), 0.98)
    assert.equal(vipDiscount(2), 0.95)
    assert.equal(vipDiscount(3), 0.9)
  })

  test('越界收敛到合法区间', async () => {
    assert.equal(vipDiscount(-1), 1.0)
    assert.equal(vipDiscount(99), 0.9)
  })
})

describe('累计消费推导 getVipLevel', () => {
  test('按 coin_ledger 负 delta 求和推导等级', async () => {
    const c = mockClient()
    c.enqueue(row([{ total_spend: '20000' }]))
    const r = await getVipLevel(c, { userId: 7 })
    assert.deepEqual(r, { totalSpend: 20000, level: 2, name: VIP_NAMES[2], discount: 0.95 })
    // 只统计用户账户的支出（delta < 0），账号格式 user:<id>
    assert.ok(c.calls[0].text.includes('delta < 0'))
    assert.deepEqual(c.calls[0].params, ['user:7'])
  })

  test('无消费记录：0 等级普通', async () => {
    const c = mockClient()
    c.enqueue(row([{ total_spend: '0' }]))
    const r = await getVipLevel(c, { userId: 7 })
    assert.deepEqual(r, { totalSpend: 0, level: 0, name: '普通', discount: 1.0 })
  })
})
