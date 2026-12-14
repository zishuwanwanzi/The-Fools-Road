import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row } from './helpers/mock-client.js'
import { createStopOrder, cancelStopOrder, listStopOrders, checkStopOrders } from '../src/services/stopOrder.js'
import { shortOpen, shortClose, liquidateShort, listShortPositions } from '../src/services/shortSell.js'

// 白盒驱动止损单 + 做空。服务函数只依赖传入 client，可用 mockClient 精确断言。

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

// short_positions 行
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

// marketSell 单笔成交全序列（卖 quantity 个给一个求购单，buyer=2）：
// gateAccess + counterOffers + consumeItem(1+1+2) + grantItem(3) + settleFrozen(2+5) + markFilled + recordTrade
function enqueueMarketSell(c, { qty, price }) {
  c.enqueue(row([user(10000)]))                       // gateAccess lockUser(seller=1)
  c.enqueue(row([listing({ seller_id: 2, quantity: qty, price, filled_qty: 0 })])) // 求购单（buy_order）
  c.enqueue(row([{ quantity: qty }]))                 // consumeItem SELECT inventory
  c.enqueue(mutation())                               // consumeItem UPDATE/DELETE
  enqueueMutations(c, 2)                              // consumeItem 2 流水
  enqueueMutations(c, 3)                              // grantItem INSERT + 2 流水
  c.enqueue(row([user(0)]))                           // settleFrozen lockUser(min=1 seller)
  c.enqueue(row([user(0, { coins_frozen: price * qty })])) // lockUser(max=2 buyer)
  enqueueMutations(c, 5)                              // settleFrozen 2 UPDATE + 3 流水
  enqueueMutations(c, 2)                              // markFilled UPDATE + recordTrade INSERT
}

// marketBuy 单笔成交全序列（买 quantity 个从一张卖单，seller=2）：
// gateAccess + counterOffers + transferWithFee(2+5) + partialSettleEscrow(1+4) + markFilled + recordTrade
function enqueueMarketBuy(c, { qty, price, buyerCoins = 10000 }) {
  c.enqueue(row([user(buyerCoins)]))                  // gateAccess lockUser(buyer=1)
  c.enqueue(row([listing({ seller_id: 2, quantity: qty, price, filled_qty: 0 })])) // 卖单（listing）
  c.enqueue(row([user(buyerCoins)]))                  // transferWithFee lockUser(min=1 buyer)
  c.enqueue(row([user(0)]))                           // transferWithFee lockUser(max=2 seller)
  enqueueMutations(c, 5)                              // transferWithFee 2 UPDATE + 3 流水
  c.enqueue(row([{ user_id: 2, item_id: 'item:1', quantity: qty }])) // partialSettleEscrow SELECT
  enqueueMutations(c, 4)                              // escrow UPDATE/DELETE + 2 流水 + INSERT inventory
  enqueueMutations(c, 2)                              // markFilled UPDATE + recordTrade INSERT
}

describe('止损单', () => {
  test('挂单：托管物品 + 写 stop_orders（ref_type=stop_order）', async () => {
    const c = mockClient()
    c.enqueue(row([user(10000)]))                     // gateAccess lockUser
    c.enqueue(row([{ id: 55 }]))                      // INSERT stop_orders RETURNING id
    c.enqueue(row([{ quantity: 10 }]))                // escrowItem SELECT inventory
    c.enqueue(mutation())                             // escrowItem UPDATE/DELETE
    c.enqueue(mutation())                             // escrowItem INSERT escrow_items

    const r = await createStopOrder(c, { userId: 1, itemId: 'item:1', quantity: 5, stopPrice: 90, txnId: 'tx1' })

    assert.deepEqual(r, { stopOrderId: 55, itemId: 'item:1', quantity: 5, stopPrice: 90 })
    const ins = c.calls.find((x) => x.text.includes('INSERT INTO stop_orders'))
    assert.deepEqual(ins.params, [1, 'item:1', 5, 90])
    const esc = c.calls.find((x) => x.text.includes('INSERT INTO escrow_items'))
    assert.equal(esc.params[3], 'stop_order')
    assert.equal(esc.params[4], 55)
  })

  test('撤单：退回物品 + status=cancelled', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: 55, user_id: 1, status: 'active' }])) // SELECT stop_orders FOR UPDATE
    c.enqueue(row([{ user_id: 1, item_id: 'item:1', quantity: 5 }])) // unescrowItem SELECT
    c.enqueue(mutation())                                 // unescrowItem INSERT inventory
    c.enqueue(mutation())                                 // unescrowItem DELETE escrow
    c.enqueue(mutation())                                 // UPDATE stop_orders cancelled

    const r = await cancelStopOrder(c, { userId: 1, stopOrderId: 55 })

    assert.deepEqual(r, { stopOrderId: 55 })
    assert.ok(c.calls.some((x) => x.text.includes("status = 'cancelled'")))
  })

  test('撤他人止损单：抛 STOP_ORDER_NOT_YOURS', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: 55, user_id: 2, status: 'active' }]))
    await assert.rejects(
      () => cancelStopOrder(c, { userId: 1, stopOrderId: 55 }),
      (e) => e.code === 'STOP_ORDER_NOT_YOURS'
    )
  })

  test('触发：最新价 <= 触发价时解托管 + marketSell + triggered', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: 55, user_id: 1, item_id: 'item:1', quantity: 5, stop_price: 90 }])) // SELECT active FOR UPDATE
    c.enqueue(row([{ unit: '85' }]))                // latestPrice
    c.enqueue(row([{ user_id: 1, item_id: 'item:1', quantity: 5 }])) // unescrowItem SELECT
    c.enqueue(mutation())                            // unescrowItem INSERT inventory
    c.enqueue(mutation())                            // unescrowItem DELETE escrow
    enqueueMarketSell(c, { qty: 5, price: 100 })     // marketSell
    c.enqueue(mutation())                            // UPDATE stop_orders triggered

    const n = await checkStopOrders(c)

    assert.equal(n, 1)
    assert.ok(c.calls.some((x) => x.params && x.params[0] === 'buy_order')) // 复用了 marketSell（读求购单盘口）
    assert.ok(c.calls.some((x) => x.text.includes("status = 'triggered'")))
  })

  test('不触发：最新价高于触发价则跳过', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: 55, user_id: 1, item_id: 'item:1', quantity: 5, stop_price: 90 }]))
    c.enqueue(row([{ unit: '95' }]))

    const n = await checkStopOrders(c)

    assert.equal(n, 0)
    assert.equal(c.calls.length, 2)
  })

  test('我的止损单列表', async () => {
    const c = mockClient()
    c.enqueue(row([{ stopOrderId: '55', itemId: 'item:1', name: '灵性药剂', quantity: '5', stopPrice: '90', status: 'active', createdAt: null, triggeredAt: null }]))
    const list = await listStopOrders(c, { userId: 1 })
    assert.equal(list.length, 1)
    assert.equal(list[0].stopPrice, 90)
    assert.equal(list[0].quantity, 5)
  })
})

describe('做空开仓', () => {
  test('冻结保证金 + 借券 + 卖出 + 冻结卖出净得', async () => {
    const c = mockClient()
    c.enqueue(row([user(10000)]))                    // gateAccess lockUser
    c.enqueue(row([{ unit: '100' }]))                // currentPrice market_trades
    c.enqueue(row([user(10000)]))                    // freezeCoins(margin) lockUser
    c.enqueue(mutation())                            // freezeCoins(margin) UPDATE
    enqueueMutations(c, 3)                           // grantItem INSERT + 2 流水
    enqueueMarketSell(c, { qty: 10, price: 100 })    // marketSell
    c.enqueue(row([user(10000)]))                    // freezeCoins(sellProceeds) lockUser
    c.enqueue(mutation())                            // freezeCoins(sellProceeds) UPDATE
    c.enqueue(row([{ id: 77 }]))                     // INSERT short_positions RETURNING id

    const r = await shortOpen(c, { userId: 1, itemId: 'item:1', quantity: 10, txnId: 'tx2' })

    // margin = floor(100 * 10 * 50%) = 500；sellProceeds = 总价1000 - 手续费50 = 950
    assert.deepEqual(r, { positionId: 77, entryPrice: 100, margin: 500, sellProceeds: 950 })
    const freezes = c.calls.filter((x) => x.text.includes('coins_frozen = coins_frozen +'))
    assert.deepEqual(freezes.map((x) => x.params), [[1, 500], [1, 950]])
    // 系统借出：grantItem 的对冲账户是 system:short
    assert.ok(c.calls.some((x) => x.text.includes('INSERT INTO item_ledger') && x.params[1] === 'system:short'))
    // 复用了 marketSell（读求购单盘口）
    assert.ok(c.calls.some((x) => x.params && x.params[0] === 'buy_order'))
  })

  test('保证金不足：抛 INSUFFICIENT_COINS', async () => {
    const c = mockClient()
    c.enqueue(row([user(100)]))                      // gateAccess lockUser（coins 100）
    c.enqueue(row([{ unit: '100' }]))                // currentPrice
    c.enqueue(row([user(100)]))                      // freezeCoins(margin=500) lockUser → 不足

    await assert.rejects(
      () => shortOpen(c, { userId: 1, itemId: 'item:1', quantity: 10, txnId: 'tx3' }),
      (e) => e.code === 'INSUFFICIENT_COINS'
    )
  })
})

describe('做空平仓', () => {
  test('盈利：跌价买回，creditLocked（system:faucet）', async () => {
    const c = mockClient()
    c.enqueue(row([position()]))                     // SELECT short_positions FOR UPDATE
    c.enqueue(row([user(10000, { coins_frozen: 10000 })])) // unfreezeCoins(sellProceeds) lockUser
    c.enqueue(mutation())                            // unfreezeCoins UPDATE
    c.enqueue(row([user(10000, { coins_frozen: 10000 })])) // unfreezeCoins(margin) lockUser
    c.enqueue(mutation())                            // unfreezeCoins UPDATE
    enqueueMarketBuy(c, { qty: 10, price: 80 })      // marketBuy（买回均价 80）
    c.enqueue(row([{ quantity: 10 }]))               // consumeItem SELECT inventory
    c.enqueue(mutation())                            // consumeItem UPDATE/DELETE
    enqueueMutations(c, 2)                           // consumeItem 2 流水
    c.enqueue(row([user(10000)]))                    // creditLocked lockUser
    c.enqueue(mutation())                            // creditLocked UPDATE
    enqueueMutations(c, 2)                           // creditLocked 2 流水
    c.enqueue(mutation())                            // UPDATE short_positions closed

    const r = await shortClose(c, { userId: 1, positionId: 77, txnId: 'tx4' })

    assert.deepEqual(r, { profit: 200, closedPrice: 80 }) // (100-80)*10
    assert.ok(c.calls.some((x) => x.text.includes('INSERT INTO coin_ledger') && x.params[1] === 'system:faucet'))
    assert.ok(c.calls.some((x) => x.text.includes("status = 'closed'")))
    assert.ok(c.calls.some((x) => x.text.includes('INSERT INTO item_ledger') && x.params[1] === 'system:short')) // 还券
  })

  test('亏损：涨价买回，debitLocked（system:fee）', async () => {
    const c = mockClient()
    c.enqueue(row([position()]))
    c.enqueue(row([user(10000, { coins_frozen: 10000 })]))
    c.enqueue(mutation())
    c.enqueue(row([user(10000, { coins_frozen: 10000 })]))
    c.enqueue(mutation())
    enqueueMarketBuy(c, { qty: 10, price: 120, buyerCoins: 10000 }) // 买回均价 120
    c.enqueue(row([{ quantity: 10 }]))
    c.enqueue(mutation())
    enqueueMutations(c, 2)
    c.enqueue(row([user(10000)]))                    // debitLocked lockUser
    c.enqueue(mutation())                            // debitLocked UPDATE
    enqueueMutations(c, 2)                           // debitLocked 2 流水
    c.enqueue(mutation())

    const r = await shortClose(c, { userId: 1, positionId: 77, txnId: 'tx5' })

    assert.deepEqual(r, { profit: -200, closedPrice: 120 }) // (100-120)*10
    assert.ok(c.calls.some((x) => x.text.includes('INSERT INTO coin_ledger') && x.params[1] === 'system:fee' && x.params[2] === 200))
  })

  test('仓位不存在：抛 SHORT_POSITION_NOT_FOUND', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })
    await assert.rejects(
      () => shortClose(c, { userId: 1, positionId: 999, txnId: 't' }),
      (e) => e.code === 'SHORT_POSITION_NOT_FOUND'
    )
  })
})

describe('做空爆仓', () => {
  test('浮亏 >= 保证金：强制平仓，保证金清零写流水', async () => {
    const c = mockClient()
    c.enqueue(row([position()]))                     // SELECT short_positions FOR UPDATE
    c.enqueue(row([{ unit: '160' }]))                // currentPrice（浮亏 (160-100)*10 = 600 >= 500）
    c.enqueue(row([{ coins_frozen: 500 }]))          // forfeitFrozen SELECT coins_frozen
    c.enqueue(mutation())                            // forfeitFrozen UPDATE coins_frozen
    enqueueMutations(c, 2)                           // forfeitFrozen 2 流水
    c.enqueue(row([user(10000, { coins_frozen: 10000 })])) // unfreezeCoins(sellProceeds) lockUser
    c.enqueue(mutation())                            // unfreezeCoins UPDATE
    enqueueMarketBuy(c, { qty: 10, price: 160, buyerCoins: 10000 }) // marketBuy
    c.enqueue(row([{ quantity: 10 }]))               // consumeItem SELECT
    c.enqueue(mutation())                            // consumeItem UPDATE/DELETE
    enqueueMutations(c, 2)                           // consumeItem 2 流水
    c.enqueue(mutation())                            // UPDATE short_positions liquidated

    const r = await liquidateShort(c, { positionId: 77 })

    assert.deepEqual(r, { liquidated: true, closedPrice: 160 })
    // 保证金清零：system:fee 收到 500
    assert.ok(c.calls.some((x) => x.text.includes('INSERT INTO coin_ledger') && x.params[1] === 'system:fee' && x.params[2] === 500))
    assert.ok(c.calls.some((x) => x.text.includes("status = 'liquidated'")))
    assert.ok(c.calls.some((x) => x.text.includes('INSERT INTO item_ledger') && x.params[1] === 'system:short')) // 还券
  })

  test('浮亏未达保证金：跳过', async () => {
    const c = mockClient()
    c.enqueue(row([position()]))
    c.enqueue(row([{ unit: '120' }]))                // 浮亏 (120-100)*10 = 200 < 500

    const r = await liquidateShort(c, { positionId: 77 })

    assert.deepEqual(r, { liquidated: false })
    assert.equal(c.calls.length, 2)
  })

  test('我的仓位列表', async () => {
    const c = mockClient()
    c.enqueue(row([{ positionId: '77', itemId: 'item:1', name: '灵性药剂', quantity: '10', entryPrice: '100', margin: '500', sellProceeds: '950', status: 'open', openedAt: null, closedAt: null }]))
    const list = await listShortPositions(c, { userId: 1 })
    assert.equal(list.length, 1)
    assert.equal(list[0].margin, 500)
    assert.equal(list[0].sellProceeds, 950)
  })
})
