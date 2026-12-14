import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { expectedScore, newRatings, matchPlayers } from '../src/services/ai/elo.js'

describe('expectedScore（预期胜率）', () => {
  test('同分双方预期各半', () => {
    assert.equal(expectedScore(1500, 1500), 0.5)
  })

  test('高分对低分预期胜率高，反之低', () => {
    assert.ok(expectedScore(1600, 1400) > 0.5)
    assert.ok(expectedScore(1400, 1600) < 0.5)
  })

  test('400 分差对应约 1/1.1 的预期胜率', () => {
    assert.ok(Math.abs(expectedScore(1900, 1500) - 1 / 1.1) < 1e-9)
  })
})

describe('newRatings（评分更新）', () => {
  test('低分爆冷胜变化大', () => {
    const { ratingA } = newRatings(1400, 1600, 1, 32)
    assert.ok(ratingA - 1400 > 20, '低分爆冷应大幅加分')
  })

  test('高分稳胜变化小', () => {
    const { ratingA } = newRatings(1600, 1400, 1, 32)
    assert.ok(ratingA - 1600 < 10, '高分获胜应小幅加分')
  })

  test('平局同分时双方不变', () => {
    assert.deepEqual(newRatings(1500, 1500, 0.5, 32), { ratingA: 1500, ratingB: 1500 })
  })

  test('总评分近似守恒（一方加多少另一方减多少）', () => {
    const a = 1300
    const b = 1700
    const { ratingA, ratingB } = newRatings(a, b, 1, 32)
    assert.ok(Math.abs(ratingA + ratingB - (a + b)) <= 1, '四舍五入误差不超过 1')
  })

  test('失败方评分下降', () => {
    const { ratingA } = newRatings(1600, 1400, 0, 32)
    assert.ok(ratingA < 1600)
  })
})

describe('matchPlayers（巅峰对决匹配）', () => {
  test('按分差升序返回最接近目标分的玩家', () => {
    const players = [
      { id: 'a', rating: 1300 },
      { id: 'b', rating: 1490 },
      { id: 'c', rating: 1520 },
      { id: 'd', rating: 2000 }
    ]
    const matched = matchPlayers(players, 1500)
    assert.deepEqual(matched.map((p) => p.id), ['b', 'c', 'a', 'd'])
  })

  test('limit 限制返回数量', () => {
    const players = [
      { id: 'a', rating: 1490 },
      { id: 'b', rating: 1510 },
      { id: 'c', rating: 1300 }
    ]
    const matched = matchPlayers(players, 1500, 2)
    assert.equal(matched.length, 2)
    assert.equal(matched[0].id, 'a')
  })

  test('空列表返回空数组', () => {
    assert.deepEqual(matchPlayers([], 1500), [])
  })
})
