import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row } from './helpers/mock-client.js'
import {
  grantItem, consumeItem, escrowItem, unescrowItem, settleEscrow
} from '../src/services/inventory.js'

describe('发放物品 grantItem', () => {
  test('UPSERT 库存并写用户/系统两条复式流水', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 1 }) // INSERT inventory ON CONFLICT
    c.enqueue({ rows: [], rowCount: 1 }) // ledger user +
    c.enqueue({ rows: [], rowCount: 1 }) // ledger counter -

    await grantItem(c, 7, 'item:1', 2, 'tx1', 'shop_buy', 'system:shop')
    assert.match(c.calls[0].text, /ON CONFLICT \(user_id, item_id\)/)
    assert.deepEqual(c.calls[0].params, [7, 'item:1', 2])
    assert.deepEqual(c.calls[1].params, ['tx1', 'user:7', 'item:1', 2, 'shop_buy', null])
    assert.deepEqual(c.calls[2].params, ['tx1', 'system:shop', 'item:1', -2, 'shop_buy', null])
  })
})

describe('消耗物品 consumeItem', () => {
  test('部分消耗：库存减少、剩余保留', async () => {
    const c = mockClient()
    c.enqueue(row([{ quantity: '5' }]))  // SELECT FOR UPDATE
    c.enqueue({ rows: [], rowCount: 1 }) // UPDATE quantity
    c.enqueue({ rows: [], rowCount: 1 }) // ledger user -
    c.enqueue({ rows: [], rowCount: 1 }) // ledger counter +

    const left = await consumeItem(c, 7, 'item:1', 2, 'tx1', 'ascension', 'system:consume')
    assert.equal(left, 3)
    assert.deepEqual(c.calls[1].params, [7, 'item:1', 3])
  })

  test('恰好耗尽：删除库存行', async () => {
    const c = mockClient()
    c.enqueue(row([{ quantity: '2' }]))
    c.enqueue({ rows: [], rowCount: 1 }) // DELETE
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 1 })

    const left = await consumeItem(c, 7, 'item:1', 2, 'tx1')
    assert.equal(left, 0)
    assert.match(c.calls[1].text, /DELETE FROM inventory/)
  })

  test('数量不足：抛 ITEM_NOT_AVAILABLE，不写流水', async () => {
    const c = mockClient()
    c.enqueue(row([{ quantity: '1' }]))
    await assert.rejects(() => consumeItem(c, 7, 'item:1', 2, 'tx1'), (e) => e.code === 'ITEM_NOT_AVAILABLE')
    assert.equal(c.calls.length, 1)
  })

  test('无库存记录：视为 0，抛 ITEM_NOT_AVAILABLE', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })
    await assert.rejects(() => consumeItem(c, 7, 'item:1', 1, 'tx1'), (e) => e.code === 'ITEM_NOT_AVAILABLE')
  })
})

describe('托管物品 escrowItem / unescrowItem', () => {
  test('托管：背包 → escrow，不写 item_ledger', async () => {
    const c = mockClient()
    c.enqueue(row([{ quantity: '5' }]))
    c.enqueue({ rows: [], rowCount: 1 }) // UPDATE inventory
    c.enqueue({ rows: [], rowCount: 1 }) // INSERT escrow_items

    await escrowItem(c, 7, 'item:1', 2, 'listing', 42)
    assert.deepEqual(c.calls[2].params, [7, 'item:1', 2, 'listing', 42])
    assert.equal(c.calls.length, 3)
  })

  test('托管数量不足：抛 ITEM_NOT_AVAILABLE', async () => {
    const c = mockClient()
    c.enqueue(row([{ quantity: '1' }]))
    await assert.rejects(() => escrowItem(c, 7, 'item:1', 2, 'listing', 42), (e) => e.code === 'ITEM_NOT_AVAILABLE')
  })

  test('解除托管：escrow → 背包', async () => {
    const c = mockClient()
    c.enqueue(row([{ user_id: 7, item_id: 'item:1', quantity: '2' }])) // SELECT escrow FOR UPDATE
    c.enqueue({ rows: [], rowCount: 1 }) // INSERT inventory
    c.enqueue({ rows: [], rowCount: 1 }) // DELETE escrow

    const e = await unescrowItem(c, 'listing', 42)
    assert.deepEqual(e, { user_id: 7, item_id: 'item:1', quantity: '2' })
  })

  test('解除托管：无托管记录返回 null', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })
    assert.equal(await unescrowItem(c, 'listing', 42), null)
    assert.equal(c.calls.length, 1)
  })
})

describe('结算托管 settleEscrow', () => {
  test('卖家转买家：写 seller - / buyer + 两条流水并入库给买家', async () => {
    const c = mockClient()
    c.enqueue(row([{ seller: 1, item_id: 'item:1', quantity: 2 }])) // SELECT escrow FOR UPDATE（pg 返回数值）
    c.enqueue({ rows: [], rowCount: 1 }) // DELETE escrow
    c.enqueue({ rows: [], rowCount: 1 }) // ledger seller -
    c.enqueue({ rows: [], rowCount: 1 }) // ledger buyer +
    c.enqueue({ rows: [], rowCount: 1 }) // INSERT inventory buyer

    const e = await settleEscrow(c, 'listing', 42, 9, 'tx1', 'market_buy')
    assert.equal(e.seller, 1)
    assert.deepEqual(c.calls[2].params, ['tx1', 'user:1', 'item:1', -2, 'market_buy', null])
    assert.deepEqual(c.calls[3].params, ['tx1', 'user:9', 'item:1', 2, 'market_buy', null])
    assert.deepEqual(c.calls[4].params, [9, 'item:1', 2])
  })

  test('托管不存在：抛 ESCROW_NOT_FOUND', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })
    await assert.rejects(() => settleEscrow(c, 'listing', 42, 9, 'tx1', 'x'), (e) => e.code === 'ESCROW_NOT_FOUND')
  })
})
