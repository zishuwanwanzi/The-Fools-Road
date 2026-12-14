import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row } from './helpers/mock-client.js'
import {
  cancelListing, cancelBuyOrder, cancelBarter, cancelAuction,
  settleAuction, snapshotPrices
} from '../src/services/market.js'

// 只测「不依赖 getRiskConfig（db.js 共享连接）」的撤单 / 结算 / 快照分支，
// 覆盖撤单鉴权、托管归还、冻结金退回、流拍等关键业务不变量。

describe('撤挂单 cancelListing', () => {
  test('撤回自己的挂单：归还托管物品并置为 cancelled', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: 42, seller_id: '7', status: 'active' }])) // SELECT listing FOR UPDATE
    c.enqueue(row([{ user_id: 7, item_id: 'item:1', quantity: '2' }])) // unescrow SELECT
    c.enqueue({ rows: [], rowCount: 1 }) // unescrow INSERT inventory
    c.enqueue({ rows: [], rowCount: 1 }) // unescrow DELETE escrow
    c.enqueue({ rows: [], rowCount: 1 }) // UPDATE market_listings

    const r = await cancelListing(c, { userId: 7, listingId: 42 })
    assert.deepEqual(r, { listingId: 42 })
    assert.match(c.calls[4].text, /SET status = 'cancelled'/)
  })

  test('挂单不存在：抛 LISTING_NOT_FOUND', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })
    await assert.rejects(() => cancelListing(c, { userId: 7, listingId: 42 }), (e) => e.code === 'LISTING_NOT_FOUND')
  })

  test('撤他人的单：抛 LISTING_NOT_YOURS', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: 42, seller_id: '8', status: 'active' }]))
    await assert.rejects(() => cancelListing(c, { userId: 7, listingId: 42 }), (e) => e.code === 'LISTING_NOT_YOURS')
  })

  test('已成交/已撤单：抛 LISTING_NOT_AVAILABLE', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: 42, seller_id: '7', status: 'sold' }]))
    await assert.rejects(() => cancelListing(c, { userId: 7, listingId: 42 }), (e) => e.code === 'LISTING_NOT_AVAILABLE')
  })
})

describe('撤求购单 cancelBuyOrder', () => {
  test('撤回：解冻冻结金并置为 cancelled', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: 42, seller_id: '7', quantity: '2', price: '50', status: 'active' }])) // SELECT
    c.enqueue(row([{ coins: 0, coins_frozen: 100, coins_bank: 0, sequence: 9 }])) // unfreeze lockUser
    c.enqueue({ rows: [], rowCount: 1 }) // unfreeze UPDATE
    c.enqueue({ rows: [], rowCount: 1 }) // UPDATE market_listings cancelled

    const r = await cancelBuyOrder(c, { userId: 7, listingId: 42 })
    assert.deepEqual(r, { listingId: 42 })
    // 解冻金额 = price * quantity = 100（calls[1] 是 unfreeze 内部 lockUser，calls[2] 是 UPDATE）
    assert.deepEqual(c.calls[2].params, [7, 100])
  })
})

describe('撤易物单 cancelBarter', () => {
  test('撤回：归还托管物品', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: 42, seller_id: '7', status: 'active' }]))
    c.enqueue(row([{ user_id: 7, item_id: 'item:1', quantity: '1' }]))
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 1 })

    const r = await cancelBarter(c, { userId: 7, listingId: 42 })
    assert.deepEqual(r, { listingId: 42 })
  })
})

describe('撤拍卖 cancelAuction', () => {
  test('撤回：退回全部出价 + 归还托管物品', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: 42, seller_id: '7', status: 'active' }])) // SELECT auction
    c.enqueue(row([{ bidder_id: '2', price: '30' }, { bidder_id: '3', price: '50' }])) // SELECT bids
    // 依次退回两个出价：每笔 unfreezeCoins = lockUser + UPDATE
    c.enqueue(row([{ coins: 0, coins_frozen: 60, coins_bank: 0, sequence: 9 }])) // bidder 2 lock
    c.enqueue({ rows: [], rowCount: 1 }) // bidder 2 UPDATE
    c.enqueue(row([{ coins: 0, coins_frozen: 60, coins_bank: 0, sequence: 9 }])) // bidder 3 lock
    c.enqueue({ rows: [], rowCount: 1 }) // bidder 3 UPDATE
    c.enqueue({ rows: [], rowCount: 1 }) // DELETE auction_bids
    c.enqueue(row([{ user_id: 7, item_id: 'item:1', quantity: '1' }])) // unescrow SELECT
    c.enqueue({ rows: [], rowCount: 1 }) // unescrow INSERT
    c.enqueue({ rows: [], rowCount: 1 }) // unescrow DELETE
    c.enqueue({ rows: [], rowCount: 1 }) // UPDATE cancelled

    await cancelAuction(c, { userId: 7, listingId: 42 })
    // 退回按出价记录顺序：先 30 后 50
    assert.deepEqual(c.calls[2].params, [2])
    assert.deepEqual(c.calls[4].params, [3])
  })
})

describe('拍卖结算 settleAuction', () => {
  test('无出价：流拍，归还物品并置为 expired', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: 42, seller_id: '7', item_id: 'item:1', quantity: '1', status: 'active', expire_at: null }])) // SELECT auction
    c.enqueue({ rows: [], rowCount: 0 }) // SELECT top bid 无
    c.enqueue(row([{ user_id: 7, item_id: 'item:1', quantity: '1' }])) // unescrow SELECT
    c.enqueue({ rows: [], rowCount: 1 }) // unescrow INSERT
    c.enqueue({ rows: [], rowCount: 1 }) // unescrow DELETE
    c.enqueue({ rows: [], rowCount: 1 }) // UPDATE expired

    const r = await settleAuction(c, 42)
    assert.deepEqual(r, { settled: false, reason: 'no_bids' })
    assert.match(c.calls[5].text, /SET status = 'expired'/)
  })

  test('已非 active：跳过结算', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: 42, seller_id: '7', item_id: 'item:1', quantity: '1', status: 'sold', expire_at: null }]))
    const r = await settleAuction(c, 42)
    assert.deepEqual(r, { skipped: true })
    assert.equal(c.calls.length, 1)
  })
})

describe('行情快照 snapshotPrices', () => {
  test('聚合当日成交写入 market_prices 并返回条目数', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 3 }) // INSERT ... SELECT 聚合
    c.enqueue(row([{ c: 3 }])) // SELECT count

    const n = await snapshotPrices(c)
    assert.equal(n, 3)
    assert.match(c.calls[0].text, /INSERT INTO market_prices/)
    assert.match(c.calls[0].text, /FROM market_trades/)
  })
})
