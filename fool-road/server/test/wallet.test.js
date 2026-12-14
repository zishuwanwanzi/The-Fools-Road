import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row } from './helpers/mock-client.js'
import {
  lockUser, debitLocked, creditLocked, deposit, withdraw,
  freezeCoins, unfreezeCoins, transferWithFee, settleFrozenToSeller,
  SYSTEM_ACCOUNTS
} from '../src/services/wallet.js'

// 构造 users 行（与 lockUser 的 SELECT 字段一一对应）
function user(coins, extra = {}) {
  return { coins, coins_frozen: 0, coins_bank: 0, sequence: 9, ...extra }
}

describe('lockUser', () => {
  test('存在时返回数值化余额与序列', async () => {
    const c = mockClient()
    c.enqueue(row([{ coins: '123', coins_frozen: '5', coins_bank: '7', sequence: '8' }]))
    const u = await lockUser(c, 7)
    assert.deepEqual(u, { coins: 123, coinsFrozen: 5, coinsBank: 7, sequence: 8 })
  })

  test('不存在时返回 null', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })
    assert.equal(await lockUser(c, 999), null)
  })
})

describe('扣款 debitLocked', () => {
  test('余额充足：扣款并写用户/系统两条流水', async () => {
    const c = mockClient()
    c.enqueue(row([user(100)]))          // lockUser
    c.enqueue({ rows: [], rowCount: 1 }) // UPDATE coins
    c.enqueue({ rows: [], rowCount: 1 }) // ledger user -
    c.enqueue({ rows: [], rowCount: 1 }) // ledger system +

    const after = await debitLocked(c, 7, 'tx1', 30, 'shop_buy')
    assert.equal(after, 70)
    assert.match(c.calls[0].text, /FOR UPDATE/)
    assert.deepEqual(c.calls[1].params, [7, 30])
    assert.deepEqual(c.calls[2].params, ['tx1', 'user:7', -30, 'shop_buy', null, 70])
    assert.deepEqual(c.calls[3].params, ['tx1', SYSTEM_ACCOUNTS.shop, 30, 'shop_buy', null, null])
  })

  test('余额不足：抛 INSUFFICIENT_COINS，不写流水', async () => {
    const c = mockClient()
    c.enqueue(row([user(10)]))
    await assert.rejects(() => debitLocked(c, 7, 'tx1', 30, 'shop_buy'), (e) => e.code === 'INSUFFICIENT_COINS')
    assert.equal(c.calls.length, 1)
  })

  test('账号不存在：抛 USER_NOT_FOUND', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })
    await assert.rejects(() => debitLocked(c, 7, 'tx1', 1, 'x'), (e) => e.code === 'USER_NOT_FOUND')
  })
})

describe('入账 creditLocked', () => {
  test('入账后用户余额增加，系统侧流水为负', async () => {
    const c = mockClient()
    c.enqueue(row([user(100)]))
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 1 })

    const after = await creditLocked(c, 7, 'tx2', 50, 'chapter_reward', SYSTEM_ACCOUNTS.faucet, null)
    assert.equal(after, 150)
    assert.deepEqual(c.calls[2].params, ['tx2', 'user:7', 50, 'chapter_reward', null, 150])
    assert.deepEqual(c.calls[3].params, ['tx2', SYSTEM_ACCOUNTS.faucet, -50, 'chapter_reward', null, null])
  })
})

describe('金库存取 deposit / withdraw', () => {
  test('存款：钱包减少、金库增加（内部流转不写流水）', async () => {
    const c = mockClient()
    c.enqueue(row([user(100, { coins_bank: 10 })]))
    c.enqueue({ rows: [], rowCount: 1 })
    const r = await deposit(c, 7, 40)
    assert.deepEqual(r, { coins: 60, coinsBank: 50 })
    assert.equal(c.calls.length, 2)
    assert.match(c.calls[1].text, /coins = coins - \$2, coins_bank = coins_bank \+ \$2/)
  })

  test('存款余额不足：抛 INSUFFICIENT_COINS', async () => {
    const c = mockClient()
    c.enqueue(row([user(30)]))
    await assert.rejects(() => deposit(c, 7, 40), (e) => e.code === 'INSUFFICIENT_COINS')
  })

  test('取款：金库减少、钱包增加', async () => {
    const c = mockClient()
    c.enqueue(row([user(20, { coins_bank: 100 })]))
    c.enqueue({ rows: [], rowCount: 1 })
    const r = await withdraw(c, 7, 60)
    assert.deepEqual(r, { coins: 80, coinsBank: 40 })
  })

  test('取款金库不足：抛 INSUFFICIENT_BANK', async () => {
    const c = mockClient()
    c.enqueue(row([user(20, { coins_bank: 10 })]))
    await assert.rejects(() => withdraw(c, 7, 60), (e) => e.code === 'INSUFFICIENT_BANK')
  })
})

describe('冻结/解冻 freezeCoins / unfreezeCoins', () => {
  test('冻结：钱包 → 托管', async () => {
    const c = mockClient()
    c.enqueue(row([user(100)]))
    c.enqueue({ rows: [], rowCount: 1 })
    const r = await freezeCoins(c, 7, 30)
    assert.deepEqual(r, { coins: 70, coinsFrozen: 30 })
  })

  test('冻结余额不足：抛 INSUFFICIENT_COINS', async () => {
    const c = mockClient()
    c.enqueue(row([user(10)]))
    await assert.rejects(() => freezeCoins(c, 7, 30), (e) => e.code === 'INSUFFICIENT_COINS')
  })

  test('解冻：托管 → 钱包', async () => {
    const c = mockClient()
    c.enqueue(row([user(0, { coins_frozen: 50 })]))
    c.enqueue({ rows: [], rowCount: 1 })
    const r = await unfreezeCoins(c, 7, 30)
    assert.deepEqual(r, { coins: 30, coinsFrozen: 20 })
  })

  test('解冻托管不足：抛 INSUFFICIENT_FROZEN', async () => {
    const c = mockClient()
    c.enqueue(row([user(0, { coins_frozen: 10 })]))
    await assert.rejects(() => unfreezeCoins(c, 7, 30), (e) => e.code === 'INSUFFICIENT_FROZEN')
  })
})

describe('转账 transferWithFee（固定锁顺序防死锁）', () => {
  test('买家扣款、卖家得净额、系统收手续费', async () => {
    const c = mockClient()
    c.enqueue(row([user(100)]))          // lockUser(from)
    c.enqueue(row([user(50)]))           // lockUser(to)
    c.enqueue({ rows: [], rowCount: 1 }) // UPDATE from -amount
    c.enqueue({ rows: [], rowCount: 1 }) // UPDATE to +net
    c.enqueue({ rows: [], rowCount: 1 }) // ledger from
    c.enqueue({ rows: [], rowCount: 1 }) // ledger to
    c.enqueue({ rows: [], rowCount: 1 }) // ledger fee

    const r = await transferWithFee(c, 1, 2, 100, 5, 'tx9', 'market_buy', 42)
    assert.deepEqual(r, { amount: 100, fee: 5, net: 95, buyerAfter: 0, sellerAfter: 145 })
    // 调用顺序：lockUser(from) → lockUser(to) → UPDATE from → UPDATE to → ledger from → ledger to → ledger fee
    assert.deepEqual(c.calls[4].params, ['tx9', 'user:1', -100, 'market_buy', 42, 0])
    assert.deepEqual(c.calls[5].params, ['tx9', 'user:2', 95, 'market_buy', 42, 145])
    assert.deepEqual(c.calls[6].params, ['tx9', SYSTEM_ACCOUNTS.fee, 5, 'market_buy', 42, null])
  })

  test('无手续费时不写系统流水', async () => {
    const c = mockClient()
    c.enqueue(row([user(100)]))
    c.enqueue(row([user(50)]))
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 1 })

    await transferWithFee(c, 1, 2, 100, 0, 'tx9', 'x')
    assert.equal(c.calls.length, 6) // 无第 7 条 fee 流水
  })

  test('买家余额不足：抛 INSUFFICIENT_COINS', async () => {
    const c = mockClient()
    c.enqueue(row([user(10)]))
    c.enqueue(row([user(50)]))
    await assert.rejects(() => transferWithFee(c, 1, 2, 100, 5, 'tx9', 'x'), (e) => e.code === 'INSUFFICIENT_COINS')
  })

  test('锁顺序按 user_id 升序防死锁：from=10、to=2 时先锁 2 再锁 10', async () => {
    const c = mockClient()
    c.enqueue(row([user(1000)]))         // lockUser(first=2, 即 to)
    c.enqueue(row([user(1000)]))         // lockUser(second=10, 即 from)
    c.enqueue({ rows: [], rowCount: 1 }) // UPDATE from -amount
    c.enqueue({ rows: [], rowCount: 1 }) // UPDATE to +net
    c.enqueue({ rows: [], rowCount: 1 }) // ledger from
    c.enqueue({ rows: [], rowCount: 1 }) // ledger to
    c.enqueue({ rows: [], rowCount: 1 }) // ledger fee

    await transferWithFee(c, 10, 2, 100, 5, 'tx', 'x')
    assert.deepEqual(c.calls[0].params, [2])  // 先锁小的
    assert.deepEqual(c.calls[1].params, [10]) // 再锁大的
  })
})

describe('结算托管金 settleFrozenToSeller', () => {
  test('买家托管减少、卖家得净额、系统收手续费', async () => {
    const c = mockClient()
    c.enqueue(row([user(0, { coins_frozen: 200 })])) // lockUser(buyer, first=1)
    c.enqueue(row([user(50)]))                       // lockUser(seller, second=2)
    c.enqueue({ rows: [], rowCount: 1 })             // UPDATE buyer coins_frozen
    c.enqueue({ rows: [], rowCount: 1 })             // UPDATE seller coins
    c.enqueue({ rows: [], rowCount: 1 })             // ledger buyer
    c.enqueue({ rows: [], rowCount: 1 })             // ledger seller
    c.enqueue({ rows: [], rowCount: 1 })             // ledger fee

    const r = await settleFrozenToSeller(c, 1, 2, 100, 5, 'tx', 'auction_settle', 99)
    assert.deepEqual(r, { amount: 100, fee: 5, net: 95, sellerAfter: 145 })
    assert.deepEqual(c.calls[3].params, [2, 95])
  })

  test('托管不足：抛 INSUFFICIENT_FROZEN', async () => {
    const c = mockClient()
    c.enqueue(row([user(0, { coins_frozen: 10 })]))
    c.enqueue(row([user(50)]))
    await assert.rejects(() => settleFrozenToSeller(c, 1, 2, 100, 5, 'tx', 'x'), (e) => e.code === 'INSUFFICIENT_FROZEN')
  })
})

describe('钱包数值边界', () => {
  test('debitLocked 余额刚好够：扣到 0 成功', async () => {
    const c = mockClient()
    c.enqueue(row([user(30)]))
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 1 })
    const after = await debitLocked(c, 7, 'tx', 30, 'x')
    assert.equal(after, 0)
    assert.deepEqual(c.calls[2].params, ['tx', 'user:7', -30, 'x', null, 0])
  })

  test('debitLocked 余额差 1：抛 INSUFFICIENT_COINS', async () => {
    const c = mockClient()
    c.enqueue(row([user(29)])) // 29 < 30
    await assert.rejects(() => debitLocked(c, 7, 'tx', 30, 'x'), (e) => e.code === 'INSUFFICIENT_COINS')
    assert.equal(c.calls.length, 1)
  })

  test('debitLocked 金额 0：抛 BAD_AMOUNT 不触库', async () => {
    const c = mockClient()
    await assert.rejects(() => debitLocked(c, 7, 'tx', 0, 'x'), (e) => e.code === 'BAD_AMOUNT')
    assert.equal(c.calls.length, 0)
  })

  test('debitLocked 负数金额：抛 BAD_AMOUNT', async () => {
    const c = mockClient()
    await assert.rejects(() => debitLocked(c, 7, 'tx', -5, 'x'), (e) => e.code === 'BAD_AMOUNT')
    assert.equal(c.calls.length, 0)
  })

  test('freezeCoins 余额刚好够：钱包归零、托管全额', async () => {
    const c = mockClient()
    c.enqueue(row([user(30)]))
    c.enqueue({ rows: [], rowCount: 1 })
    const r = await freezeCoins(c, 7, 30)
    assert.deepEqual(r, { coins: 0, coinsFrozen: 30 })
  })

  test('withdraw 金库刚好够：金库归零、钱包全额入账', async () => {
    const c = mockClient()
    c.enqueue(row([user(0, { coins_bank: 60 })]))
    c.enqueue({ rows: [], rowCount: 1 })
    const r = await withdraw(c, 7, 60)
    assert.deepEqual(r, { coins: 60, coinsBank: 0 })
  })
})
