import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row } from './helpers/mock-client.js'
import {
  AFFIX_DEFS, ARTIFACT_DEFS, MAX_LEVEL, MAX_AFFIXES,
  enhanceCost, unlockAffixAt, rollAffix, enhance, obtainArtifact
} from '../src/services/equipment.js'

const user = (coins = 1000) => ({ coins, coins_frozen: 0, coins_bank: 0, sequence: 9 })

describe('词条与强化纯函数', () => {
  test('词条定义完整且键唯一', () => {
    assert.ok(AFFIX_DEFS.length >= 4)
    const keys = AFFIX_DEFS.map((a) => a.key)
    assert.equal(new Set(keys).size, keys.length)
  })

  test('强化花费 = 等级 × 100', () => {
    assert.equal(enhanceCost(1), 100)
    assert.equal(enhanceCost(5), 500)
  })

  test('每 3 级解锁新词条', () => {
    assert.equal(unlockAffixAt(3), true)
    assert.equal(unlockAffixAt(6), true)
    assert.equal(unlockAffixAt(2), false)
  })

  test('rollAffix 从池中取值且值域正确（确定性 rng）', () => {
    const rng = () => 0.5
    const aff = rollAffix(rng, [])
    // pool 第 3 个（floor(0.5*5)=2）为 control_resist（min 1 max 3）
    assert.equal(aff.key, 'control_resist')
    assert.equal(aff.value, 2)
  })

  test('rollAffix 排除已有词条', () => {
    const rng = () => 0.5
    const aff = rollAffix(rng, ['spirit_max', 'spirit_regen'])
    // pool 剩 3 个，floor(0.5*3)=1 → score_bonus
    assert.equal(aff.key, 'score_bonus')
  })

  test('七件封印物定义完整', () => {
    assert.equal(ARTIFACT_DEFS.length, 7)
    const ids = ARTIFACT_DEFS.map((a) => a.id)
    assert.equal(new Set(ids).size, 7)
  })
})

describe('装备强化 enhance', () => {
  test('强化成功：扣金币、等级 +1', async () => {
    const c = mockClient()
    c.enqueue(row([user(1000)]))                       // lockUser
    c.enqueue(row([{ id: 1, level: 1, affixes: [] }])) // SELECT artifact
    c.enqueue(row([user(1000)]))                       // debitLocked lockUser
    c.enqueue({ rows: [], rowCount: 1 })               // debitLocked UPDATE coins
    c.enqueue({ rows: [], rowCount: 1 })               // debitLocked ledger user
    c.enqueue({ rows: [], rowCount: 1 })               // debitLocked ledger system
    c.enqueue({ rows: [], rowCount: 1 })               // UPDATE artifact

    const r = await enhance(c, { userId: 7, instanceId: 1, txnId: 1 })
    assert.equal(r.level, 2)
    assert.equal(r.cost, 100)
    assert.equal(r.affixes.length, 0) // 2 级不解锁词条
    // 扣款金额 = 等级 1 × 100
    assert.deepEqual(c.calls[3].params, [7, 100])
  })

  test('强化到 3 级：解锁新词条', async () => {
    const c = mockClient()
    c.enqueue(row([user(1000)]))
    c.enqueue(row([{ id: 1, level: 2, affixes: [{ key: 'spirit_max', name: '灵性上限', value: 10 }] }]))
    c.enqueue(row([user(1000)]))
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 1 })

    const r = await enhance(c, { userId: 7, instanceId: 1, txnId: 1 })
    assert.equal(r.level, 3)
    assert.equal(r.cost, 200)
    assert.equal(r.affixes.length, 2) // 3 级解锁一条
  })

  test('已达最高等级：抛 MAX_LEVEL', async () => {
    const c = mockClient()
    c.enqueue(row([user(1000)]))
    c.enqueue(row([{ id: 1, level: MAX_LEVEL, affixes: [] }]))
    await assert.rejects(() => enhance(c, { userId: 7, instanceId: 1, txnId: 1 }), (e) => e.code === 'MAX_LEVEL')
  })

  test('装备不存在：抛 ARTIFACT_NOT_FOUND', async () => {
    const c = mockClient()
    c.enqueue(row([user(1000)]))
    c.enqueue({ rows: [], rowCount: 0 })
    await assert.rejects(() => enhance(c, { userId: 7, instanceId: 99, txnId: 1 }), (e) => e.code === 'ARTIFACT_NOT_FOUND')
  })
})

describe('获得封印物 obtainArtifact', () => {
  test('首次获得：1 级 + 1 条词条', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 }) // SELECT 已拥有
    c.enqueue(row([{ id: 5 }]))          // INSERT RETURNING id

    const r = await obtainArtifact(c, { userId: 7, artifactId: 'pen' })
    assert.equal(r.alreadyOwned, false)
    assert.equal(r.instanceId, 5)
    assert.ok(r.affix.key)
  })

  test('重复获得：返回 alreadyOwned', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: 5 }])) // SELECT 已存在
    const r = await obtainArtifact(c, { userId: 7, artifactId: 'pen' })
    assert.equal(r.alreadyOwned, true)
    assert.equal(c.calls.length, 1)
  })

  test('未知封印物：抛 ARTIFACT_NOT_FOUND', async () => {
    const c = mockClient()
    await assert.rejects(() => obtainArtifact(c, { userId: 7, artifactId: 'nope' }), (e) => e.code === 'ARTIFACT_NOT_FOUND')
  })
})
