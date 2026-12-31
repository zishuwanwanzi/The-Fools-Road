import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row } from './helpers/mock-client.js'
import {
  RARITY_ORDER, RARITY_LABEL, BASE_RATES,
  PULL_COST, TEN_PULL_COST, PITY_HARD, PITY_SOFT,
  TAROT_POOL, DUP_REFUND,
  rollRarity, pickItem, gachaPull, getCollection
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
    // common 0.82 / rare 0.15 / epic 0.027 / legend 0.003
    assert.equal(rollRarity(0, () => 0.5), 'common')     // < 0.82
    assert.equal(rollRarity(0, () => 0.85), 'rare')      // 0.82~0.97
    assert.equal(rollRarity(0, () => 0.98), 'epic')      // 0.97~0.997
    assert.equal(rollRarity(0, () => 0.999), 'legend')   // > 0.997
  })

  test('软保底：60 抽后传说概率提升', () => {
    // 基础概率下 r=0.995 落在史诗区（<0.997）；软保底后传说区大幅扩大，r=0.995 落传说
    assert.equal(rollRarity(0, () => 0.995), 'epic')
    assert.equal(rollRarity(PITY_SOFT, () => 0.995), 'legend')
  })
})

describe('塔罗牌池 TAROT_POOL', () => {
  test('共 22 张大阿卡纳，编号 0–21 不重复', () => {
    assert.equal(TAROT_POOL.length, 22)
    const nums = new Set(TAROT_POOL.map((t) => t.num))
    assert.equal(nums.size, 22)
    for (let i = 0; i <= 21; i++) assert.ok(nums.has(i), `缺少编号 ${i}`)
  })

  test('稀有度均为合法值', () => {
    for (const t of TAROT_POOL) assert.ok(RARITY_ORDER.includes(t.rarity), t.name)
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

describe('抽卡 gachaPull（塔罗收集）', () => {
  test('单抽：扣金币、记录塔罗牌、更新保底', async () => {
    const c = mockClient()
    c.enqueue(row([user(1000)]))                              // debitLocked lockUser
    c.enqueue({ rows: [], rowCount: 1 })                      // debitLocked UPDATE coins
    c.enqueue({ rows: [], rowCount: 1 })                      // debitLocked ledger user
    c.enqueue({ rows: [], rowCount: 1 })                      // debitLocked ledger system
    c.enqueue({ rows: [], rowCount: 0 })                      // SELECT pity（无记录）
    c.enqueue(row([{ tarot_identity: '女祭司' }]))            // SELECT 本命牌
    c.enqueue({ rows: [], rowCount: 0 })                      // SELECT gacha_history（未拥有 → 新牌）
    c.enqueue({ rows: [], rowCount: 1 })                      // INSERT history
    c.enqueue({ rows: [], rowCount: 1 })                      // UPSERT user_gacha

    const r = await gachaPull(c, { userId: 7, count: 1, txnId: 1, rng: () => 0 })
    assert.equal(r.cost, PULL_COST)       // 100
    assert.equal(r.balance, 900)          // 1000 - 100
    assert.equal(r.pity, 1)               // 非传说，保底 +1
    assert.equal(r.results.length, 1)
    assert.equal(r.results[0].rarity, 'common')
    // rng=0 → 普通池第一张：恋人（num 6）
    assert.equal(r.results[0].itemId, 'tarot:6')
    assert.equal(r.results[0].name, '恋人')
    assert.equal(r.results[0].dup, false)
    assert.equal(r.refundTotal, 0)
    // 扣款金额正确
    assert.deepEqual(c.calls[1].params, [7, PULL_COST])
  })

  test('本命牌不进卡池', async () => {
    const c = mockClient()
    c.enqueue(row([user(1000)]))
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 0 })
    c.enqueue(row([{ tarot_identity: '恋人' }]))              // 本命 = 恋人（common 第一张）
    c.enqueue({ rows: [], rowCount: 0 })
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 1 })

    const r = await gachaPull(c, { userId: 7, count: 1, txnId: 1, rng: () => 0 })
    // 恋人被排除后，common 池第一张变为战车（num 7）
    assert.equal(r.results[0].name, '战车')
    assert.equal(r.results[0].itemId, 'tarot:7')
  })

  test('重复牌折算金币返还', async () => {
    const c = mockClient()
    c.enqueue(row([user(1000)]))
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 0 })
    c.enqueue(row([{ tarot_identity: '女祭司' }]))
    c.enqueue(row([{ '?column?': 1 }]))                       // SELECT gacha_history（已拥有 → 重复）
    c.enqueue(row([user(900)]))                               // creditLocked lockUser（余额 900）
    c.enqueue({ rows: [], rowCount: 1 })                      // creditLocked UPDATE coins
    c.enqueue({ rows: [], rowCount: 1 })                      // creditLocked ledger user
    c.enqueue({ rows: [], rowCount: 1 })                      // creditLocked ledger system
    c.enqueue({ rows: [], rowCount: 1 })                      // INSERT history
    c.enqueue({ rows: [], rowCount: 1 })                      // UPSERT user_gacha

    const r = await gachaPull(c, { userId: 7, count: 1, txnId: 1, rng: () => 0 })
    assert.equal(r.results[0].dup, true)
    assert.equal(r.results[0].refund, DUP_REFUND.common)      // 15
    assert.equal(r.refundTotal, 15)
    assert.equal(r.balance, 915)                              // 900 + 15
    // ref_id 必须是数字（BIGINT 列），传 'tarot:6' 会让事务报 invalid input syntax for type bigint
    const ledgerInserts = c.calls.filter((q) => q.text.includes('INSERT INTO coin_ledger') && q.params[3] === 'gacha_dup_refund')
    assert.equal(ledgerInserts.length, 2)
    for (const ins of ledgerInserts) {
      assert.equal(typeof ins.params[4], 'number')
      assert.equal(ins.params[4], 6) // 恋人 num=6
    }
  })

  test('十连：重复牌返还金币不炸事务，结果与退款完整', async () => {
    const c = mockClient()
    c.enqueue(row([user(5000)]))
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 0 })
    c.enqueue(row([{ tarot_identity: '女祭司' }]))
    for (let i = 0; i < 10; i++) {
      // 第 2 抽起与第 1 抽同牌（重复），验证返币走数字 ref_id
      c.enqueue(row(i === 0 ? [] : [{ '?column?': 1 }]))
      if (i > 0) {
        c.enqueue(row([user(4100 + i * DUP_REFUND.common)]))
        c.enqueue({ rows: [], rowCount: 1 })
        c.enqueue({ rows: [], rowCount: 1 })
        c.enqueue({ rows: [], rowCount: 1 })
      }
      c.enqueue({ rows: [], rowCount: 1 }) // history
    }
    c.enqueue({ rows: [], rowCount: 1 })   // UPSERT

    const r = await gachaPull(c, { userId: 7, count: 10, txnId: 1, rng: () => 0 })
    assert.equal(r.cost, TEN_PULL_COST)
    assert.equal(r.results.length, 10)
    assert.equal(r.results.filter((x) => x.dup).length, 9)
    assert.equal(r.refundTotal, DUP_REFUND.common * 9)
    const ledgerInserts = c.calls.filter((q) => q.text.includes('INSERT INTO coin_ledger') && q.params[3] === 'gacha_dup_refund')
    assert.ok(ledgerInserts.length > 0)
    assert.ok(ledgerInserts.every((q) => typeof q.params[4] === 'number'))
  })

  test('十连：花费 9 折，10 个结果', async () => {
    const c = mockClient()
    c.enqueue(row([user(5000)]))
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 0 })
    c.enqueue(row([{ tarot_identity: '女祭司' }]))
    for (let i = 0; i < 10; i++) {
      c.enqueue({ rows: [], rowCount: 0 }) // dup check（全新牌）
      c.enqueue({ rows: [], rowCount: 1 }) // history
    }
    c.enqueue({ rows: [], rowCount: 1 }) // UPSERT

    const r = await gachaPull(c, { userId: 7, count: 10, txnId: 1, rng: () => 0 })
    assert.equal(r.cost, TEN_PULL_COST)   // 900
    assert.equal(r.balance, 4100)         // 5000 - 900
    assert.equal(r.results.length, 10)
    assert.ok(r.results.every((x) => !x.dup))
  })

  test('传说命中后保底归零', async () => {
    const c = mockClient()
    c.enqueue(row([user(1000)]))
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue(row([{ pity: 89 }]))  // 已有 89 保底，软保底区
    c.enqueue(row([{ tarot_identity: '星星' }]))
    c.enqueue({ rows: [], rowCount: 0 })
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 1 })

    const r = await gachaPull(c, { userId: 7, count: 1, txnId: 1, rng: () => 0.999 })
    assert.equal(r.results[0].rarity, 'legend')
    assert.equal(r.results[0].name, '世界')   // legend 池 [愚者, 世界]，rng=0.999 → 第二张
    assert.equal(r.pity, 0)  // 传说后重置
    assert.equal(r.legendCount, 1)
  })
})

describe('塔罗收集进度 getCollection', () => {
  test('按编号聚合计数，过滤非塔罗记录', async () => {
    const c = mockClient()
    c.enqueue(row([
      { item_id: 'tarot:6', count: 2 },
      { item_id: 'tarot:0', count: 1 },
      { item_id: 'tarot:21', count: 3 }
    ]))
    const r = await getCollection(c, 7)
    assert.deepEqual(r.collection, { 6: 2, 0: 1, 21: 3 })
    // SQL 限定了 tarot: 前缀
    assert.ok(c.calls[0].text.includes("item_id LIKE 'tarot:%'"))
  })
})
