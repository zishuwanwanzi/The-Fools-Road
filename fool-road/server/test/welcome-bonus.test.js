import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row } from './helpers/mock-client.js'
import { ensureWelcomeBonus } from '../src/services/wallet.js'

const user = (coins = 0) => ({ coins, coins_frozen: 0, coins_bank: 0, sequence: 9 })

describe('存量玩家开户礼补发', () => {
  test('老玩家（未领过）补发 2000 金币', async () => {
    const c = mockClient()
    c.enqueue(row([user(0)]))                 // lockUser FOR UPDATE
    c.enqueue({ rows: [], rowCount: 0 })      // 查 welcome_bonus 流水：无
    c.enqueue(row([{ id: 42 }]))              // INSERT txns RETURNING id
    c.enqueue(row([user(0)]))                 // creditLocked 内 lockUser
    c.enqueue({ rows: [], rowCount: 1 })      // UPDATE users coins +
    c.enqueue({ rows: [], rowCount: 1 })      // ledger 用户行
    c.enqueue({ rows: [], rowCount: 1 })      // ledger 系统行

    const granted = await ensureWelcomeBonus(c, 7)
    assert.equal(granted, true)

    const update = c.calls.find((x) => x.text.includes('UPDATE users SET coins = coins +'))
    assert.ok(update, '应有金币入账')
    assert.deepEqual(update.params, [7, 2000])
    const ledgerUser = c.calls.find((x) => x.text.includes('INSERT INTO coin_ledger') && x.params[1] === 'user:7')
    assert.equal(ledgerUser.params[2], 2000)         // delta
    assert.equal(ledgerUser.params[3], 'welcome_bonus') // reason
    assert.equal(ledgerUser.params[5], 2000)         // balance_after
  })

  test('已领过的玩家不重复发放', async () => {
    const c = mockClient()
    c.enqueue(row([user(5000)]))              // lockUser
    c.enqueue(row([{ 1: 1 }]))                // 查到 welcome_bonus 流水

    const granted = await ensureWelcomeBonus(c, 7)
    assert.equal(granted, false)
    assert.ok(!c.calls.some((x) => x.text.includes('INSERT INTO txns')), '不应新建交易')
    assert.ok(!c.calls.some((x) => x.text.includes('UPDATE users SET coins = coins +')), '不应加钱')
  })

  test('先锁行再判定（并发安全）', async () => {
    const c = mockClient()
    c.enqueue(row([user(0)]))
    c.enqueue(row([{ 1: 1 }]))
    await ensureWelcomeBonus(c, 7)
    assert.ok(c.calls[0].text.includes('FOR UPDATE'), '第一步必须锁用户行')
    assert.ok(c.calls[1].text.includes('coin_ledger'), '第二步才查幂等标记')
  })
})
