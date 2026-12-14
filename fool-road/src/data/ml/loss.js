// 损失函数（纯 JS）。分类用交叉熵（配 softmax 输出），回归用均方误差。
import { softmax } from './activation.js'

// 均方误差：输入一维预测值与一维真值，返回标量
export function mse(pred, target) {
  let s = 0
  for (let i = 0; i < pred.length; i++) {
    const d = pred[i] - target[i]
    s += d * d
  }
  return s / pred.length
}

// 交叉熵损失：logits（softmax 前的一维分值）与真实类别下标，返回标量（配 softmax）
export function crossEntropy(logits, labelIndex) {
  const p = softmax(logits)
  return -Math.log(Math.max(p[labelIndex], 1e-12))
}

// 交叉熵 + softmax 的联合梯度：对 logits 求导 = (softmax - onehot)，避免分开求导的数值问题
export function softmaxCrossEntropyGrad(logits, labelIndex) {
  const p = softmax(logits)
  return p.map((pi, i) => pi - (i === labelIndex ? 1 : 0))
}
