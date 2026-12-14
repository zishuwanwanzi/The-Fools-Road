import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row } from './helpers/mock-client.js'
import {
  createReview, listReviews, listReviewsByTrade, ratingSummary, sellerRating
} from '../src/services/review.js'

// 交易评价服务层白盒测试：
// 重点断言评价者鉴权（buyer/seller）、rating 越界、重复评价幂等、平均分 1 位小数与星级分布、卖家信誉聚合。

describe('创建评价 createReview', () => {
  test('买家成功评价：校验成交方 → 查重 → 写入并返回', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: '100', buyerId: '7', sellerId: '8' }])) // 成交存在
    c.enqueue(row([]))                                            // 查重无记录
    c.enqueue(row([{ id: '1', tradeId: '100', reviewerId: '7', rating: 5, comment: '灵性充足', createdAt: '2026-01-01T00:00:00Z' }]))

    const r = await createReview(c, { reviewerId: 7, tradeId: 100, rating: 5, comment: '灵性充足' })
    assert.equal(r.id, '1')
    assert.equal(r.tradeId, 100)
    assert.equal(r.reviewerId, 7)
    assert.equal(r.rating, 5)
    assert.equal(r.comment, '灵性充足')
    assert.deepEqual(c.calls[0].params, [100])
    assert.deepEqual(c.calls[1].params, [100, 7])
    assert.deepEqual(c.calls[2].params, [100, 7, 5, '灵性充足'])
    assert.match(c.calls[2].text, /INSERT INTO trade_reviews/)
  })

  test('卖家也可评价（reviewer 命中 seller）', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: '100', buyerId: '7', sellerId: '8' }]))
    c.enqueue(row([]))
    c.enqueue(row([{ id: '2', tradeId: '100', reviewerId: '8', rating: 4, comment: null, createdAt: '2026-01-01T00:00:00Z' }]))

    const r = await createReview(c, { reviewerId: 8, tradeId: 100, rating: 4 })
    assert.equal(r.rating, 4)
    assert.deepEqual(c.calls[2].params, [100, 8, 4, null])
  })

  test('成交不存在：抛 TRADE_NOT_FOUND', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })
    await assert.rejects(
      () => createReview(c, { reviewerId: 7, tradeId: 999, rating: 5 }),
      (e) => e.code === 'TRADE_NOT_FOUND'
    )
  })

  test('非交易方不能评价：抛 NOT_TRADE_PARTY', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: '100', buyerId: '7', sellerId: '8' }]))
    await assert.rejects(
      () => createReview(c, { reviewerId: 9, tradeId: 100, rating: 5 }),
      (e) => e.code === 'NOT_TRADE_PARTY'
    )
    // 只走到取成交那一步，不再查重/写入
    assert.equal(c.calls.length, 1)
  })

  test('重复评价：抛 ALREADY_REVIEWED', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: '100', buyerId: '7', sellerId: '8' }]))
    c.enqueue(row([{ id: '5' }])) // 已存在该 reviewer 对同笔成交的评价
    await assert.rejects(
      () => createReview(c, { reviewerId: 7, tradeId: 100, rating: 5 }),
      (e) => e.code === 'ALREADY_REVIEWED'
    )
  })

  test('rating 越界（0 / 6）抛 INVALID_RATING，且不发任何 SQL', async () => {
    for (const rating of [0, 6]) {
      const c = mockClient()
      await assert.rejects(
        () => createReview(c, { reviewerId: 7, tradeId: 100, rating }),
        (e) => e.code === 'INVALID_RATING'
      )
      assert.equal(c.calls.length, 0)
    }
  })

  test('rating 非整数（3.5）抛 INVALID_RATING', async () => {
    const c = mockClient()
    await assert.rejects(
      () => createReview(c, { reviewerId: 7, tradeId: 100, rating: 3.5 }),
      (e) => e.code === 'INVALID_RATING'
    )
    assert.equal(c.calls.length, 0)
  })
})

describe('物品评价列表 listReviews', () => {
  test('JOIN users 取昵称，rating 转 Number，并返回平均分', async () => {
    const c = mockClient()
    c.enqueue(row([{
      id: '1', tradeId: '100', reviewerId: '7', rating: '5', comment: '很好',
      createdAt: '2026-01-01T00:00:00Z', reviewerName: '买家甲'
    }]))
    c.enqueue(row([{ avg: '4.5' }]))

    const res = await listReviews(c, { itemId: 'item:1', limit: 20 })
    assert.equal(res.list.length, 1)
    assert.equal(res.list[0].rating, 5)
    assert.equal(res.list[0].reviewerName, '买家甲')
    assert.equal(res.avg, 4.5)
    assert.deepEqual(c.calls[0].params, ['item:1', 20])
    assert.deepEqual(c.calls[1].params, ['item:1'])
    assert.match(c.calls[0].text, /JOIN users u ON u\.id = tr\.reviewer_id/)
    assert.match(c.calls[0].text, /t\.item_id = \$1/)
  })

  test('无评价时平均分为 0', async () => {
    const c = mockClient()
    c.enqueue(row([]))
    c.enqueue(row([]))
    const res = await listReviews(c, { itemId: 'item:1' })
    assert.deepEqual(res.list, [])
    assert.equal(res.avg, 0)
  })
})

describe('某成交评价 listReviewsByTrade', () => {
  test('按 tradeId 过滤并返回评价者昵称', async () => {
    const c = mockClient()
    c.enqueue(row([{
      id: '1', tradeId: '100', reviewerId: '8', rating: '4', comment: null,
      createdAt: null, reviewerName: '卖家乙'
    }]))
    const list = await listReviewsByTrade(c, { tradeId: 100 })
    assert.equal(list.length, 1)
    assert.equal(list[0].rating, 4)
    assert.equal(list[0].reviewerName, '卖家乙')
    assert.deepEqual(c.calls[0].params, [100])
    assert.match(c.calls[0].text, /WHERE tr\.trade_id = \$1/)
  })
})

describe('物品评分汇总 ratingSummary', () => {
  test('平均分保留 1 位小数 + 各星级分布', async () => {
    const c = mockClient()
    c.enqueue(row([{ count: '4', avg: '4.25', r1: '0', r2: '0', r3: '1', r4: '2', r5: '1' }]))

    const s = await ratingSummary(c, { itemId: 'item:1' })
    assert.equal(s.avg, 4.3)
    assert.equal(s.count, 4)
    assert.deepEqual(s.distribution, { 1: 0, 2: 0, 3: 1, 4: 2, 5: 1 })
    assert.deepEqual(c.calls[0].params, ['item:1'])
    assert.match(c.calls[0].text, /COUNT\(\*\) FILTER \(WHERE tr\.rating = 1\)/)
  })

  test('无评价：平均分 0、计数 0、分布全 0', async () => {
    const c = mockClient()
    c.enqueue(row([]))
    const s = await ratingSummary(c, { itemId: 'item:1' })
    assert.equal(s.avg, 0)
    assert.equal(s.count, 0)
    assert.deepEqual(s.distribution, { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 })
  })
})

describe('卖家信誉 sellerRating', () => {
  test('聚合其卖出物品的平均评分与评价数', async () => {
    const c = mockClient()
    c.enqueue(row([{ count: '3', avg: '4.0' }]))

    const r = await sellerRating(c, { sellerId: 8 })
    assert.equal(r.avg, 4)
    assert.equal(r.count, 3)
    assert.deepEqual(c.calls[0].params, [8])
    assert.match(c.calls[0].text, /t\.seller_id = \$1/)
  })

  test('无成交评价：平均分 0、计数 0', async () => {
    const c = mockClient()
    c.enqueue(row([]))
    const r = await sellerRating(c, { sellerId: 8 })
    assert.equal(r.avg, 0)
    assert.equal(r.count, 0)
  })
})
