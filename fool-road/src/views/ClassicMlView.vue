<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { NaiveBayes } from '../data/ml/naiveBayes'
import { kmeans } from '../data/ml/kmeans'
import { QLearningAgent, makeGridWorld, trainQLearning } from '../data/ml/qlearning'
import { isolationForest } from '../data/ml/isolationForest'
import { buildQuestionCorpus } from '../data/ml/questionCorpus'
import { mulberry32 } from '../data/ml/knowledge'

// 经典机器学习实验室：朴素贝叶斯 / K-Means / Q-learning / 孤立森林，均纯 JS 手写。

const router = useRouter()
const tab = ref('nb') // nb | km | ql | if

// ---- 朴素贝叶斯 · 题目标签分类 ----
const nbReady = ref(false)
const nbText = ref('')
const nbResult = ref(null)
let _nb = null

function trainNB() {
  if (_nb) return
  const corpus = buildQuestionCorpus()
  const nb = new NaiveBayes()
  nb.train(corpus.map((q) => q.text), corpus.map((q) => q.subject))
  _nb = nb
  nbReady.value = true
}

function classify() {
  const q = nbText.value.trim()
  if (!q || !_nb) return
  const probs = _nb.predictProbs(q)
  const sorted = Object.entries(probs).sort((a, b) => b[1] - a[1])
  nbResult.value = { top: sorted[0][0], probs: sorted.slice(0, 4) }
}

// ---- K-Means · 玩家分群 ----
const kmCanvas = ref(null)
const kmDone = ref(false)
const kmInfo = ref('')

function runKMeans() {
  const rng = mulberry32(7)
  const centers = [[0.5, 0.5], [0.5, -0.5], [-0.5, 0.5]]
  const points = []
  for (const c of centers) for (let i = 0; i < 50; i++) points.push([c[0] + (rng() - 0.5) * 0.6, c[1] + (rng() - 0.5) * 0.6])
  const res = kmeans(points, 3, { rng })
  kmInfo.value = `把 150 名「玩家」聚成 3 类，收敛于 ${res.iterations} 轮`
  kmDone.value = true
  drawScatter(kmCanvas.value, points, res.assignments, null, 3)
}

// ---- Q-learning · 学习路径规划 ----
const qlCanvas = ref(null)
const qlInfo = ref('')

function runQL() {
  const obstacles = [[1, 1], [2, 1], [1, 2]]
  const env = makeGridWorld({ size: 5, goal: [4, 4], obstacles })
  const agent = new QLearningAgent(4, { alpha: 0.2, gamma: 0.9, epsilon: 0.1 })
  trainQLearning(agent, env, 800)

  const path = []
  let state = env.reset()
  path.push(state)
  for (let s = 0; s < 60; s++) {
    const a = agent.bestAction(state)
    const { nextState, done } = env.step(state, a)
    state = nextState
    path.push(state)
    if (done) break
  }
  qlInfo.value = `智能体学到的复习路径：${path.length - 1} 步抵达目标`
  drawGrid(qlCanvas.value, env, path, obstacles)
}

// ---- 孤立森林 · 刷分检测 ----
const ifCanvas = ref(null)
const ifInfo = ref('')

function runIF() {
  const rng = mulberry32(11)
  const normal = []
  for (let i = 0; i < 120; i++) normal.push([(rng() - 0.5) * 2, (rng() - 0.5) * 2])
  const anomalies = [[4, 4], [-4, -4], [5, -4], [-5, 4]]
  const points = [...normal, ...anomalies]
  const { scores } = isolationForest(points, { numTrees: 100, sampleSize: 64, rng })
  const flagged = scores.map((s) => s > 0.6)
  const hit = flagged.slice(normal.length).filter(Boolean).length
  const falsePos = flagged.slice(0, normal.length).filter(Boolean).length
  ifInfo.value = `命中 ${hit}/${anomalies.length} 个异常，误报 ${falsePos} 个正常点`
  drawScatter(ifCanvas.value, points, null, flagged, 2)
}

// ---- 通用绘图 ----
function drawScatter(canvas, points, assignments, flags, numClusters) {
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  const w = canvas.width
  const h = canvas.height
  ctx.clearRect(0, 0, w, h)
  const colors = ['#c9a45c', '#5a7a9a', '#9a5a7a']
  const range = 6
  const toPx = (x, y) => [((x + range) / (2 * range)) * w, ((range - y) / (2 * range)) * h]

  for (let i = 0; i < points.length; i++) {
    const [px, py] = toPx(points[i][0], points[i][1])
    ctx.beginPath()
    ctx.arc(px, py, 4, 0, Math.PI * 2)
    if (flags) {
      ctx.fillStyle = flags[i] ? '#c0392b' : '#3a4a5a'
    } else {
      ctx.fillStyle = colors[assignments[i] % numClusters]
    }
    ctx.fill()
  }
}

function drawGrid(canvas, env, path, obstacles = []) {
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  const w = canvas.width
  const h = canvas.height
  const n = env.size
  const cell = w / n
  ctx.clearRect(0, 0, w, h)

  // 网格线
  ctx.strokeStyle = 'rgba(201,164,92,0.15)'
  for (let i = 0; i <= n; i++) {
    ctx.beginPath(); ctx.moveTo(i * cell, 0); ctx.lineTo(i * cell, h); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(0, i * cell); ctx.lineTo(w, i * cell); ctx.stroke()
  }

  // 障碍（蓝色深块）
  ctx.fillStyle = 'rgba(90,122,154,0.4)'
  for (const [r, c] of obstacles) ctx.fillRect(c * cell + 2, r * cell + 2, cell - 4, cell - 4)

  // 起点（左上）
  ctx.fillStyle = '#5a7a9a'
  ctx.fillRect(2, 2, cell - 4, cell - 4)

  // 目标（金色）
  const [gr, gc] = env.goal
  ctx.fillStyle = '#c9a45c'
  ctx.fillRect(gc * cell + 4, gr * cell + 4, cell - 8, cell - 8)

  // 路径
  ctx.strokeStyle = '#c9a45c'
  ctx.lineWidth = 3
  ctx.beginPath()
  path.forEach(([r, c], i) => {
    const x = c * cell + cell / 2
    const y = r * cell + cell / 2
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  })
  ctx.stroke()
}

const back = () => router.push('/ml-lab')
</script>

<template>
  <div class="page cm">
    <div class="cm-head">
      <button class="btn btn-ghost" @click="back">← 返回神经网络实验室</button>
      <div class="cm-title">
        <h2>经典机器学习实验室</h2>
        <p>贝叶斯 · 聚类 · 强化 · 异常检测，皆为手写</p>
      </div>
    </div>

    <div class="cm-tabs">
      <button class="cm-tab" :class="{ on: tab === 'nb' }" @click="tab = 'nb'">朴素贝叶斯 · 题目标签</button>
      <button class="cm-tab" :class="{ on: tab === 'km' }" @click="tab = 'km'">K-Means · 玩家分群</button>
      <button class="cm-tab" :class="{ on: tab === 'ql' }" @click="tab = 'ql'">Q-learning · 学习路径</button>
      <button class="cm-tab" :class="{ on: tab === 'if' }" @click="tab = 'if'">孤立森林 · 刷分检测</button>
    </div>

    <div class="cm-body">
      <!-- 朴素贝叶斯 -->
      <div v-if="tab === 'nb'" class="cm-panel">
        <div class="cm-panel-title">朴素贝叶斯 · 题目标签自动分类</div>
        <p class="cm-intro">
          在八章 {{ nbReady ? '真实' : '' }}题目上训练一个朴素贝叶斯分类器（词袋 + 拉普拉斯平滑），
          输入一段题干，预测它属于哪个学科。
        </p>
        <div class="cm-search">
          <input v-model="nbText" class="cm-input" placeholder="例如：进程之间如何通信与同步"
            @keyup.enter="classify" />
          <button class="btn btn-gold" @click="trainNB(); classify()">分类</button>
        </div>
        <div v-if="nbResult" class="cm-nb-result">
          <div class="cm-nb-top">预测学科：<b>{{ nbResult.top }}</b></div>
          <div v-for="[label, p] in nbResult.probs" :key="label" class="cm-nb-row">
            <span class="cm-nb-label">{{ label }}</span>
            <div class="cm-nb-bar"><i :style="{ width: (p * 100).toFixed(0) + '%' }"></i></div>
            <span class="cm-nb-pct">{{ (p * 100).toFixed(0) }}%</span>
          </div>
        </div>
      </div>

      <!-- K-Means -->
      <div v-else-if="tab === 'km'" class="cm-panel">
        <div class="cm-panel-title">K-Means · 玩家画像分群</div>
        <p class="cm-intro">把 150 名「玩家」按两个特征（正确率、答题速度）聚成 3 类，同色为一类。</p>
        <button class="btn btn-gold" @click="runKMeans">生成数据并聚类</button>
        <div v-if="kmDone" class="cm-info">{{ kmInfo }}</div>
        <canvas ref="kmCanvas" class="cm-canvas" width="460" height="320"></canvas>
      </div>

      <!-- Q-learning -->
      <div v-else-if="tab === 'ql'" class="cm-panel">
        <div class="cm-panel-title">Q-learning · 学习路径规划</div>
        <p class="cm-intro">智能体在知识地图（5×5 网格）上学习穿越障碍、抵达「晋升」目标的最短路径。</p>
        <button class="btn btn-gold" @click="runQL">训练并规划路径</button>
        <div v-if="qlInfo" class="cm-info">{{ qlInfo }}</div>
        <canvas ref="qlCanvas" class="cm-canvas" width="460" height="460"></canvas>
      </div>

      <!-- 孤立森林 -->
      <div v-else class="cm-panel">
        <div class="cm-panel-title">孤立森林 · 刷分/异常行为检测</div>
        <p class="cm-intro">正常玩家的答题行为聚集在中心，异常者（秒答、模式异常）远离群体，用孤立森林揪出来（红色）。</p>
        <button class="btn btn-gold" @click="runIF">生成数据并检测</button>
        <div v-if="ifInfo" class="cm-info">{{ ifInfo }}</div>
        <canvas ref="ifCanvas" class="cm-canvas" width="460" height="320"></canvas>
      </div>
    </div>
  </div>
</template>

<style scoped>
.cm { height: 100%; overflow-y: auto; overflow-x: hidden; -webkit-overflow-scrolling: touch; }
.cm-head { display: flex; align-items: center; gap: 16px; padding: 20px 28px; border-bottom: 1px solid rgba(201,164,92,0.15); }
.cm-title h2 { margin: 0; font-family: var(--serif); color: var(--paper); font-size: 20px; }
.cm-title p { margin: 2px 0 0; color: var(--gold); font-size: 12px; opacity: 0.8; }

.cm-tabs { display: flex; gap: 8px; padding: 16px 28px 0; flex-wrap: wrap; }
.cm-tab {
  padding: 8px 14px; background: transparent; color: #8a8a94;
  border: 1px solid rgba(201,164,92,0.2); border-radius: 4px; cursor: pointer; font-size: 13px;
}
.cm-tab.on { color: var(--gold); border-color: var(--gold); }

.cm-body { padding: 24px 28px; }
.cm-panel { background: rgba(20,20,26,0.7); border: 1px solid rgba(201,164,92,0.18); border-radius: 6px; padding: 20px; max-width: 700px; }
.cm-panel-title { color: var(--gold); font-size: 13px; letter-spacing: 1px; margin-bottom: 10px; }
.cm-intro { color: #8a8a94; font-size: 13px; line-height: 1.8; margin: 0 0 16px; }
.cm-search { display: flex; gap: 10px; margin-bottom: 16px; }
.cm-input { flex: 1; background: #121218; color: var(--paper); border: 1px solid rgba(201,164,92,0.25); border-radius: 4px; padding: 10px; font-size: 13px; }
.cm-canvas { display: block; background: #121218; border-radius: 4px; margin-top: 16px; width: 100%; height: auto; }
.cm-info { color: var(--spirit); font-size: 13px; margin-top: 12px; }

.cm-nb-result { margin-top: 16px; }
.cm-nb-top { color: var(--paper); font-size: 15px; margin-bottom: 12px; }
.cm-nb-top b { color: var(--gold); font-size: 18px; }
.cm-nb-row { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; }
.cm-nb-label { color: var(--paper); font-size: 13px; width: 80px; }
.cm-nb-bar { flex: 1; height: 10px; background: rgba(201,164,92,0.12); border-radius: 5px; overflow: hidden; }
.cm-nb-bar i { display: block; height: 100%; background: var(--spirit); border-radius: 5px; }
.cm-nb-pct { color: var(--spirit); font-size: 12px; width: 40px; text-align: right; }

.btn-gold { background: var(--gold); color: #14141a; border: none; }
</style>
