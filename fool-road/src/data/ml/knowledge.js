// 合成学生答题序列生成器（纯 JS）——为「知识追踪（DKT）」提供可学习的训练/测试数据。
// 模拟逻辑：每个学生有一个潜在能力值，每个技能（知识点）有一个难度；答对概率 = sigmoid(能力 + 技能难度 + 噪声)。
// 这样正确率「既取决于技能、又取决于学生能力」，DKT 可从中学会用历史答题预测未来表现。
import { sigmoid } from './activation.js'

// 确定性伪随机数生成器（mulberry32），保证测试可复现
export function mulberry32(seed) {
  let a = seed >>> 0
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// 生成学生答题序列
export function generateStudents({
  numSkills = 5,
  seqLen = 20,
  numStudents = 200,
  difficultySpread = 1.0,
  abilitySpread = 1.2,
  noise = 0.4,
  seed = 42
} = {}) {
  const rng = mulberry32(seed)
  const difficulties = Array.from({ length: numSkills }, () => (rng() - 0.5) * difficultySpread * 2)
  const sequences = []

  for (let i = 0; i < numStudents; i++) {
    const ability = (rng() - 0.5) * abilitySpread * 2
    const seq = []
    for (let t = 0; t < seqLen; t++) {
      const skill = Math.floor(rng() * numSkills)
      const p = sigmoid(ability + difficulties[skill] + (rng() - 0.5) * noise)
      const correct = rng() < p ? 1 : 0
      seq.push({ skill, correct })
    }
    sequences.push(seq)
  }
  return { sequences, difficulties, numSkills }
}

// 从序列中抽取「(历史, 下一题)」预测样本，用于评估预测质量
export function predictionSamples(sequences) {
  const samples = []
  for (const seq of sequences) {
    for (let t = 1; t < seq.length; t++) {
      samples.push({
        history: seq.slice(0, t),
        targetSkill: seq[t].skill,
        targetCorrect: seq[t].correct
      })
    }
  }
  return samples
}
