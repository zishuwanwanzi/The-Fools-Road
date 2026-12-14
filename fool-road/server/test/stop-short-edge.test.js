import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row } from './helpers/mock-client.js'
import { createStopOrder, cancelStopOrder, checkStopOrders } from '../src/services/stopOrder.js'
import { shortOpen, shortClose, liquidateShort } from '../src/services/shortSell.js'

// 止损单 + 做空的边界用例（补 stop-short.test.js 未覆盖的薄弱点）。
// 全部白盒驱动：用 mockClient 按 SQL 调用顺序预置返回值，断言真实行为。

function user(coins, extra = {}) {
  return { coins, coins_frozen: 0, coins_bank: 0, sequence: 9, ...extra }
}

function listing(over = {}) {
  return {
    id: 42, seller_id: 2, item_id: 'item:1', quantity: 10, price: 100,
    status: 'active', expire_at: null, filled_qty: 0, ...over
  }
}

function position(over = {}) {
  return {
    id: 77, user_id: 1, item_id: 'item:1', quantity: 10,
    entry_price: 100, margin: 500, sell_proceeds: 950,
    status: 'open', opened_at: null, closed_at: null, ...over
  }
}

function mutation() {
  return { rows: [], rowCount: 1 }
}

function enqueueMutations(c, count) {
  for (let i = 0; i < count; i++) c.enqueue(mutation())
}

// marketSell 单笔成交全序列（卖 quantity 个给一个求购单，buyer=2）
function enqueueMarketSell(c, { qty, price }) {
  c.enqueue(row([user(10000)]))
  c.enqueue(row([listing({ seller_id: 2, quantity: qty, price, filled_qty: 0 })]))
  c.enqueue(row([{ quantity: qty }]))
  c.enqueue(mutation())
  enqueueMutations(c, 2)
  enqueueMutations(c, 3)
  c.enqueue(row([user(0)]))
  c.enqueue(row([user(0, { coins_frozen: price * qty })]))
  enqueueMutations(c, 5)
  enqueueMutations(c, 2)
}

// marketBuy 单笔成交全序列（买 quantity 个从一张卖单，seller=2）
function enqueueMarketBuy(c, { qty, price, buyerCoins = 10000 }) {
  c.enqueue(row([user(buyerCoins)]))
  c.enqueue(row([listing({ seller_id: 2, quantity: qty, price, filled_qty: 0 })]))
  c.enqueue(row([user(buyerCoins)]))
  c.enqueue(row([user(0)]))
  enqueueMutations(c, 5)
  c.enqueue(row([{ user_id: 2, item_id: 'item:1', quantity: qty }]))
  enqueueMutations(c, 4)
  enqueueMutations(c, 2)
}

describe('止损单撤单边界', () => {
  test('撤已触发的止损单：抛 STOP_ORDER_NOT_AVAILABLE，不退回物品', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: 55, user_id: 1, status: 'triggered' }]))
    await assert.rejects(
      () => cancelStopOrder(c, { userId: 1, stopOrderId: 55 }),
      (e) => e.code === 'STOP_ORDER_NOT_AVAILABLE'
    )
    assert.equal(c.calls.length, 1) // 未走到 unescrowItem
  })

  test('撤已撤单的止损单：抛 STOP_ORDER_NOT_AVAILABLE', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: 55, user_id: 1, status: 'cancelled' }]))
    await assert.rejects(
      () => cancelStopOrder(c, { userId: 1, stopOrderId: 55 }),
      (e) => e.code === 'STOP_ORDER_NOT_AVAILABLE'
    )
  })

  test('撤不存在的止损单：抛 STOP_ORDER_NOT_FOUND', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })
    await assert.rejects(
      () => cancelStopOrder(c, { userId: 1, stopOrderId: 999 }),
      (e) => e.code === 'STOP_ORDER_NOT_FOUND'
    )
  })
})

describe('止损单挂单参数边界', () => {
  test('quantity 非法（0/负数/小数/NaN/字符串）：抛 BAD_QUANTITY，不发 SQL', async () => {
    for (const quantity of [0, -1, 1.5, NaN, '5']) {
      const c = mockClient()
      await assert.rejects(
        () => createStopOrder(c, { userId: 1, itemId: 'item:1', quantity, stopPrice: 90, txnId: 't' }),
        (e) => e.code === 'BAD_QUANTITY'
      )
      assert.equal(c.calls.length, 0)
    }
  })

  test('stopPrice 非法（0/负数/小数/NaN）：抛 BAD_PRICE，不发 SQL', async () => {
    for (const stopPrice of [0, -10, 1.5, NaN]) {
      const c = mockClient()
      await assert.rejects(
        () => createStopOrder(c, { userId: 1, itemId: 'item:1', quantity: 5, stopPrice, txnId: 't' }),
        (e) => e.code === 'BAD_PRICE'
      )
      assert.equal(c.calls.length, 0)
    }
  })

  test('物品不在背包（库存空）：escrowItem 抛 ITEM_NOT_AVAILABLE', async () => {
    const c = mockClient()
    c.enqueue(row([user(10000)]))      // gateAccess lockUser
    c.enqueue(row([{ id: 55 }]))       // INSERT stop_orders
    c.enqueue({ rows: [], rowCount: 0 }) // escrowItem SELECT inventory → 0 件
    await assert.rejects(
      () => createStopOrder(c, { userId: 1, itemId: 'item:1', quantity: 5, stopPrice: 90, txnId: 't' }),
      (e) => e.code === 'ITEM_NOT_AVAILABLE'
    )
  })
})

describe('止损单触发边界', () => {
  test('触发价恰好等于最新价：触发（unit == stop_price 不跳过）', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: 55, user_id: 1, item_id: 'item:1', quantity: 5, stop_price: 90 }]))
    c.enqueue(row([{ unit: '90' }]))                 // 最新价 == 触发价
    c.enqueue(row([{ user_id: 1, item_id: 'item:1', quantity: 5 }])) // unescrowItem SELECT
    c.enqueue(mutation())                            // unescrowItem INSERT inventory
    c.enqueue(mutation())                            // unescrowItem DELETE escrow
    enqueueMarketSell(c, { qty: 5, price: 100 })
    c.enqueue(mutation())                            // UPDATE triggered

    const n = await checkStopOrders(c)

    assert.equal(n, 1)
    assert.ok(c.calls.some((x) => x.text.includes("status = 'triggered'")))
  })

  test('最新价无成交记录（null）：跳过，不触发', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: 55, user_id: 1, item_id: 'item:1', quantity: 5, stop_price: 90 }]))
    c.enqueue({ rows: [], rowCount: 0 })             // latestPrice → null

    const n = await checkStopOrders(c)

    assert.equal(n, 0)
    assert.equal(c.calls.length, 2)
  })
})

describe('做空平仓边界', () => {
  test('平他人仓位：抛 SHORT_NOT_YOURS', async () => {
    const c = mockClient()
    c.enqueue(row([position({ user_id: 2 })]))
    await assert.rejects(
      () => shortClose(c, { userId: 1, positionId: 77, txnId: 't' }),
      (e) => e.code === 'SHORT_NOT_YOURS'
    )
  })

  test('平已平仓仓位：抛 SHORT_NOT_OPEN', async () => {
    const c = mockClient()
    c.enqueue(row([position({ status: 'closed' })]))
    await assert.rejects(
      () => shortClose(c, { userId: 1, positionId: 77, txnId: 't' }),
      (e) => e.code === 'SHORT_NOT_OPEN'
    )
  })

  test('平已爆仓仓位：抛 SHORT_NOT_OPEN', async () => {
    const c = mockClient()
    c.enqueue(row([position({ status: 'liquidated' })]))
    await assert.rejects(
      () => shortClose(c, { userId: 1, positionId: 77, txnId: 't' }),
      (e) => e.code === 'SHORT_NOT_OPEN'
    )
  })

  test('买回无对手盘：marketBuy 抛 NO_MARKET_OFFERS', async () => {
    const c = mockClient()
    c.enqueue(row([position()]))                       // SELECT short_positions FOR UPDATE
    c.enqueue(row([user(10000, { coins_frozen: 10000 })])) // unfreezeCoins(sellProceeds) lockUser
    c.enqueue(mutation())                              // unfreezeCoins UPDATE
    c.enqueue(row([user(10000, { coins_frozen: 10000 })])) // unfreezeCoins(margin) lockUser
    c.enqueue(mutation())                              // unfreezeCoins UPDATE
    c.enqueue(row([user(10000)]))                      // marketBuy gateAccess lockUser
    c.enqueue({ rows: [], rowCount: 0 })               // lockCounterOffers 空
    await assert.rejects(
      () => shortClose(c, { userId: 1, positionId: 77, txnId: 't' }),
      (e) => e.code === 'NO_MARKET_OFFERS'
    )
  })
})

describe('做空爆仓边界', () => {
  test('浮亏恰好等于保证金：触发爆仓（floatingLoss == margin）', async () => {
    const c = mockClient()
    c.enqueue(row([position()]))                       // SELECT FOR UPDATE
    c.enqueue(row([{ unit: '150' }]))                  // (150-100)*10 = 500 == margin 500
    c.enqueue(row([{ coins_frozen: 500 }]))            // forfeitFrozen SELECT
    c.enqueue(mutation())                              // forfeitFrozen UPDATE
    enqueueMutations(c, 2)                             // forfeitFrozen 2 流水
    c.enqueue(row([user(10000, { coins_frozen: 10000 })])) // unfreezeCoins(sellProceeds) lockUser
    c.enqueue(mutation())                              // unfreezeCoins UPDATE
    enqueueMarketBuy(c, { qty: 10, price: 150, buyerCoins: 10000 })
    c.enqueue(row([{ quantity: 10 }]))                 // consumeItem SELECT
    c.enqueue(mutation())                              // consumeItem DELETE
    enqueueMutations(c, 2)                             // consumeItem 2 流水
    c.enqueue(mutation())                              // UPDATE liquidated

    const r = await liquidateShort(c, { positionId: 77 })

    assert.deepEqual(r, { liquidated: true, closedPrice: 150 })
    assert.ok(c.calls.some((x) => x.text.includes('INSERT INTO coin_ledger') && x.params[1] === 'system:fee' && x.params[2] === 500))
  })
})

describe('做空开仓边界', () => {
  test('有效市价太低导致保证金为 0：抛 NO_MARKET_PRICE', async () => {
    const c = mockClient()
    c.enqueue(row([user(10000)])) // gateAccess lockUser
    c.enqueue(row([{ unit: '1' }])) // entryPrice=1，quantity=1 → margin=floor(0.5)=0
    await assert.rejects(
      () => shortOpen(c, { userId: 1, itemId: 'item:1', quantity: 1, txnId: 't' }),
      (e) => e.code === 'NO_MARKET_PRICE'
    )
  })

  test('保证金差 1 金币即不足：抛 INSUFFICIENT_COINS', async () => {
    const c = mockClient()
    c.enqueue(row([user(499)]))   // gateAccess：coins=499
    c.enqueue(row([{ unit: '100' }])) // margin = floor(100*10*50%) = 500
    c.enqueue(row([user(499)]))   // freezeCoins lockUser → 499 < 500
    await assert.rejects(
      () => shortOpen(c, { userId: 1, itemId: 'item:1', quantity: 10, txnId: 't' }),
      (e) => e.code === 'INSUFFICIENT_COINS'
    )
  })

  test('开仓数量非法：抛 BAD_QUANTITY，不发 SQL', async () => {
    for (const quantity of [0, -1, 1.5, NaN]) {
      const c = mockClient()
      await assert.rejects(
        () => shortOpen(c, { userId: 1, itemId: 'item:1', quantity, txnId: 't' }),
        (e) => e.code === 'BAD_QUANTITY'
      )
      assert.equal(c.calls.length, 0)
    }
  })
})
