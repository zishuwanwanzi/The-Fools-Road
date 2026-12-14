import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row } from './helpers/mock-client.js'
import { createReview, ratingSummary, sellerRating } from '../src/services/review.js'

// 交易评价边界用例（补 review.test.js 未覆盖的薄弱点）：
// rating 恰好 1/5（合法边界）、更多非法值、空评论转 null、超长评论、非交易方 reviewerId=0、平均分四舍五入边界。

function trade(buyerId = '7', sellerId = '8') {
  return { id: '100', buyerId, sellerId }
}

describe('rating 边界', () => {
  test('rating=1 边界合法：成功写入', async () => {
    const c = mockClient()
    c.enqueue(row([trade()]))
    c.enqueue(row([]))
    c.enqueue(row([{ id: '1', tradeId: '100', reviewerId: '7', rating: 1, comment: null, createdAt: null }]))
    const r = await createReview(c, { reviewerId: 7, tradeId: 100, rating: 1 })
    assert.equal(r.rating, 1)
    assert.deepEqual(c.calls[2].params, [100, 7, 1, null])
  })

  test('rating=5 边界合法：成功写入', async () => {
    const c = mockClient()
    c.enqueue(row([trade()]))
    c.enqueue(row([]))
    c.enqueue(row([{ id: '1', tradeId: '100', reviewerId: '7', rating: 5, comment: null, createdAt: null }]))
    const r = await createReview(c, { reviewerId: 7, tradeId: 100, rating: 5 })
    assert.equal(r.rating, 5)
    assert.deepEqual(c.calls[2].params, [100, 7, 5, null])
  })

  test('rating 非法（-1/abc/100）：抛 INVALID_RATING，不发 SQL', async () => {
    for (const rating of [-1, 'abc', 100]) {
      const c = mockClient()
      await assert.rejects(
        () => createReview(c, { reviewerId: 7, tradeId: 100, rating }),
        (e) => e.code === 'INVALID_RATING'
      )
      assert.equal(c.calls.length, 0)
    }
  })
})

describe('评价者与评论边界', () => {
  test('reviewerId=0 非交易方：抛 NOT_TRADE_PARTY', async () => {
    const c = mockClient()
    c.enqueue(row([trade()]))
    await assert.rejects(
      () => createReview(c, { reviewerId: 0, tradeId: 100, rating: 5 }),
      (e) => e.code === 'NOT_TRADE_PARTY'
    )
  })

  test('评论空字符串：写入 null', async () => {
    const c = mockClient()
    c.enqueue(row([trade()]))
    c.enqueue(row([]))
    c.enqueue(row([{ id: '1', tradeId: '100', reviewerId: '7', rating: 5, comment: null, createdAt: null }]))
    const r = await createReview(c, { reviewerId: 7, tradeId: 100, rating: 5, comment: '' })
    assert.equal(r.comment, null)
    assert.deepEqual(c.calls[2].params, [100, 7, 5, null])
  })

  test('超长评论：服务层未设长度上限，原样写入', async () => {
    const long = '灵性'.repeat(5000) // 10000 字
    const c = mockClient()
    c.enqueue(row([trade()]))
    c.enqueue(row([]))
    c.enqueue(row([{ id: '1', tradeId: '100', reviewerId: '7', rating: 5, comment: long, createdAt: null }]))
    const r = await createReview(c, { reviewerId: 7, tradeId: 100, rating: 5, comment: long })
    assert.equal(r.comment, long)
    assert.deepEqual(c.calls[2].params, [100, 7, 5, long])
  })
})

describe('平均分四舍五入边界', () => {
  test('评分汇总 4.24 → 4.2（向下舍入）', async () => {
    const c = mockClient()
    c.enqueue(row([{ count: '5', avg: '4.24', r1: '0', r2: '0', r3: '1', r4: '2', r5: '2' }]))
    const s = await ratingSummary(c, { itemId: 'item:1' })
    assert.equal(s.avg, 4.2)
    assert.equal(s.count, 5)
  })

  test('评分汇总 avg 为 null：归 0', async () => {
    const c = mockClient()
    c.enqueue(row([{ count: '0', avg: null, r1: '0', r2: '0', r3: '0', r4: '0', r5: '0' }]))
    const s = await ratingSummary(c, { itemId: 'item:1' })
    assert.equal(s.avg, 0)
    assert.equal(s.count, 0)
  })

  test('卖家信誉 4.25 → 4.3（向上舍入）', async () => {
    const c = mockClient()
    c.enqueue(row([{ count: '4', avg: '4.25' }]))
    const r = await sellerRating(c, { sellerId: 8 })
    assert.equal(r.avg, 4.3)
    assert.equal(r.count, 4)
  })
})
