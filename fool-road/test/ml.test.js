import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { zeros, randomMatrix, dot, transpose, add, mul, scale, argmax, shape } from '../src/data/ml/matrix.js'
import { sigmoid, softmax } from '../src/data/ml/activation.js'
import { mse, crossEntropy } from '../src/data/ml/loss.js'
import { NeuralNetwork } from '../src/data/ml/neuralnet.js'
import { xor, spiral, circles, gaussian2d } from '../src/data/ml/datasets.js'
import { accuracy, confusionMatrix, precisionRecall, rocAuc } from '../src/data/ml/metrics.js'

describe('矩阵运算', () => {
  test('矩阵乘法形状与结果正确', () => {
    const a = [[1, 2, 3], [4, 5, 6]]
    const b = [[7, 8], [9, 10], [11, 12]]
    const c = dot(a, b)
    assert.deepEqual(shape(c), [2, 2])
    assert.deepEqual(c, [[58, 64], [139, 154]])
  })

  test('转置、逐元素乘法、数乘', () => {
    assert.deepEqual(transpose([[1, 2], [3, 4]]), [[1, 3], [2, 4]])
    assert.deepEqual(mul([[1, 2], [3, 4]], [[5, 6], [7, 8]]), [[5, 12], [21, 32]])
    assert.deepEqual(scale([[1, 2], [3, 4]], 2), [[2, 4], [6, 8]])
  })

  test('add / argmax / 零矩阵', () => {
    assert.deepEqual(add([[1, 2]], [[3, 4]]), [[4, 6]])
    assert.equal(argmax([1, 5, 3]), 1)
    assert.deepEqual(zeros(2, 3), [[0, 0, 0], [0, 0, 0]])
  })
})

describe('激活函数与损失', () => {
  test('sigmoid 值域 (0,1) 且 sigmoid(0)=0.5', () => {
    assert.equal(sigmoid(0), 0.5)
    assert.ok(sigmoid(5) > 0.99)
    assert.ok(sigmoid(-5) < 0.01)
  })

  test('softmax 输出和为 1 且数值稳定', () => {
    const p = softmax([1000, 1000, 1000])
    assert.ok(Math.abs(p.reduce((a, b) => a + b, 0) - 1) < 1e-9)
    assert.ok(Math.abs(p[0] - 1 / 3) < 1e-9)
  })

  test('mse 与交叉熵基本值', () => {
    assert.equal(mse([1, 2], [1, 2]), 0)
    assert.equal(mse([0, 0], [1, 1]), 1)
    assert.ok(crossEntropy([0.5, 0.5], 0) > 0)
  })
})

describe('神经网络反向传播（梯度校验）', () => {
  test('数值梯度与反向传播梯度一致', () => {
    const net = new NeuralNetwork([2, 3, 2], { activation: 'tanh' })
    const x = [0.7, -0.3]
    const y = 1
    const eps = 1e-5

    const { dW, db } = net.computeGradients(x, y)
    let maxRelErr = 0

    for (let l = 0; l < net.weights.length; l++) {
      const w = net.weights[l]
      for (let i = 0; i < w.length; i++) {
        for (let j = 0; j < w[0].length; j++) {
          const orig = w[i][j]
          w[i][j] = orig + eps
          const lp = net.computeGradients(x, y).loss
          w[i][j] = orig - eps
          const lm = net.computeGradients(x, y).loss
          w[i][j] = orig
          const num = (lp - lm) / (2 * eps)
          const ana = dW[l][i][j]
          const err = Math.abs(num - ana) / Math.max(1, Math.abs(num) + Math.abs(ana))
          maxRelErr = Math.max(maxRelErr, err)
        }
      }
    }
    assert.ok(maxRelErr < 1e-4, `梯度相对误差过大：${maxRelErr}`)
  })
})

describe('神经网络训练', () => {
  test('XOR 可被含隐藏层的网络学会', () => {
    const { X, Y } = xor()
    let best = 0
    for (let trial = 0; trial < 5; trial++) {
      const net = new NeuralNetwork([2, 4, 2], { activation: 'tanh', lr: 0.5 })
      net.train(X, Y, { epochs: 2000 })
      best = Math.max(best, accuracy(net.predictLabels(X), Y))
      if (best === 1) break
    }
    assert.equal(best, 1, 'XOR 应在多次随机初始化中收敛到 100%')
  })

  test('高斯双簇可被网络拟合（线性可分，多次重启取最优）', () => {
    const { X, Y } = gaussian2d(80)
    let best = 0
    for (let trial = 0; trial < 3; trial++) {
      const net = new NeuralNetwork([2, 8, 2], { activation: 'tanh', lr: 0.3 })
      net.train(X, Y, { epochs: 800 })
      best = Math.max(best, accuracy(net.predictLabels(X), Y))
    }
    assert.ok(best > 0.95, `高斯双簇拟合准确率过低：${best}`)
  })

  test('数据集生成器返回正确形状与标签范围', () => {
    const sp = spiral(30, 2, 0.1)
    assert.equal(sp.X.length, 60)
    assert.equal(sp.Y.length, 60)
    const cc = circles(30, 0.1)
    assert.equal(cc.X.length, 60)
    // 特征维数为 2，标签为 0/1
    assert.equal(sp.X[0].length, 2)
    assert.ok(sp.Y.every((y) => y === 0 || y === 1))
  })

  test('损失随训练单调下降（整体趋势）', () => {
    const { X, Y } = xor()
    const net = new NeuralNetwork([2, 4, 2], { activation: 'tanh', lr: 0.5 })
    const history = net.train(X, Y, { epochs: 300 })
    assert.ok(history[history.length - 1] < history[0], '损失应下降')
  })
})

describe('评估指标', () => {
  test('准确率', () => {
    assert.equal(accuracy([0, 1, 1, 0], [0, 1, 1, 0]), 1)
    assert.equal(accuracy([0, 1, 0, 0], [0, 1, 1, 0]), 0.75)
  })

  test('混淆矩阵', () => {
    assert.deepEqual(confusionMatrix([0, 0, 1, 1], [0, 1, 0, 1], 2), [[1, 1], [1, 1]])
  })

  test('精确率/召回率/F1', () => {
    const r = precisionRecall([1, 1, 0, 0], [1, 0, 1, 0])
    assert.equal(r.precision, 0.5)
    assert.equal(r.recall, 0.5)
  })

  test('ROC AUC：完美分离为 1，随机为 0.5', () => {
    assert.equal(rocAuc([0.9, 0.8, 0.3, 0.2], [1, 1, 0, 0]), 1)
    const random = rocAuc([0.5, 0.5, 0.5, 0.5, 0.5, 0.5], [1, 1, 1, 0, 0, 0])
    assert.ok(Math.abs(random - 0.5) < 1e-6, `随机 AUC 应约 0.5：${random}`)
  })
})
