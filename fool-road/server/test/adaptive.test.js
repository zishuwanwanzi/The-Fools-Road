import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row } from './helpers/mock-client.js'
import { irtProbability } from '../src/services/ai/irt.js'
import {
  getAbility,
  listAbilities,
  updateAbility,
  selectDifficulty
} from '../src/services/adaptive.js'

describe('getAbility', () => {
  test('无记录返回默认 0', async () => {
    const c = mockClient()
    c.enqueue(row([]))
    const theta = await getAbility(c, { userId: 7, subject: 'dataStructure' })
    assert.equal(theta, 0)
    assert.match(c.calls[0].text, /FROM ability_estimates WHERE user_id = \$1 AND subject = \$2/)
    assert.deepEqual(c.calls[0].params, [7, 'dataStructure'])
  })

  test('读取存储的 θ', async () => {
    const c = mockClient()
    c.enqueue(row([{ theta: 0.6 }]))
    const theta = await getAbility(c, { userId: 7, subject: 'algorithm' })
    assert.equal(theta, 0.6)
  })
})

describe('listAbilities', () => {
  test('补齐 8 门学科，缺记录默认 0', async () => {
    const c = mockClient()
    c.enqueue(row([{ subject: 'dataStructure', theta: 0.6 }]))
    const map = await listAbilities(c, { userId: 7 })
    assert.equal(Object.keys(map).length, 8)
    assert.equal(map.dataStructure, 0.6)
    assert.equal(map.algorithm, 0)
    assert.equal(map.statistics, 0)
  })
})

describe('updateAbility', () => {
  test('答对难题 → θ 上升，且写回新 θ', async () => {
    const c = mockClient()
    c.enqueue(row([])) // SELECT 当前能力：无记录 → 0
    c.enqueue(row([])) // UPSERT 写回
    const r = await updateAbility(c, { userId: 7, subject: 'dataStructure', difficulty: 1, correct: true })
    assert.ok(r.theta > 0, `答对难题后 θ 应上升，实际 ${r.theta}`)

    const upsert = c.calls.find((call) => call.text.includes('ON CONFLICT (user_id, subject)'))
    assert.ok(upsert, '应执行 UPSERT 写回')
    assert.deepEqual(upsert.params, [7, 'dataStructure', r.theta])
  })

  test('答错易题 → θ 下降', async () => {
    const c = mockClient()
    c.enqueue(row([])) // SELECT → 0
    c.enqueue(row([])) // UPSERT
    const r = await updateAbility(c, { userId: 7, subject: 'os', difficulty: -1, correct: false })
    assert.ok(r.theta < 0, `答错易题后 θ 应下降，实际 ${r.theta}`)
  })

  test('已有能力继续累积更新', async () => {
    const c = mockClient()
    c.enqueue(row([{ theta: 0.5 }])) // 已有 θ = 0.5
    c.enqueue(row([])) // UPSERT
    const r = await updateAbility(c, { userId: 7, subject: 'probability', difficulty: 1, correct: true })
    assert.ok(r.theta > 0.5, `答对后 θ 应较 0.5 上升，实际 ${r.theta}`)
  })
})

describe('selectDifficulty', () => {
  test('选答对概率最接近 0.7 的难度', async () => {
    const c = mockClient()
    c.enqueue(row([{ theta: 0 }]))
    const diffs = [-2, -1, 0, 1, 2]
    const chosen = await selectDifficulty(c, { userId: 7, subject: 'dataStructure', difficulties: diffs })

    // 独立用 irtProbability 验证：chosen 确实是概率最接近 0.7 的那个
    let best = diffs[0]
    let bestGap = Infinity
    for (const d of diffs) {
      const gap = Math.abs(irtProbability(0, d) - 0.7)
      if (gap < bestGap) { bestGap = gap; best = d }
    }
    assert.equal(chosen, best)
    assert.ok(Math.abs(irtProbability(0, chosen) - 0.7) < 0.2, '所选难度的答对概率应接近 0.7')
  })

  test('能力越高选的难度越难', async () => {
    const low = mockClient()
    low.enqueue(row([{ theta: -2 }]))
    const high = mockClient()
    high.enqueue(row([{ theta: 2 }]))
    const diffs = [-2, -1, 0, 1, 2]
    const dLow = await selectDifficulty(low, { userId: 7, subject: 'dataStructure', difficulties: diffs })
    const dHigh = await selectDifficulty(high, { userId: 7, subject: 'dataStructure', difficulties: diffs })
    assert.ok(dHigh > dLow, `高能力应选更难（${dHigh} > ${dLow}）`)
  })
})

describe('Python IRT 接入与降级', () => {
  test('updateAbility 优先使用 remote 返回的 θ 并落库', async () => {
    const c = mockClient()
    c.enqueue(row([{ theta: 0.2 }])) // getAbility
    c.enqueue(row([])) // UPSERT
    let called = false
    const remote = async (theta, responses) => {
      called = true
      assert.equal(theta, 0.2)
      assert.equal(responses[0].difficulty, 1)
      assert.equal(responses[0].correct, true)
      return 1.234
    }
    const r = await updateAbility(c, { userId: 7, subject: 'algorithm', difficulty: 1, correct: true, remote })
    assert.equal(called, true)
    assert.equal(r.theta, 1.234)
    const upsert = c.calls.find((q) => q.text.includes('ON CONFLICT (user_id, subject)'))
    assert.deepEqual(upsert.params, [7, 'algorithm', 1.234])
  })

  test('remote 失败时降级 JS estimateTheta，不阻断落库', async () => {
    const c = mockClient()
    c.enqueue(row([{ theta: 0 }])) // getAbility
    c.enqueue(row([])) // UPSERT
    const remote = async () => { throw Object.assign(new Error('ml down'), { code: 'ML_SERVICE_UNAVAILABLE' }) }
    const r = await updateAbility(c, { userId: 7, subject: 'os', difficulty: 1, correct: true, remote })
    assert.ok(r.theta > 0, '降级后仍应完成能力更新')
    assert.equal(c.calls.filter((q) => q.text.includes('ability_estimates')).length, 2)
  })

  test('selectDifficulty 优先使用 remote，异常时降级 JS', async () => {
    const c1 = mockClient()
    c1.enqueue(row([{ theta: 0 }]))
    const chosen = await selectDifficulty(c1, {
      userId: 7, subject: 'dataStructure', difficulties: [-2, -1, 0, 1, 2],
      remote: async () => 2
    })
    assert.equal(chosen, 2)

    const c2 = mockClient()
    c2.enqueue(row([{ theta: 0 }]))
    const fallback = await selectDifficulty(c2, {
      userId: 7, subject: 'dataStructure', difficulties: [-2, -1, 0, 1, 2],
      remote: async () => { throw new Error('ml down') }
    })
    assert.equal(fallback, -1) // JS 口径：θ=0 时 -1 的答对概率 0.731 最接近 0.7
  })
})
