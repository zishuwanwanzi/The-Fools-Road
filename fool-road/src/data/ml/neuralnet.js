// 前馈神经网络（多层感知机）——纯 JS 手写，含前向传播、反向传播、随机梯度下降。
// 支持二分类/多分类（softmax + 交叉熵）与回归（线性 + 均方误差）。
// 这是「灵性神经网络实验室」的核心，也是后续知识追踪（DKT）等模块的底层。
import { zeros, randomMatrix, dot, add, sub, scale, mul, map, transpose, col, flatten, shape, argmax, clone } from './matrix.js'
import { ACTIVATIONS, softmax } from './activation.js'
import { crossEntropy, mse, softmaxCrossEntropyGrad } from './loss.js'

export class NeuralNetwork {
  // layerSizes: [输入维数, ...隐藏层维数, 输出维数]
  constructor(layerSizes, opts = {}) {
    this.layerSizes = layerSizes
    this.task = opts.task || 'classification' // classification | regression
    this.activation = ACTIVATIONS[opts.activation || 'tanh']
    this.outputActivation = ACTIVATIONS[opts.outputActivation || 'linear']
    this.lr = opts.lr || 0.1
    this.initScale = opts.initScale || 0.5

    this.weights = []
    this.biases = []
    for (let i = 0; i < layerSizes.length - 1; i++) {
      this.weights.push(randomMatrix(layerSizes[i + 1], layerSizes[i], this.initScale))
      this.biases.push(zeros(layerSizes[i + 1], 1))
    }
  }

  // 前向传播：返回 { output, cache, zs }（cache[i] 为第 i 层激活前的输入，zs[i] 为第 i 层线性输出）
  forward(x) {
    let a = col(x)
    const cache = [a]
    const zs = []
    const L = this.weights.length
    for (let i = 0; i < L; i++) {
      const z = add(dot(this.weights[i], a), this.biases[i])
      zs.push(z)
      a = i === L - 1 ? map(z, this.outputActivation.f) : map(z, this.activation.f)
      cache.push(a)
    }
    return { output: a, cache, zs }
  }

  // 单个样本的梯度（反向传播）与损失
  computeGradients(x, y) {
    const { output, cache, zs } = this.forward(x)
    const L = this.weights.length

    const dW = []
    const db = []
    let delta
    let loss

    if (this.task === 'classification') {
      // softmax + 交叉熵：联合梯度 = (softmax - onehot)
      const lastZ = flatten(zs[L - 1])
      delta = col(softmaxCrossEntropyGrad(lastZ, y))
      loss = crossEntropy(lastZ, y)
    } else {
      // 回归：delta = (output - y) * outputActivation'(z)
      const err = sub(output, col(y))
      delta = mul(err, map(zs[L - 1], this.outputActivation.df))
      loss = mse(flatten(output), y)
    }

    for (let i = L - 1; i >= 0; i--) {
      dW[i] = dot(delta, transpose(cache[i]))
      db[i] = delta
      if (i > 0) {
        delta = mul(dot(transpose(this.weights[i]), delta), map(zs[i - 1], this.activation.df))
      }
    }
    return { dW, db, loss }
  }

  // 全批量梯度下降训练，返回每轮平均损失历史
  train(X, Y, { epochs = 1000, lr = this.lr, onEpoch } = {}) {
    const lossHistory = []
    const L = this.weights.length
    for (let e = 0; e < epochs; e++) {
      const dW = this.weights.map((w) => zeros(...shape(w)))
      const db = this.biases.map((b) => zeros(...shape(b)))
      let lossSum = 0

      for (let k = 0; k < X.length; k++) {
        const g = this.computeGradients(X[k], Y[k])
        lossSum += g.loss
        for (let i = 0; i < L; i++) {
          dW[i] = add(dW[i], g.dW[i])
          db[i] = add(db[i], g.db[i])
        }
      }

      const n = X.length || 1
      for (let i = 0; i < L; i++) {
        this.weights[i] = sub(this.weights[i], scale(dW[i], lr / n))
        this.biases[i] = sub(this.biases[i], scale(db[i], lr / n))
      }

      const avg = lossSum / n
      lossHistory.push(avg)
      if (onEpoch) onEpoch(e, avg)
    }
    return lossHistory
  }

  // 预测单个样本
  predict(x) {
    const { output } = this.forward(x)
    const flat = flatten(output)
    if (this.task === 'classification') {
      const probs = softmax(flat)
      return { probs, label: argmax(probs) }
    }
    return { output: flat, label: flat[0] }
  }

  // 对整批样本预测标签
  predictLabels(X) {
    return X.map((x) => this.predict(x).label)
  }

  // 导出权重（用于可视化与存档）
  exportParams() {
    return {
      layerSizes: this.layerSizes.slice(),
      weights: this.weights.map(clone),
      biases: this.biases.map(clone)
    }
  }

  // 载入权重
  importParams(p) {
    this.layerSizes = p.layerSizes.slice()
    this.weights = p.weights.map(clone)
    this.biases = p.biases.map(clone)
  }
}
