import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row } from './helpers/mock-client.js'
import {
  RARITY_ORDER, RARITY_LABEL, BASE_RATES,
  PULL_COST, TEN_PULL_COST, PITY_HARD, PITY_SOFT,
  rollRarity, pickItem, gachaPull
} from '../src/services/gacha.js'

const user = (coins = 1000) => ({ coins, coins_frozen: 0, coins_bank: 0, sequence: 9 })

describe('稀有度概率 rollRarity', () => {
  test('基础概率总和为 1', () => {
    const sum = Object.values(BASE_RATES).reduce((a, b) => a + b, 0)
    assert.ok(Math.abs(sum - 1) < 1e-9)
  })

  test('硬保底：第 90 抽必出传说', () => {
    assert.equal(rollRarity(PITY_HARD, () => 0.999), 'legend')
  })

  test('基础概率按 rng 正确分区（确定性）', () => {
    assert.equal(rollRarity(0, () => 0.005), 'common')   // < 0.74
    assert.equal(rollRarity(0, () => 0.75), 'rare')      // 0.74~0.94
    assert.equal(rollRarity(0, () => 0.95), 'epic')      // 0.94~0.99
    assert.equal(rollRarity(0, () => 0.995), 'legend')   // > 0.99
  })

  test('软保底：60 抽后传说概率提升', () => {
    // r=0.98：基础概率下落在史诗区；软保底后传说区扩大到 [0.97,1)，落在传说
    assert.equal(rollRarity(0, () => 0.98), 'epic')
    assert.equal(rollRarity(PITY_SOFT, () => 0.98), 'legend')
  })
})

describe('物品选取 pickItem', () => {
  const items = [
    { item_id: 'a', name: 'A', rarity: 'common' },
    { item_id: 'b', name: 'B', rarity: 'rare' },
    { item_id: 'c', name: 'C', rarity: 'legend' }
  ]

  test('按稀有度过滤选取', () => {
    assert.equal(pickItem(items, 'legend', () => 0).item_id, 'c')
    assert.equal(pickItem(items, 'rare', () => 0).item_id, 'b')
  })

  test('无该稀有度物品返回 null', () => {
    assert.equal(pickItem(items, 'epic', () => 0), null)
  })
})

describe('抽卡 gachaPull', () => {
  test('单抽：扣金币、发物品、更新保底', async () => {
    const c = mockClient()
    c.enqueue(row([user(1000)]))                              // debitLocked lockUser
    c.enqueue({ rows: [], rowCount: 1 })                      // debitLocked UPDATE coins
    c.enqueue({ rows: [], rowCount: 1 })                      // debitLocked ledger user
    c.enqueue({ rows: [], rowCount: 1 })                      // debitLocked ledger system
    c.enqueue({ rows: [], rowCount: 0 })                      // SELECT pity（无记录）
    c.enqueue(row([{ item_id: 'mat1', name: '星水晶', rarity: 'common' }])) // SELECT items
    c.enqueue({ rows: [], rowCount: 1 })                      // grantItem INSERT inventory
    c.enqueue({ rows: [], rowCount: 1 })                      // grantItem ledger user
    c.enqueue({ rows: [], rowCount: 1 })                      // grantItem ledger system
    c.enqueue({ rows: [], rowCount: 1 })                      // INSERT history
    c.enqueue({ rows: [], rowCount: 1 })                      // UPSERT user_gacha

    const r = await gachaPull(c, { userId: 7, count: 1, txnId: 1, rng: () => 0 })
    assert.equal(r.cost, PULL_COST)       // 100
    assert.equal(r.balance, 900)          // 1000 - 100
    assert.equal(r.pity, 1)               // 非传说，保底 +1
    assert.equal(r.results.length, 1)
    assert.equal(r.results[0].rarity, 'common')
    assert.equal(r.results[0].itemId, 'mat1')
    // 扣款金额正确
    assert.deepEqual(c.calls[1].params, [7, PULL_COST])
  })

  test('十连：花费 9 折，10 个结果', async () => {
    const c = mockClient()
    c.enqueue(row([user(5000)]))
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 0 })
    c.enqueue(row([{ item_id: 'mat1', name: '星水晶', rarity: 'common' }]))
    for (let i = 0; i < 10; i++) {
      c.enqueue({ rows: [], rowCount: 1 }) // grantItem ×3
      c.enqueue({ rows: [], rowCount: 1 })
      c.enqueue({ rows: [], rowCount: 1 })
      c.enqueue({ rows: [], rowCount: 1 }) // history
    }
    c.enqueue({ rows: [], rowCount: 1 }) // UPSERT

    const r = await gachaPull(c, { userId: 7, count: 10, txnId: 1, rng: () => 0 })
    assert.equal(r.cost, TEN_PULL_COST)   // 900
    assert.equal(r.balance, 4100)         // 5000 - 900
    assert.equal(r.results.length, 10)
  })

  test('传说命中后保底归零', async () => {
    const c = mockClient()
    c.enqueue(row([user(1000)]))
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue(row([{ pity: 89 }]))  // 已有 89 保底，本次必出传说
    c.enqueue(row([{ item_id: 'leg1', name: '封印物', rarity: 'legend' }]))
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 1 })

    const r = await gachaPull(c, { userId: 7, count: 1, txnId: 1, rng: () => 0.999 })
    assert.equal(r.results[0].rarity, 'legend')
    assert.equal(r.pity, 0)  // 传说后重置
    assert.equal(r.legendCount, 1)
  })
})
