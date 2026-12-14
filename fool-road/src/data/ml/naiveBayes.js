// 朴素贝叶斯分类器（多项式模型，纯 JS）——用于「题目标签自动分类」。
// 特征 = 词袋（token），类别 = 学科标签；对数空间计算避免下溢，Laplace 平滑处理未见词。
// 这是文本分类最经典的基线模型，也是「先验 + 似然 → 后验」贝叶斯定理的直接应用。
import { tokenize } from './text.js'

export class NaiveBayes {
  constructor(opts = {}) {
    this.smoothing = opts.smoothing == null ? 1.0 : opts.smoothing
    this.classCounts = new Map() // 类别 -> 文档数
    this.classTotals = new Map() // 类别 -> 词总数
    this.wordCounts = new Map()  // 类别 -> Map(词 -> 次数)
    this.vocabulary = new Set()
    this.classes = []
  }

  // docs: 文本数组或已分词 token 数组；labels: 对应类别
  train(docs, labels) {
    for (let i = 0; i < docs.length; i++) {
      const tokens = Array.isArray(docs[i]) ? docs[i] : tokenize(docs[i])
      const label = labels[i]
      this.classCounts.set(label, (this.classCounts.get(label) || 0) + 1)
      if (!this.wordCounts.has(label)) this.wordCounts.set(label, new Map())
      const wc = this.wordCounts.get(label)
      for (const t of tokens) {
        this.vocabulary.add(t)
        wc.set(t, (wc.get(t) || 0) + 1)
        this.classTotals.set(label, (this.classTotals.get(label) || 0) + 1)
      }
    }
    this.classes = [...this.classCounts.keys()]
  }

  // 各类别的对数后验（未归一化）
  logPosteriors(tokens) {
    const V = this.vocabulary.size || 1
    const scores = {}
    for (const c of this.classes) {
      const wc = this.wordCounts.get(c) || new Map()
      const total = this.classTotals.get(c) || 0
      let score = Math.log(this.classCounts.get(c) || 1)
      for (const t of tokens) {
        const count = wc.get(t) || 0
        score += Math.log((count + this.smoothing) / (total + this.smoothing * V))
      }
      scores[c] = score
    }
    return scores
  }

  // 预测类别
  predict(text) {
    const tokens = Array.isArray(text) ? text : tokenize(text)
    const scores = this.logPosteriors(tokens)
    let best = null
    let bestScore = -Infinity
    for (const [c, s] of Object.entries(scores)) {
      if (s > bestScore) {
        bestScore = s
        best = c
      }
    }
    return best
  }

  // 返回各类别归一化概率（softmax over log-posterior）
  predictProbs(text) {
    const tokens = Array.isArray(text) ? text : tokenize(text)
    const scores = this.logPosteriors(tokens)
    const max = Math.max(...Object.values(scores))
    const exps = {}
    let sum = 0
    for (const [c, s] of Object.entries(scores)) {
      exps[c] = Math.exp(s - max)
      sum += exps[c]
    }
    for (const c of Object.keys(exps)) exps[c] /= sum
    return exps
  }
}
