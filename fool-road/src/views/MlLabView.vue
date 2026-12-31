<script setup>
import { ref, computed, onMounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { NeuralNetwork } from '../data/ml/neuralnet'
import { DATASETS } from '../data/ml/datasets'
import { accuracy, rocAuc } from '../data/ml/metrics'
import { DKT } from '../data/ml/dkt'
import { generateStudents, predictionSamples } from '../data/ml/knowledge'
import { QuestionRecommender } from '../data/ml/recommend'
import { buildQuestionCorpus } from '../data/ml/questionCorpus'

// 灵性神经网络实验室：手写多层感知机 + 反向传播，可视化决策边界与损失曲线。
// 主题契合「窥秘人」途径的「逼近」——一步一步逼近那条看不见的边界。

const router = useRouter()

const tab = ref('nn') // nn | dkt | rec

const datasetKey = ref('xor')
const hiddenText = ref('4')
const activationKey = ref('tanh')
const lr = ref(0.5)
const epochsPerStep = ref(200)

const boundaryRef = ref(null)
const lossRef = ref(null)

const net = ref(null)
const lossHistory = ref([])
const acc = ref(0)
const totalEpochs = ref(0)
const trained = ref(false)

const dataset = computed(() => DATASETS[datasetKey.value].make())
const hiddenSizes = computed(() =>
  hiddenText.value.split(',').map((s) => parseInt(s.trim(), 10)).filter((n) => Number.isFinite(n) && n > 0)
)

function initNet() {
  const sizes = [2, ...hiddenSizes.value, 2]
  net.value = new NeuralNetwork(sizes, { activation: activationKey.value, lr: lr.value })
  lossHistory.value = []
  totalEpochs.value = 0
  trained.value = false
  acc.value = 0
  drawBoundary()
  drawLoss()
}

function trainStep(epochs = epochsPerStep.value) {
  if (!net.value) initNet()
  const data = dataset.value
  net.value.lr = lr.value
  const history = net.value.train(data.X, data.Y, { epochs })
  lossHistory.value = lossHistory.value.concat(history)
  totalEpochs.value += epochs
  trained.value = true
  acc.value = accuracy(net.value.predictLabels(data.X), data.Y)
  drawBoundary()
  drawLoss()
}

function resetLab() {
  initNet()
}

function switchDataset() {
  initNet()
}

// ---- 知识追踪（DKT）----
const dktAuc = ref(null)
const dktTrained = ref(false)
const dktTraining = ref(false)
const dktSkills = ref([])
const dktSkillCount = 6

async function trainDKT() {
  dktTraining.value = true
  await new Promise((r) => setTimeout(r, 30)) // 让出事件循环，先渲染「训练中」状态
  const numSkills = dktSkillCount
  const { sequences } = generateStudents({ numSkills, seqLen: 20, numStudents: 160, seed: 7 })
  const trainSeqs = sequences.slice(0, 128)
  const testSeqs = sequences.slice(128)

  const model = new DKT(numSkills, 16)
  model.train(trainSeqs, { epochs: 30, lr: 0.1 })

  const samples = predictionSamples(testSeqs)
  const scores = samples.map((s) => model.predictCorrect(s.history, s.targetSkill))
  const labels = samples.map((s) => s.targetCorrect)
  dktAuc.value = rocAuc(scores, labels)

  // 每个技能的「掌握度」：连续答对该技能 3 次后的预测正确率
  dktSkills.value = Array.from({ length: numSkills }, (_, skill) => {
    const history = [0, 1, 2].map(() => ({ skill, correct: 1 }))
    return { skill, mastery: model.predictCorrect(history, skill) }
  })

  dktTrained.value = true
  dktTraining.value = false
}

// ---- 相似题推荐（TF-IDF + 余弦相似度）----
const recQuery = ref('')
const recResults = ref([])
let _recommender = null

function getRecommender() {
  if (!_recommender) {
    _recommender = new QuestionRecommender(buildQuestionCorpus())
  }
  return _recommender
}

function searchSimilar() {
  const q = recQuery.value.trim()
  if (!q) return
  recResults.value = getRecommender().recommendByText(q, 8)
}

function corpusSize() {
  return getRecommender().questions.length
}

// ---- 决策边界绘制 ----
function drawBoundary() {
  const cv = boundaryRef.value
  if (!cv) return
  const ctx = cv.getContext('2d')
  const size = cv.width
  const N = 60 // 网格分辨率
  const data = dataset.value

  // 边界范围：取数据范围并留白
  const xs = data.X.map((p) => p[0])
  const ys = data.X.map((p) => p[1])
  let minX = Math.min(...xs), maxX = Math.max(...xs)
  let minY = Math.min(...ys), maxY = Math.max(...ys)
  const pad = (maxX - minX) * 0.2 || 0.5
  minX -= pad; maxX += pad; minY -= pad; maxY += pad

  const toPixel = (x, y) => [
    ((x - minX) / (maxX - minX)) * size,
    ((maxY - y) / (maxY - minY)) * size
  ]

  // 若已训练，按预测类别着色平面
  if (net.value && trained.value) {
    const stepX = (maxX - minX) / N
    const stepY = (maxY - minY) / N
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N; j++) {
        const x = minX + (i + 0.5) * stepX
        const y = minY + (j + 0.5) * stepY
        const label = net.value.predict([x, y]).label
        ctx.fillStyle = label === 0 ? 'rgba(201,164,92,0.28)' : 'rgba(90,122,154,0.30)'
        const [px, py] = toPixel(x - stepX / 2, y - stepY / 2)
        ctx.fillRect(px, py, size / N, size / N)
      }
    }
  } else {
    ctx.clearRect(0, 0, size, size)
  }

  // 数据点
  for (let i = 0; i < data.X.length; i++) {
    const [px, py] = toPixel(data.X[i][0], data.X[i][1])
    ctx.beginPath()
    ctx.arc(px, py, 3.2, 0, Math.PI * 2)
    ctx.fillStyle = data.Y[i] === 0 ? '#c9a45c' : '#7a92ad'
    ctx.fill()
    ctx.strokeStyle = 'rgba(20,20,26,0.6)'
    ctx.lineWidth = 0.6
    ctx.stroke()
  }
}

// ---- 损失曲线绘制 ----
function drawLoss() {
  const cv = lossRef.value
  if (!cv) return
  const ctx = cv.getContext('2d')
  const w = cv.width
  const h = cv.height
  ctx.clearRect(0, 0, w, h)

  const hist = lossHistory.value
  if (hist.length < 2) return

  const min = Math.min(...hist)
  const max = Math.max(...hist)
  const range = max - min || 1
  const step = w / (hist.length - 1)

  ctx.beginPath()
  ctx.strokeStyle = '#c9a45c'
  ctx.lineWidth = 1.6
  hist.forEach((v, i) => {
    const x = i * step
    const y = h - 8 - ((v - min) / range) * (h - 24)
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  })
  ctx.stroke()
}

onMounted(async () => {
  await nextTick()
  initNet()
})

const back = () => router.push('/library')
</script>

<template>
  <div class="page ml">
    <div class="ml-head">
      <button class="btn btn-ghost" @click="back">← 返回藏书室</button>
      <div class="ml-title">
        <h2>灵性神经网络实验室</h2>
        <p>窥秘人 · 嘉德丽雅 · 逼近那条看不见的边界</p>
      </div>
    </div>

    <div class="ml-tabs">
      <button class="ml-tab" :class="{ on: tab === 'nn' }" @click="tab = 'nn'">神经网络</button>
      <button class="ml-tab" :class="{ on: tab === 'dkt' }" @click="tab = 'dkt'">知识追踪 · 命运预演</button>
      <button class="ml-tab" :class="{ on: tab === 'rec' }" @click="tab = 'rec'">相似题推荐</button>
      <button class="ml-tab ml-tab-link" @click="$router.push('/ml-classic')">经典算法 →</button>
    </div>

    <div class="ml-body" v-if="tab === 'nn'">
      <div class="ml-stage">
        <div class="ml-panel">
          <div class="ml-panel-title">决策边界</div>
          <canvas ref="boundaryRef" class="ml-canvas" width="460" height="460"></canvas>
        </div>
        <div class="ml-panel ml-loss">
          <div class="ml-panel-title">损失曲线（交叉熵）</div>
          <canvas ref="lossRef" class="ml-canvas loss" width="460" height="150"></canvas>
          <div class="ml-stats">
            <div class="stat"><b>{{ totalEpochs }}</b><i>已训练轮次</i></div>
            <div class="stat"><b>{{ (acc * 100).toFixed(1) }}%</b><i>训练准确率</i></div>
            <div class="stat"><b>{{ net ? net.layerSizes.join('·') : '—' }}</b><i>网络结构</i></div>
          </div>
        </div>
      </div>

      <aside class="ml-control">
        <div class="ml-sec">
          <div class="ml-label">教学数据集</div>
          <div class="ml-ds-grid">
            <button
              v-for="(ds, key) in DATASETS"
              :key="key"
              class="ml-ds"
              :class="{ on: datasetKey === key }"
              @click="datasetKey = key; switchDataset()"
            >{{ ds.name }}</button>
          </div>
        </div>

        <div class="ml-sec">
          <div class="ml-label">网络配置</div>
          <div class="ml-field">
            <span>隐藏层（逗号分隔）</span>
            <input v-model="hiddenText" class="ml-input" placeholder="4 或 8,8" />
          </div>
          <div class="ml-field">
            <span>激活函数</span>
            <select v-model="activationKey" class="ml-input" @change="initNet">
              <option value="tanh">tanh</option>
              <option value="relu">ReLU</option>
              <option value="sigmoid">sigmoid</option>
            </select>
          </div>
          <div class="ml-field">
            <span>学习率</span>
            <input v-model.number="lr" type="number" step="0.05" class="ml-input" />
          </div>
          <div class="ml-field">
            <span>每步训练轮次</span>
            <input v-model.number="epochsPerStep" type="number" step="100" class="ml-input" />
          </div>
        </div>

        <div class="ml-actions">
          <button class="btn btn-gold" @click="trainStep()">训练一步</button>
          <button class="btn btn-ghost" @click="trainStep(1000)">训练 1000 轮</button>
          <button class="btn btn-ghost" @click="resetLab">重置</button>
        </div>

        <div class="ml-note">
          <p>这是一个手写的多层感知机：前向传播与反向传播全部由代码实现，无任何框架。</p>
          <p>试试「异或」——单层感知机无法分离它，只有带隐藏层的网络才能逼近那条边界。梯度下降的每一步，都是一次「逼近」。</p>
        </div>
      </aside>
    </div>

    <div class="ml-body" v-else-if="tab === 'dkt'">
      <div class="ml-stage">
        <div class="ml-panel ml-dkt">
          <div class="ml-panel-title">知识追踪 · 命运预演</div>
          <p class="dkt-intro">
            深度知识追踪（DKT）用 LSTM 对学生答题序列建模，预测「下一题会不会答对」。
            先训练一个模型，看它能否从答题历史中学会「命运」的走向。
          </p>
          <button class="btn btn-gold" :disabled="dktTraining" @click="trainDKT">
            {{ dktTraining ? '训练中…' : '训练知识追踪模型' }}
          </button>

          <div v-if="dktTrained" class="dkt-result">
            <div class="dkt-auc">预测能力 AUC：<b>{{ (dktAuc * 100).toFixed(1) }}%</b></div>
            <div class="dkt-label">各技能掌握度（连续答对 3 次后的预测）</div>
            <div v-for="s in dktSkills" :key="s.skill" class="dkt-row">
              <span class="dkt-name">技能 {{ s.skill + 1 }}</span>
              <div class="dkt-bar"><i :style="{ width: (s.mastery * 100).toFixed(0) + '%' }"></i></div>
              <span class="dkt-pct">{{ (s.mastery * 100).toFixed(0) }}%</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="ml-body" v-else>
      <div class="ml-stage">
        <div class="ml-panel ml-rec">
          <div class="ml-panel-title">相似题推荐 · 相似封印物</div>
          <p class="dkt-intro">
            用 TF-IDF + 余弦相似度，从 {{ corpusSize() }} 道真实题目中找出与你的问题最相似的同类题。
            输入一个知识点或错题关键词，嘉德丽雅会为你召来「相似的封印物」。
          </p>
          <div class="rec-search">
            <input v-model="recQuery" class="ml-input rec-input" placeholder="例如：二叉树 遍历 复杂度"
              @keyup.enter="searchSimilar" />
            <button class="btn btn-gold" @click="searchSimilar">推荐</button>
          </div>

          <div v-if="recResults.length" class="rec-list">
            <div v-for="r in recResults" :key="r.id" class="rec-item">
              <div class="rec-head">
                <span class="rec-subject">{{ r.subject }}</span>
                <span class="rec-chapter">{{ r.chapterNo }} · {{ r.mode === 'learn' ? '学习' : r.mode === 'fun' ? '娱乐' : '题库' }}</span>
                <span class="rec-score">{{ (r.score * 100).toFixed(0) }}%</span>
              </div>
              <div class="rec-bar"><i :style="{ width: (r.score * 100).toFixed(0) + '%' }"></i></div>
              <p class="rec-text">{{ r.text }}</p>
            </div>
          </div>
          <div v-else-if="recQuery && !recResults.length" class="rec-empty">
            没有找到相似题，换个关键词试试。
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ml { height: 100%; overflow-y: auto; overflow-x: hidden; -webkit-overflow-scrolling: touch; }
.ml-head {
  display: flex; align-items: center; gap: 16px; padding: 20px 28px;
  border-bottom: 1px solid rgba(201, 164, 92, 0.15);
}
.ml-title h2 { margin: 0; font-family: var(--serif); color: var(--paper); font-size: 20px; }
.ml-title p { margin: 2px 0 0; color: var(--gold); font-size: 12px; opacity: 0.8; }

.ml-body { display: flex; gap: 24px; padding: 24px 28px; align-items: flex-start; }
.ml-stage { flex: 1; display: flex; flex-direction: column; gap: 20px; }

.ml-panel {
  background: rgba(20, 20, 26, 0.7); border: 1px solid rgba(201, 164, 92, 0.18);
  border-radius: 6px; padding: 16px;
}
.ml-panel-title { color: var(--gold); font-size: 12px; margin-bottom: 10px; letter-spacing: 1px; }
.ml-canvas { display: block; background: #121218; border-radius: 4px; width: 100%; height: auto; }
.ml-canvas.loss { width: 100%; height: 150px; }

.ml-stats { display: flex; gap: 24px; margin-top: 12px; }
.ml-stats .stat b { display: block; color: var(--paper); font-size: 18px; font-family: var(--serif); }
.ml-stats .stat i { font-style: normal; color: #8a8a94; font-size: 11px; }

.ml-control { width: 300px; display: flex; flex-direction: column; gap: 20px; }
.ml-sec { display: flex; flex-direction: column; gap: 10px; }
.ml-label { color: var(--gold); font-size: 12px; letter-spacing: 1px; }
.ml-ds-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.ml-ds {
  padding: 10px; background: rgba(20, 20, 26, 0.7); color: var(--paper);
  border: 1px solid rgba(201, 164, 92, 0.2); border-radius: 4px; cursor: pointer; font-size: 13px;
}
.ml-ds.on { border-color: var(--gold); color: var(--gold); }

.ml-field { display: flex; flex-direction: column; gap: 4px; }
.ml-field span { color: #8a8a94; font-size: 11px; }
.ml-input {
  background: #121218; color: var(--paper); border: 1px solid rgba(201, 164, 92, 0.25);
  border-radius: 4px; padding: 8px 10px; font-size: 13px;
}

.ml-actions { display: flex; flex-direction: column; gap: 8px; }
.ml-note { font-size: 12px; color: #8a8a94; line-height: 1.7; }
.ml-note p { margin: 0 0 8px; }

.btn-gold { background: var(--gold); color: #14141a; border: none; }

.ml-tabs { display: flex; gap: 8px; padding: 0 28px; margin-top: 16px; }
.ml-tab {
  padding: 8px 16px; background: transparent; color: #8a8a94;
  border: 1px solid rgba(201, 164, 92, 0.2); border-radius: 4px; cursor: pointer; font-size: 13px;
}
.ml-tab.on { color: var(--gold); border-color: var(--gold); }

.ml-dkt { max-width: 620px; }
.dkt-intro { color: #8a8a94; font-size: 13px; line-height: 1.8; margin: 0 0 16px; }
.dkt-result { margin-top: 20px; }
.dkt-auc { color: var(--paper); font-size: 15px; margin-bottom: 16px; }
.dkt-auc b { color: var(--gold); font-size: 20px; }
.dkt-label { color: #8a8a94; font-size: 11px; margin-bottom: 10px; }
.dkt-row { display: flex; align-items: center; gap: 12px; margin-bottom: 8px; }
.dkt-name { color: var(--paper); font-size: 13px; width: 64px; flex-shrink: 0; }
.dkt-bar { flex: 1; height: 10px; background: rgba(201, 164, 92, 0.12); border-radius: 5px; overflow: hidden; }
.dkt-bar i { display: block; height: 100%; background: var(--spirit); border-radius: 5px; }
.dkt-pct { color: var(--spirit); font-size: 12px; width: 40px; text-align: right; }

.ml-rec { max-width: 640px; }
.rec-search { display: flex; gap: 10px; margin-bottom: 16px; }
.rec-input { flex: 1; }
.rec-list { display: flex; flex-direction: column; gap: 14px; }
.rec-item { border-bottom: 1px solid rgba(201, 164, 92, 0.12); padding-bottom: 12px; }
.rec-head { display: flex; align-items: center; gap: 10px; margin-bottom: 6px; }
.rec-subject { color: var(--gold); font-size: 12px; }
.rec-chapter { color: #8a8a94; font-size: 11px; }
.rec-score { margin-left: auto; color: var(--spirit); font-size: 13px; font-weight: bold; }
.rec-bar { height: 6px; background: rgba(201, 164, 92, 0.12); border-radius: 3px; overflow: hidden; margin-bottom: 8px; }
.rec-bar i { display: block; height: 100%; background: var(--spirit); border-radius: 3px; }
.rec-text { margin: 0; color: var(--paper); font-size: 13px; line-height: 1.7; }
.rec-empty { color: #8a8a94; font-size: 13px; }
</style>
