import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row } from './helpers/mock-client.js'
import { acceptRequest } from '../src/services/friend.js'
import { createTeam, joinTeam, leaveTeam, disbandTeam, startSession, submitAnswer } from '../src/services/team.js'

describe('好友 · 接受申请 acceptRequest', () => {
  test('接受申请：建立好友关系并更新状态', async () => {
    const c = mockClient()
    c.enqueue(row([{ from_user: 2, to_user: 7, status: 'pending' }])) // SELECT request FOR UPDATE
    c.enqueue({ rows: [], rowCount: 1 }) // INSERT friendships
    c.enqueue({ rows: [], rowCount: 1 }) // UPDATE request accepted

    const r = await acceptRequest(c, 7, 1)
    assert.equal(r.friendId, 2)
    // user_a < user_b
    assert.deepEqual(c.calls[1].params, [2, 7])
  })

  test('申请不属于自己：抛 NOT_YOURS', async () => {
    const c = mockClient()
    c.enqueue(row([{ from_user: 2, to_user: 8, status: 'pending' }]))
    await assert.rejects(() => acceptRequest(c, 7, 1), (e) => e.code === 'NOT_YOURS')
  })

  test('申请已处理：抛 REQUEST_HANDLED', async () => {
    const c = mockClient()
    c.enqueue(row([{ from_user: 2, to_user: 7, status: 'accepted' }]))
    await assert.rejects(() => acceptRequest(c, 7, 1), (e) => e.code === 'REQUEST_HANDLED')
  })
})

describe('队伍 · 创建 createTeam', () => {
  test('创建队伍：队长自动入队', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 }) // 检查已在队
    c.enqueue(row([{ id: 5 }]))          // INSERT teams RETURNING id
    c.enqueue({ rows: [], rowCount: 1 }) // INSERT team_members

    const r = await createTeam(c, 7, '知识远征队')
    assert.equal(r.teamId, 5)
    assert.deepEqual(c.calls[2].params, [5, 7])
  })

  test('已在队伍：抛 ALREADY_IN_TEAM', async () => {
    const c = mockClient()
    c.enqueue(row([{ team_id: 3 }]))
    await assert.rejects(() => createTeam(c, 7, 'x'), (e) => e.code === 'ALREADY_IN_TEAM')
  })
})

describe('队伍 · 加入 joinTeam', () => {
  test('加入成功', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })                    // 检查已在队
    c.enqueue(row([{ id: 5, status: 'active' }]))           // SELECT team FOR UPDATE
    c.enqueue(row([{ c: 2 }]))                              // count members
    c.enqueue({ rows: [], rowCount: 1 })                    // INSERT member

    const r = await joinTeam(c, 7, 5)
    assert.equal(r.teamId, 5)
  })

  test('队伍已满：抛 TEAM_FULL', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })
    c.enqueue(row([{ id: 5, status: 'active' }]))
    c.enqueue(row([{ c: 4 }])) // 已满 4 人
    await assert.rejects(() => joinTeam(c, 7, 5), (e) => e.code === 'TEAM_FULL')
  })

  test('队伍已解散：抛 TEAM_DISBANDED', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })
    c.enqueue(row([{ id: 5, status: 'disbanded' }]))
    await assert.rejects(() => joinTeam(c, 7, 5), (e) => e.code === 'TEAM_DISBANDED')
  })
})

describe('队伍 · 解散 disbandTeam', () => {
  test('只有队长能解散', async () => {
    const c = mockClient()
    c.enqueue(row([{ leader_id: 9, status: 'active' }]))
    await assert.rejects(() => disbandTeam(c, 7, 5), (e) => e.code === 'NOT_LEADER')
  })

  test('队长解散成功', async () => {
    const c = mockClient()
    c.enqueue(row([{ leader_id: 7, status: 'active' }]))
    c.enqueue({ rows: [], rowCount: 1 }) // UPDATE disbanded
    c.enqueue({ rows: [], rowCount: 1 }) // DELETE members
    const r = await disbandTeam(c, 7, 5)
    assert.equal(r.teamId, 5)
  })
})

describe('组队刷题 · submitAnswer', () => {
  test('答对且达标：会话完成', async () => {
    const c = mockClient()
    c.enqueue(row([{ team_id: 5 }]))                             // 检查成员
    c.enqueue(row([{ target: 10, correct: 9, status: 'active' }])) // SELECT session FOR UPDATE
    c.enqueue({ rows: [], rowCount: 1 })                         // UPDATE completed

    const r = await submitAnswer(c, { userId: 7, teamId: 5, sessionId: 1, correct: true })
    assert.equal(r.correct, 10)
    assert.equal(r.completed, true)
  })

  test('答对但未达标：继续累计', async () => {
    const c = mockClient()
    c.enqueue(row([{ team_id: 5 }]))
    c.enqueue(row([{ target: 10, correct: 3, status: 'active' }]))
    c.enqueue({ rows: [], rowCount: 1 })

    const r = await submitAnswer(c, { userId: 7, teamId: 5, sessionId: 1, correct: true })
    assert.equal(r.correct, 4)
    assert.equal(r.completed, false)
  })

  test('答错：不计分', async () => {
    const c = mockClient()
    c.enqueue(row([{ team_id: 5 }]))
    c.enqueue(row([{ target: 10, correct: 3, status: 'active' }]))
    c.enqueue({ rows: [], rowCount: 1 })

    const r = await submitAnswer(c, { userId: 7, teamId: 5, sessionId: 1, correct: false })
    assert.equal(r.correct, 3)
    assert.equal(r.completed, false)
  })

  test('非成员：抛 NOT_MEMBER', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })
    await assert.rejects(() => submitAnswer(c, { userId: 7, teamId: 5, sessionId: 1, correct: true }), (e) => e.code === 'NOT_MEMBER')
  })
})

describe('组队刷题 · startSession', () => {
  test('开始会话：已有进行中则拒绝', async () => {
    const c = mockClient()
    c.enqueue(row([{ team_id: 5 }]))            // 检查成员
    c.enqueue(row([{ id: 9 }]))                 // 已有 active 会话
    await assert.rejects(() => startSession(c, 7, 5, 10), (e) => e.code === 'SESSION_ACTIVE')
  })

  test('开始会话成功', async () => {
    const c = mockClient()
    c.enqueue(row([{ team_id: 5 }]))
    c.enqueue({ rows: [], rowCount: 0 })        // 无 active 会话
    c.enqueue(row([{ id: 11 }]))                // INSERT session
    const r = await startSession(c, 7, 5, 20)
    assert.equal(r.sessionId, 11)
    assert.equal(r.target, 20)
  })
})
