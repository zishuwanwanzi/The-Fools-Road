import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row } from './helpers/mock-client.js'
import { zScore, detectAnomalies, detectRapidScores, recordRisk, standardizeColumns, detectAiAnomalies } from '../src/services/anomaly.js'

describe('zScore', () => {
  test('标准分计算正确', () => {
    assert.equal(zScore(5, 3, 2), 1)
    assert.equal(zScore(1, 3, 2), -1)
    assert.equal(zScore(3, 3, 2), 0)
    assert.ok(Math.abs(zScore(6, 3, 2) - 1.5) < 1e-9)
  })

  test('std=0 返回 0，不抛除零异常', () => {
    assert.equal(zScore(10, 10, 0), 0)
    assert.equal(zScore(999, 0, 0), 0)
  })
})

describe('detectAnomalies', () => {
  test('识别高分异常玩家', async () => {
    const c = mockClient()
    c.enqueue(row([
      { id: 1, account: 'a1', score: 10, first_score: 10 },
      { id: 2, account: 'a2', score: 10, first_score: 10 },
      { id: 3, account: 'a3', score: 10, first_score: 10 },
      { id: 4, account: 'a4', score: 10, first_score: 10 },
      { id: 5, account: 'a5', score: 10, first_score: 10 },
      { id: 6, account: 'cheater', score: 100, first_score: 100 }
    ]))
    const r = await detectAnomalies(c, { threshold: 2 })
    assert.equal(r.length, 1)
    assert.equal(r[0].userId, 6)
    assert.equal(r[0].account, 'cheater')
    assert.equal(r[0].score, 100)
    assert.ok(r[0].zScore > 2)
    assert.match(r[0].reason, /积分/)
  })

  test('数据全同（std=0）返回空数组不崩', async () => {
    const c = mockClient()
    c.enqueue(row([
      { id: 1, account: 'a', score: 10, first_score: 10 },
      { id: 2, account: 'b', score: 10, first_score: 10 }
    ]))
    const r = await detectAnomalies(c)
    assert.deepEqual(r, [])
  })
})

describe('detectRapidScores', () => {
  test('识别短时间大量得分事件玩家', async () => {
    const c = mockClient()
    c.enqueue(row([
      { user_id: 1, account: 'a', events: 0 },
      { user_id: 2, account: 'b', events: 0 },
      { user_id: 3, account: 'c', events: 1 },
      { user_id: 4, account: 'd', events: 2 },
      { user_id: 5, account: 'e', events: 3 },
      { user_id: 6, account: 'bot', events: 30 }
    ]))
    const r = await detectRapidScores(c, { minEvents: 5, threshold: 2 })
    assert.equal(r.length, 1)
    assert.equal(r[0].userId, 6)
    assert.equal(r[0].events, 30)
    assert.ok(r[0].zScore > 2)
    // SQL 按时间窗口过滤并按用户分组
    assert.match(c.calls[0].text, /FROM score_events/)
    assert.match(c.calls[0].text, /GROUP BY/)
    assert.ok(c.calls[0].params[0] instanceof Date)
  })
})

describe('recordRisk', () => {
  test('写 risk_events，detail 序列化为 JSON', async () => {
    const c = mockClient()
    await recordRisk(c, { userId: 7, kind: 'score_anomaly', detail: { score: 100, zScore: 3.2 } })
    assert.equal(c.calls.length, 1)
    assert.match(c.calls[0].text, /INSERT INTO risk_events/)
    assert.deepEqual(c.calls[0].params.slice(0, 2), [7, 'score_anomaly'])
    assert.deepEqual(JSON.parse(c.calls[0].params[2]), { score: 100, zScore: 3.2 })
  })

  test('空 detail 序列化为 {}', async () => {
    const c = mockClient()
    await recordRisk(c, { userId: 7, kind: 'rapid_score' })
    assert.deepEqual(JSON.parse(c.calls[0].params[2]), {})
  })
})

describe('异常检测边界：空数据与多维', () => {
  test('detectAnomalies 无用户：返回空数组', async () => {
    const c = mockClient()
    c.enqueue(row([]))
    const r = await detectAnomalies(c)
    assert.deepEqual(r, [])
  })

  test('detectAnomalies null 字段按 0 处理不崩', async () => {
    const c = mockClient()
    c.enqueue(row([
      { id: 1, account: 'a', score: 10, first_score: 10 },
      { id: 2, account: 'b', score: null, first_score: null }
    ]))
    const r = await detectAnomalies(c, { threshold: 3 })
    assert.deepEqual(r, []) // std>0 但 z 均低于阈值，不误报
  })

  test('detectAnomalies 积分与首答分同时异常：reason 汇总两个维度', async () => {
    const c = mockClient()
    c.enqueue(row([
      { id: 1, account: 'a', score: 10, first_score: 10 },
      { id: 2, account: 'b', score: 10, first_score: 10 },
      { id: 3, account: 'c', score: 10, first_score: 10 },
      { id: 4, account: 'd', score: 10, first_score: 10 },
      { id: 5, account: 'e', score: 10, first_score: 10 },
      { id: 6, account: 'cheat', score: 100, first_score: 100 }
    ]))
    const r = await detectAnomalies(c, { threshold: 2 })
    assert.equal(r.length, 1)
    assert.match(r[0].reason, /积分/)
    assert.match(r[0].reason, /首答分/)
  })

  test('detectRapidScores 无事件：返回空数组', async () => {
    const c = mockClient()
    c.enqueue(row([]))
    const r = await detectRapidScores(c, { minEvents: 5, threshold: 2 })
    assert.deepEqual(r, [])
  })

  test('detectRapidScores 事件数均低于 minEvents：不误报', async () => {
    const c = mockClient()
    c.enqueue(row([
      { user_id: 1, account: 'a', events: 4 },
      { user_id: 2, account: 'b', events: 4 },
      { user_id: 3, account: 'c', events: 4 }
    ]))
    const r = await detectRapidScores(c, { minEvents: 5, threshold: 0.1 })
    assert.deepEqual(r, [])
  })
})

describe('standardizeColumns（AI 特征标准化）', () => {
  test('按列 z-score，常量列置 0', () => {
    const out = standardizeColumns([[1, 5], [3, 5]])
    assert.equal(out.length, 2)
    assert.ok(Math.abs(out[0][0] + 1) < 1e-9)
    assert.ok(Math.abs(out[1][0] - 1) < 1e-9)
    assert.equal(out[0][1], 0)
    assert.equal(out[1][1], 0)
  })

  test('空输入返回空数组', () => {
    assert.deepEqual(standardizeColumns([]), [])
  })
})

describe('detectAiAnomalies（隔离森林 / LOF）', () => {
  test('调用注入的模型检测器，并映射出异常账号', async () => {
    const c = mockClient()
    c.enqueue(row([
      { id: 1, account: 'a', score: 10, first_score: 10, events: 0 },
      { id: 2, account: 'b', score: 12, first_score: 12, events: 1 },
      { id: 3, account: 'c', score: 11, first_score: 11, events: 1 },
      { id: 4, account: 'cheater', score: 999, first_score: 999, events: 99 }
    ]))
    let captured = null
    const detect = async (points, method) => {
      captured = { points, method }
      return { scores: [0.3, 0.3, 0.2, 0.9], labels: [0, 0, 0, 1] }
    }
    const r = await detectAiAnomalies(c, { method: 'isolation', detect })
    assert.equal(captured.method, 'isolation')
    assert.equal(captured.points.length, 4)
    assert.equal(r.length, 1)
    assert.equal(r[0].userId, 4)
    assert.equal(r[0].account, 'cheater')
    assert.equal(r[0].anomalyScore, 0.9)
    assert.equal(r[0].method, 'isolation')
  })

  test('玩家不足 3 人时不调用模型，返回空数组', async () => {
    const c = mockClient()
    c.enqueue(row([
      { id: 1, account: 'a', score: 10, first_score: 10, events: 0 },
      { id: 2, account: 'b', score: 20, first_score: 20, events: 1 }
    ]))
    let called = 0
    const detect = async () => { called += 1; return { scores: [], labels: [] } }
    const r = await detectAiAnomalies(c, { detect })
    assert.deepEqual(r, [])
    assert.equal(called, 0)
  })

  test('查询同时读取用户与得分事件总数', async () => {
    const c = mockClient()
    c.enqueue(row([]))
    await detectAiAnomalies(c, { detect: async () => ({ scores: [], labels: [] }) })
    assert.match(c.calls[0].text, /FROM users u/)
    assert.match(c.calls[0].text, /score_events/)
  })
})
