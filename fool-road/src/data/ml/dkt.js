// 深度知识追踪（Deep Knowledge Tracing, DKT）——基于手写 LSTM 的经典深度学习模型。
// 输入：学生答题序列（每个交互 = 技能 + 是否答对）；输出：预测学生下一题答对的概率。
// 训练：LSTM 逐步处理交互，每一步用隐状态预测「下一题的技能」的正确率，用交叉熵优化。
import { LSTM } from './lstm.js'
import { zeros, randomMatrix, dot, add, col, map, shape } from './matrix.js'
import { sigmoid } from './activation.js'

export class DKT {
  constructor(numSkills, hiddenSize, opts = {}) {
    this.numSkills = numSkills
    this.hiddenSize = hiddenSize
    this.lstm = new LSTM(numSkills * 2, hiddenSize, { initScale: opts.initScale || 0.1 })
    this.Wy = randomMatrix(numSkills, hiddenSize, opts.initScale || 0.1)
    this.by = zeros(numSkills, 1)
  }

  // 交互编码：one-hot，答对用 skill+numSkills 位，答错用 skill 位（经典 DKT 编码）
  encode(skill, correct) {
    const v = zeros(this.numSkills * 2, 1)
    const idx = correct ? skill + this.numSkills : skill
    v[idx][0] = 1
    return v
  }

  // 前向：给定交互序列，返回每个时刻（含初始）对所有技能的预测概率
  forward(interactions) {
    const xs = interactions.map((it) => this.encode(it.skill, it.correct ? 1 : 0))
    const { hs } = this.lstm.forward(xs)
    const probs = hs.map((h) => map(add(dot(this.Wy, h), this.by), sigmoid).map((r) => r[0]))
    return { probs }
  }

  // 预测：给定历史交互，返回目标技能「下一题答对」的概率
  predictCorrect(history, targetSkill) {
    const { probs } = this.forward(history)
    return probs[probs.length - 1][targetSkill]
  }

  // 训练：每个序列的每一步预测「下一交互的正确率」，交叉熵损失
  train(sequences, { epochs = 100, lr = 0.1, onEpoch } = {}) {
    const H = this.hiddenSize
    const N = this.numSkills
    const lossHistory = []

    for (let e = 0; e < epochs; e++) {
      const dWx = zeros(...shape(this.lstm.Wx))
      const dWh = zeros(...shape(this.lstm.Wh))
      const db = zeros(...shape(this.lstm.b))
      const dWy = zeros(N, H)
      const dby = zeros(N, 1)
      let totalLoss = 0
      let totalSteps = 0

      for (const seq of sequences) {
        const T = seq.length
        if (T < 2) continue
        const xs = seq.map((it) => this.encode(it.skill, it.correct ? 1 : 0))
        const { hs, caches } = this.lstm.forward(xs)
        const dhs = Array.from({ length: T }, () => zeros(H, 1))

        for (let t = 0; t < T - 1; t++) {
          const h = hs[t + 1] // 处理完第 t 个交互后的隐状态
          const s = seq[t + 1].skill
          const c = seq[t + 1].correct ? 1 : 0

          const logit = add(dot(this.Wy, h), this.by)
          const p = map(logit, sigmoid)
          const pred = p[s][0]
          totalLoss += -c * Math.log(pred + 1e-12) - (1 - c) * Math.log(1 - pred + 1e-12)
          totalSteps++

          const dlogit = pred - c
          // dL/dh_t = Wy[s]^T * dlogit
          const wyRow = this.Wy[s]
          const dh = col(wyRow.map((v) => v * dlogit))
          dhs[t] = add(dhs[t], dh)
          // dWy[s] += dlogit * h^T
          for (let j = 0; j < H; j++) dWy[s][j] += dlogit * h[j][0]
          dby[s][0] += dlogit
        }

        const g = this.lstm.backward(caches, dhs)
        addInPlace(dWx, g.dWx)
        addInPlace(dWh, g.dWh)
        addInPlace(db, g.db)
      }

      const n = totalSteps || 1
      scaleInPlace(dWx, lr / n)
      scaleInPlace(dWh, lr / n)
      scaleInPlace(db, lr / n)
      scaleInPlace(dWy, lr / n)
      scaleInPlace(dby, lr / n)

      subInPlace(this.lstm.Wx, dWx)
      subInPlace(this.lstm.Wh, dWh)
      subInPlace(this.lstm.b, db)
      subInPlace(this.Wy, dWy)
      subInPlace(this.by, dby)

      const avg = totalLoss / n
      lossHistory.push(avg)
      if (onEpoch) onEpoch(e, avg)
    }
    return lossHistory
  }
}

function addInPlace(a, b) {
  for (let i = 0; i < a.length; i++) for (let j = 0; j < a[0].length; j++) a[i][j] += b[i][j]
}

function subInPlace(a, b) {
  for (let i = 0; i < a.length; i++) for (let j = 0; j < a[0].length; j++) a[i][j] -= b[i][j]
}

function scaleInPlace(a, s) {
  for (let i = 0; i < a.length; i++) for (let j = 0; j < a[0].length; j++) a[i][j] *= s
}
