import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row } from './helpers/mock-client.js'
import { myListings, myTrades, myEscrow, unreadCount } from '../src/services/portfolio.js'

// 我的交易中心服务层白盒测试：
// 只读查询不改表，重点断言 SQL 条件拼接、参数顺序、side 判断、对手方取值与数量/金额转 Number。

describe('我的单据 myListings', () => {
  test('不传 type/status：只按 seller_id 筛选，数量与金额转 Number', async () => {
    const c = mockClient()
    c.enqueue(row([{
      id: '1', type: 'listing', itemId: 'item:1', name: '灵性材料', quantity: '2',
      filledQty: 0, price: '50', wantItemId: null, wantItemName: null,
      status: 'active', expireAt: null, createdAt: '2026-01-01T00:00:00Z'
    }]))
    const list = await myListings(c, { userId: 7 })
    assert.equal(c.calls.length, 1)
    assert.deepEqual(c.calls[0].params, [7])
    assert.doesNotMatch(c.calls[0].text, /l\.type =/)
    assert.doesNotMatch(c.calls[0].text, /l\.status =/)
    assert.match(c.calls[0].text, /ORDER BY l\.created_at DESC/)
    assert.equal(list[0].id, '1')
    assert.equal(list[0].quantity, 2)
    assert.equal(list[0].filledQty, 0)
    assert.equal(list[0].price, 50)
    assert.equal(list[0].wantItemId, null)
  })

  test('传 type 与 status：追加对应条件与参数', async () => {
    const c = mockClient()
    c.enqueue(row([]))
    await myListings(c, { userId: 7, type: 'auction', status: 'sold' })
    assert.deepEqual(c.calls[0].params, [7, 'auction', 'sold'])
    assert.match(c.calls[0].text, /l\.type = \$2/)
    assert.match(c.calls[0].text, /l\.status = \$3/)
  })

  test('非法 type/status 被忽略，不进入 SQL', async () => {
    const c = mockClient()
    c.enqueue(row([]))
    await myListings(c, { userId: 7, type: 'hack', status: 'whatever' })
    assert.deepEqual(c.calls[0].params, [7])
    assert.doesNotMatch(c.calls[0].text, /l\.type =/)
    assert.doesNotMatch(c.calls[0].text, /l\.status =/)
  })
})

describe('我的成交 myTrades', () => {
  test('作为买家：side=buy，对手方为卖家昵称', async () => {
    const c = mockClient()
    c.enqueue(row([{
      id: '10', itemId: 'item:2', name: '晋升药剂', quantity: '1', price: '100', fee: '5',
      buyerId: '7', sellerId: '8', buyerName: '我', sellerName: '对手', createdAt: '2026-01-01T00:00:00Z'
    }]))
    const list = await myTrades(c, { userId: 7, limit: 50 })
    assert.equal(list[0].side, 'buy')
    assert.equal(list[0].counterparty, '对手')
    assert.equal(list[0].quantity, 1)
    assert.equal(list[0].price, 100)
    assert.equal(list[0].fee, 5)
    assert.match(c.calls[0].text, /t\.buyer_id = \$1 OR t\.seller_id = \$1/)
    assert.deepEqual(c.calls[0].params, [7, 50])
  })

  test('作为卖家：side=sell，对手方为买家账号', async () => {
    const c = mockClient()
    c.enqueue(row([{
      id: '11', itemId: 'item:3', name: '材料', quantity: '2', price: '30', fee: '1',
      buyerId: '9', sellerId: '7', buyerName: '买家', sellerName: '我', createdAt: '2026-01-01T00:00:00Z'
    }]))
    const list = await myTrades(c, { userId: 7, limit: 10 })
    assert.equal(list[0].side, 'sell')
    assert.equal(list[0].counterparty, '买家')
    assert.deepEqual(c.calls[0].params, [7, 10])
  })

  test('成交含 buyer 与 seller 双向记录，均返回 side 正确', async () => {
    const c = mockClient()
    c.enqueue(row([
      { id: '20', itemId: 'item:4', name: '封印物', quantity: '1', price: '200', fee: '10', buyerId: '7', sellerId: '8', buyerName: '我', sellerName: '乙', createdAt: '2026-01-02T00:00:00Z' },
      { id: '21', itemId: 'item:5', name: '药剂', quantity: '3', price: '60', fee: '3', buyerId: '8', sellerId: '7', buyerName: '乙', sellerName: '我', createdAt: '2026-01-03T00:00:00Z' }
    ]))
    const list = await myTrades(c, { userId: 7 })
    assert.equal(list.length, 2)
    assert.equal(list[0].side, 'buy')
    assert.equal(list[1].side, 'sell')
  })
})

describe('我的托管 myEscrow', () => {
  test('汇总托管物品并读取冻结金币', async () => {
    const c = mockClient()
    c.enqueue(row([
      { itemId: 'item:1', name: '材料甲', quantity: '3', refType: 'listing', refId: '42' },
      { itemId: 'item:2', name: '材料乙', quantity: '1', refType: 'barter', refId: '43' }
    ]))
    c.enqueue(row([{ coinsFrozen: '250' }]))
    const data = await myEscrow(c, { userId: 7 })
    assert.equal(data.escrowItems.length, 2)
    assert.deepEqual(data.escrowItems[0], { itemId: 'item:1', name: '材料甲', quantity: 3, refType: 'listing', refId: '42' })
    assert.equal(data.escrowItems[1].quantity, 1)
    assert.equal(data.frozenCoins, 250)
    assert.deepEqual(c.calls[0].params, [7])
    assert.deepEqual(c.calls[1].params, [7])
  })

  test('无托管记录：空数组 + 冻结金币为 0', async () => {
    const c = mockClient()
    c.enqueue(row([]))
    c.enqueue(row([]))
    const data = await myEscrow(c, { userId: 7 })
    assert.deepEqual(data.escrowItems, [])
    assert.equal(data.frozenCoins, 0)
  })
})

describe('未读通知 unreadCount', () => {
  test('统计 kind=trade 且 read=false 的通知数', async () => {
    const c = mockClient()
    c.enqueue(row([{ c: '3' }]))
    const n = await unreadCount(c, { userId: 7 })
    assert.equal(n, 3)
    assert.deepEqual(c.calls[0].params, [7])
    assert.match(c.calls[0].text, /kind = 'trade'/)
    assert.match(c.calls[0].text, /read = FALSE/)
  })

  test('无通知返回 0', async () => {
    const c = mockClient()
    c.enqueue(row([]))
    assert.equal(await unreadCount(c, { userId: 7 }), 0)
  })
})
