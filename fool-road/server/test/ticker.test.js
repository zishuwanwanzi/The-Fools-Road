import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient } from './helpers/mock-client.js'
import { getTicker, getKline, getDepth, listTickers } from '../src/services/ticker.js'

// 用 mockClient 白盒驱动：enqueue 预置 rows，query 返回 rows 数组（对齐 db.js 的 query 语义）
function mockDb() {
  const c = mockClient()
  return {
    calls: c.calls,
    enqueue(rows) {
      c.enqueue({ rows, rowCount: rows.length })
      return this
    },
    async query(text, params) {
      const r = await c.query(text, params)
      return r.rows
    }
  }
}

describe('getTicker', () => {
  test('聚合 24h 行情：last/high/low/volume/amount/tradeCount 与涨跌幅', async () => {
    const db = mockDb()
    db.enqueue([{ volume: '30', amount: '1200', tradeCount: 4, high: '55', low: '10', lastPrice: '40' }])
    db.enqueue([{ prevClose: '30' }])

    const t = await getTicker(db, { itemId: 'item:1' })
    assert.deepEqual(t, {
      itemId: 'item:1',
      lastPrice: 40,
      change: 10,
      changePercent: 33.33,
      high: 55,
      low: 10,
      volume: 30,
      amount: 1200,
      tradeCount: 4
    })
    assert.match(db.calls[0].text, /FROM market_trades/)
    assert.match(db.calls[0].text, /interval '24 hours'/)
    assert.deepEqual(db.calls[0].params, ['item:1'])
  })

  test('无 prevClose：change 与 changePercent 为 0', async () => {
    const db = mockDb()
    db.enqueue([{ volume: '30', amount: '1200', tradeCount: 4, high: '55', low: '10', lastPrice: '40' }])
    db.enqueue([])

    const t = await getTicker(db, { itemId: 'item:1' })
    assert.equal(t.lastPrice, 40)
    assert.equal(t.change, 0)
    assert.equal(t.changePercent, 0)
  })

  test('无成交：返回全 0 ticker，且不再查询 prevClose', async () => {
    const db = mockDb()
    db.enqueue([])

    const t = await getTicker(db, { itemId: 'item:1' })
    assert.deepEqual(t, {
      itemId: 'item:1',
      lastPrice: 0, change: 0, changePercent: 0,
      high: 0, low: 0, volume: 0, amount: 0, tradeCount: 0
    })
    assert.equal(db.calls.length, 1)
  })
})

describe('getKline', () => {
  test('按小时分组：open/close/high/low/volume 数值化，time 透传', async () => {
    const db = mockDb()
    db.enqueue([
      { time: '2024-01-01T00:00:00.000Z', open: '10', high: '20', low: '5', close: '15', volume: '100' },
      { time: '2024-01-01T01:00:00.000Z', open: '15', high: '30', low: '15', close: '25', volume: '200' }
    ])

    const list = await getKline(db, { itemId: 'item:1', period: '1h', limit: 100 })
    assert.deepEqual(list, [
      { time: '2024-01-01T00:00:00.000Z', open: 10, high: 20, low: 5, close: 15, volume: 100 },
      { time: '2024-01-01T01:00:00.000Z', open: 15, high: 30, low: 15, close: 25, volume: 200 }
    ])
    assert.deepEqual(db.calls[0].params, ['item:1', 100])
    assert.match(db.calls[0].text, /date_trunc\('hour', created_at\)/)
    assert.match(db.calls[0].text, /array_agg/)
  })

  test('按天分组：date_trunc 使用 day', async () => {
    const db = mockDb()
    db.enqueue([{ time: '2024-01-01T00:00:00.000Z', open: '10', high: '20', low: '5', close: '15', volume: '100' }])

    const list = await getKline(db, { itemId: 'item:1', period: '1d', limit: 30 })
    assert.deepEqual(db.calls[0].params, ['item:1', 30])
    assert.equal(list.length, 1)
    assert.match(db.calls[0].text, /date_trunc\('day', created_at\)/)
  })

  test('1 分钟周期：date_trunc 使用 minute', async () => {
    const db = mockDb()
    db.enqueue([{ time: '2024-01-01T00:00:00.000Z', open: '10', high: '20', low: '5', close: '15', volume: '100' }])

    const list = await getKline(db, { itemId: 'item:1', period: '1m', limit: 60 })
    assert.equal(list.length, 1)
    assert.deepEqual(db.calls[0].params, ['item:1', 60])
    assert.match(db.calls[0].text, /date_trunc\('minute', created_at\)/)
  })

  test('5 分钟周期：小时截断 + 分钟除 5 取整分桶', async () => {
    const db = mockDb()
    db.enqueue([{ time: '2024-01-01T00:00:00.000Z', open: '10', high: '20', low: '5', close: '15', volume: '100' }])

    await getKline(db, { itemId: 'item:1', period: '5m', limit: 50 })
    assert.deepEqual(db.calls[0].params, ['item:1', 50])
    assert.match(db.calls[0].text, /date_trunc\('hour', created_at\)/)
    assert.match(db.calls[0].text, /EXTRACT\(minute FROM created_at\)::int \/ 5/)
    assert.match(db.calls[0].text, /interval '5 minutes'/)
  })

  test('周线周期：date_trunc 使用 week', async () => {
    const db = mockDb()
    db.enqueue([{ time: '2024-01-01T00:00:00.000Z', open: '10', high: '20', low: '5', close: '15', volume: '100' }])

    await getKline(db, { itemId: 'item:1', period: '1w', limit: 20 })
    assert.deepEqual(db.calls[0].params, ['item:1', 20])
    assert.match(db.calls[0].text, /date_trunc\('week', created_at\)/)
  })

  test('未知周期回退 1h', async () => {
    const db = mockDb()
    db.enqueue([{ time: '2024-01-01T00:00:00.000Z', open: '10', high: '20', low: '5', close: '15', volume: '100' }])

    await getKline(db, { itemId: 'item:1', period: '3d', limit: 10 })
    assert.deepEqual(db.calls[0].params, ['item:1', 10])
    assert.match(db.calls[0].text, /date_trunc\('hour', created_at\)/)
  })
})

describe('getDepth', () => {
  test('卖盘升序 / 买盘降序，含累计数量', async () => {
    const db = mockDb()
    db.enqueue([
      { price: '10', quantity: '5', cumulative: '5' },
      { price: '11', quantity: '3', cumulative: '8' }
    ])
    db.enqueue([
      { price: '9', quantity: '4', cumulative: '4' },
      { price: '8', quantity: '6', cumulative: '10' }
    ])

    const d = await getDepth(db, { itemId: 'item:1', depth: 10 })
    assert.deepEqual(d, {
      itemId: 'item:1',
      asks: [
        { price: 10, quantity: 5, cumulative: 5 },
        { price: 11, quantity: 3, cumulative: 8 }
      ],
      bids: [
        { price: 9, quantity: 4, cumulative: 4 },
        { price: 8, quantity: 6, cumulative: 10 }
      ]
    })
    // 卖盘：listing + price ASC；买盘：buy_order + price DESC，累计用窗口函数在 SQL 完成
    assert.match(db.calls[0].text, /type = 'listing'/)
    assert.match(db.calls[0].text, /OVER \(ORDER BY price ASC\)/)
    assert.match(db.calls[0].text, /ORDER BY price ASC/)
    assert.match(db.calls[1].text, /type = 'buy_order'/)
    assert.match(db.calls[1].text, /ORDER BY price DESC/)
    assert.deepEqual(db.calls[0].params, ['item:1', 10])
  })
})

describe('listTickers', () => {
  test('按成交额排序返回，逐项映射 change/changePercent（含无 prevClose）', async () => {
    const db = mockDb()
    // SQL 已 ORDER BY amount DESC，模拟已排序的结果集
    db.enqueue([
      { itemId: 'item:1', volume: '30', amount: '1200', tradeCount: 4, high: '55', low: '10', lastPrice: '40', prevClose: '30' },
      { itemId: 'item:2', volume: '10', amount: '500', tradeCount: 2, high: '50', low: '40', lastPrice: '50', prevClose: '40' },
      { itemId: 'item:3', volume: '1', amount: '70', tradeCount: 1, high: '70', low: '70', lastPrice: '70', prevClose: null }
    ])

    const list = await listTickers(db, { limit: 50 })
    assert.equal(list.length, 3)
    assert.deepEqual(list[0], {
      itemId: 'item:1', lastPrice: 40, change: 10, changePercent: 33.33,
      high: 55, low: 10, volume: 30, amount: 1200, tradeCount: 4
    })
    assert.equal(list[1].itemId, 'item:2')
    assert.equal(list[1].change, 10)
    assert.equal(list[1].changePercent, 25)
    // 无 prevClose：涨跌额/涨跌幅记 0
    assert.equal(list[2].itemId, 'item:3')
    assert.equal(list[2].change, 0)
    assert.equal(list[2].changePercent, 0)
    assert.match(db.calls[0].text, /ORDER BY a\.amount DESC/)
    assert.deepEqual(db.calls[0].params, [50])
  })
})
