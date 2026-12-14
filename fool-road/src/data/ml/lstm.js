// 长短时记忆网络（LSTM）——纯 JS 手写，含前向传播与沿时间反向传播（BPTT）。
// 这是「知识追踪（DKT）」的核心：DKT 用 LSTM 对学生答题序列建模，预测下一题正确率。
// 门控公式（经典 LSTM）：
//   i = σ(Wx·x + Wh·h + b) 的 [0:h] 段、f 为 [h:2h]、o 为 [2h:3h]、g 为 [3h:4h]
//   c_t = f ⊙ c_{t-1} + i ⊙ g
//   h_t = o ⊙ tanh(c_t)
import { zeros, randomMatrix, dot, add, mul, map, transpose, shape, sliceRows, vconcat } from './matrix.js'
import { sigmoid, tanh } from './activation.js'

export class LSTM {
  constructor(inputSize, hiddenSize, opts = {}) {
    this.inputSize = inputSize
    this.hiddenSize = hiddenSize
    const scale = opts.initScale || 0.1
    this.Wx = randomMatrix(4 * hiddenSize, inputSize, scale)
    this.Wh = randomMatrix(4 * hiddenSize, hiddenSize, scale)
    this.b = zeros(4 * hiddenSize, 1)
  }

  // 前向传播：xs 为输入列向量数组，返回各时刻隐状态/细胞状态与门控缓存
  forward(xs) {
    const H = this.hiddenSize
    let h = zeros(H, 1)
    let c = zeros(H, 1)
    const hs = [h]
    const caches = []

    for (const x of xs) {
      const gates = add(add(dot(this.Wx, x), dot(this.Wh, h)), this.b)
      const i = map(sliceRows(gates, 0, H), sigmoid)
      const f = map(sliceRows(gates, H, 2 * H), sigmoid)
      const o = map(sliceRows(gates, 2 * H, 3 * H), sigmoid)
      const g = map(sliceRows(gates, 3 * H, 4 * H), tanh)

      const cNew = add(mul(f, c), mul(i, g))
      const hNew = mul(o, map(cNew, tanh))

      caches.push({ x, hPrev: h, cPrev: c, i, f, o, g, c: cNew })
      h = hNew
      c = cNew
      hs.push(h)
    }
    return { hs, caches }
  }

  // 沿时间反向传播：dhs 为各时刻隐状态的输出梯度（长度 = 序列长度），返回参数梯度与输入梯度
  backward(caches, dhs) {
    const H = this.hiddenSize
    const T = caches.length
    const dWx = zeros(...shape(this.Wx))
    const dWh = zeros(...shape(this.Wh))
    const db = zeros(...shape(this.b))
    const dxs = []

    let dHnext = zeros(H, 1)
    let dCnext = zeros(H, 1)

    for (let t = T - 1; t >= 0; t--) {
      const cc = caches[t]
      const dH = add(dhs[t], dHnext)
      const tanhC = map(cc.c, tanh)
      const oneMinusTanhC2 = map(tanhC, (v) => 1 - v * v)

      // 输出门梯度：h_t = o ⊙ tanh(c_t)
      const dO = mul(mul(dH, tanhC), mul(cc.o, map(cc.o, (v) => 1 - v)))
      // 细胞状态梯度
      const dC = add(dCnext, mul(mul(dH, cc.o), oneMinusTanhC2))
      // 三个门 + 候选
      const dI = mul(mul(dC, cc.g), mul(cc.i, map(cc.i, (v) => 1 - v)))
      const dF = mul(mul(dC, cc.cPrev), mul(cc.f, map(cc.f, (v) => 1 - v)))
      const dGateG = mul(mul(dC, cc.i), map(cc.g, (v) => 1 - v * v)) // ∂c_t/∂g = i，tanh 导数 1 - g^2

      const dGates = vconcat(vconcat(dI, dF), vconcat(dO, dGateG)) // [4H, 1]

      addInPlace(dWx, dot(dGates, transpose(cc.x)))
      addInPlace(dWh, dot(dGates, transpose(cc.hPrev)))
      addInPlace(db, dGates)

      // 输入梯度与向上一时刻传递的梯度
      const dx = dot(transpose(this.Wx), dGates)
      dHnext = dot(transpose(this.Wh), dGates)
      dCnext = mul(dC, cc.f)
      dxs.unshift(dx)
    }
    return { dWx, dWh, db, dxs }
  }

  // 单步推理（用于预测，不复用缓存）
  step(x, hPrev, cPrev) {
    const H = this.hiddenSize
    const gates = add(add(dot(this.Wx, x), dot(this.Wh, hPrev)), this.b)
    const i = map(sliceRows(gates, 0, H), sigmoid)
    const f = map(sliceRows(gates, H, 2 * H), sigmoid)
    const o = map(sliceRows(gates, 2 * H, 3 * H), sigmoid)
    const g = map(sliceRows(gates, 3 * H, 4 * H), tanh)
    const cNew = add(mul(f, cPrev), mul(i, g))
    const hNew = mul(o, map(cNew, tanh))
    return { h: hNew, c: cNew }
  }
}

// 原地累加：a += b
function addInPlace(a, b) {
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < a[0].length; j++) a[i][j] += b[i][j]
  }
}
