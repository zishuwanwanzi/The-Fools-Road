// 激活函数与导数（纯 JS）——神经网络前向/反向传播共用的非线性层。
// 每个激活对象含 f（函数）与 df（导数），便于统一调用。

export function sigmoid(x) {
  return 1 / (1 + Math.exp(-x))
}

export function sigmoidPrime(x) {
  const s = sigmoid(x)
  return s * (1 - s)
}

export function relu(x) {
  return x > 0 ? x : 0
}

export function reluPrime(x) {
  return x > 0 ? 1 : 0
}

export function tanh(x) {
  return Math.tanh(x)
}

export function tanhPrime(x) {
  const t = Math.tanh(x)
  return 1 - t * t
}

export function linear(x) {
  return x
}

export function linearPrime() {
  return 1
}

// softmax：输入一维数组，返回和为 1 的概率分布（数值稳定版）
export function softmax(arr) {
  const max = Math.max(...arr)
  const exps = arr.map((v) => Math.exp(v - max))
  const s = exps.reduce((a, b) => a + b, 0)
  return exps.map((v) => v / s)
}

// 已注册的激活函数表（神经网络按名称取用）
export const ACTIVATIONS = {
  sigmoid: { f: sigmoid, df: sigmoidPrime },
  relu: { f: relu, df: reluPrime },
  tanh: { f: tanh, df: tanhPrime },
  linear: { f: linear, df: linearPrime }
}
