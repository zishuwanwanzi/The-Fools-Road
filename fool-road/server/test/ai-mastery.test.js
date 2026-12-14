import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row } from './helpers/mock-client.js'
import {
  KNOWLEDGE_POINTS,
  kpIndex,
  listKnowledgePoints,
  getMastery,
  recordInteraction
} from '../src/services/ai/mastery.js'

describe('知识点映射', () => {
  test('共 8 个知识点，编号 0~7，与前端 radar.js SUBJECTS 一致', () => {
    assert.equal(KNOWLEDGE_POINTS.length, 8)
    assert.equal(kpIndex('algorithm'), 0)
    assert.equal(kpIndex('dataStructure'), 1)
    assert.equal(kpIndex('statistics'), 7)
    assert.equal(kpIndex('不存在'), -1)
  })

  test('listKnowledgePoints 返回带 skill 编号的列表', () => {
    const pts = listKnowledgePoints()
    assert.equal(pts.length, 8)
    assert.deepEqual(pts[0], { skill: 0, kpId: 'algorithm', name: '算法设计', career: '占卜家' })
    assert.deepEqual(pts[1], { skill: 1, kpId: 'dataStructure', name: '数据结构', career: '通识者' })
    assert.deepEqual(pts[7], { skill: 7, kpId: 'statistics', name: '数理统计', career: '阅读者' })
  })
})

describe('getMastery', () => {
  test('缺失知识点给默认 0.5', async () => {
    const c = mockClient()
    c.enqueue(row([{ kp_id: 'dataStructure', mastery: '0.6' }]))
    const r = await getMastery(7, c)
    assert.equal(r.length, 8)
    assert.equal(r[0].mastery, 0.5) // algorithm 缺失，默认 0.5
    assert.equal(r[1].mastery, 0.6) // dataStructure
    assert.match(c.calls[0].text, /FROM knowledge_mastery WHERE user_id = \$1/)
  })
})

describe('recordInteraction', () => {
  test('未知知识点抛 UNKNOWN_KNOWLEDGE_POINT', async () => {
    const c = mockClient()
    await assert.rejects(
      () => recordInteraction({ userId: 7, kpId: '不存在', correct: true, db: c }),
      (e) => e.code === 'UNKNOWN_KNOWLEDGE_POINT'
    )
    assert.equal(c.calls.length, 0) // 未写任何库
  })

  test('记录交互 → 预测 → 落库，返回最新掌握度', async () => {
    const c = mockClient()
    // 1. INSERT 交互事件
    c.enqueue({ rows: [], rowCount: 1 })
    // 2. SELECT 历史交互（2 条）
    c.enqueue(row([
      { kp_id: 'dataStructure', correct: true },
      { kp_id: 'os', correct: false }
    ]))
    // 3~10. UPSERT 8 个知识点
    for (let i = 0; i < 8; i++) c.enqueue({ rows: [], rowCount: 1 })
    // 11. getMastery 的 SELECT
    c.enqueue(row([{ kp_id: 'dataStructure', mastery: '0.7' }]))

    let capturedInteractions = null
    let capturedBaseUrl = null
    const predict = async (baseUrl, interactions, numSkills) => {
      capturedBaseUrl = baseUrl
      capturedInteractions = interactions
      assert.equal(numSkills, 8)
      return [0.7, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]
    }

    const r = await recordInteraction({ userId: 7, kpId: 'algorithm', correct: true, db: c, predict })

    // 断言：先写交互事件，参数正确
    assert.match(c.calls[0].text, /INSERT INTO mastery_events/)
    assert.deepEqual(c.calls[0].params, [7, 'algorithm', true])

    // 断言：predict 收到的交互序列正确映射到 skill 编号
    assert.deepEqual(capturedInteractions, [
      { skill: 1, correct: true }, // dataStructure
      { skill: 2, correct: false } // os
    ])
    assert.ok(capturedBaseUrl, '应传入模型服务地址')

    // 断言：UPSERT 8 次，覆盖全部知识点；第 0 个是 algorithm（predict 返回 0.7）
    const upserts = c.calls.filter((call) => call.text.includes('ON CONFLICT (user_id, kp_id)'))
    assert.equal(upserts.length, 8)
    assert.deepEqual(upserts[0].params, [7, 'algorithm', 0.7])
    assert.deepEqual(upserts[1].params, [7, 'dataStructure', 0.5])

    // 断言：返回最新掌握度（SELECT 只返回 dataStructure=0.7，其余默认 0.5）
    assert.equal(r.length, 8)
    assert.equal(r[1].mastery, 0.7)
  })

  test('模型服务不可达时抛 ML_SERVICE_UNAVAILABLE（由 client 抛出）', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 1 }) // INSERT
    c.enqueue(row([])) // SELECT 历史为空

    const predict = async () => {
      const err = new Error('AI 模型服务不可达')
      err.code = 'ML_SERVICE_UNAVAILABLE'
      err.status = 502
      throw err
    }

    await assert.rejects(
      () => recordInteraction({ userId: 7, kpId: 'os', correct: false, db: c, predict }),
      (e) => e.code === 'ML_SERVICE_UNAVAILABLE'
    )
  })
})
