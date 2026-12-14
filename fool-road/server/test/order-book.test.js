import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row } from './helpers/mock-client.js'
import { getOrderBook, buyListingPartial, marketBuy, marketSell, limitSell, limitBuy } from '../src/services/orderBook.js'

// 白盒驱动订单簿 / 部分成交 / 市价单。
// 这些服务函数只依赖传入的 client，不碰 getRiskConfig（db.js 共享连接），因此可用 mockClient 精确断言。

// users 行（与 lockUser 的 SELECT 字段一一对应）
function user(coins, extra = {}) {
  return { coins, coins_frozen: 0, coins_bank: 0, sequence: 9, ...extra }
}

// market_listings 行
function listing(over = {}) {
  return {
    id: 42, seller_id: 2, item_id: 'item:1', quantity: 10, price: 100,
    status: 'active', expire_at: null, filled_qty: 0, ...over
  }
}

// 预置 n 条「无返回值的写操作」
function enqueueMutations(c, count) {
  for (let i = 0; i < count; i++) c.enqueue({ rows: [], rowCount: 1 })
}

// 预置一次 transferWithFee(from, to)：lockUser(from) + lockUser(to) + 2 UPDATE + 3 流水
function enqueueTransfer(c) {
  c.enqueue(row([user(10000)])) // lockUser 较小 user_id（测试里多为买家）
  c.enqueue(row([user(0)]))     // lockUser 较大 user_id（卖家）
  enqueueMutations(c, 5)        // UPDATE from、UPDATE to、ledger from、ledger to、ledger fee
}

// 预置一次 partialSettleEscrow（部分成交，escrow.quantity > take）：SELECT + UPDATE + 2 流水 + INSERT
function enqueuePartialSettle(c) {
  c.enqueue(row([{ user_id: 2, item_id: 'item:1', quantity: 10 }])) // escrow SELECT
  enqueueMutations(c, 4)                                            // UPDATE escrow、ledger 卖家、ledger 买家、INSERT 库存
}

describe('getOrderBook 盘口', () => {
  test('卖盘升序聚合、买盘降序聚合，且扣除 filled_qty', async () => {
    const c = mockClient()
    c.enqueue(row([
      { price: '100', quantity: '7' },
      { price: '200', quantity: '3' }
    ]))
    c.enqueue(row([
      { price: '95', quantity: '5' },
      { price: '90', quantity: '0' } // 已全部成交的同价档应被过滤
    ]))

    const book = await getOrderBook(c, { itemId: 'item:1', depth: 5 })

    assert.deepEqual(book.asks, [
      { price: 100, quantity: 7 },
      { price: 200, quantity: 3 }
    ])
    assert.deepEqual(book.bids, [
      { price: 95, quantity: 5 }
    ])
    // 卖盘按价格升序、买盘按价格降序，且都按价格 GROUP BY、扣除 filled_qty
    assert.match(c.calls[0].text, /GROUP BY price/)
    assert.match(c.calls[0].text, /ORDER BY price ASC/)
    assert.match(c.calls[0].text, /quantity - COALESCE\(filled_qty, 0\)/)
    assert.match(c.calls[1].text, /ORDER BY price DESC/)
    assert.deepEqual(c.calls[0].params, ['item:1', 5])
  })

  test('depth 越界时收敛到 1~50', async () => {
    const c = mockClient()
    c.enqueue(row([]))
    c.enqueue(row([]))
    await getOrderBook(c, { itemId: 'item:1', depth: 999 })
    assert.deepEqual(c.calls[0].params, ['item:1', 50])
  })
})

describe('buyListingPartial 限价部分买入', () => {
  test('部分成交：listing 保持 active 且 filled_qty 递增', async () => {
    const c = mockClient()
    c.enqueue(row([user(10000)]))                                              // gateAccess lockUser(买家)
    c.enqueue(row([listing({ id: 42, seller_id: 2, quantity: 10, filled_qty: 0 })])) // SELECT listing FOR UPDATE
    enqueueTransfer(c)                                                          // transferWithFee(1,2,300,15)
    enqueuePartialSettle(c)                                                     // partialSettleEscrow（3 < 10）
    enqueueMutations(c, 2)                                                      // UPDATE market_listings + INSERT market_trades

    const r = await buyListingPartial(c, { buyerId: 1, listingId: 42, quantity: 3, txnId: 'tx1' })

    assert.deepEqual(r, {
      listingId: 42, itemId: 'item:1', quantity: 3, unitPrice: 100,
      total: 300, fee: 15, filled: 3, status: 'active'
    })
    const upd = c.calls.find((x) => x.text.includes('UPDATE market_listings'))
    assert.match(upd.text, /filled_qty = filled_qty \+ \$2/)
    assert.doesNotMatch(upd.text, /status = 'sold'/)
    assert.deepEqual(upd.params, [42, 3])
  })

  test('买满剩余数量：listing 变 sold', async () => {
    const c = mockClient()
    c.enqueue(row([user(10000)]))
    c.enqueue(row([listing({ id: 42, seller_id: 2, quantity: 10, filled_qty: 4 })])) // 剩余 6
    enqueueTransfer(c)
    c.enqueue(row([{ user_id: 2, item_id: 'item:1', quantity: 6 }])) // escrow 只剩 6，买满即 DELETE
    enqueueMutations(c, 4) // DELETE escrow + 2 流水 + INSERT 库存
    enqueueMutations(c, 2) // UPDATE listing + INSERT trade

    const r = await buyListingPartial(c, { buyerId: 1, listingId: 42, quantity: 6, txnId: 'tx2' })

    assert.equal(r.status, 'sold')
    assert.equal(r.filled, 10)
    const upd = c.calls.find((x) => x.text.includes('UPDATE market_listings'))
    assert.match(upd.text, /status = 'sold'/)
  })

  test('购买数量超过剩余：抛 LISTING_NOT_ENOUGH', async () => {
    const c = mockClient()
    c.enqueue(row([user(10000)]))
    c.enqueue(row([listing({ id: 42, seller_id: 2, quantity: 10, filled_qty: 8 })])) // 剩余 2
    await assert.rejects(
      () => buyListingPartial(c, { buyerId: 1, listingId: 42, quantity: 3, txnId: 'tx3' }),
      (e) => e.code === 'LISTING_NOT_ENOUGH'
    )
  })

  test('购买自己的挂单：抛 SELF_TRADE', async () => {
    const c = mockClient()
    c.enqueue(row([user(10000)]))
    c.enqueue(row([listing({ id: 42, seller_id: 1 })]))
    await assert.rejects(
      () => buyListingPartial(c, { buyerId: 1, listingId: 42, quantity: 1, txnId: 'tx4' }),
      (e) => e.code === 'SELF_TRADE'
    )
  })
})

describe('marketBuy 市价买入', () => {
  test('按最优价依次吃单并计算平均价与 5% 手续费', async () => {
    const c = mockClient()
    c.enqueue(row([user(10000)])) // gateAccess lockUser(买家)
    // 卖盘：A(100, 5) 最便宜，B(200, 5) 次之
    c.enqueue(row([
      listing({ id: 10, seller_id: 20, quantity: 5, price: 100, filled_qty: 0 }),
      listing({ id: 11, seller_id: 21, quantity: 5, price: 200, filled_qty: 0 })
    ]))

    // 执行 A：买 5 个 @100 → total 500 fee 25；escrow 5 个正好买满（DELETE）
    enqueueTransfer(c)
    c.enqueue(row([{ user_id: 20, item_id: 'item:1', quantity: 5 }]))
    enqueueMutations(c, 4) // DELETE escrow + 2 流水 + INSERT 库存
    enqueueMutations(c, 2) // UPDATE listing A sold + INSERT trade A

    // 执行 B：买 2 个 @200 → total 400 fee 20；escrow 5 个部分成交（UPDATE）
    enqueueTransfer(c)
    c.enqueue(row([{ user_id: 21, item_id: 'item:1', quantity: 5 }]))
    enqueueMutations(c, 4) // UPDATE escrow + 2 流水 + INSERT 库存
    enqueueMutations(c, 2) // UPDATE listing B filled_qty + INSERT trade B

    const r = await marketBuy(c, { buyerId: 1, itemId: 'item:1', quantity: 7, txnId: 'tx5' })

    assert.deepEqual(r, {
      filled: 7,
      avgPrice: 128, // floor(900 / 7)
      totalCost: 900, // 5*100 + 2*200
      fee: 45,        // 25 + 20
      executions: [
        { listingId: 10, quantity: 5, price: 100 },
        { listingId: 11, quantity: 2, price: 200 }
      ]
    })
    // A 买满 sold，B 部分成交仍 active
    const updates = c.calls.filter((x) => x.text.includes('UPDATE market_listings'))
    assert.equal(updates.length, 2)
    assert.match(updates[0].text, /status = 'sold'/)
    assert.doesNotMatch(updates[1].text, /status = 'sold'/)
    assert.match(updates[1].text, /filled_qty = filled_qty \+ \$2/)
  })

  test('跳过自己的卖单', async () => {
    const c = mockClient()
    c.enqueue(row([user(10000)]))
    // 只有自己的卖单
    c.enqueue(row([listing({ id: 10, seller_id: 1, quantity: 5, price: 100 })]))
    await assert.rejects(
      () => marketBuy(c, { buyerId: 1, itemId: 'item:1', quantity: 5, txnId: 'tx6' }),
      (e) => e.code === 'NO_MARKET_OFFERS'
    )
  })

  test('无对手单：抛 NO_MARKET_OFFERS', async () => {
    const c = mockClient()
    c.enqueue(row([user(10000)]))
    c.enqueue({ rows: [], rowCount: 0 })
    await assert.rejects(
      () => marketBuy(c, { buyerId: 1, itemId: 'item:1', quantity: 1, txnId: 'tx7' }),
      (e) => e.code === 'NO_MARKET_OFFERS'
    )
  })
})

describe('marketSell 市价卖出', () => {
  test('填求购单：按买一价成交并计算手续费', async () => {
    const c = mockClient()
    c.enqueue(row([user(10000)])) // gateAccess lockUser(卖家)
    // 买盘：求购单（seller_id 字段存买家 id=2），价格 100 数量 10
    c.enqueue(row([
      listing({ id: 50, seller_id: 2, quantity: 10, price: 100, filled_qty: 0 })
    ]))

    // consumeItem(卖家 1, 3)：SELECT 库存(10) + UPDATE 库存 + 2 流水
    c.enqueue(row([{ quantity: 10 }]))
    c.enqueue({ rows: [], rowCount: 1 })
    enqueueMutations(c, 2)
    // grantItem(买家 2, 3)：INSERT 库存 + 2 流水
    enqueueMutations(c, 3)
    // settleFrozenToSeller(买家 2 → 卖家 1, 300, 15)：lockUser(1) + lockUser(2) + 2 UPDATE + 3 流水
    c.enqueue(row([user(0)]))                          // lockUser 较小(卖家 1)
    c.enqueue(row([user(0, { coins_frozen: 500 })]))   // lockUser 较大(买家 2)
    enqueueMutations(c, 5)
    // UPDATE listing filled_qty + INSERT trade
    enqueueMutations(c, 2)

    const r = await marketSell(c, { sellerId: 1, itemId: 'item:1', quantity: 3, txnId: 'tx8' })

    assert.deepEqual(r, {
      filled: 3,
      avgPrice: 100,
      totalProceeds: 300,
      fee: 15,
      executions: [{ listingId: 50, quantity: 3, price: 100 }]
    })
    const upd = c.calls.find((x) => x.text.includes('UPDATE market_listings'))
    assert.match(upd.text, /filled_qty = filled_qty \+ \$2/)
    assert.doesNotMatch(upd.text, /status = 'sold'/)
    // 确认走的是 consumeItem/grantItem + settleFrozenToSeller（不依赖整单 settleEscrow）
    assert.ok(c.calls.some((x) => x.text.includes('FROM inventory WHERE user_id')))
    assert.ok(c.calls.some((x) => x.text.includes('coins_frozen = coins_frozen - ')))
  })

  test('买满求购单：listing 变 sold', async () => {
    const c = mockClient()
    c.enqueue(row([user(10000)]))
    c.enqueue(row([listing({ id: 50, seller_id: 2, quantity: 10, price: 100, filled_qty: 7 })])) // 剩余 3
    c.enqueue(row([{ quantity: 10 }])) // consumeItem SELECT
    c.enqueue({ rows: [], rowCount: 1 }) // consumeItem UPDATE
    enqueueMutations(c, 2) // consumeItem 2 流水
    enqueueMutations(c, 3) // grantItem
    c.enqueue(row([user(0)]))
    c.enqueue(row([user(0, { coins_frozen: 500 })]))
    enqueueMutations(c, 5) // settleFrozenToSeller
    enqueueMutations(c, 2) // UPDATE listing + INSERT trade

    const r = await marketSell(c, { sellerId: 1, itemId: 'item:1', quantity: 3, txnId: 'tx9' })
    assert.equal(r.filled, 3)
    const upd = c.calls.find((x) => x.text.includes('UPDATE market_listings'))
    assert.match(upd.text, /status = 'sold'/)
  })
})

describe('buyListingPartial 边界：状态与金额', () => {
  test('挂单不存在：抛 LISTING_NOT_FOUND', async () => {
    const c = mockClient()
    c.enqueue(row([user(10000)]))        // gateAccess
    c.enqueue({ rows: [], rowCount: 0 }) // SELECT listing FOR UPDATE
    await assert.rejects(
      () => buyListingPartial(c, { buyerId: 1, listingId: 999, quantity: 1, txnId: 't' }),
      (e) => e.code === 'LISTING_NOT_FOUND'
    )
  })

  test('挂单已 sold：抛 LISTING_NOT_AVAILABLE', async () => {
    const c = mockClient()
    c.enqueue(row([user(10000)]))
    c.enqueue(row([listing({ status: 'sold' })]))
    await assert.rejects(
      () => buyListingPartial(c, { buyerId: 1, listingId: 42, quantity: 1, txnId: 't' }),
      (e) => e.code === 'LISTING_NOT_AVAILABLE'
    )
  })

  test('挂单已过期：抛 LISTING_EXPIRED', async () => {
    const c = mockClient()
    c.enqueue(row([user(10000)]))
    c.enqueue(row([listing({ expire_at: new Date(Date.now() - 1000) })]))
    await assert.rejects(
      () => buyListingPartial(c, { buyerId: 1, listingId: 42, quantity: 1, txnId: 't' }),
      (e) => e.code === 'LISTING_EXPIRED'
    )
  })

  test('老数据 filled_qty 为 null 按 0 兜底，买满变 sold', async () => {
    const c = mockClient()
    c.enqueue(row([user(10000)]))
    c.enqueue(row([listing({ filled_qty: null, quantity: 10 })]))
    enqueueTransfer(c)
    enqueuePartialSettle(c)
    enqueueMutations(c, 2)

    const r = await buyListingPartial(c, { buyerId: 1, listingId: 42, quantity: 10, txnId: 't' })
    assert.equal(r.status, 'sold')
    assert.equal(r.filled, 10)
  })

  test('手续费向下取整：成交总价 99 的手续费为 4', async () => {
    const c = mockClient()
    c.enqueue(row([user(10000)]))
    c.enqueue(row([listing({ price: 99, quantity: 10 })]))
    enqueueTransfer(c)
    enqueuePartialSettle(c)
    enqueueMutations(c, 2)

    const r = await buyListingPartial(c, { buyerId: 1, listingId: 42, quantity: 1, txnId: 't' })
    assert.equal(r.total, 99)
    assert.equal(r.fee, 4) // 99 * 5% = 4.95 -> 向下取整 4
  })
})

describe('盘口与市价单边界', () => {
  test('getOrderBook depth 为负数时收敛到 1', async () => {
    const c = mockClient()
    c.enqueue(row([]))
    c.enqueue(row([]))
    await getOrderBook(c, { itemId: 'item:1', depth: -5 })
    assert.deepEqual(c.calls[0].params, ['item:1', 1])
  })

  test('marketBuy 对手单不足：吃单到空返回部分成交，不抛错', async () => {
    const c = mockClient()
    c.enqueue(row([user(10000)])) // gateAccess 买家
    // 只有一个 5 张的卖单，但想买 10
    c.enqueue(row([listing({ id: 10, seller_id: 20, quantity: 5, price: 100 })]))

    enqueueTransfer(c)
    c.enqueue(row([{ user_id: 20, item_id: 'item:1', quantity: 5 }])) // escrow 5 张，买满 DELETE
    enqueueMutations(c, 4) // DELETE escrow + 2 流水 + INSERT 库存
    enqueueMutations(c, 2) // UPDATE listing sold + INSERT trade

    const r = await marketBuy(c, { buyerId: 1, itemId: 'item:1', quantity: 10, txnId: 't' })
    assert.equal(r.filled, 5)
    assert.equal(r.totalCost, 500)
    assert.equal(r.fee, 25)
    const upd = c.calls.find((x) => x.text.includes('UPDATE market_listings'))
    assert.match(upd.text, /status = 'sold'/)
  })

  test('marketSell 只有自己的求购单：跳过并抛 NO_MARKET_OFFERS', async () => {
    const c = mockClient()
    c.enqueue(row([user(10000)])) // gateAccess 卖家
    // 求购单的 seller_id 字段存买家 id，这里等于自己
    c.enqueue(row([listing({ id: 50, seller_id: 1, quantity: 10, price: 100 })]))
    await assert.rejects(
      () => marketSell(c, { sellerId: 1, itemId: 'item:1', quantity: 3, txnId: 't' }),
      (e) => e.code === 'NO_MARKET_OFFERS'
    )
  })
})

describe('limitSell 限价卖出撮合', () => {
  test('撮合买单：成交价取对方求购价（被动方价格），全部成交', async () => {
    const c = mockClient()
    c.enqueue(row([user(10000)])) // gateAccess lockUser(卖家 1)
    // 买单簿：求购单（seller_id 字段存买家 id=2），价格 100 >= 我卖价 90
    c.enqueue(row([
      listing({ id: 50, seller_id: 2, quantity: 10, price: 100, filled_qty: 0 })
    ]))

    // 执行：卖 3 个 @100 → total 300 fee 15
    c.enqueue(row([{ quantity: 10 }])) // consumeItem SELECT 库存
    enqueueMutations(c, 3)              // consumeItem UPDATE/DELETE + 2 流水
    enqueueMutations(c, 3)              // grantItem INSERT + 2 流水
    c.enqueue(row([user(0)]))           // settleFrozenToSeller lockUser 较小(卖家 1)
    c.enqueue(row([user(0, { coins_frozen: 500 })])) // lockUser 较大(买家 2)
    enqueueMutations(c, 5)              // settleFrozenToSeller 2 UPDATE + 3 流水
    enqueueMutations(c, 2)              // markFilled UPDATE + recordTrade INSERT

    const r = await limitSell(c, { sellerId: 1, itemId: 'item:1', quantity: 3, price: 90, txnId: 'tx10' })

    assert.deepEqual(r, {
      filled: 3,
      remaining: 0,
      avgPrice: 100,
      executions: [{ listingId: 50, quantity: 3, price: 100 }]
    })
    // 成交价取被动方（买单）价格 100，而非我方卖价 90
    assert.equal(r.executions[0].price, 100)
  })

  test('部分成交后剩余挂成 listing 并托管物品', async () => {
    const c = mockClient()
    c.enqueue(row([user(10000)])) // gateAccess lockUser(卖家 1)
    // 买单簿只剩 3 个可成交（quantity=10, filled_qty=7）
    c.enqueue(row([
      listing({ id: 50, seller_id: 2, quantity: 10, price: 100, filled_qty: 7 })
    ]))

    // 执行：卖 3 个 @100（买满求购单）
    c.enqueue(row([{ quantity: 10 }]))
    enqueueMutations(c, 3) // consumeItem
    enqueueMutations(c, 3) // grantItem
    c.enqueue(row([user(0)]))
    c.enqueue(row([user(0, { coins_frozen: 500 })]))
    enqueueMutations(c, 5) // settleFrozenToSeller
    enqueueMutations(c, 2) // markFilled(sold) + recordTrade

    // 剩余 2 个挂 listing：INSERT + escrowItem(SELECT 库存 + UPDATE + INSERT escrow)
    c.enqueue(row([{ id: 99 }]))
    c.enqueue(row([{ quantity: 10 }])) // escrowItem SELECT 库存
    enqueueMutations(c, 2)              // escrowItem UPDATE + INSERT escrow

    const r = await limitSell(c, { sellerId: 1, itemId: 'item:1', quantity: 5, price: 90, txnId: 'tx11' })

    assert.deepEqual(r, {
      filled: 3,
      remaining: 2,
      avgPrice: 100,
      executions: [{ listingId: 50, quantity: 3, price: 100 }]
    })
    // 剩余挂成限价卖单，价格=我方限价 90，数量=剩余 2
    const ins = c.calls.find((x) => x.text.includes("VALUES ('listing'") && x.text.includes('RETURNING id'))
    assert.ok(ins)
    assert.equal(ins.params[2], 2)
    assert.equal(ins.params[3], 90)
    // 剩余物品进了托管
    assert.ok(c.calls.some((x) => x.text.includes('INSERT INTO escrow_items')))
  })

  test('无匹配：全额挂成 listing，不成交', async () => {
    const c = mockClient()
    c.enqueue(row([user(10000)])) // gateAccess lockUser(卖家 1)
    c.enqueue({ rows: [], rowCount: 0 }) // 买单簿无 price >= 200 的求购单

    // 全额 5 个挂 listing
    c.enqueue(row([{ id: 99 }]))
    c.enqueue(row([{ quantity: 10 }]))
    enqueueMutations(c, 2)

    const r = await limitSell(c, { sellerId: 1, itemId: 'item:1', quantity: 5, price: 200, txnId: 'tx12' })

    assert.deepEqual(r, { filled: 0, remaining: 5, avgPrice: 0, executions: [] })
    const ins = c.calls.find((x) => x.text.includes("VALUES ('listing'") && x.text.includes('RETURNING id'))
    assert.ok(ins)
    assert.equal(ins.params[2], 5)
    assert.equal(ins.params[3], 200)
  })

  test('跳过自己的求购单：全额挂 listing', async () => {
    const c = mockClient()
    c.enqueue(row([user(10000)]))
    c.enqueue(row([listing({ id: 50, seller_id: 1, quantity: 10, price: 100 })])) // 自己的求购单

    c.enqueue(row([{ id: 99 }]))
    c.enqueue(row([{ quantity: 10 }]))
    enqueueMutations(c, 2)

    const r = await limitSell(c, { sellerId: 1, itemId: 'item:1', quantity: 5, price: 90, txnId: 'tx13' })
    assert.equal(r.filled, 0)
    assert.equal(r.remaining, 5)
  })
})

describe('limitBuy 限价买入撮合', () => {
  test('撮合卖单：成交价取对方卖价（被动方价格），按价格升序吃单', async () => {
    const c = mockClient()
    c.enqueue(row([user(10000)])) // gateAccess lockUser(买家 1)
    // 卖单簿：A(100,5) 最便宜，B(200,5) 次之，均 <= 我买价 200
    c.enqueue(row([
      listing({ id: 10, seller_id: 20, quantity: 5, price: 100, filled_qty: 0 }),
      listing({ id: 11, seller_id: 21, quantity: 5, price: 200, filled_qty: 0 })
    ]))

    // 执行 A：买 5 @100 → total 500 fee 25；escrow 5 正好买满 DELETE
    enqueueTransfer(c) // transferWithFee(1,20,500,25)
    c.enqueue(row([{ user_id: 20, item_id: 'item:1', quantity: 5 }])) // partialSettleEscrow SELECT
    enqueueMutations(c, 4) // partialSettleEscrow DELETE + 2 流水 + INSERT 库存
    enqueueMutations(c, 2) // markFilled sold + recordTrade

    // 执行 B：买 2 @200 → total 400 fee 20；escrow 5 部分成交 UPDATE
    enqueueTransfer(c)
    c.enqueue(row([{ user_id: 21, item_id: 'item:1', quantity: 5 }]))
    enqueueMutations(c, 4)
    enqueueMutations(c, 2)

    const r = await limitBuy(c, { buyerId: 1, itemId: 'item:1', quantity: 7, price: 200, txnId: 'tx14' })

    assert.deepEqual(r, {
      filled: 7,
      remaining: 0,
      avgPrice: 128,
      executions: [
        { listingId: 10, quantity: 5, price: 100 },
        { listingId: 11, quantity: 2, price: 200 }
      ]
    })
    // 成交价取被动方（卖单）价格，而非我方买价 200
    assert.deepEqual(r.executions.map((x) => x.price), [100, 200])
  })

  test('部分成交后剩余挂成 buy_order 并冻结金币', async () => {
    const c = mockClient()
    c.enqueue(row([user(10000)])) // gateAccess lockUser(买家 1)
    // 卖单簿只有一个 5 张的卖单，价格 100 <= 我买价 100
    c.enqueue(row([
      listing({ id: 10, seller_id: 20, quantity: 5, price: 100, filled_qty: 0 })
    ]))

    // 执行：买 5 @100
    enqueueTransfer(c)
    c.enqueue(row([{ user_id: 20, item_id: 'item:1', quantity: 5 }]))
    enqueueMutations(c, 4) // partialSettleEscrow DELETE
    enqueueMutations(c, 2) // markFilled sold + recordTrade

    // 剩余 2 个挂 buy_order：INSERT + freezeCoins(lockUser + UPDATE)
    c.enqueue(row([{ id: 99 }]))
    c.enqueue(row([user(10000)])) // freezeCoins lockUser(买家 1)
    enqueueMutations(c, 1)        // freezeCoins UPDATE

    const r = await limitBuy(c, { buyerId: 1, itemId: 'item:1', quantity: 7, price: 100, txnId: 'tx15' })

    assert.deepEqual(r, {
      filled: 5,
      remaining: 2,
      avgPrice: 100,
      executions: [{ listingId: 10, quantity: 5, price: 100 }]
    })
    // 剩余挂成限价买单，价格=我方限价 100，数量=剩余 2
    const ins = c.calls.find((x) => x.text.includes("VALUES ('buy_order'") && x.text.includes('RETURNING id'))
    assert.ok(ins)
    assert.equal(ins.params[2], 2)
    assert.equal(ins.params[3], 100)
    // 冻结金额 = 剩余数量 * 限价
    const freeze = c.calls.find((x) => x.text.includes('coins_frozen = coins_frozen +'))
    assert.ok(freeze)
    assert.deepEqual(freeze.params, [1, 200])
  })

  test('跳过自己的卖单：全额挂 buy_order', async () => {
    const c = mockClient()
    c.enqueue(row([user(10000)]))
    c.enqueue(row([listing({ id: 10, seller_id: 1, quantity: 5, price: 100 })])) // 自己的卖单

    c.enqueue(row([{ id: 99 }]))
    c.enqueue(row([user(10000)])) // freezeCoins lockUser
    enqueueMutations(c, 1)        // freezeCoins UPDATE

    const r = await limitBuy(c, { buyerId: 1, itemId: 'item:1', quantity: 5, price: 100, txnId: 'tx16' })
    assert.equal(r.filled, 0)
    assert.equal(r.remaining, 5)
  })

  test('金币不足：抛 INSUFFICIENT_COINS', async () => {
    const c = mockClient()
    c.enqueue(row([user(50)])) // 买家只有 50 金币
    c.enqueue(row([listing({ id: 10, seller_id: 20, quantity: 5, price: 100 })]))
    await assert.rejects(
      () => limitBuy(c, { buyerId: 1, itemId: 'item:1', quantity: 5, price: 100, txnId: 'tx17' }),
      (e) => e.code === 'INSUFFICIENT_COINS'
    )
  })
})
