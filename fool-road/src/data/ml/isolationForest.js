// 孤立森林（Isolation Forest，纯 JS）——用于「刷分/异常行为检测」。
// 核心思想：异常点（如秒答、答案模式异常）在随机切分中更容易被隔离——到达叶子所需的平均切分次数更短。
// 异常分数 s = 2^(-E[h] / c(n))：越接近 1 越异常，接近 0.5 为正常。

// 调和数近似（含欧拉常数），用于路径长度修正
function cFactor(n) {
  if (n <= 1) return 0
  const H = Math.log(n - 1) + 0.5772156649
  return 2 * H - (2 * (n - 1)) / n
}

// 无放回抽样
function samplePoints(points, sampleSize, rng) {
  if (sampleSize >= points.length) return points.slice()
  const indices = new Set()
  while (indices.size < sampleSize) indices.add(Math.floor(rng() * points.length))
  return [...indices].map((i) => points[i])
}

// 递归构建隔离树（叶节点返回 size）
function buildIsolationTree(points, depth, heightLimit, rng) {
  if (points.length <= 1 || depth >= heightLimit) {
    return { size: points.length, isLeaf: true }
  }
  const dim = points[0].length
  const feature = Math.floor(rng() * dim)
  let min = Infinity
  let max = -Infinity
  for (const p of points) {
    if (p[feature] < min) min = p[feature]
    if (p[feature] > max) max = p[feature]
  }
  if (min === max) return { size: points.length, isLeaf: true }

  const split = min + rng() * (max - min)
  const left = []
  const right = []
  for (const p of points) (p[feature] <= split ? left : right).push(p)

  return {
    feature,
    split,
    left: buildIsolationTree(left, depth + 1, heightLimit, rng),
    right: buildIsolationTree(right, depth + 1, heightLimit, rng),
    size: points.length,
    isLeaf: false
  }
}

// 计算某点在树中的路径长度
function pathLength(point, tree, depth) {
  if (tree.isLeaf) {
    return depth + cFactor(tree.size)
  }
  if (point[tree.feature] <= tree.split) return pathLength(point, tree.left, depth + 1)
  return pathLength(point, tree.right, depth + 1)
}

// 主函数：返回 { trees, scores }，scores 越接近 1 越异常
export function isolationForest(points, opts = {}) {
  const numTrees = opts.numTrees || 100
  const sampleSize = Math.min(opts.sampleSize || 256, points.length)
  const heightLimit = Math.ceil(Math.log2(Math.max(2, sampleSize)))
  const rng = opts.rng || Math.random

  const trees = []
  for (let t = 0; t < numTrees; t++) {
    trees.push(buildIsolationTree(samplePoints(points, sampleSize, rng), 0, heightLimit, rng))
  }

  const c = cFactor(sampleSize)
  const scores = points.map((p) => {
    let total = 0
    for (const tree of trees) total += pathLength(p, tree, 0)
    const avg = total / trees.length
    return Math.pow(2, -avg / c)
  })

  return { trees, scores }
}

// 便捷：按分数阈值标记异常（默认 > 0.6 为异常）
export function flagAnomalies(scores, threshold = 0.6) {
  return scores.map((s) => s > threshold)
}
