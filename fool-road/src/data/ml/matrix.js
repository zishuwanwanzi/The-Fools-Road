// 矩阵运算库（纯 JS，零依赖）——「灵性神经网络实验室」的地基。
// 约定：矩阵用二维数组 number[][] 表示，向量为单列矩阵 [n][1]。
// 这是后续所有机器学习模块（神经网络/聚类/回归/推荐）共用的底层工具。

// 生成 r 行 c 列全零矩阵
export function zeros(rows, cols) {
  return Array.from({ length: rows }, () => new Array(cols).fill(0))
}

// 生成 r 行 c 列随机矩阵，值域 [-scale, scale]
export function randomMatrix(rows, cols, scale = 0.5) {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => (Math.random() * 2 - 1) * scale)
  )
}

// 矩阵乘法 a @ b（要求 a.cols === b.rows）
export function dot(a, b) {
  const [ar, ac] = shape(a)
  const [, bc] = shape(b)
  const out = zeros(ar, bc)
  for (let i = 0; i < ar; i++) {
    for (let k = 0; k < ac; k++) {
      const aik = a[i][k]
      if (aik === 0) continue
      const brow = b[k]
      for (let j = 0; j < bc; j++) out[i][j] += aik * brow[j]
    }
  }
  return out
}

// 转置
export function transpose(m) {
  const [r, c] = shape(m)
  const out = zeros(c, r)
  for (let i = 0; i < r; i++) for (let j = 0; j < c; j++) out[j][i] = m[i][j]
  return out
}

// 逐元素加法
export function add(a, b) {
  const [r, c] = shape(a)
  const out = zeros(r, c)
  for (let i = 0; i < r; i++) for (let j = 0; j < c; j++) out[i][j] = a[i][j] + b[i][j]
  return out
}

// 逐元素减法
export function sub(a, b) {
  const [r, c] = shape(a)
  const out = zeros(r, c)
  for (let i = 0; i < r; i++) for (let j = 0; j < c; j++) out[i][j] = a[i][j] - b[i][j]
  return out
}

// 逐元素相乘（哈达玛积）
export function mul(a, b) {
  const [r, c] = shape(a)
  const out = zeros(r, c)
  for (let i = 0; i < r; i++) for (let j = 0; j < c; j++) out[i][j] = a[i][j] * b[i][j]
  return out
}

// 数乘
export function scale(m, s) {
  const [r, c] = shape(m)
  const out = zeros(r, c)
  for (let i = 0; i < r; i++) for (let j = 0; j < c; j++) out[i][j] = m[i][j] * s
  return out
}

// 对矩阵逐元素应用函数 fn
export function map(m, fn) {
  const [r, c] = shape(m)
  const out = zeros(r, c)
  for (let i = 0; i < r; i++) for (let j = 0; j < c; j++) out[i][j] = fn(m[i][j])
  return out
}

// 形状
export function shape(m) {
  return [m.length, m[0] ? m[0].length : 0]
}

// 一维数组转列向量 [n][1]
export function col(arr) {
  return arr.map((v) => [v])
}

// 列向量转一维数组
export function flatten(m) {
  return m.map((row) => row[0])
}

// 取数组最大值的下标
export function argmax(arr) {
  let best = 0
  for (let i = 1; i < arr.length; i++) if (arr[i] > arr[best]) best = i
  return best
}

// 求和（用于损失累加等）
export function sum(m) {
  let s = 0
  for (const row of m) for (const v of row) s += v
  return s
}

// 深拷贝矩阵
export function clone(m) {
  return m.map((row) => row.slice())
}

// 按行切片（from 到 to，含 from 不含 to）
export function sliceRows(m, from, to) {
  return m.slice(from, to === undefined ? m.length : to)
}

// 垂直拼接两个矩阵（行方向连接，用于拼接 LSTM 的四个门）
export function vconcat(a, b) {
  return a.concat(b)
}
