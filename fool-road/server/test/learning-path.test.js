import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row } from './helpers/mock-client.js'
import { KNOWLEDGE_POINTS } from '../src/services/ai/mastery.js'
import {
  KNOWLEDGE_GRAPH,
  topoOrder,
  shortestPath,
  planPath
} from '../src/services/learningPath.js'

describe('KNOWLEDGE_GRAPH 拓扑排序', () => {
  test('覆盖 8 门学科且无重复，每条依赖边的起点都排在终点之前', () => {
    const order = topoOrder()
    assert.equal(order.length, 8)
    assert.equal(new Set(order).size, 8)

    const pos = {}
    order.forEach((id, i) => { pos[id] = i })
    for (const kp of KNOWLEDGE_POINTS) assert.ok(kp.kpId in pos, `缺少学科 ${kp.kpId}`)

    for (const [from, edges] of Object.entries(KNOWLEDGE_GRAPH)) {
      for (const { to } of edges) {
        assert.ok(pos[from] < pos[to], `${from} 应排在 ${to} 之前`)
      }
    }
  })

  test('依赖图中存在环时抛 KNOWLEDGE_GRAPH_CYCLE', () => {
    const cyclic = {
      a: [{ to: 'b', weight: 1 }],
      b: [{ to: 'a', weight: 1 }]
    }
    assert.throws(
      () => topoOrder(cyclic),
      (e) => e.code === 'KNOWLEDGE_GRAPH_CYCLE'
    )
  })
})

describe('shortestPath（Dijkstra）', () => {
  test('数据结构 → 组成原理 沿算法设计、操作系统推进', () => {
    assert.deepEqual(shortestPath('dataStructure', 'computerOrg'), [
      'dataStructure', 'algorithm', 'os', 'computerOrg'
    ])
  })

  test('高等数学 → 组成原理 走权重更短的数据结构桥', () => {
    assert.deepEqual(shortestPath('advMath', 'computerOrg'), [
      'advMath', 'dataStructure', 'algorithm', 'os', 'computerOrg'
    ])
  })

  test('不可达返回 null', () => {
    assert.equal(shortestPath('statistics', 'dataStructure'), null)
  })
})

describe('planPath 学习路径', () => {
  test('未达标学科按依赖拓扑 + 掌握度升序排序，达标学科剔除', async () => {
    const c = mockClient()
    c.enqueue(row([
      { kp_id: 'dataStructure', mastery: '0.9' },
      { kp_id: 'algorithm', mastery: '0.9' },
      { kp_id: 'os', mastery: '0.4' },
      { kp_id: 'computerOrg', mastery: '0.6' },
      { kp_id: 'advMath', mastery: '0.9' },
      { kp_id: 'linearAlgebra', mastery: '0.3' }
    ]))

    const r = await planPath(c, { userId: 7 })

    // 弱项：线代 0.3、操作系统 0.4、概率 0.5（默认）、统计 0.5（默认）、组成原理 0.6
    // 依赖：线代 → 概率 → 统计；操作系统 → 组成原理。
    // 优先级拓扑排序：线代 → 操作系统 → 概率 → 统计 → 组成原理。
    assert.deepEqual(r, [
      { kpId: 'linearAlgebra', name: '线性代数', mastery: 0.3, order: 1 },
      { kpId: 'os', name: '操作系统', mastery: 0.4, order: 2 },
      { kpId: 'probability', name: '概率论', mastery: 0.5, order: 3 },
      { kpId: 'statistics', name: '数理统计', mastery: 0.5, order: 4 },
      { kpId: 'computerOrg', name: '计算机组成原理', mastery: 0.6, order: 5 }
    ])

    // 达标学科（数据结构 / 算法设计 / 高等数学）不应进入路径
    const ids = r.map((x) => x.kpId)
    assert.ok(!ids.includes('dataStructure'))
    assert.ok(!ids.includes('algorithm'))
    assert.ok(!ids.includes('advMath'))

    assert.match(c.calls[0].text, /FROM knowledge_mastery WHERE user_id = \$1/)
  })
})
