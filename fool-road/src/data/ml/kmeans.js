// K-Means 聚类（纯 JS）——用于「玩家画像分群」。
// k-means++ 初始化避免陷入差的局部最优；欧氏距离度量。
// 输出：聚类中心 + 每个点的簇归属。

// 欧氏距离
export function euclidean(a, b) {
  let s = 0
  for (let i = 0; i < a.length; i++) {
    const d = a[i] - b[i]
    s += d * d
  }
  return Math.sqrt(s)
}

// 平方欧氏距离（聚类内不关心开根号，更快）
function squaredDist(a, b) {
  let s = 0
  for (let i = 0; i < a.length; i++) {
    const d = a[i] - b[i]
    s += d * d
  }
  return s
}

// k-means++ 初始化：首点随机，后续点按「到最近中心距离的平方」概率采样
function initCentroids(points, k, rng) {
  const centroids = [points[Math.floor(rng() * points.length)].slice()]
  while (centroids.length < k) {
    const dists = points.map((p) => {
      let min = Infinity
      for (const c of centroids) min = Math.min(min, squaredDist(p, c))
      return min
    })
    const total = dists.reduce((a, b) => a + b, 0)
    let r = rng() * total
    let idx = 0
    for (let i = 0; i < dists.length; i++) {
      r -= dists[i]
      if (r <= 0) {
        idx = i
        break
      }
    }
    centroids.push(points[idx].slice())
  }
  return centroids
}

// 主函数：返回 { centroids, assignments, iterations }
export function kmeans(points, k, opts = {}) {
  const maxIter = opts.maxIter || 100
  const tol = opts.tol || 1e-4
  const rng = opts.rng || Math.random

  let centroids = initCentroids(points, k, rng)
  let assignments = new Array(points.length).fill(0)
  let iterations = 0

  for (let iter = 0; iter < maxIter; iter++) {
    iterations = iter + 1

    // 分配
    let changed = false
    for (let i = 0; i < points.length; i++) {
      let best = 0
      let bestD = Infinity
      for (let c = 0; c < k; c++) {
        const d = squaredDist(points[i], centroids[c])
        if (d < bestD) {
          bestD = d
          best = c
        }
      }
      if (best !== assignments[i]) {
        assignments[i] = best
        changed = true
      }
    }

    // 更新中心
    const sums = Array.from({ length: k }, () => new Array(points[0].length).fill(0))
    const counts = new Array(k).fill(0)
    for (let i = 0; i < points.length; i++) {
      const c = assignments[i]
      counts[c]++
      for (let d = 0; d < points[i].length; d++) sums[c][d] += points[i][d]
    }
    let maxShift = 0
    for (let c = 0; c < k; c++) {
      if (counts[c] === 0) {
        // 空簇：随机重置到某点，避免退化
        centroids[c] = points[Math.floor(rng() * points.length)].slice()
        continue
      }
      const newC = sums[c].map((v) => v / counts[c])
      maxShift = Math.max(maxShift, euclidean(newC, centroids[c]))
      centroids[c] = newC
    }

    if (!changed && maxShift < tol) break
  }

  return { centroids, assignments, iterations }
}

// 惯性（簇内平方误差和，用于评估聚类质量）
export function inertia(points, centroids, assignments) {
  let s = 0
  for (let i = 0; i < points.length; i++) {
    s += squaredDist(points[i], centroids[assignments[i]])
  }
  return s
}
