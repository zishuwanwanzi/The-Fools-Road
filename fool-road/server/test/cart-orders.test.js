import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row, calledWith } from './helpers/mock-client.js'
import {
  listCart, addToCart, removeFromCart, updateCartQty, cartSummary
} from '../src/services/cart.js'
import {
  createOrderFromCart, payOrder, cancelOrder, listOrders, orderDetail
} from '../src/services/orders.js'

// 购物车与订单的服务层白盒测试：
// cart 服务只依赖注入的 db（mock-client 按调用顺序返回预置结果）；
// orders 服务的写操作只依赖传入的 client（锁订单 → 扣款 → 发物品 → 状态流转），
// 全程无真实数据库，验证快照、扣款、发货与状态机的调用顺序与参数。

const ITEM = '占卜家:8:potion'

describe('购物车 cart', () => {
  test('加购：UPSERT 累加数量', async () => {
    const c = mockClient()
    c.enqueue(row([{ quantity: 3 }]))
    const r = await addToCart(c, { userId: 7, itemId: ITEM, quantity: 2 })
    assert.deepEqual(r, { itemId: ITEM, quantity: 3 })
    assert(calledWith(c.calls, 'ON CONFLICT (user_id, item_id)'))
  })

  test('加购：数量非正抛 BAD_QUANTITY', async () => {
    const c = mockClient()
    await assert.rejects(
      () => addToCart(c, { userId: 7, itemId: ITEM, quantity: 0 }),
      (e) => e.code === 'BAD_QUANTITY'
    )
  })

  test('改数量：覆盖为指定数量', async () => {
    const c = mockClient()
    c.enqueue(row([{ quantity: 5 }]))
    const r = await updateCartQty(c, { userId: 7, itemId: ITEM, quantity: 5 })
    assert.deepEqual(r, { itemId: ITEM, quantity: 5 })
  })

  test('改数量为 0：删除该条目', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 1 })
    const r = await updateCartQty(c, { userId: 7, itemId: ITEM, quantity: 0 })
    assert.deepEqual(r, { itemId: ITEM, removed: true })
    assert(calledWith(c.calls, 'DELETE FROM cart_items'))
  })

  test('移除：删除该条目', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 1 })
    const r = await removeFromCart(c, { userId: 7, itemId: ITEM })
    assert.deepEqual(r, { itemId: ITEM, removed: true })
    assert(calledWith(c.calls, 'DELETE FROM cart_items'))
  })

  test('汇总：件数与总价', async () => {
    const c = mockClient()
    c.enqueue(row([{ total_qty: '5', total_price: '300' }]))
    const r = await cartSummary(c, { userId: 7 })
    assert.deepEqual(r, { itemCount: 5, totalAmount: 300 })
  })

  test('列表：JOIN 名称/分类/序列 + 当前价', async () => {
    const c = mockClient()
    c.enqueue(row([{
      item_id: ITEM, name: '小丑魔药', category: 'potion', career: '占卜家',
      seq: 8, quantity: 2, price: '100'
    }]))
    const list = await listCart(c, { userId: 7 })
    assert.deepEqual(list, [{
      itemId: ITEM, name: '小丑魔药', category: 'potion', career: '占卜家',
      seq: 8, quantity: 2, unitPrice: 100
    }])
  })
})

describe('创建订单 createOrderFromCart', () => {
  test('快照商品与价格、清空购物车', async () => {
    const c = mockClient()
    c.enqueue(row([
      { item_id: 'a', name: '材料A', quantity: 2, price: '100' },
      { item_id: 'b', name: '材料B', quantity: 1, price: '50' }
    ]))                                        // SELECT cart
    c.enqueue(row([{ id: '42' }]))             // INSERT orders RETURNING id
    c.enqueue({ rows: [], rowCount: 1 })       // INSERT order_item a
    c.enqueue({ rows: [], rowCount: 1 })       // INSERT order_item b
    c.enqueue({ rows: [], rowCount: 1 })       // DELETE cart_items

    const r = await createOrderFromCart(c, { userId: 7, txnId: 'tx1' })
    assert.deepEqual(r, {
      orderId: '42',
      totalAmount: 250,
      items: [
        { itemId: 'a', name: '材料A', quantity: 2, unitPrice: 100 },
        { itemId: 'b', name: '材料B', quantity: 1, unitPrice: 50 }
      ]
    })
    // 清空购物车的 DELETE 确实发出
    assert(c.calls.some((x) => x.text.includes('DELETE FROM cart_items')))
  })

  test('空购物车：抛 CART_EMPTY', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })
    await assert.rejects(
      () => createOrderFromCart(c, { userId: 7, txnId: 'tx1' }),
      (e) => e.code === 'CART_EMPTY'
    )
  })
})

describe('支付订单 payOrder', () => {
  function user(coins = 1000) {
    return { coins, coins_frozen: 0, coins_bank: 0, sequence: 9 }
  }

  test('扣款 + 逐项发货 + 状态置 paid', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: '42', status: 'pending', total_amount: '250' }])) // 1 锁订单
    c.enqueue(row([{ item_id: 'a', quantity: 2 }, { item_id: 'b', quantity: 1 }])) // 2 订单明细
    c.enqueue(row([user(1000)]))            // 3 debitLocked lockUser
    c.enqueue({ rows: [], rowCount: 1 })    // 4 UPDATE coins -250
    c.enqueue({ rows: [], rowCount: 1 })    // 5 coin_ledger user -
    c.enqueue({ rows: [], rowCount: 1 })    // 6 coin_ledger system +
    c.enqueue({ rows: [], rowCount: 1 })    // 7 grantItem a INSERT inventory
    c.enqueue({ rows: [], rowCount: 1 })    // 8 item_ledger user +
    c.enqueue({ rows: [], rowCount: 1 })    // 9 item_ledger system -
    c.enqueue({ rows: [], rowCount: 1 })    // 10 grantItem b INSERT inventory
    c.enqueue({ rows: [], rowCount: 1 })    // 11 item_ledger user +
    c.enqueue({ rows: [], rowCount: 1 })    // 12 item_ledger system -
    c.enqueue({ rows: [], rowCount: 1 })    // 13 UPDATE orders paid

    const r = await payOrder(c, { userId: 7, orderId: 42, txnId: 'tx1' })
    assert.deepEqual(r, { orderId: 42, totalAmount: 250 })
    // 扣款金额 = total_amount = 250
    assert.deepEqual(c.calls[3].params, [7, 250])
    // 状态置 paid
    assert(c.calls[12].text.includes("status = 'paid'"))
  })

  test('余额不足：抛 INSUFFICIENT_COINS，不置 paid', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: '42', status: 'pending', total_amount: '250' }]))
    c.enqueue(row([{ item_id: 'a', quantity: 2 }]))
    c.enqueue(row([user(100)])) // 余额 100 < 250
    await assert.rejects(
      () => payOrder(c, { userId: 7, orderId: 42, txnId: 'tx1' }),
      (e) => e.code === 'INSUFFICIENT_COINS'
    )
    // 未走到 UPDATE orders
    assert(!c.calls.some((x) => x.text.includes("status = 'paid'")))
  })

  test('非 pending 状态：抛 ORDER_NOT_PAYABLE', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: '42', status: 'paid', total_amount: '250' }]))
    await assert.rejects(
      () => payOrder(c, { userId: 7, orderId: 42, txnId: 'tx1' }),
      (e) => e.code === 'ORDER_NOT_PAYABLE'
    )
  })

  test('订单不存在：抛 ORDER_NOT_FOUND', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })
    await assert.rejects(
      () => payOrder(c, { userId: 7, orderId: 42, txnId: 'tx1' }),
      (e) => e.code === 'ORDER_NOT_FOUND'
    )
  })
})

describe('取消订单 cancelOrder', () => {
  test('pending 订单取消成功', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: '42', status: 'pending' }]))
    c.enqueue({ rows: [], rowCount: 1 })
    const r = await cancelOrder(c, { userId: 7, orderId: 42 })
    assert.deepEqual(r, { orderId: 42, status: 'cancelled' })
    assert(c.calls[1].text.includes("status = 'cancelled'"))
  })

  test('非 pending 状态：抛 ORDER_NOT_CANCELLABLE', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: '42', status: 'paid' }]))
    await assert.rejects(
      () => cancelOrder(c, { userId: 7, orderId: 42 }),
      (e) => e.code === 'ORDER_NOT_CANCELLABLE'
    )
  })
})

describe('订单查询', () => {
  test('列表：聚合件数', async () => {
    const c = mockClient()
    c.enqueue(row([{
      id: '42', status: 'paid', total_amount: '250',
      created_at: '2024-01-01', paid_at: '2024-01-02', item_count: '3'
    }]))
    const list = await listOrders(c, { userId: 7 })
    assert.deepEqual(list, [{
      id: 42, status: 'paid', totalAmount: 250, itemCount: 3,
      createdAt: '2024-01-01', paidAt: '2024-01-02'
    }])
  })

  test('列表：status 白名单筛选拼入 SQL', async () => {
    const c = mockClient()
    c.enqueue(row([]))
    await listOrders(c, { userId: 7, status: 'pending', limit: 10 })
    assert(c.calls[0].text.includes('o.status = $2'))
    assert.deepEqual(c.calls[0].params, [7, 'pending', 10])
  })

  test('详情：含明细', async () => {
    const c = mockClient()
    c.enqueue(row([{
      id: '42', status: 'paid', total_amount: '250',
      created_at: '2024-01-01', paid_at: '2024-01-02', cancelled_at: null
    }]))
    c.enqueue(row([{ item_id: 'a', name: '材料A', quantity: 2, unit_price: '100' }]))
    const detail = await orderDetail(c, { userId: 7, orderId: 42 })
    assert.deepEqual(detail, {
      id: 42, status: 'paid', totalAmount: 250,
      createdAt: '2024-01-01', paidAt: '2024-01-02', cancelledAt: null,
      items: [{ itemId: 'a', name: '材料A', quantity: 2, unitPrice: 100 }]
    })
  })

  test('详情：不存在抛 ORDER_NOT_FOUND', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })
    await assert.rejects(
      () => orderDetail(c, { userId: 7, orderId: 99 }),
      (e) => e.code === 'ORDER_NOT_FOUND'
    )
  })
})

describe('订单边界：状态机与参数校验', () => {
  test('payOrder 已取消订单：抛 ORDER_NOT_PAYABLE', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: '42', status: 'cancelled', total_amount: '250' }]))
    await assert.rejects(
      () => payOrder(c, { userId: 7, orderId: 42, txnId: 'tx' }),
      (e) => e.code === 'ORDER_NOT_PAYABLE'
    )
  })

  test('cancelOrder 订单不存在：抛 ORDER_NOT_FOUND', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })
    await assert.rejects(
      () => cancelOrder(c, { userId: 7, orderId: 42 }),
      (e) => e.code === 'ORDER_NOT_FOUND'
    )
  })

  test('listOrders 非法 status 不进白名单，不拼 status 条件', async () => {
    const c = mockClient()
    c.enqueue(row([]))
    await listOrders(c, { userId: 7, status: 'hacked; DROP TABLE' })
    assert.doesNotMatch(c.calls[0].text, /o\.status = /)
    assert.deepEqual(c.calls[0].params, [7, 50])
  })

  test('listOrders limit 为负时收敛到 1', async () => {
    const c = mockClient()
    c.enqueue(row([]))
    await listOrders(c, { userId: 7, limit: -5 })
    assert.deepEqual(c.calls[0].params, [7, 1])
  })

  test('listOrders limit 超大时收敛到 100', async () => {
    const c = mockClient()
    c.enqueue(row([]))
    await listOrders(c, { userId: 7, limit: 9999 })
    assert.deepEqual(c.calls[0].params, [7, 100])
  })

  test('orderDetail 无明细：items 为空数组', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: '42', status: 'pending', total_amount: '0', created_at: null, paid_at: null, cancelled_at: null }]))
    c.enqueue(row([]))
    const detail = await orderDetail(c, { userId: 7, orderId: 42 })
    assert.deepEqual(detail.items, [])
    assert.equal(detail.totalAmount, 0)
  })
})
