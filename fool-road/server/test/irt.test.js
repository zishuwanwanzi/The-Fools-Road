import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { irtProbability, estimateTheta, selectNextDifficulty } from '../src/services/ai/irt.js'

describe('irtProbability（答对概率）', () => {
  test('theta 等于难度时（无猜测）概率为 0.5', () => {
    assert.equal(irtProbability(1, 1), 0.5)
  })

  test('能力越高答对概率越高（单调）', () => {
    assert.ok(irtProbability(2, 0) > irtProbability(0, 0))
  })

  test('guess 抬高概率下限、discrimination 使曲线更陡', () => {
    assert.equal(irtProbability(-1000, 0, 1, 0.25), 0.25) // 极低能力趋近 guess
    const flat = irtProbability(0.5, 0, 1) - irtProbability(-0.5, 0, 1)
    const steep = irtProbability(0.5, 0, 5) - irtProbability(-0.5, 0, 5)
    assert.ok(steep > flat)
  })
})

describe('estimateTheta（能力估计）', () => {
  // 构造确定性作答记录：真实能力约 1.0，难度低于 1 的题答对、高于 1 的答错。
  // 用较难与较易的题围绕分界，估计值应收敛到分界附近。
  const trueTheta = 1.0
  const difficulties = [-3, -2, -1, -0.5, 0, 0.5, 1.5, 2, 3]
  const responses = difficulties.map((d) => ({ difficulty: d, correct: d < trueTheta }))

  test('向真实能力收敛', () => {
    const theta = estimateTheta(0, responses, 0.1, 200)
    assert.ok(theta > 0, '应从初始 0 向真实值 1 靠拢')
    assert.ok(Math.abs(theta - trueTheta) < 0.6, `估计值 ${theta} 应接近 1.0`)
  })

  test('全部答对能力上升、全部答错能力下降', () => {
    const allCorrect = [{ difficulty: 0, correct: true }, { difficulty: 1, correct: true }]
    const allWrong = [{ difficulty: 0, correct: false }, { difficulty: 1, correct: false }]
    assert.ok(estimateTheta(0, allCorrect, 0.1, 50) > 0)
    assert.ok(estimateTheta(0, allWrong, 0.1, 50) < 0)
  })

  test('空作答记录保持原能力不变', () => {
    assert.equal(estimateTheta(0.7, [], 0.1, 20), 0.7)
  })
})

describe('selectNextDifficulty（自适应难度）', () => {
  test('选出答对概率最接近 70% 的难度', () => {
    // theta=0 时：P(-1)=0.731 最接近 0.7，应选 -1
    assert.equal(selectNextDifficulty(0, [-2, -1, 0, 1, 2], 0.7), -1)
  })

  test('能力强时难度上移', () => {
    const easy = selectNextDifficulty(-2, [-3, -2, -1, 0, 1], 0.7)
    const hard = selectNextDifficulty(2, [-3, -2, -1, 0, 1], 0.7)
    assert.ok(hard > easy, '能力越强，选出的难度应越高')
  })

  test('空难度列表返回 null', () => {
    assert.equal(selectNextDifficulty(0, [], 0.7), null)
  })
})
