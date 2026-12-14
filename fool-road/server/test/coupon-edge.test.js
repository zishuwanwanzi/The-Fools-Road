import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row } from './helpers/mock-client.js'
import { applyCoupon } from '../src/services/coupon.js'

// applyCoupon 折后价计算的边界用例（补 coupon.test.js 未覆盖的薄弱点）：
// 券面额大于/等于订单额、门槛恰好等于订单额、折扣券取整、过期边界、下架、类型非法、金额非法。

function couponRow(over = {}) {
  return {
    id: '1', name: '满 100 减 20', type: 'reduce', value: '20', min_spend: '100',
    total: 100, remaining: 50, expire_at: null, active: true, ...over
  }
}

describe('满减券面额边界', () => {
  test('面额恰好等于订单额：减免全部，finalTotal 0', async () => {
    const c = mockClient()
    c.enqueue(row([couponRow({ type: 'reduce', value: '100', min_spend: '0' })]))
    const r = await applyCoupon(c, { userId: 7, couponId: 1, total: 100 })
    assert.deepEqual(r, { total: 100, discount: 100, finalTotal: 0 })
  })

  test('面额大于订单额：减免封顶到订单额，不倒贴', async () => {
    const c = mockClient()
    c.enqueue(row([couponRow({ type: 'reduce', value: '500', min_spend: '0' })]))
    const r = await applyCoupon(c, { userId: 7, couponId: 1, total: 60 })
    assert.deepEqual(r, { total: 60, discount: 60, finalTotal: 0 })
  })
})

describe('门槛边界', () => {
  test('满减券门槛恰好等于订单额：视为满足门槛', async () => {
    const c = mockClient()
    c.enqueue(row([couponRow({ type: 'reduce', value: '20', min_spend: '100' })]))
    const r = await applyCoupon(c, { userId: 7, couponId: 1, total: 100 })
    assert.deepEqual(r, { total: 100, discount: 20, finalTotal: 80 })
  })

  test('满减券差 1 金币未达门槛：抛 COUPON_MIN_SPEND', async () => {
    const c = mockClient()
    c.enqueue(row([couponRow({ type: 'reduce', value: '20', min_spend: '100' })]))
    await assert.rejects(
      () => applyCoupon(c, { userId: 7, couponId: 1, total: 99 }),
      (e) => e.code === 'COUPON_MIN_SPEND'
    )
  })

  test('折扣券门槛恰好等于订单额：生效', async () => {
    const c = mockClient()
    c.enqueue(row([couponRow({ type: 'discount', value: '90', min_spend: '100' })]))
    const r = await applyCoupon(c, { userId: 7, couponId: 1, total: 100 })
    assert.deepEqual(r, { total: 100, discount: 10, finalTotal: 90 })
  })
})

describe('折扣券计算边界', () => {
  test('value=100（原价）：discount 0', async () => {
    const c = mockClient()
    c.enqueue(row([couponRow({ type: 'discount', value: '100', min_spend: '0' })]))
    const r = await applyCoupon(c, { userId: 7, couponId: 1, total: 250 })
    assert.deepEqual(r, { total: 250, discount: 0, finalTotal: 250 })
  })

  test('折扣券向下取整：total 10、9 折 → discount 1', async () => {
    const c = mockClient()
    c.enqueue(row([couponRow({ type: 'discount', value: '90', min_spend: '0' })]))
    const r = await applyCoupon(c, { userId: 7, couponId: 1, total: 10 })
    assert.deepEqual(r, { total: 10, discount: 1, finalTotal: 9 })
  })
})

describe('券状态边界', () => {
  test('过期边界 expire_at 恰好为 now：抛 COUPON_EXPIRED', async () => {
    const c = mockClient()
    c.enqueue(row([couponRow({ expire_at: new Date(Date.now()).toISOString() })]))
    await assert.rejects(
      () => applyCoupon(c, { userId: 7, couponId: 1, total: 200 }),
      (e) => e.code === 'COUPON_EXPIRED'
    )
  })

  test('券已下架 active=false：抛 COUPON_NOT_AVAILABLE', async () => {
    const c = mockClient()
    c.enqueue(row([couponRow({ active: false })]))
    await assert.rejects(
      () => applyCoupon(c, { userId: 7, couponId: 1, total: 200 }),
      (e) => e.code === 'COUPON_NOT_AVAILABLE'
    )
  })

  test('券类型无效：抛 BAD_COUPON', async () => {
    const c = mockClient()
    c.enqueue(row([couponRow({ type: 'mystery' })]))
    await assert.rejects(
      () => applyCoupon(c, { userId: 7, couponId: 1, total: 200 }),
      (e) => e.code === 'BAD_COUPON'
    )
  })
})

describe('订单金额边界', () => {
  test('金额非法（负数/NaN/非数字）：抛 BAD_AMOUNT，不发 SQL', async () => {
    for (const total of [-1, NaN, 'abc']) {
      const c = mockClient()
      await assert.rejects(
        () => applyCoupon(c, { userId: 7, couponId: 1, total }),
        (e) => e.code === 'BAD_AMOUNT'
      )
      assert.equal(c.calls.length, 0)
    }
  })
})
