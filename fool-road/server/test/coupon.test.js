import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row, calledWith } from './helpers/mock-client.js'
import { listCoupons, claimCoupon, myCoupons, applyCoupon } from '../src/services/coupon.js'

// 优惠券服务白盒测试：领取限量/使用门槛/过期，全程 mock-client 无真实数据库。

function couponRow(over = {}) {
  return {
    id: '1', name: '满 100 减 20', type: 'reduce', value: '20', min_spend: '100',
    total: 100, remaining: 50, expire_at: null, active: true, ...over
  }
}

describe('可领列表 listCoupons', () => {
  test('过滤未下架/未领完/未过期的券并映射字段', async () => {
    const c = mockClient()
    c.enqueue(row([couponRow()]))
    const list = await listCoupons(c)
    assert.equal(list.length, 1)
    assert.deepEqual(list[0], {
      id: 1, name: '满 100 减 20', type: 'reduce', value: 20, minSpend: 100,
      total: 100, remaining: 50, expireAt: null, active: true
    })
    const text = c.calls[0].text
    assert.ok(text.includes('active = TRUE'))
    assert.ok(text.includes('remaining > 0'))
    assert.ok(text.includes('expire_at IS NULL OR expire_at > now()'))
  })
})

describe('领取 claimCoupon', () => {
  test('领取成功：原子扣减限量 + 插入领取记录', async () => {
    const c = mockClient()
    c.enqueue(row([couponRow({ remaining: 49 })])) // 1 UPDATE remaining-1 RETURNING
    c.enqueue(row([{ id: '9' }]))                    // 2 INSERT user_coupons
    const r = await claimCoupon(c, { userId: 7, couponId: 1 })
    assert.equal(r.id, 1)
    assert.equal(r.remaining, 49)
    assert.ok(calledWith(c.calls, 'remaining = remaining - 1'))
    assert.ok(calledWith(c.calls, 'ON CONFLICT (user_id, coupon_id) DO NOTHING'))
    assert.deepEqual(c.calls[1].params, [7, 1])
  })

  test('已领取过：插入冲突抛 COUPON_ALREADY_CLAIMED', async () => {
    const c = mockClient()
    c.enqueue(row([couponRow()]))       // UPDATE 成功（扣减）
    c.enqueue({ rows: [], rowCount: 0 }) // INSERT 冲突
    await assert.rejects(
      () => claimCoupon(c, { userId: 7, couponId: 1 }),
      (e) => e.code === 'COUPON_ALREADY_CLAIMED'
    )
  })

  test('领完：remaining=0 抛 COUPON_SOLD_OUT', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })               // UPDATE 未扣到
    c.enqueue(row([{ remaining: 0, active: true, expire_at: null }])) // 状态查询
    await assert.rejects(
      () => claimCoupon(c, { userId: 7, couponId: 1 }),
      (e) => e.code === 'COUPON_SOLD_OUT'
    )
  })

  test('已过期：抛 COUPON_EXPIRED', async () => {
    const c = mockClient()
    const past = new Date(Date.now() - 1000).toISOString()
    c.enqueue({ rows: [], rowCount: 0 })
    c.enqueue(row([{ remaining: 5, active: true, expire_at: past }]))
    await assert.rejects(
      () => claimCoupon(c, { userId: 7, couponId: 1 }),
      (e) => e.code === 'COUPON_EXPIRED'
    )
  })

  test('不存在：抛 COUPON_NOT_FOUND', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })
    c.enqueue({ rows: [], rowCount: 0 })
    await assert.rejects(
      () => claimCoupon(c, { userId: 7, couponId: 1 }),
      (e) => e.code === 'COUPON_NOT_FOUND'
    )
  })
})

describe('我的券 myCoupons', () => {
  test('返回已用/未用与领取时间', async () => {
    const c = mockClient()
    c.enqueue(row([{
      id: '1', name: '满 100 减 20', type: 'reduce', value: '20', min_spend: '100',
      expire_at: null, active: true, used: true, used_at: '2024-01-02', claimed_at: '2024-01-01'
    }]))
    const list = await myCoupons(c, { userId: 7 })
    assert.equal(list.length, 1)
    assert.equal(list[0].used, true)
    assert.equal(list[0].usedAt, '2024-01-02')
    assert.equal(list[0].claimedAt, '2024-01-01')
    assert.deepEqual(c.calls[0].params, [7])
  })
})

describe('折后价 applyCoupon', () => {
  test('满减券：discount = value，finalTotal 扣减', async () => {
    const c = mockClient()
    c.enqueue(row([couponRow({ type: 'reduce', value: '20', min_spend: '100' })]))
    const r = await applyCoupon(c, { userId: 7, couponId: 1, total: 200 })
    assert.deepEqual(r, { total: 200, discount: 20, finalTotal: 180 })
  })

  test('满减券：减免金额不超过总额', async () => {
    const c = mockClient()
    c.enqueue(row([couponRow({ type: 'reduce', value: '80', min_spend: '0' })]))
    const r = await applyCoupon(c, { userId: 7, couponId: 1, total: 60 })
    assert.deepEqual(r, { total: 60, discount: 60, finalTotal: 0 })
  })

  test('折扣券：value=90 表示 9 折，向下取整', async () => {
    const c = mockClient()
    c.enqueue(row([couponRow({ type: 'discount', value: '90', min_spend: '0' })]))
    const r = await applyCoupon(c, { userId: 7, couponId: 1, total: 1000 })
    assert.deepEqual(r, { total: 1000, discount: 100, finalTotal: 900 })
  })

  test('未满足门槛：抛 COUPON_MIN_SPEND', async () => {
    const c = mockClient()
    c.enqueue(row([couponRow({ type: 'reduce', value: '20', min_spend: '500' })]))
    await assert.rejects(
      () => applyCoupon(c, { userId: 7, couponId: 1, total: 200 }),
      (e) => e.code === 'COUPON_MIN_SPEND'
    )
  })

  test('已使用：抛 COUPON_USED', async () => {
    const c = mockClient()
    c.enqueue(row([{ ...couponRow(), used: true }]))
    await assert.rejects(
      () => applyCoupon(c, { userId: 7, couponId: 1, total: 200 }),
      (e) => e.code === 'COUPON_USED'
    )
  })

  test('已过期：抛 COUPON_EXPIRED', async () => {
    const c = mockClient()
    const past = new Date(Date.now() - 1000).toISOString()
    c.enqueue(row([couponRow({ expire_at: past })]))
    await assert.rejects(
      () => applyCoupon(c, { userId: 7, couponId: 1, total: 200 }),
      (e) => e.code === 'COUPON_EXPIRED'
    )
  })

  test('未领取：抛 COUPON_NOT_OWNED', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })
    await assert.rejects(
      () => applyCoupon(c, { userId: 7, couponId: 1, total: 200 }),
      (e) => e.code === 'COUPON_NOT_OWNED'
    )
  })
})
