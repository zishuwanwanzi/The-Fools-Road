import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row, calledWith } from './helpers/mock-client.js'
import { listFlashSales, flashBuy } from '../src/services/flashSale.js'

// 秒杀服务白盒测试：防超卖/时间窗口/售罄，全程 mock-client 无真实数据库。

function flashRow(over = {}) {
  const past = new Date(Date.now() - 60_000).toISOString()
  const future = new Date(Date.now() + 60_000).toISOString()
  return {
    id: '1', item_id: '占卜家:8:potion', flash_price: '50',
    stock: 10, sold: 3, start_at: past, end_at: future, active: true, ...over
  }
}

function user(coins = 1000) {
  return { coins, coins_frozen: 0, coins_bank: 0, sequence: 9 }
}

describe('秒杀列表 listFlashSales', () => {
  test('过滤时间窗口与未售罄，remaining = stock - sold', async () => {
    const c = mockClient()
    c.enqueue(row([{ ...flashRow(), name: '小丑魔药' }]))
    const list = await listFlashSales(c)
    assert.equal(list.length, 1)
    assert.equal(list[0].flashPrice, 50)
    assert.equal(list[0].remaining, 7)
    const text = c.calls[0].text
    assert.ok(text.includes('start_at <= now()'))
    assert.ok(text.includes('end_at > now()'))
    assert.ok(text.includes('f.sold < f.stock'))
  })
})

describe('秒杀抢购 flashBuy', () => {
  test('抢购成功：扣款按 flash_price、发货、sold 累加', async () => {
    const c = mockClient()
    c.enqueue(row([user(1000)]))      // 1 lockUser
    c.enqueue(row([flashRow()]))      // 2 SELECT flash FOR UPDATE
    c.enqueue(row([user(1000)]))      // 3 debitLocked lockUser
    c.enqueue({ rows: [], rowCount: 1 }) // 4 UPDATE coins
    c.enqueue({ rows: [], rowCount: 1 }) // 5 ledger user -
    c.enqueue({ rows: [], rowCount: 1 }) // 6 ledger system +
    c.enqueue({ rows: [], rowCount: 1 }) // 7 grantItem INSERT inventory
    c.enqueue({ rows: [], rowCount: 1 }) // 8 ledger user +
    c.enqueue({ rows: [], rowCount: 1 }) // 9 ledger system -
    c.enqueue({ rows: [], rowCount: 1 }) // 10 UPDATE sold

    const r = await flashBuy(c, { userId: 7, flashId: 1, quantity: 2, txnId: 'tx1' })
    assert.deepEqual(r, { flashId: 1, itemId: '占卜家:8:potion', quantity: 2, unitPrice: 50, total: 100 })
    // 扣款金额 = flash_price * qty = 100
    assert.deepEqual(c.calls[3].params, [7, 100])
    // 售出累计 = qty
    assert.deepEqual(c.calls[9].params, [1, 2])
    assert.ok(calledWith(c.calls, 'FOR UPDATE'))
  })

  test('超卖：sold + qty > stock 抛 SOLD_OUT', async () => {
    const c = mockClient()
    c.enqueue(row([user(1000)]))
    c.enqueue(row([flashRow({ stock: 10, sold: 8 })])) // 剩 2 件，买 3 件超卖
    await assert.rejects(
      () => flashBuy(c, { userId: 7, flashId: 1, quantity: 3, txnId: 'tx1' }),
      (e) => e.code === 'SOLD_OUT'
    )
    // 未走到扣款
    assert(!calledWith(c.calls, 'UPDATE users SET coins'))
  })

  test('未开始：start_at 未来抛 FLASH_NOT_STARTED', async () => {
    const c = mockClient()
    const future = new Date(Date.now() + 60_000).toISOString()
    c.enqueue(row([user(1000)]))
    c.enqueue(row([flashRow({ start_at: future })]))
    await assert.rejects(
      () => flashBuy(c, { userId: 7, flashId: 1, quantity: 1, txnId: 'tx1' }),
      (e) => e.code === 'FLASH_NOT_STARTED'
    )
  })

  test('已结束：end_at 过去抛 FLASH_ENDED', async () => {
    const c = mockClient()
    const past = new Date(Date.now() - 60_000).toISOString()
    c.enqueue(row([user(1000)]))
    c.enqueue(row([flashRow({ end_at: past })]))
    await assert.rejects(
      () => flashBuy(c, { userId: 7, flashId: 1, quantity: 1, txnId: 'tx1' }),
      (e) => e.code === 'FLASH_ENDED'
    )
  })

  test('不存在：抛 FLASH_NOT_FOUND', async () => {
    const c = mockClient()
    c.enqueue(row([user(1000)]))
    c.enqueue({ rows: [], rowCount: 0 })
    await assert.rejects(
      () => flashBuy(c, { userId: 7, flashId: 1, quantity: 1, txnId: 'tx1' }),
      (e) => e.code === 'FLASH_NOT_FOUND'
    )
  })

  test('数量非正：抛 BAD_QUANTITY', async () => {
    const c = mockClient()
    await assert.rejects(
      () => flashBuy(c, { userId: 7, flashId: 1, quantity: 0, txnId: 'tx1' }),
      (e) => e.code === 'BAD_QUANTITY'
    )
  })
})
