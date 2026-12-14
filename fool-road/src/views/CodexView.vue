<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useGame } from '../store/game'
import { api, hasUserToken } from '../api'
import {
  INSIGHTS,
  buildGraph,
  nodeState,
  wrongInfoOf,
  graphSummary,
  rootProgress,
  insightRevealed,
  lockHintOf,
  NODE_STATE,
  STATE_LABEL
} from '../data/library'
import '../styles/library.css'

const router = useRouter()
const game = useGame()

const graph = buildGraph()
const { cx, cy, roots, nodes, links } = graph

const summary = computed(() => graphSummary(game))
const progress = computed(() => rootProgress(game))

const selectedId = ref(null)
const hoverId = ref(null)

const stateOf = (node) => nodeState(node, game)
const isLocked = (node) => stateOf(node) === NODE_STATE.LOCKED

const selectedNode = computed(() => nodes.find((n) => n.id === selectedId.value) || null)
const selectedRoot = computed(() => {
  if (!selectedId.value || !selectedId.value.startsWith('root:')) return null
  return roots.find((r) => r.key === selectedId.value.slice(5)) || null
})

const insights = computed(() => INSIGHTS.map((it) => ({ ...it, revealed: insightRevealed(it, game) })))

function insightPath(it) {
  const a = roots.find((r) => r.key === it.a)
  const b = roots.find((r) => r.key === it.b)
  if (!a || !b) return ''
  const mx = cx + ((a.x + b.x) / 2 - cx) * 0.5
  const my = cy + ((a.y + b.y) / 2 - cy) * 0.5
  return `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`
}

function insightFocus(it) {
  if (!selectedRoot.value) return false
  return selectedRoot.value.key === it.a || selectedRoot.value.key === it.b
}

// 支脉链是否已接通（两端都已点亮）
function linkOn(l) {
  const lit = (end) => (end.key ? progress.value[end.key]?.lit > 0 : !isLocked(end))
  return lit(l.from) && lit(l.to)
}

function linkFocus(l) {
  const id = hoverId.value || selectedId.value
  if (!id) return false
  const key = id.startsWith('root:') ? id.slice(5) : null
  return l.from.id === id || l.to.id === id || (key && (l.from.key === key || l.to.key === key))
}

function dotR(n) {
  if (selectedId.value === n.id || hoverId.value === n.id) return 8
  return isLocked(n) ? 4.5 : 6
}

function labelPos(n) {
  const dx = Math.cos(n.angle)
  const dy = Math.sin(n.angle)
  return { x: n.x + dx * 13, y: n.y + dy * 13 + 3.5, anchor: dx >= 0 ? 'start' : 'end' }
}

function showLabel(n) {
  return selectedId.value === n.id || hoverId.value === n.id
}

const adjacent = computed(() => {
  if (!selectedNode.value) return []
  const list = nodes.filter((n) => n.rootKey === selectedNode.value.rootKey).sort((a, b) => a.r - b.r)
  const i = list.findIndex((n) => n.id === selectedNode.value.id)
  return [list[i - 1], list[i + 1]].filter(Boolean)
})

const rootAgents = computed(() => {
  if (!selectedRoot.value) return []
  return nodes.filter((n) => n.rootKey === selectedRoot.value.key).sort((a, b) => a.r - b.r)
})

const rootInsights = computed(() => {
  if (!selectedRoot.value) return []
  return insights.value.filter((i) => i.a === selectedRoot.value.key || i.b === selectedRoot.value.key)
})

const selectRoot = (r) => (selectedId.value = `root:${r.key}`)
const selectNode = (n) => (selectedId.value = n.id)
const flawedOf = (n) => wrongInfoOf(n, game)

// 建议修行路径：登录后向塞西莉亚求问「先学什么再学什么」，玩家只看到补强清单
const myPath = ref([])
const pathLoaded = ref(false)

// 引导语：取首尾两项，串成一句愚者之谕
const pathLead = computed(() => {
  if (!myPath.value.length) return ''
  const first = myPath.value[0].name
  const last = myPath.value[myPath.value.length - 1].name
  return first === last ? `先补强「${first}」` : `先补强「${first}」，再攻克「${last}」`
})

// 掌握度进度条与百分比文案（后端对无记录的学科默认 0.5 起步）
const masteryWidth = (m) => `${Math.round((Number(m) || 0.5) * 100)}%`
const masteryLabel = (m) => `${Math.round((Number(m) || 0.5) * 100)}%`

onMounted(async () => {
  if (!hasUserToken()) return
  try {
    const res = await api.learningPath.mine()
    myPath.value = (res && res.data && res.data.path) || []
    pathLoaded.value = true
  } catch {
    // 拉取失败（如后端未启动）时静默处理，不打扰图谱浏览
  }
})

const back = () => router.push('/library')
const goSeal = () => router.push('/seal-room')
</script>

<template>
  <div class="page lb">
    <div class="fog-bg"></div>

    <header class="lb-head">
      <button class="btn btn-ghost lb-back" @click="back">← 返回藏书室</button>
      <div class="lb-title">
        <h2>亵渎石板</h2>
        <p>女祭司 · 塞西莉亚 · 知识之联系</p>
      </div>
    </header>

    <div class="lb-body">
      <div class="codex-bar">
        <div class="cb-item"><b>{{ summary.mastered }}</b><i>/ {{ summary.total }}</i><em>已掌握</em></div>
        <div class="cb-item"><b class="cb-warn">{{ summary.flawed }}</b><em>封印中</em></div>
        <div class="cb-item"><b class="cb-dim">{{ summary.locked }}</b><em>待点亮</em></div>
        <div class="cb-tip">点选支脉或星辰，塞西莉亚会读出它与其他知识的联系。</div>
      </div>

      <div class="codex-main">
        <div class="graph-wrap">
          <svg class="graph" viewBox="0 0 760 760" role="img" aria-label="亵渎石板知识图谱">
            <defs>
              <radialGradient id="coreGrad" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stop-color="#f0d9a0" stop-opacity="0.85" />
                <stop offset="55%" stop-color="#c9a45c" stop-opacity="0.3" />
                <stop offset="100%" stop-color="#c9a45c" stop-opacity="0" />
              </radialGradient>
            </defs>

            <circle :cx="cx" :cy="cy" r="108" class="ring" />
            <circle :cx="cx" :cy="cy" r="226" class="ring faint" />
            <circle :cx="cx" :cy="cy" r="340" class="ring faint" />

            <path
              v-for="(it, i) in insights"
              :key="`ins-${i}`"
              :d="insightPath(it)"
              class="insight"
              :class="{ on: it.revealed, focus: insightFocus(it) }"
            />

            <line
              v-for="(l, i) in links"
              :key="`lk-${i}`"
              :x1="l.from.x"
              :y1="l.from.y"
              :x2="l.to.x"
              :y2="l.to.y"
              class="link"
              :class="{ on: linkOn(l), focus: linkFocus(l) }"
            />

            <circle :cx="cx" :cy="cy" r="70" fill="url(#coreGrad)" />
            <circle :cx="cx" :cy="cy" r="40" class="core-plate" @click="selectedId = null" />
            <text :x="cx" :y="cy - 4" class="core-t1">亵渎</text>
            <text :x="cx" :y="cy + 14" class="core-t2">石板</text>

            <g v-for="r in roots" :key="`root-${r.key}`">
              <circle :cx="r.x" :cy="r.y" r="22" fill="transparent" @click="selectRoot(r)"
                @mouseenter="hoverId = `root:${r.key}`" @mouseleave="hoverId = null" />
              <circle :cx="r.x" :cy="r.y" r="12" class="root-dot"
                :class="{ active: selectedId === `root:${r.key}`, lit: progress[r.key]?.lit > 0 }" />
              <text :x="r.x + (Math.cos(r.angle) >= 0 ? 18 : -18)" :y="r.y + 4"
                :text-anchor="Math.cos(r.angle) >= 0 ? 'start' : 'end'" class="root-name"
                :class="{ active: selectedId === `root:${r.key}` }">{{ r.name }}</text>
              <text :x="r.x + (Math.cos(r.angle) >= 0 ? 18 : -18)" :y="r.y + 17"
                :text-anchor="Math.cos(r.angle) >= 0 ? 'start' : 'end'" class="root-count">
                {{ progress[r.key]?.lit }}/{{ progress[r.key]?.total }}
              </text>
            </g>

            <g v-for="n in nodes" :key="n.id">
              <circle :cx="n.x" :cy="n.y" r="13" fill="transparent" @click="selectNode(n)"
                @mouseenter="hoverId = n.id" @mouseleave="hoverId = null" />
              <circle :cx="n.x" :cy="n.y" :r="dotR(n)" class="node-dot"
                :class="[stateOf(n), { sel: selectedId === n.id }]" />
              <text v-if="showLabel(n)" :x="labelPos(n).x" :y="labelPos(n).y" :text-anchor="labelPos(n).anchor"
                class="node-label" :class="{ locked: isLocked(n) }">
                {{ isLocked(n) ? '待点亮' : n.name }}
              </text>
            </g>
          </svg>
        </div>

        <aside class="detail">
          <template v-if="!selectedNode && !selectedRoot">
            <div class="d-eyebrow">TABLET OF DESECRATION</div>
            <h3 class="d-title">亵渎石板</h3>
            <p class="d-desc">
              记载着途径、魔药与一切知识的远古圣物。塞西莉亚说，石板上的刻痕从不相邻，却始终相连——
              每答对一题，便点亮一颗星辰；每通关一章，便接上一段脉络。
            </p>
            <div class="d-hint">
              <span class="legend"><i class="ld mastered"></i>已掌握</span>
              <span class="legend"><i class="ld flawed"></i>封印中</span>
              <span class="legend"><i class="ld locked"></i>待点亮</span>
            </div>
            <div class="d-sec">
              <div class="d-label">九条支脉</div>
              <button v-for="r in roots" :key="r.key" class="root-row" @click="selectRoot(r)">
                <span class="rr-name">{{ r.name }}</span>
                <span class="rr-prof">{{ r.profession }}</span>
                <span class="rr-num">{{ progress[r.key]?.lit }}/{{ progress[r.key]?.total }}</span>
              </button>
            </div>
            <div class="d-sec">
              <div class="d-label">已显现的洞见</div>
              <div v-if="!insights.some((i) => i.revealed)" class="d-empty">
                尚未有洞见浮现。点亮两条支脉，联系自会显现。
              </div>
              <div v-for="(it, i) in insights.filter((x) => x.revealed)" :key="`ir-${i}`" class="insight-row">
                <div class="ir-title">✦ {{ it.title }}</div>
                <div class="ir-note">{{ it.note }}</div>
              </div>
            </div>
          </template>

          <template v-else-if="selectedNode">
            <div class="d-eyebrow">{{ selectedNode.chapterNo }} · {{ selectedNode.chapterTitle }}</div>
            <div class="d-head-row">
              <h3 class="d-title small">{{ isLocked(selectedNode) ? '未知的刻痕' : selectedNode.name }}</h3>
              <span class="d-state" :class="stateOf(selectedNode)">{{ STATE_LABEL[stateOf(selectedNode)] }}</span>
            </div>
            <p class="d-meta">{{ selectedNode.tag }} · {{ selectedNode.region }}</p>

            <div v-if="isLocked(selectedNode)" class="d-locked-box">
              <div class="dl-icon">◈</div>
              <div>{{ lockHintOf(selectedNode) }}</div>
            </div>

            <template v-else>
              <div class="d-sec">
                <div class="d-label">石板铭文</div>
                <p class="d-question">{{ selectedNode.question }}</p>
              </div>
              <div class="d-sec">
                <div class="d-label">塞西莉亚的批注</div>
                <p class="d-note">{{ selectedNode.explain }}</p>
              </div>
              <div v-if="flawedOf(selectedNode)" class="d-flaw">
                <span>此处已被封印 {{ flawedOf(selectedNode).wrongCount }} 次</span>
                <button class="d-link" @click="goSeal">前往封印室复盘 →</button>
              </div>
              <div v-if="adjacent.length" class="d-sec">
                <div class="d-label">同脉相邻</div>
                <button v-for="a in adjacent" :key="a.id" class="adj-row" @click="selectNode(a)">
                  <span class="adj-dot" :class="stateOf(a)"></span>
                  <span class="adj-name">{{ isLocked(a) ? '待点亮' : a.name }}</span>
                  <span class="adj-meta">{{ a.chapterNo }}</span>
                </button>
              </div>
            </template>
          </template>

          <template v-else>
            <div class="d-eyebrow">{{ selectedRoot.profession }} · {{ selectedRoot.key === 'general' ? 'LORE' : 'PATH' }}</div>
            <h3 class="d-title small">{{ selectedRoot.name }}</h3>
            <p class="d-meta">
              已点亮 {{ progress[selectedRoot.key]?.lit }} / {{ progress[selectedRoot.key]?.total }} 颗星辰
            </p>
            <div class="d-bar">
              <i :style="{ width: ((progress[selectedRoot.key]?.lit || 0) / Math.max(1, progress[selectedRoot.key]?.total)) * 100 + '%' }"></i>
            </div>

            <div class="d-sec">
              <div class="d-label">支脉上的刻痕</div>
              <button v-for="n in rootAgents" :key="n.id" class="adj-row" @click="selectNode(n)">
                <span class="adj-dot" :class="stateOf(n)"></span>
                <span class="adj-name">{{ isLocked(n) ? '待点亮' : n.name }}</span>
                <span class="adj-meta">{{ n.chapterNo }}</span>
              </button>
            </div>

            <div v-if="rootInsights.length" class="d-sec">
              <div class="d-label">与此脉相连的洞见</div>
              <div v-for="(it, i) in rootInsights" :key="`ri-${i}`" class="insight-row" :class="{ dim: !it.revealed }">
                <div class="ir-title">{{ it.revealed ? '✦' : '·' }} {{ it.title }}</div>
                <div class="ir-note">{{ it.revealed ? it.note : '尚未显现——需先点亮另一端的支脉。' }}</div>
              </div>
            </div>
          </template>
        </aside>
      </div>

      <section v-if="pathLoaded" class="path-panel">
        <div class="pp-eyebrow">愚者之谕</div>
        <h3 class="pp-title">建议修行路径</h3>
        <template v-if="myPath.length">
          <p class="pp-lead">愚者提示你：{{ pathLead }}。</p>
          <div class="pp-list">
            <div v-for="it in myPath" :key="it.kpId" class="pp-row">
              <span class="pp-order">{{ it.order }}</span>
              <span class="pp-name">{{ it.name }}</span>
              <span class="pp-bar"><i :style="{ width: masteryWidth(it.mastery) }"></i></span>
              <span class="pp-pct">{{ masteryLabel(it.mastery) }}</span>
            </div>
          </div>
        </template>
        <p v-else class="pp-empty">你已走遍八门，无需补强。</p>
      </section>
    </div>
  </div>
</template>

<style scoped>
.path-panel {
  max-width: 1180px;
  margin: 14px auto 0;
  padding: 16px 18px 18px;
  border-radius: 14px;
  border: 1px solid rgba(201, 164, 92, 0.26);
  background: linear-gradient(180deg, rgba(38, 34, 30, 0.8), rgba(27, 26, 24, 0.82));
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.38);
}
.pp-eyebrow {
  font-size: 9px;
  letter-spacing: 2px;
  color: var(--gold-dim);
  text-transform: uppercase;
}
.pp-title {
  font-size: 16px;
  letter-spacing: 4px;
  color: var(--gold-bright);
  margin: 3px 0 8px;
}
.pp-lead {
  font-size: 12.5px;
  line-height: 1.9;
  color: var(--paper-2);
  margin: 0 0 12px;
}
.pp-list { display: flex; flex-direction: column; gap: 8px; }
.pp-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid rgba(201, 164, 92, 0.16);
  background: rgba(201, 164, 92, 0.05);
}
.pp-order {
  flex-shrink: 0;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  color: var(--gold-bright);
  border: 1px solid rgba(201, 164, 92, 0.45);
}
.pp-name {
  flex-shrink: 0;
  min-width: 110px;
  font-size: 13px;
  letter-spacing: 1px;
  color: var(--paper);
}
.pp-bar {
  flex: 1;
  height: 5px;
  border-radius: 3px;
  background: rgba(138, 111, 58, 0.22);
  overflow: hidden;
}
.pp-bar i {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, var(--gold-dim), var(--gold-bright));
  transition: width 0.4s ease;
}
.pp-pct {
  flex-shrink: 0;
  width: 38px;
  text-align: right;
  font-size: 11px;
  color: var(--gold);
}
.pp-empty {
  font-size: 12.5px;
  color: var(--muted);
  line-height: 1.8;
  margin: 0;
}
</style>
