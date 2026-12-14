import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { NaiveBayes } from '../src/data/ml/naiveBayes.js'
import { kmeans, inertia, euclidean } from '../src/data/ml/kmeans.js'
import { QLearningAgent, makeGridWorld, trainQLearning, evaluateGreedy } from '../src/data/ml/qlearning.js'
import { isolationForest, flagAnomalies } from '../src/data/ml/isolationForest.js'
import { mulberry32 } from '../src/data/ml/knowledge.js'
import { accuracy } from '../src/data/ml/metrics.js'

describe('朴素贝叶斯（题目标签分类）', () => {
  const SUBJECTS = {
    数据结构: ['二叉树', '遍历', '栈', '队列', '链表', '哈希表', '图', '堆', '排序', '节点'],
    操作系统: ['进程', '线程', '调度', '死锁', '内存', '页表', '信号量', '中断', '缓存', '文件系统'],
    算法: ['复杂度', '递归', '动态规划', '贪心', '回溯', '分治', '快排', '归并', '搜索', '剪枝']
  }

  function genDocs(rng, nPerClass) {
    const docs = []
    const labels = []
    for (const [label, terms] of Object.entries(SUBJECTS)) {
      for (let i = 0; i < nPerClass; i++) {
        const n = 3 + Math.floor(rng() * 4)
        const chosen = []
        for (let j = 0; j < n; j++) chosen.push(terms[Math.floor(rng() * terms.length)])
        docs.push(chosen.join(' '))
        labels.push(label)
      }
    }
    return { docs, labels }
  }

  test('能按学科关键词正确分类新文本', () => {
    const rng = mulberry32(2024)
    const train = genDocs(rng, 60)
    const test = genDocs(rng, 20)

    const nb = new NaiveBayes()
    nb.train(train.docs, train.labels)

    const preds = test.docs.map((d) => nb.predict(d))
    const acc = accuracy(preds, test.labels)
    assert.ok(acc > 0.85, `朴素贝叶斯分类准确率过低：${acc}`)
  })

  test('predictProbs 返回归一化概率', () => {
    const rng = mulberry32(1)
    const train = genDocs(rng, 30)
    const nb = new NaiveBayes()
    nb.train(train.docs, train.labels)
    const probs = nb.predictProbs('二叉树 遍历 栈 队列')
    const sum = Object.values(probs).reduce((a, b) => a + b, 0)
    assert.ok(Math.abs(sum - 1) < 1e-6)
    assert.equal(Object.keys(probs).sort()[0], '操作系统')
  })
})

describe('K-Means（玩家分群）', () => {
  function makeBlobs(centers, nPer, spread, rng) {
    const pts = []
    for (const c of centers) {
      for (let i = 0; i < nPer; i++) {
        pts.push(c.map((v) => v + (rng() - 0.5) * spread))
      }
    }
    return pts
  }

  test('能正确聚类三个分离的簇', () => {
    const rng = mulberry32(7)
    const trueCenters = [[0, 0], [10, 0], [0, 10]]
    const points = makeBlobs(trueCenters, 50, 1.5, rng)

    const { centroids, assignments } = kmeans(points, 3, { rng })

    // 找到的中心应接近三个真实中心
    const sortedTrue = trueCenters.map((c) => [...c].sort((a, b) => a - b)).sort()
    const sortedFound = centroids.map((c) => [...c].sort((a, b) => a - b)).sort()
    for (let i = 0; i < 3; i++) {
      assert.ok(euclidean(sortedTrue[i], sortedFound[i]) < 2, '聚类中心偏离真实中心')
    }
    // 每个簇非空
    assert.equal(new Set(assignments).size, 3)
  })

  test('惯性随聚类收敛为有限值', () => {
    const rng = mulberry32(9)
    const points = makeBlobs([[0, 0], [5, 5]], 40, 2, rng)
    const { centroids, assignments } = kmeans(points, 2, { rng })
    assert.ok(Number.isFinite(inertia(points, centroids, assignments)))
    assert.ok(inertia(points, centroids, assignments) > 0)
  })
})

describe('Q-learning（学习路径规划）', () => {
  test('能学会从起点寻路到目标', () => {
    const env = makeGridWorld({ size: 4, goal: [3, 3] })
    const agent = new QLearningAgent(4, { alpha: 0.2, gamma: 0.9, epsilon: 0.1 })
    const rewards = trainQLearning(agent, env, 500)
    // 后期回报应显著高于前期
    const early = rewards.slice(0, 50).reduce((a, b) => a + b, 0) / 50
    const late = rewards.slice(-50).reduce((a, b) => a + b, 0) / 50
    assert.ok(late > early, '训练后期回报应高于前期')

    const steps = evaluateGreedy(agent, env, 50)
    assert.ok(steps > 0 && steps <= 10, `最优路径步数应 ≤10（理论 6），实际 ${steps}`)
  })

  test('有障碍时仍能找到可行路径', () => {
    const env = makeGridWorld({ size: 4, goal: [3, 3], obstacles: [[1, 1], [2, 1], [1, 2]] })
    const agent = new QLearningAgent(4, { alpha: 0.2, gamma: 0.9, epsilon: 0.1 })
    trainQLearning(agent, env, 600)
    const steps = evaluateGreedy(agent, env, 50)
    assert.ok(steps > 0, '应能绕过障碍到达目标')
  })
})

describe('孤立森林（刷分/异常检测）', () => {
  test('远距离异常点分数显著高于正常点', () => {
    const rng = mulberry32(11)
    const normal = []
    for (let i = 0; i < 120; i++) normal.push([(rng() - 0.5) * 2, (rng() - 0.5) * 2])
    const anomalies = [[20, 20], [-15, -18], [25, -25], [0, 30], [-30, 0]]

    const points = [...normal, ...anomalies]
    const { scores } = isolationForest(points, { numTrees: 100, sampleSize: 64, rng })

    const avgNormal = scores.slice(0, normal.length).reduce((a, b) => a + b, 0) / normal.length
    const avgAnomaly = scores.slice(normal.length).reduce((a, b) => a + b, 0) / anomalies.length

    assert.ok(avgAnomaly > avgNormal, `异常点分数应更高（异常 ${avgAnomaly.toFixed(3)} vs 正常 ${avgNormal.toFixed(3)}）`)
    assert.ok(avgAnomaly > 0.7, `异常点分数应接近 1：${avgAnomaly.toFixed(3)}`)
  })

  test('flagAnomalies 按阈值标记', () => {
    assert.deepEqual(flagAnomalies([0.9, 0.3, 0.8, 0.4], 0.6), [true, false, true, false])
  })
})
