import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row, calledWith } from './helpers/mock-client.js'
import { flashBuy } from '../src/services/flashSale.js'

// 秒杀抢购的边界用例（补 flash-sale.test.js 未覆盖的薄弱点）：
// 恰好买完剩余/整仓、售罄边界、时间窗口恰好 now、数量非法、下架、扣款余额不足。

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

// 抢购成功全序列（lockUser + SELECT + debitLocked + grantItem + UPDATE sold）
function enqueueFlashBuySuccess(c, { flash, quantity, coins = 1000 }) {
  c.enqueue(row([user(coins)]))     // lockUser
  c.enqueue(row([flash]))           // SELECT flash FOR UPDATE
  c.enqueue(row([user(coins)]))     // debitLocked lockUser
  c.enqueue({ rows: [], rowCount: 1 }) // UPDATE coins
  c.enqueue({ rows: [], rowCount: 1 }) // ledger user -
  c.enqueue({ rows: [], rowCount: 1 }) // ledger system +
  c.enqueue({ rows: [], rowCount: 1 }) // grantItem INSERT
  c.enqueue({ rows: [], rowCount: 1 }) // ledger user +
  c.enqueue({ rows: [], rowCount: 1 }) // ledger system -
  c.enqueue({ rows: [], rowCount: 1 }) // UPDATE sold
  void quantity
}

describe('库存边界', () => {
  test('恰好买完剩余库存（sold+quantity == stock）：成功', async () => {
    const c = mockClient()
    enqueueFlashBuySuccess(c, { flash: flashRow({ stock: 10, sold: 8 }), quantity: 2 })
    const r = await flashBuy(c, { userId: 7, flashId: 1, quantity: 2, txnId: 't' })
    assert.equal(r.quantity, 2)
    assert.equal(r.total, 100)
  })

  test('恰好买完整个库存（quantity == stock）：成功', async () => {
    const c = mockClient()
    enqueueFlashBuySuccess(c, { flash: flashRow({ stock: 10, sold: 0 }), quantity: 10 })
    const r = await flashBuy(c, { userId: 7, flashId: 1, quantity: 10, txnId: 't' })
    assert.equal(r.quantity, 10)
    assert.equal(r.total, 500)
  })

  test('仅剩 1 件时抢 2 件：抛 SOLD_OUT，未扣款', async () => {
    const c = mockClient()
    c.enqueue(row([user(1000)]))
    c.enqueue(row([flashRow({ stock: 10, sold: 9 })]))
    await assert.rejects(
      () => flashBuy(c, { userId: 7, flashId: 1, quantity: 2, txnId: 't' }),
      (e) => e.code === 'SOLD_OUT'
    )
    assert(!calledWith(c.calls, 'UPDATE users SET coins'))
  })

  test('已售罄（sold == stock）：抛 SOLD_OUT', async () => {
    const c = mockClient()
    c.enqueue(row([user(1000)]))
    c.enqueue(row([flashRow({ stock: 10, sold: 10 })]))
    await assert.rejects(
      () => flashBuy(c, { userId: 7, flashId: 1, quantity: 1, txnId: 't' }),
      (e) => e.code === 'SOLD_OUT'
    )
  })
})

describe('时间窗口边界', () => {
  test('start_at 恰好为 now（边界）：视为已开始，正常抢购', async () => {
    const c = mockClient()
    enqueueFlashBuySuccess(c, { flash: flashRow({ start_at: new Date(Date.now()).toISOString() }), quantity: 1 })
    const r = await flashBuy(c, { userId: 7, flashId: 1, quantity: 1, txnId: 't' })
    assert.equal(r.quantity, 1)
  })

  test('end_at 恰好为 now（边界）：抛 FLASH_ENDED', async () => {
    const c = mockClient()
    c.enqueue(row([user(1000)]))
    c.enqueue(row([flashRow({ end_at: new Date(Date.now()).toISOString() })]))
    await assert.rejects(
      () => flashBuy(c, { userId: 7, flashId: 1, quantity: 1, txnId: 't' }),
      (e) => e.code === 'FLASH_ENDED'
    )
  })
})

describe('数量与状态边界', () => {
  test('数量 NaN：抛 BAD_QUANTITY，不发 SQL', async () => {
    const c = mockClient()
    await assert.rejects(
      () => flashBuy(c, { userId: 7, flashId: 1, quantity: 'abc', txnId: 't' }),
      (e) => e.code === 'BAD_QUANTITY'
    )
    assert.equal(c.calls.length, 0)
  })

  test('数量 0.5 向下取整为 0：抛 BAD_QUANTITY', async () => {
    const c = mockClient()
    await assert.rejects(
      () => flashBuy(c, { userId: 7, flashId: 1, quantity: 0.5, txnId: 't' }),
      (e) => e.code === 'BAD_QUANTITY'
    )
  })

  test('秒杀已下架 active=false：抛 FLASH_NOT_AVAILABLE', async () => {
    const c = mockClient()
    c.enqueue(row([user(1000)]))
    c.enqueue(row([flashRow({ active: false })]))
    await assert.rejects(
      () => flashBuy(c, { userId: 7, flashId: 1, quantity: 1, txnId: 't' }),
      (e) => e.code === 'FLASH_NOT_AVAILABLE'
    )
  })

  test('扣款余额不足：抛 INSUFFICIENT_COINS', async () => {
    const c = mockClient()
    c.enqueue(row([user(99)])) // lockUser
    c.enqueue(row([flashRow()])) // SELECT flash
    c.enqueue(row([user(99)])) // debitLocked lockUser → 99 < 100
    await assert.rejects(
      () => flashBuy(c, { userId: 7, flashId: 1, quantity: 2, txnId: 't' }),
      (e) => e.code === 'INSUFFICIENT_COINS'
    )
  })
})
