import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row } from './helpers/mock-client.js'
import { buyItem } from '../src/services/shop.js'

// buyItem 只依赖传入 client（锁用户 → 锁商品 → 扣款 → 发物品 → 更新限购），可白盒单测。

function shopItem(over = {}) {
  return {
    item_id: '占卜家:8:potion', price: '100', daily_limit: null,
    sold_today: 0, unlock_seq: 9, active: true, name: '小丑魔药', ...over
  }
}

function user(coins = 1000, seq = 9) {
  return { coins, coins_frozen: 0, coins_bank: 0, sequence: seq }
}

describe('商店购买 buyItem', () => {
  test('购买成功：扣款、发物品、更新限购计数', async () => {
    const c = mockClient()
    c.enqueue(row([user(1000)]))      // 1 lockUser
    c.enqueue(row([shopItem()]))      // 2 SELECT shop_item
    c.enqueue(row([user(1000)]))      // 3 debitLocked lockUser
    c.enqueue({ rows: [], rowCount: 1 }) // 4 debitLocked UPDATE coins
    c.enqueue({ rows: [], rowCount: 1 }) // 5 ledger user -
    c.enqueue({ rows: [], rowCount: 1 }) // 6 ledger system +
    c.enqueue({ rows: [], rowCount: 1 }) // 7 grantItem INSERT inventory
    c.enqueue({ rows: [], rowCount: 1 }) // 8 grantItem ledger user +
    c.enqueue({ rows: [], rowCount: 1 }) // 9 grantItem ledger system -
    c.enqueue({ rows: [], rowCount: 1 }) // 10 UPDATE sold_today

    const r = await buyItem(c, { userId: 7, sequence: 9, itemId: '占卜家:8:potion', qty: 2, txnId: 'tx1' })
    assert.deepEqual(r, { itemId: '占卜家:8:potion', name: '小丑魔药', qty: 2, unitPrice: 100, total: 200 })
    // 扣款金额 = price * qty = 200
    assert.deepEqual(c.calls[3].params, [7, 200])
    // 更新限购计数 = qty
    assert.deepEqual(c.calls[9].params, ['占卜家:8:potion', 2])
  })

  test('商品不存在：抛 ITEM_NOT_AVAILABLE', async () => {
    const c = mockClient()
    c.enqueue(row([user(1000)]))
    c.enqueue({ rows: [], rowCount: 0 })
    await assert.rejects(
      () => buyItem(c, { userId: 7, sequence: 9, itemId: 'x', qty: 1, txnId: 'tx1' }),
      (e) => e.code === 'ITEM_NOT_AVAILABLE'
    )
  })

  test('序列门槛不足：抛 SEQUENCE_REQUIRED', async () => {
    const c = mockClient()
    c.enqueue(row([user(1000, 8)]))
    c.enqueue(row([shopItem({ unlock_seq: 5 })])) // 需要序列 5，玩家 8 不够
    await assert.rejects(
      () => buyItem(c, { userId: 7, sequence: 8, itemId: 'x', qty: 1, txnId: 'tx1' }),
      (e) => e.code === 'SEQUENCE_REQUIRED'
    )
  })

  test('今日限购售罄：抛 DAILY_LIMIT', async () => {
    const c = mockClient()
    c.enqueue(row([user(1000)]))
    c.enqueue(row([shopItem({ daily_limit: 3, sold_today: 2 })])) // 剩 1 件，买 2 件超限
    await assert.rejects(
      () => buyItem(c, { userId: 7, sequence: 9, itemId: 'x', qty: 2, txnId: 'tx1' }),
      (e) => e.code === 'DAILY_LIMIT'
    )
  })

  test('金币不足：扣款阶段抛 INSUFFICIENT_COINS', async () => {
    const c = mockClient()
    c.enqueue(row([user(50)]))       // lockUser
    c.enqueue(row([shopItem()]))     // SELECT shop_item (price 100)
    c.enqueue(row([user(50)]))       // debitLocked lockUser → coins 50 < 200
    await assert.rejects(
      () => buyItem(c, { userId: 7, sequence: 9, itemId: 'x', qty: 2, txnId: 'tx1' }),
      (e) => e.code === 'INSUFFICIENT_COINS'
    )
  })
})
