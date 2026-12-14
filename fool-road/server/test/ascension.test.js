import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row } from './helpers/mock-client.js'
import { chapterRewardAmount, grantChapterReward } from '../src/services/ascension.js'

describe('章节通关金币奖励 · 纯函数', () => {
  test('八章奖励金额与古灵阁文档数值一致', () => {
    const expected = {
      chapter1: 200, chapter2: 300, chapter3: 400, chapter4: 600,
      chapter5: 800, chapter6: 1100, chapter7: 1500, chapter8: 2000
    }
    for (const [id, amt] of Object.entries(expected)) {
      assert.equal(chapterRewardAmount(id), amt)
    }
  })

  test('未知章节返回 null', () => {
    assert.equal(chapterRewardAmount('chapter9'), null)
    assert.equal(chapterRewardAmount('prologue'), null)
    assert.equal(chapterRewardAmount(undefined), null)
  })
})

describe('章节奖励发放 grantChapterReward', () => {
  test('首次发放：锁用户 → 插入记录 → 入账，返回余额', async () => {
    const c = mockClient()
    c.enqueue(row([{ coins: 0, coins_frozen: 0, coins_bank: 0, sequence: 9 }])) // lockUser
    c.enqueue(row([{ chapter_id: 'chapter1' }])) // INSERT chapter_rewards 首次
    c.enqueue(row([{ coins: 0, coins_frozen: 0, coins_bank: 0, sequence: 9 }])) // creditLocked.lockUser（余额 0，入账后为 200）
    c.enqueue({ rows: [], rowCount: 1 }) // creditLocked UPDATE coins
    c.enqueue({ rows: [], rowCount: 1 }) // creditLocked ledger user
    c.enqueue({ rows: [], rowCount: 1 }) // creditLocked ledger system

    const r = await grantChapterReward(c, { userId: 7, chapterId: 'chapter1', txnId: 'tx1' })
    assert.equal(r.alreadyGranted, false)
    assert.equal(r.amount, 200)
    assert.equal(r.balance, 200)

    // 插入章奖励记录时使用正确的 userId / chapterId / amount
    const ins = c.calls.find((q) => q.text.includes('INSERT INTO chapter_rewards'))
    assert.deepEqual(ins.params, [7, 'chapter1', 200])
  })

  test('已发放过：ON CONFLICT 不命中，返回 alreadyGranted 且不重复入账', async () => {
    const c = mockClient()
    c.enqueue(row([{ coins: 0, coins_frozen: 0, coins_bank: 0, sequence: 9 }])) // lockUser
    c.enqueue({ rows: [], rowCount: 0 }) // INSERT chapter_rewards 冲突，返回 0 行

    const r = await grantChapterReward(c, { userId: 7, chapterId: 'chapter1', txnId: 'tx2' })
    assert.equal(r.alreadyGranted, true)
    assert.equal(r.amount, 0)
    // 只到 lockUser + INSERT 就返回，不再触发 creditLocked
    assert.equal(c.calls.length, 2)
  })

  test('未知章节：抛 BAD_CHAPTER，不做任何写入', async () => {
    const c = mockClient()
    await assert.rejects(
      () => grantChapterReward(c, { userId: 7, chapterId: 'chapter9', txnId: 'tx3' }),
      (e) => e.code === 'BAD_CHAPTER'
    )
    assert.equal(c.calls.length, 0)
  })
})
