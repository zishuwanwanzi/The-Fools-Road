import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row } from './helpers/mock-client.js'
import { getProgress, reportClear, ensureFloorValid } from '../src/services/tower.js'

describe('爬塔进度 getProgress', () => {
  test('无记录返回初始值', async () => {
    const c = mockClient()
    c.enqueue(row([]))
    const r = await getProgress(c, 7)
    assert.deepEqual(r, { highestFloor: 0, totalClears: 0 })
  })

  test('有记录返回最高层与累计次数', async () => {
    const c = mockClient()
    c.enqueue(row([{ highest_floor: 12, total_clears: 30 }]))
    const r = await getProgress(c, 7)
    assert.deepEqual(r, { highestFloor: 12, totalClears: 30 })
  })
})

describe('楼层校验 ensureFloorValid', () => {
  test('非法楼层抛 BAD_FLOOR', () => {
    assert.throws(() => ensureFloorValid(0), (e) => e.code === 'BAD_FLOOR')
    assert.throws(() => ensureFloorValid(-1), (e) => e.code === 'BAD_FLOOR')
    assert.throws(() => ensureFloorValid('abc'), (e) => e.code === 'BAD_FLOOR')
  })

  test('合法楼层返回整数', () => {
    assert.equal(ensureFloorValid(3), 3)
    assert.equal(ensureFloorValid('5'), 5)
    assert.equal(ensureFloorValid(2.9), 2)
  })
})

describe('爬塔通关 reportClear（首次通关发金币）', () => {
  // 首次通关：floor=3 > prev 0，发金币。查询顺序：
  // 1) SELECT highest_floor FOR UPDATE
  // 2) INSERT tower_progress RETURNING
  // 3) creditLocked 内 lockUser
  // 4) UPDATE users coins +
  // 5) ledger user
  // 6) ledger system
  test('首次通关发金币并返回余额', async () => {
    const c = mockClient()
    c.enqueue(row([]))                                  // SELECT highest_floor（无记录）
    c.enqueue(row([{ highest_floor: 3, total_clears: 1 }])) // INSERT RETURNING
    c.enqueue(row([{ coins: 0, coins_frozen: 0, coins_bank: 0, sequence: 9 }])) // lockUser
    c.enqueue({ rows: [], rowCount: 1 })                // UPDATE users
    c.enqueue({ rows: [], rowCount: 1 })                // ledger user
    c.enqueue({ rows: [], rowCount: 1 })                // ledger system

    const r = await reportClear(c, { userId: 7, floor: 3, txnId: 42 })

    assert.ok(r.rewardCoins > 0, '首次通关应发金币')
    assert.equal(r.highestFloor, 3)
    assert.equal(r.totalClears, 1)
    assert.equal(r.balance, r.rewardCoins) // 余额 = 0 + 奖励金币
    // 金币入账走了 wallet 的复式记账
    assert.ok(c.calls.some((x) => x.text.includes('UPDATE users SET coins = coins +')))
    assert.ok(c.calls.some((x) => x.text.includes('INSERT INTO coin_ledger')))
  })

  test('重刷已通关层：不发金币', async () => {
    const c = mockClient()
    c.enqueue(row([{ highest_floor: 5 }]))              // SELECT 已有更高层
    c.enqueue(row([{ highest_floor: 5, total_clears: 4 }])) // INSERT RETURNING

    const r = await reportClear(c, { userId: 7, floor: 2, txnId: 43 })

    assert.equal(r.rewardCoins, 0, '重刷低层不发金币')
    assert.equal(r.balance, null)
    assert.equal(r.highestFloor, 5)
    assert.equal(r.totalClears, 4)
    // 不应出现金币入账
    assert.ok(!c.calls.some((x) => x.text.includes('UPDATE users SET coins = coins +')))
  })

  test('通关更高层：发该层金币、返回新最高层', async () => {
    const c = mockClient()
    c.enqueue(row([{ highest_floor: 5 }]))
    c.enqueue(row([{ highest_floor: 8, total_clears: 6 }]))
    c.enqueue(row([{ coins: 100, coins_frozen: 0, coins_bank: 0, sequence: 9 }]))
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 1 })

    const r = await reportClear(c, { userId: 7, floor: 8, txnId: 44 })

    assert.ok(r.rewardCoins > 0)
    assert.equal(r.highestFloor, 8)
    assert.equal(r.balance, 100 + r.rewardCoins)
  })
})
