import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row } from './helpers/mock-client.js'
import { ACHIEVEMENTS, unlock, list, count } from '../src/services/achievement.js'

const NOW = 1700000000000

describe('成就定义', () => {
  test('10 个成就且 id 与前端一致', () => {
    assert.equal(ACHIEVEMENTS.length, 10)
    assert.deepEqual(
      ACHIEVEMENTS.map((a) => a.id),
      ['first', 'combo3', 'combo5', 'score500', 'flawless', 'clear1', 'allclear', 'endingA', 'endingB', 'endingC']
    )
  })
})

describe('unlock（记录解锁）', () => {
  test('未知成就 id 抛 UNKNOWN_ACHIEVEMENT 且不触库', async () => {
    const c = mockClient()
    await assert.rejects(
      () => unlock(c, { userId: 1, achievementId: 'nope' }),
      (e) => e.code === 'UNKNOWN_ACHIEVEMENT'
    )
    assert.equal(c.calls.length, 0)
  })

  test('首次解锁：INSERT ON CONFLICT DO NOTHING，返回 alreadyUnlocked=false', async () => {
    const c = mockClient()
    c.enqueue(row([{ achievement_id: 'first', unlocked_at: new Date(NOW).toISOString() }]))
    const r = await unlock(c, { userId: 1, achievementId: 'first' })

    assert.match(c.calls[0].text, /INSERT INTO user_achievements/)
    assert.match(c.calls[0].text, /ON CONFLICT \(user_id, achievement_id\) DO NOTHING/)
    assert.deepEqual(c.calls[0].params, [1, 'first'])
    assert.equal(r.alreadyUnlocked, false)
  })

  test('重复解锁：冲突不插入，返回 alreadyUnlocked=true', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })
    const r = await unlock(c, { userId: 1, achievementId: 'first' })
    assert.equal(r.alreadyUnlocked, true)
  })
})

describe('list（成就清单）', () => {
  test('返回 10 个成就 + 各自解锁状态 + 已解锁数量', async () => {
    const c = mockClient()
    c.enqueue(row([
      { achievement_id: 'first', unlocked_at: new Date(NOW).toISOString() },
      { achievement_id: 'combo3', unlocked_at: new Date(NOW).toISOString() }
    ]))

    const { achievements, unlockedCount } = await list(c, { userId: 1 })

    assert.deepEqual(c.calls[0].params, [1])
    assert.equal(achievements.length, 10)
    assert.equal(unlockedCount, 2)

    const first = achievements.find((a) => a.id === 'first')
    const combo3 = achievements.find((a) => a.id === 'combo3')
    const score500 = achievements.find((a) => a.id === 'score500')
    assert.equal(first.unlockedAt, NOW)
    assert.equal(combo3.unlockedAt, NOW)
    assert.equal(score500.unlockedAt, null)
  })

  test('无解锁记录：全部 null，数量 0', async () => {
    const c = mockClient()
    c.enqueue(row([]))
    const { achievements, unlockedCount } = await list(c, { userId: 1 })

    assert.equal(achievements.length, 10)
    assert.equal(unlockedCount, 0)
    assert.ok(achievements.every((a) => a.unlockedAt === null))
  })
})

describe('count（已解锁数量）', () => {
  test('统计该用户已解锁成就数量', async () => {
    const c = mockClient()
    c.enqueue(row([{ n: 3 }]))
    const n = await count(c, { userId: 1 })

    assert.match(c.calls[0].text, /FROM user_achievements WHERE user_id = \$1/)
    assert.deepEqual(c.calls[0].params, [1])
    assert.equal(n, 3)
  })
})
