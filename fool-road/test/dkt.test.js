import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { DKT } from '../src/data/ml/dkt.js'
import { generateStudents, predictionSamples } from '../src/data/ml/knowledge.js'
import { rocAuc } from '../src/data/ml/metrics.js'

describe('深度知识追踪 DKT', () => {
  test('前向输出形状正确（预测概率向量长度 = 技能数）', () => {
    const dkt = new DKT(5, 8)
    const history = [
      { skill: 0, correct: 1 },
      { skill: 2, correct: 0 },
      { skill: 1, correct: 1 }
    ]
    const { probs } = dkt.forward(history)
    assert.equal(probs.length, 4) // 初始 + 3 步
    assert.equal(probs[0].length, 5)
    // 概率在 [0,1]
    for (const p of probs[0]) assert.ok(p >= 0 && p <= 1)
  })

  test('DKT 能从答题序列学会预测下一题（AUC 显著高于随机 0.5，多次重启取最优）', () => {
    const { sequences } = generateStudents({ numSkills: 5, seqLen: 20, numStudents: 160, seed: 42 })
    const trainSeqs = sequences.slice(0, 128)
    const testSeqs = sequences.slice(128)
    const samples = predictionSamples(testSeqs)
    const labels = samples.map((s) => s.targetCorrect)

    let bestAuc = 0
    let lossDecreased = false
    for (let trial = 0; trial < 3; trial++) {
      const dkt = new DKT(5, 16)
      const history = dkt.train(trainSeqs, { epochs: 30, lr: 0.1 })
      lossDecreased = lossDecreased || history[history.length - 1] < history[0]
      const scores = samples.map((s) => dkt.predictCorrect(s.history, s.targetSkill))
      bestAuc = Math.max(bestAuc, rocAuc(scores, labels))
    }

    assert.ok(lossDecreased, '训练损失应下降')
    assert.ok(bestAuc > 0.6, `DKT AUC 过低（应显著高于随机 0.5）：${bestAuc.toFixed(4)}`)
  })
})
