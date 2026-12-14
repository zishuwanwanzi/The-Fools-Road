import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row } from './helpers/mock-client.js'
import { limitSell, limitBuy } from '../src/services/orderBook.js'

// 限价单撮合引擎的边界用例（补 order-book.test.js 未覆盖的薄弱点）：
// 价格非法、混合盘口跳过自己、成交价取被动方价的多档组合、剩余挂单数量正确性、余额不足边界。

function user(coins, extra = {}) {
  return { coins, coins_frozen: 0, coins_bank: 0, sequence: 9, ...extra }
}

function listing(over = {}) {
  return {
    id: 42, seller_id: 2, item_id: 'item:1', quantity: 10, price: 100,
    status: 'active', expire_at: null, filled_qty: 0, ...over
  }
}

function enqueueMutations(c, count) {
  for (let i = 0; i < count; i++) c.enqueue({ rows: [], rowCount: 1 })
}

describe('limitSell / limitBuy 参数校验边界', () => {
  test('limitSell 价格非法（0/负数/NaN/小数）：抛 BAD_PRICE，不发 SQL', async () => {
    for (const price of [0, -100, NaN, 1.5]) {
      const c = mockClient()
      await assert.rejects(
        () => limitSell(c, { sellerId: 1, itemId: 'item:1', quantity: 3, price, txnId: 't' }),
        (e) => e.code === 'BAD_PRICE'
      )
      assert.equal(c.calls.length, 0)
    }
  })

  test('limitBuy 价格非法（0/负数/NaN/小数）：抛 BAD_PRICE，不发 SQL', async () => {
    for (const price of [0, -100, NaN, 1.5]) {
      const c = mockClient()
      await assert.rejects(
        () => limitBuy(c, { buyerId: 1, itemId: 'item:1', quantity: 3, price, txnId: 't' }),
        (e) => e.code === 'BAD_PRICE'
      )
      assert.equal(c.calls.length, 0)
    }
  })

  test('limitSell 数量非法（0/负数/小数）：抛 BAD_QUANTITY，不发 SQL', async () => {
    for (const quantity of [0, -1, 1.5]) {
      const c = mockClient()
      await assert.rejects(
        () => limitSell(c, { sellerId: 1, itemId: 'item:1', quantity, price: 90, txnId: 't' }),
        (e) => e.code === 'BAD_QUANTITY'
      )
      assert.equal(c.calls.length, 0)
    }
  })

  test('limitBuy 数量非法（0/负数/小数）：抛 BAD_QUANTITY，不发 SQL', async () => {
    for (const quantity of [0, -1, 1.5]) {
      const c = mockClient()
      await assert.rejects(
        () => limitBuy(c, { buyerId: 1, itemId: 'item:1', quantity, price: 100, txnId: 't' }),
        (e) => e.code === 'BAD_QUANTITY'
      )
      assert.equal(c.calls.length, 0)
    }
  })
})

describe('limitSell 撮合边界', () => {
  test('混合盘口：跳过自己的求购单，只撮合他人单', async () => {
    const c = mockClient()
    c.enqueue(row([user(10000)])) // gateAccess lockUser(卖家 1)
    c.enqueue(row([
      listing({ id: 50, seller_id: 1, quantity: 10, price: 200, filled_qty: 0 }), // 自己的，价格最高
      listing({ id: 51, seller_id: 2, quantity: 10, price: 100, filled_qty: 0 })  // 他人
    ]))
    c.enqueue(row([{ quantity: 10 }]))                 // consumeItem SELECT
    enqueueMutations(c, 3)                              // consumeItem UPDATE/DELETE + 2 流水
    enqueueMutations(c, 3)                              // grantItem
    c.enqueue(row([user(0)]))                           // settleFrozenToSeller lockUser(min=1 卖家)
    c.enqueue(row([user(0, { coins_frozen: 500 })]))    // lockUser(max=2 买家)
    enqueueMutations(c, 5)                              // settleFrozenToSeller
    enqueueMutations(c, 2)                              // markFilled + recordTrade

    const r = await limitSell(c, { sellerId: 1, itemId: 'item:1', quantity: 3, price: 90, txnId: 't' })

    assert.equal(r.filled, 3)
    assert.equal(r.remaining, 0)
    assert.equal(r.executions.length, 1)
    assert.equal(r.executions[0].listingId, 51) // 跳过自己的 50
    assert.equal(r.executions[0].price, 100)    // 成交价取被动方
    assert.ok(!c.calls.some((x) => x.text.includes("VALUES ('listing'") && x.text.includes('RETURNING id')))
  })

  test('多单撮合：成交价各取被动方价，剩余挂单数量正确', async () => {
    const c = mockClient()
    c.enqueue(row([user(10000)])) // gateAccess
    c.enqueue(row([
      listing({ id: 50, seller_id: 20, quantity: 5, price: 200, filled_qty: 0 }),
      listing({ id: 51, seller_id: 21, quantity: 3, price: 150, filled_qty: 0 })
    ]))
    // 成交 1：买家 20，5 个 @200
    c.enqueue(row([{ quantity: 10 }]))
    enqueueMutations(c, 3)
    enqueueMutations(c, 3)
    c.enqueue(row([user(0)]))
    c.enqueue(row([user(0, { coins_frozen: 1000 })]))
    enqueueMutations(c, 5)
    enqueueMutations(c, 2)
    // 成交 2：买家 21，3 个 @150
    c.enqueue(row([{ quantity: 10 }]))
    enqueueMutations(c, 3)
    enqueueMutations(c, 3)
    c.enqueue(row([user(0)]))
    c.enqueue(row([user(0, { coins_frozen: 1000 })]))
    enqueueMutations(c, 5)
    enqueueMutations(c, 2)
    // 剩余 2 个挂 listing + 托管
    c.enqueue(row([{ id: 99 }]))
    c.enqueue(row([{ quantity: 10 }]))
    enqueueMutations(c, 2)

    const r = await limitSell(c, { sellerId: 1, itemId: 'item:1', quantity: 10, price: 90, txnId: 't' })

    assert.equal(r.filled, 8)
    assert.equal(r.remaining, 2)
    assert.deepEqual(r.executions, [
      { listingId: 50, quantity: 5, price: 200 },
      { listingId: 51, quantity: 3, price: 150 }
    ])
    assert.equal(r.avgPrice, Math.floor((5 * 200 + 3 * 150) / 8)) // 181
    const ins = c.calls.find((x) => x.text.includes("VALUES ('listing'") && x.text.includes('RETURNING id'))
    assert.ok(ins)
    assert.equal(ins.params[2], 2) // 剩余数量
    assert.equal(ins.params[3], 90) // 挂单价格 = 我方限价
  })
})

describe('limitBuy 撮合边界', () => {
  test('混合盘口：跳过自己的卖单，只撮合他人单', async () => {
    const c = mockClient()
    c.enqueue(row([user(10000)])) // gateAccess lockUser(买家 1)
    c.enqueue(row([
      listing({ id: 10, seller_id: 1, quantity: 5, price: 100, filled_qty: 0 }), // 自己的，最便宜
      listing({ id: 11, seller_id: 20, quantity: 5, price: 120, filled_qty: 0 })  // 他人
    ]))
    c.enqueue(row([user(10000)]))  // transferWithFee lockUser(min=1 买家)
    c.enqueue(row([user(0)]))      // lockUser(max=20 卖家)
    enqueueMutations(c, 5)          // transferWithFee
    c.enqueue(row([{ user_id: 20, item_id: 'item:1', quantity: 5 }])) // partialSettleEscrow SELECT
    enqueueMutations(c, 4)          // partialSettleEscrow
    enqueueMutations(c, 2)          // markFilled + recordTrade

    const r = await limitBuy(c, { buyerId: 1, itemId: 'item:1', quantity: 3, price: 200, txnId: 't' })

    assert.equal(r.filled, 3)
    assert.equal(r.remaining, 0)
    assert.equal(r.executions.length, 1)
    assert.equal(r.executions[0].listingId, 11) // 跳过自己的 10
    assert.equal(r.executions[0].price, 120)    // 成交价取被动方
  })

  test('无匹配时剩余冻结余额不足：抛 INSUFFICIENT_COINS，未冻结', async () => {
    const c = mockClient()
    c.enqueue(row([user(50)]))        // gateAccess：买家只有 50
    c.enqueue({ rows: [], rowCount: 0 }) // lockSellOrdersAtOrBelow 空
    await assert.rejects(
      () => limitBuy(c, { buyerId: 1, itemId: 'item:1', quantity: 5, price: 100, txnId: 't' }),
      (e) => e.code === 'INSUFFICIENT_COINS'
    )
    assert.equal(c.calls.length, 2) // 未走到 freezeCoins
  })

  test('恰好买满卖单剩余：listing 变 sold，无剩余挂单', async () => {
    const c = mockClient()
    c.enqueue(row([user(10000)])) // gateAccess
    c.enqueue(row([listing({ id: 10, seller_id: 20, quantity: 10, price: 100, filled_qty: 7 })])) // 剩余 3
    c.enqueue(row([user(10000)])) // transferWithFee lockUser(min=1)
    c.enqueue(row([user(0)]))     // lockUser(max=20)
    enqueueMutations(c, 5)
    c.enqueue(row([{ user_id: 20, item_id: 'item:1', quantity: 3 }])) // escrow 剩 3，买满 DELETE
    enqueueMutations(c, 4)
    enqueueMutations(c, 2)

    const r = await limitBuy(c, { buyerId: 1, itemId: 'item:1', quantity: 3, price: 100, txnId: 't' })

    assert.equal(r.filled, 3)
    assert.equal(r.remaining, 0)
    const upd = c.calls.find((x) => x.text.includes('UPDATE market_listings'))
    assert.match(upd.text, /status = 'sold'/)
    assert.ok(!c.calls.some((x) => x.text.includes("VALUES ('buy_order'")))
  })
})
