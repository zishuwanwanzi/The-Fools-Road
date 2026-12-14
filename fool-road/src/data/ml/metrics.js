// 模型评估指标（纯 JS）——准确率、混淆矩阵、ROC 曲线下面积。
// 供实验室与后续「知识追踪」「刷分检测」等模块共用。

// 准确率：预测标签 vs 真实标签
export function accuracy(preds, labels) {
  let correct = 0
  for (let i = 0; i < preds.length; i++) if (preds[i] === labels[i]) correct++
  return preds.length ? correct / preds.length : 0
}

// 混淆矩阵：[真实类别][预测类别] 的计数
export function confusionMatrix(preds, labels, numClasses) {
  const mat = Array.from({ length: numClasses }, () => new Array(numClasses).fill(0))
  for (let i = 0; i < preds.length; i++) {
    mat[labels[i]][preds[i]]++
  }
  return mat
}

// 精确率 / 召回率（二分类，正类=1）
export function precisionRecall(preds, labels, positiveClass = 1) {
  let tp = 0
  let fp = 0
  let fn = 0
  for (let i = 0; i < preds.length; i++) {
    const p = preds[i] === positiveClass
    const t = labels[i] === positiveClass
    if (p && t) tp++
    else if (p && !t) fp++
    else if (!p && t) fn++
  }
  const precision = tp + fp ? tp / (tp + fp) : 0
  const recall = tp + fn ? tp / (tp + fn) : 0
  return { precision, recall, f1: precision + recall ? (2 * precision * recall) / (precision + recall) : 0 }
}

// ROC 曲线下面积：scores 为正类概率，labels 为 0/1 真值（二分类）
export function rocAuc(scores, labels) {
  const n = scores.length
  const idx = Array.from({ length: n }, (_, i) => i).sort((a, b) => scores[b] - scores[a])
  let tp = 0
  let fp = 0
  let tpPrev = 0
  let fpPrev = 0
  let area = 0
  let prevScore = null

  const pos = labels.reduce((a, l) => a + (l === 1 ? 1 : 0), 0)
  const neg = n - pos

  for (const i of idx) {
    const s = scores[i]
    if (prevScore !== null && s !== prevScore) {
      area += trapezoid(fp, fpPrev, tp, tpPrev)
      prevScore = s
      fpPrev = fp
      tpPrev = tp
    }
    if (labels[i] === 1) tp++
    else fp++
    prevScore = s
  }
  area += trapezoid(neg, fpPrev, pos, tpPrev)
  area /= pos * neg || 1
  return area
}

function trapezoid(x1, x2, y1, y2) {
  return Math.abs(x1 - x2) * (y1 + y2) / 2
}
