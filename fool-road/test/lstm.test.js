import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { LSTM } from '../src/data/ml/lstm.js'
import { zeros, col, sum, shape } from '../src/data/ml/matrix.js'

describe('LSTM 前向传播', () => {
  test('隐状态序列长度 = 输入长度 + 1，维度正确', () => {
    const lstm = new LSTM(3, 4)
    const xs = [col([0.1, 0.2, 0.3]), col([-0.1, 0.5, 0.2])]
    const { hs, caches } = lstm.forward(xs)
    assert.equal(hs.length, 3) // h0 + 2 个时刻
    assert.deepEqual(shape(hs[1]), [4, 1])
    assert.equal(caches.length, 2)
  })

  test('单步推理 step 与 forward 结果一致', () => {
    const lstm = new LSTM(3, 4)
    const x = col([0.3, -0.2, 0.7])
    const { hs } = lstm.forward([x])
    const { h } = lstm.step(x, zeros(4, 1), zeros(4, 1))
    assert.deepEqual(hs[1], h)
  })
})

describe('LSTM 沿时间反向传播（BPTT）梯度校验', () => {
  test('数值梯度与 BPTT 梯度一致', () => {
    const inputSize = 3
    const hiddenSize = 2
    const lstm = new LSTM(inputSize, hiddenSize)
    const T = 3
    const xs = [
      col([0.5, -0.3, 0.8]),
      col([0.1, 0.9, -0.2]),
      col([-0.6, 0.4, 0.3])
    ]

    // 损失 = sum(h_T)，因此 dhs 只有最后时刻为全 1
    const dhs = Array.from({ length: T }, (_, t) => (t === T - 1 ? col(Array(hiddenSize).fill(1)) : zeros(hiddenSize, 1)))

    const lossOf = () => {
      const { hs } = lstm.forward(xs)
      return sum(hs[hs.length - 1])
    }

    const { caches } = lstm.forward(xs)
    const { dWx, dWh, db } = lstm.backward(caches, dhs)

    const eps = 1e-5
    let maxRelErr = 0

    const checkParam = (mat, grad, name) => {
      for (let i = 0; i < mat.length; i++) {
        for (let j = 0; j < mat[0].length; j++) {
          const orig = mat[i][j]
          mat[i][j] = orig + eps
          const lp = lossOf()
          mat[i][j] = orig - eps
          const lm = lossOf()
          mat[i][j] = orig
          const num = (lp - lm) / (2 * eps)
          const ana = grad[i][j]
          const err = Math.abs(num - ana) / Math.max(1, Math.abs(num) + Math.abs(ana))
          maxRelErr = Math.max(maxRelErr, err)
        }
      }
    }

    checkParam(lstm.Wx, dWx)
    checkParam(lstm.Wh, dWh)
    checkParam(lstm.b, db)

    assert.ok(maxRelErr < 1e-4, `LSTM BPTT 梯度相对误差过大：${maxRelErr}`)
  })
})
