import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row } from './helpers/mock-client.js'
import {
  listWatchlist,
  addToWatchlist,
  removeFromWatchlist,
  isWatchlisted,
  watchlistCount
} from '../src/services/watchlist.js'

const NOW = 1700000000000

// 构造一条收藏行（snake_case，与 watchlist JOIN items + 均价子查询结果一致）
function watchRow(over = {}) {
  return {
    item_id: 'mat_seq9_1',
    name: '序列九魔药主材',
    category: 'material',
    career: '占卜家',
    seq: 9,
    rarity: 'common',
    avg_price: '1200',
    created_at: new Date(NOW).toISOString(),
    ...over
  }
}

describe('addToWatchlist（收藏）', () => {
  test('首次收藏：插入并返回 alreadyWatchlisted=false', async () => {
    const c = mockClient()
    c.enqueue(row([{ user_id: 1, item_id: 'mat_seq9_1', created_at: new Date(NOW).toISOString() }]))

    const r = await addToWatchlist(c, { userId: 1, itemId: 'mat_seq9_1' })

    assert.match(c.calls[0].text, /INSERT INTO watchlist/)
    assert.match(c.calls[0].text, /ON CONFLICT \(user_id, item_id\) DO NOTHING/)
    assert.deepEqual(c.calls[0].params, [1, 'mat_seq9_1'])
    assert.equal(r.itemId, 'mat_seq9_1')
    assert.equal(r.alreadyWatchlisted, false)
    assert.equal(r.addedAt, NOW)
  })

  test('重复收藏：UPSERT 不落新行，返回 alreadyWatchlisted=true', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 }) // ON CONFLICT DO NOTHING 无返回行

    const r = await addToWatchlist(c, { userId: 1, itemId: 'mat_seq9_1' })

    assert.equal(r.alreadyWatchlisted, true)
    assert.equal(r.addedAt, undefined)
  })
})

describe('removeFromWatchlist（取消收藏）', () => {
  test('删除成功返回 removed=true', async () => {
    const c = mockClient()
    c.enqueue(row([{ user_id: 1, item_id: 'mat_seq9_1' }]))

    const r = await removeFromWatchlist(c, { userId: 1, itemId: 'mat_seq9_1' })

    assert.match(c.calls[0].text, /DELETE FROM watchlist/)
    assert.deepEqual(c.calls[0].params, [1, 'mat_seq9_1'])
    assert.equal(r.removed, true)
  })

  test('本来就没收藏返回 removed=false', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })

    const r = await removeFromWatchlist(c, { userId: 1, itemId: 'mat_seq9_1' })

    assert.equal(r.removed, false)
  })
})

describe('isWatchlisted（是否已收藏）', () => {
  test('已收藏返回 true', async () => {
    const c = mockClient()
    c.enqueue(row([{ '?column?': 1 }]))

    const r = await isWatchlisted(c, { userId: 1, itemId: 'mat_seq9_1' })

    assert.match(c.calls[0].text, /SELECT 1 FROM watchlist/)
    assert.deepEqual(c.calls[0].params, [1, 'mat_seq9_1'])
    assert.equal(r, true)
  })

  test('未收藏返回 false', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })

    const r = await isWatchlisted(c, { userId: 1, itemId: 'mat_seq9_1' })

    assert.equal(r, false)
  })
})

describe('watchlistCount（收藏数量）', () => {
  test('COUNT 聚合转数字返回', async () => {
    const c = mockClient()
    c.enqueue(row([{ count: '3' }]))

    const r = await watchlistCount(c, { userId: 1 })

    assert.match(c.calls[0].text, /SELECT COUNT\(\*\)/)
    assert.deepEqual(c.calls[0].params, [1])
    assert.equal(r, 3)
  })
})

describe('listWatchlist（收藏列表）', () => {
  test('JOIN items 取展示字段 + 最近均价子查询，按收藏时间倒序', async () => {
    const c = mockClient()
    c.enqueue(row([
      watchRow({ item_id: 'mat_seq9_1', avg_price: '1200' }),
      watchRow({ item_id: 'art_seq8_2', name: '占卜家封印物', category: 'artifact', career: '占卜家', seq: 8, rarity: 'rare', avg_price: '9800', created_at: new Date(NOW - 1000).toISOString() })
    ]))

    const items = await listWatchlist(c, { userId: 1 })

    const sql = c.calls[0].text
    assert.match(sql, /JOIN items i ON i\.item_id = w\.item_id/)
    assert.match(sql, /FROM market_prices mp/)
    assert.match(sql, /ORDER BY mp\.day DESC/)
    assert.match(sql, /LIMIT 1/)
    assert.match(sql, /ORDER BY w\.created_at DESC/)
    assert.deepEqual(c.calls[0].params, [1])

    assert.equal(items.length, 2)
    assert.deepEqual(items[0], {
      itemId: 'mat_seq9_1',
      name: '序列九魔药主材',
      category: 'material',
      career: '占卜家',
      seq: 9,
      rarity: 'common',
      avgPrice: 1200,
      addedAt: NOW
    })
    assert.equal(items[1].itemId, 'art_seq8_2')
    assert.equal(items[1].avgPrice, 9800)
    assert.equal(items[1].seq, 8)
  })

  test('无行情时 avgPrice 为 null', async () => {
    const c = mockClient()
    c.enqueue(row([watchRow({ avg_price: null })]))
    const items = await listWatchlist(c, { userId: 1 })

    assert.equal(items[0].avgPrice, null)
  })
})
