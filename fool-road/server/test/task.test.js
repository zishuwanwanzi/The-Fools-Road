import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row } from './helpers/mock-client.js'
import { claimTask } from '../src/services/task.js'

const user = (coins = 0) => ({ coins, coins_frozen: 0, coins_bank: 0, sequence: 9 })

describe('任务领取 claimTask', () => {
  test('完成的任务：发放金币奖励并标记已领取', async () => {
    const c = mockClient()
    c.enqueue(row([user(0)]))                                               // lockUser
    c.enqueue(row([{ id: 'side_combo_5', target: 1, reward_coins: 100, reward_items: [] }])) // SELECT task
    c.enqueue(row([{ progress: 1, claimed_at: null }]))                     // SELECT user_tasks
    c.enqueue({ rows: [], rowCount: 1 })                                    // INSERT 标记已领取
    c.enqueue(row([user(0)]))                                               // creditLocked lockUser
    c.enqueue({ rows: [], rowCount: 1 })                                    // creditLocked UPDATE coins
    c.enqueue({ rows: [], rowCount: 1 })                                    // creditLocked ledger user
    c.enqueue({ rows: [], rowCount: 1 })                                    // creditLocked ledger system

    const r = await claimTask(c, { userId: 7, taskId: 'side_combo_5', txnId: 1 })
    assert.equal(r.rewardCoins, 100)
    assert.equal(r.balance, 100)
  })

  test('任务尚未完成：抛 TASK_NOT_COMPLETE，不发奖励', async () => {
    const c = mockClient()
    c.enqueue(row([user(0)]))
    c.enqueue(row([{ id: 'x', target: 5, reward_coins: 100, reward_items: [] }]))
    c.enqueue(row([{ progress: 1, claimed_at: null }])) // 1 < 5
    await assert.rejects(() => claimTask(c, { userId: 7, taskId: 'x', txnId: 1 }), (e) => e.code === 'TASK_NOT_COMPLETE')
    assert.equal(c.calls.length, 3) // 只到进度判断就停止
  })

  test('已领取：抛 TASK_ALREADY_CLAIMED', async () => {
    const c = mockClient()
    c.enqueue(row([user(0)]))
    c.enqueue(row([{ id: 'x', target: 1, reward_coins: 100, reward_items: [] }]))
    c.enqueue(row([{ progress: 1, claimed_at: new Date() }]))
    await assert.rejects(() => claimTask(c, { userId: 7, taskId: 'x', txnId: 1 }), (e) => e.code === 'TASK_ALREADY_CLAIMED')
  })

  test('任务不存在：抛 TASK_NOT_FOUND', async () => {
    const c = mockClient()
    c.enqueue(row([user(0)]))
    c.enqueue({ rows: [], rowCount: 0 })
    await assert.rejects(() => claimTask(c, { userId: 7, taskId: 'nope', txnId: 1 }), (e) => e.code === 'TASK_NOT_FOUND')
  })

  test('无金币奖励的任务：只标记领取，不入账', async () => {
    const c = mockClient()
    c.enqueue(row([user(0)]))
    c.enqueue(row([{ id: 'x', target: 1, reward_coins: 0, reward_items: [] }]))
    c.enqueue(row([{ progress: 1, claimed_at: null }]))
    c.enqueue({ rows: [], rowCount: 1 })

    const r = await claimTask(c, { userId: 7, taskId: 'x', txnId: 1 })
    assert.equal(r.rewardCoins, 0)
    assert.equal(r.balance, null)
    assert.equal(c.calls.length, 4) // 无 creditLocked
  })
})
