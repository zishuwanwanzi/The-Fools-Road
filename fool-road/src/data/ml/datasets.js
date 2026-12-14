// 教学数据集生成器（纯 JS）——用于「神经网络实验室」演示经典模式分类问题。
// 每个函数返回 { X, Y }：X 为输入特征数组，Y 为类别下标数组。

// 异或（XOR）：线性不可分，是验证「需要非线性隐藏层」的经典问题
export function xor() {
  return {
    X: [[0, 0], [0, 1], [1, 0], [1, 1]],
    Y: [0, 1, 1, 0]
  }
}

// 二分类螺旋：两类数据呈螺旋状缠绕，验证深层网络拟合复杂边界的能力
export function spiral(samplesPerClass = 100, turns = 2, noise = 0.1) {
  const X = []
  const Y = []
  const classes = 2
  for (let c = 0; c < classes; c++) {
    for (let i = 0; i < samplesPerClass; i++) {
      const r = i / samplesPerClass
      const t = c * Math.PI + r * turns * 2 * Math.PI
      const x = (r * Math.cos(t) + (Math.random() - 0.5) * noise)
      const y = (r * Math.sin(t) + (Math.random() - 0.5) * noise)
      X.push([x, y])
      Y.push(c)
    }
  }
  return { X, Y }
}

// 同心圆：内圆一类、外环一类
export function circles(samplesPerClass = 100, noise = 0.1) {
  const X = []
  const Y = []
  const gen = (radius, label, n) => {
    for (let i = 0; i < n; i++) {
      const angle = Math.random() * 2 * Math.PI
      const r = radius + (Math.random() - 0.5) * noise * 2
      X.push([r * Math.cos(angle), r * Math.sin(angle)])
      Y.push(label)
    }
  }
  gen(0.3, 0, samplesPerClass)
  gen(0.7, 1, samplesPerClass)
  return { X, Y }
}

// 二类高斯簇：两类数据各服从一个高斯分布，线性可分
export function gaussian2d(samplesPerClass = 100, centers = [[-1, -1], [1, 1]], sigma = 0.5) {
  const X = []
  const Y = []
  const gauss = () => (Math.random() + Math.random() + Math.random() + Math.random() - 2) * sigma * 2
  centers.forEach((c, label) => {
    for (let i = 0; i < samplesPerClass; i++) {
      X.push([c[0] + gauss(), c[1] + gauss()])
      Y.push(label)
    }
  })
  return { X, Y }
}

// 数据集注册表（供实验室下拉选择）
export const DATASETS = {
  xor: { name: '异或（XOR）', make: xor },
  spiral: { name: '双螺旋', make: () => spiral(120, 2, 0.1) },
  circles: { name: '同心圆', make: () => circles(120, 0.1) },
  gaussian: { name: '高斯双簇', make: () => gaussian2d(120) }
}
