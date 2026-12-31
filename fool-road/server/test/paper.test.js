import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { composePaper } from '../src/services/paper.js'

describe('composePaper 参数校验', () => {
  test('空题目池抛 EMPTY_POOL', async () => {
    await assert.rejects(() => composePaper({ scores: [], difficulties: [] }), (e) => e.code === 'EMPTY_POOL')
  })

  test('分值与难度数量不一致抛 BAD_POOL', async () => {
    await assert.rejects(
      () => composePaper({ scores: [10, 20], difficulties: [0.2], targetScore: 20, targetDifficulty: 0.5 }),
      (e) => e.code === 'BAD_POOL'
    )
  })

  test('目标参数非法抛 BAD_TARGET', async () => {
    await assert.rejects(
      () => composePaper({ scores: [10], difficulties: [0.2], targetScore: 0, targetDifficulty: 0.5 }),
      (e) => e.code === 'BAD_TARGET'
    )
    await assert.rejects(
      () => composePaper({ scores: [10], difficulties: [0.2], targetScore: 10, targetDifficulty: 2 }),
      (e) => e.code === 'BAD_TARGET'
    )
  })
})

describe('composePaper 模型调用', () => {
  test('透传校验后的参数，并过滤越界的选中下标', async () => {
    let captured = null
    const remote = async (payload) => {
      captured = payload
      return { selected: [0, 2, 99], totalScore: 60, weightedDifficulty: 0.45 }
    }
    const r = await composePaper({
      scores: [10, 20, 50], difficulties: [0.2, 0.5, 0.8],
      targetScore: 60, targetDifficulty: 0.5, popSize: 999, generations: 500, seed: 7
    }, { remote })
    assert.deepEqual(r.selected, [0, 2])
    assert.equal(r.totalScore, 60)
    assert.equal(r.weightedDifficulty, 0.45)
    assert.equal(captured.popSize, 100)
    assert.equal(captured.generations, 200)
    assert.equal(captured.seed, 7)
    assert.equal(captured.targetScore, 60)
    assert.equal(captured.targetDifficulty, 0.5)
  })
})
