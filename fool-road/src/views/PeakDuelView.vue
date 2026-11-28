<script setup>
import { ref, computed, onBeforeUnmount, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useGame } from '../store/game'
import { chapter1Quizzes } from '../data/chapter1'
import { chapter2Quizzes } from '../data/chapter2'
import { chapter3Quizzes } from '../data/chapter3'
import { chapter4Quizzes } from '../data/chapter4'
import { chapter5Quizzes } from '../data/chapter5'
import { chapter6Quizzes } from '../data/chapter6'
import { chapter7Quizzes } from '../data/chapter7'
import { chapter8Quizzes } from '../data/chapter8'
import { professions } from '../data/professions'
import { getPublishedDuelQuestions } from '../data/admin'

const router = useRouter()
const game = useGame()

const RANK_KEY = 'fool_road_peak_rank'

// 题库：优先管理员命题（选择/填空），否则回退到八章娱乐模式单选
async function collectPool() {
  let published = []
  try { published = await getPublishedDuelQuestions() } catch { published = [] }
  if (published.length) {
    return published.map((q) => ({
      ...q,
      from: '管理员命题',
      score: q.score || 20,
      type: q.type === 'fill' ? 'fill' : 'choice'
    }))
  }
  const sets = [
    ['第一章', chapter1Quizzes],
    ['第二章', chapter2Quizzes],
    ['第三章', chapter3Quizzes],
    ['第四章', chapter4Quizzes],
    ['第五章', chapter5Quizzes],
    ['第六章', chapter6Quizzes],
    ['第七章', chapter7Quizzes],
    ['第八章', chapter8Quizzes]
  ]
  const arr = []
  for (const [no, set] of sets) {
    for (const key of Object.keys(set)) {
      const q = set[key]?.fun
      if (q && q.type === 'choice' && Array.isArray(q.options) && q.answer) {
        arr.push({ ...q, score: q.score || 20, from: no, type: 'choice' })
      }
    }
  }
  return arr
}
const pool = ref([])
onMounted(async () => {
  try { pool.value = await collectPool() } catch { pool.value = [] }
})

const prof = computed(() => professions.find((p) => p.name === game.profession) || professions[0])

const phase = ref('idle') // idle / playing / result
const round = ref([])
const idx = ref(0)
const picked = ref('')
const revealed = ref(false)
const playerScore = ref(0)
const playerCombo = ref(0)
const correctCount = ref(0)
const lastGain = ref(0)
const fillInput = ref('')
const elapsed = ref(0) // 用时（秒）
let timer = null
let startTs = 0

const cur = computed(() => round.value[idx.value] || null)
const isFill = (q) => !!(q && q.type === 'fill')
const isCorrect = computed(() => {
  if (!cur.value || !revealed.value) return false
  return checkAnswer(cur.value, picked.value)
})

function normalize(s) { return (s || '').trim().toLowerCase() }
function checkAnswer(q, key) {
  if (isFill(q)) {
    const accepts = String(q.answer || '').split('|')
    return accepts.some((a) => normalize(a) === normalize(key))
  }
  return key === q.answer
}

function shuffle(arr) {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const t = a[i]
    a[i] = a[j]
    a[j] = t
  }
  return a
}

function fmtClock(sec) {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function startClock() {
  startTs = Date.now()
  elapsed.value = 0
  clearInterval(timer)
  timer = setInterval(() => {
    elapsed.value = Math.floor((Date.now() - startTs) / 1000)
  }, 1000)
}

function start() {
  round.value = shuffle(pool.value).slice(0, 5)
  idx.value = 0
  picked.value = ''
  fillInput.value = ''
  revealed.value = false
  playerScore.value = 0
  playerCombo.value = 0
  correctCount.value = 0
  phase.value = 'playing'
  startClock()
}

function pick(key) {
  if (revealed.value) return
  resolve(key)
}

function submitFill() {
  if (revealed.value) return
  if (!fillInput.value.trim()) return
  resolve(fillInput.value)
}

function resolve(key) {
  if (revealed.value) return
  picked.value = key
  revealed.value = true
  const ok = checkAnswer(cur.value, key)
  if (ok) {
    playerCombo.value += 1
    const mult = playerCombo.value >= 5 ? 1.5 : playerCombo.value >= 3 ? 1.2 : 1
    lastGain.value = Math.round(cur.value.score * mult)
    playerScore.value += lastGain.value
    correctCount.value += 1
  } else {
    playerCombo.value = 0
    lastGain.value = 0
  }
}

function nextRound() {
  if (idx.value < round.value.length - 1) {
    idx.value += 1
    picked.value = ''
    fillInput.value = ''
    revealed.value = false
  } else {
    clearInterval(timer)
    phase.value = 'result'
    saveResult()
    refreshRank()
  }
}

function optClass(key) {
  if (!revealed.value) return ''
  if (key === cur.value.answer) return 'correct'
  if (key === picked.value) return 'wrong'
  return 'dim'
}

// 本地答题记录（个人，不与别人比较）
function loadRank() {
  try {
    return JSON.parse(localStorage.getItem(RANK_KEY) || '[]')
  } catch {
    return []
  }
}
function saveResult() {
  const rank = loadRank()
  rank.unshift({
    correct: correctCount.value,
    total: round.value.length,
    score: playerScore.value,
    time: elapsed.value,
    ts: Date.now()
  })
  localStorage.setItem(RANK_KEY, JSON.stringify(rank.slice(0, 30)))
}
const rankList = ref([])
function refreshRank() {
  rankList.value = loadRank().slice(0, 10)
}
function fmtDate(t) {
  const d = new Date(t)
  return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`
}

function back() {
  router.push('/sourceburg')
}

onBeforeUnmount(() => clearInterval(timer))
refreshRank()
</script>

<template>
  <div class="page duel">
    <div class="fog-bg"></div>

    <header class="top">
      <button class="back-btn" @click="back">⌂ 源 堡</button>
      <span class="scene-tag">巅 峰 对 决</span>
      <span class="seq-tag">序列 {{ game.sequence }} · {{ prof.pathway }}途径</span>
    </header>

    <!-- 待机 -->
    <div v-if="phase === 'idle'" class="panel idle">
      <div class="duel-mark">✦</div>
      <h2 class="duel-title">巅峰对决</h2>
      <p class="duel-desc">
        作答管理员命题的填空与选择题，独自踏上巅峰。<br />
        不限时长，只记录用时；无人与你比较，唯有自己的脚步。
      </p>
      <button class="btn btn-primary start-btn" @click="start">开 始 作 答</button>

      <div v-if="rankList.length" class="rank-box">
        <h3>作 答 记 录</h3>
        <div class="rank-head">
          <span>#</span><span>时间</span><span>正确</span><span>得分</span><span>用时</span>
        </div>
        <div v-for="(r, i) in rankList" :key="r.ts" class="rank-row">
          <span class="rk-no">{{ i + 1 }}</span>
          <span class="rk-name">{{ fmtDate(r.ts) }}</span>
          <span class="rk-prof">{{ r.correct }}/{{ r.total }}</span>
          <span class="rk-score">{{ r.score }}</span>
          <span class="rk-result">{{ fmtClock(r.time) }}</span>
        </div>
      </div>
    </div>

    <!-- 作答 -->
    <div v-else-if="phase === 'playing' && cur" class="panel play">
      <div class="scoreboard">
        <div class="side me">
          <span class="side-name">我 · {{ game.nickname || '旅人' }}</span>
          <span class="side-score">{{ playerScore }}</span>
          <span class="combo">连击 ×{{ playerCombo }}</span>
        </div>
        <div class="side clock">
          <span class="side-name">用时</span>
          <span class="side-score clock-num">{{ fmtClock(elapsed) }}</span>
          <span class="combo ghost"></span>
        </div>
      </div>

      <div class="round-info">
        第 {{ idx + 1 }} / {{ round.length }} 题 · {{ cur.from }} · {{ cur.subject }}
        <span class="type-tag" :class="{ fill: isFill(cur) }">{{ isFill(cur) ? '填空' : '选择' }}</span>
      </div>

      <div class="question">{{ cur.question }}</div>

      <!-- 选择题 -->
      <div v-if="!isFill(cur)" class="options">
        <button
          v-for="o in cur.options"
          :key="o.key"
          class="opt"
          :class="optClass(o.key)"
          :disabled="revealed"
          @click="pick(o.key)"
        >
          <span class="opt-key">{{ o.key }}</span>
          <span class="opt-text">{{ o.text }}</span>
        </button>
      </div>

      <!-- 填空题 -->
      <div v-else class="fill">
        <input
          class="fill-input"
          v-model="fillInput"
          :disabled="revealed"
          placeholder="输入你的答案"
          @keyup.enter="submitFill"
        />
        <button class="btn btn-primary" :disabled="revealed || !fillInput.trim()" @click="submitFill">提 交</button>
      </div>

      <div v-if="revealed" class="feedback">
        <div class="fb-line" :class="isCorrect ? 'ok' : 'bad'">
          {{ isCorrect ? '✦ 你答对了' : '✧ 你答错了' }}
          <span v-if="isCorrect"> +{{ lastGain }}</span>
        </div>
        <div class="fb-answer">答案：{{ cur.answer }}</div>
        <div class="fb-explain">{{ cur.explain }}</div>
        <button class="btn btn-primary" @click="nextRound">{{ idx < round.length - 1 ? '下 一 题' : '查 看 结 果' }}</button>
      </div>
    </div>

    <!-- 结算 -->
    <div v-else-if="phase === 'result'" class="panel result">
      <div class="duel-mark">✦</div>
      <h2 class="duel-title">作 答 完 成</h2>
      <div class="final-score">{{ playerScore }}</div>
      <p class="result-sub">答对 {{ correctCount }} / {{ round.length }} 题 · 用时 {{ fmtClock(elapsed) }}</p>
      <div class="actions">
        <button class="btn btn-primary" @click="start">再 来 一 局</button>
        <button class="btn btn-ghost" @click="back">返 回 源 堡</button>
      </div>

      <div v-if="rankList.length" class="rank-box">
        <h3>作 答 记 录</h3>
        <div class="rank-head">
          <span>#</span><span>时间</span><span>正确</span><span>得分</span><span>用时</span>
        </div>
        <div v-for="(r, i) in rankList" :key="r.ts" class="rank-row">
          <span class="rk-no">{{ i + 1 }}</span>
          <span class="rk-name">{{ fmtDate(r.ts) }}</span>
          <span class="rk-prof">{{ r.correct }}/{{ r.total }}</span>
          <span class="rk-score">{{ r.score }}</span>
          <span class="rk-result">{{ fmtClock(r.time) }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.duel {
  min-height: 100vh; overflow-y: auto; padding-bottom: 40px;
  background: radial-gradient(1200px 600px at 50% -10%, rgba(201,164,92,0.12), transparent 60%), #14141a;
}
.top {
  position: sticky; top: 0; z-index: 5; display: flex; align-items: center; gap: 12px;
  padding: 14px 16px calc(14px + env(safe-area-inset-top));
  background: rgba(20,20,26,0.8); backdrop-filter: blur(8px);
  border-bottom: 1px solid rgba(201,164,92,0.2);
}
.back-btn { font-size: 13px; color: var(--muted-light); letter-spacing: 2px; }
.scene-tag { font-size: 14px; letter-spacing: 4px; color: var(--gold-bright); }
.seq-tag { margin-left: auto; font-size: 12px; color: var(--muted); letter-spacing: 1px; }

.panel {
  width: min(560px, 92vw); margin: 28px auto 0; padding: 28px 26px; border-radius: 16px;
  background: linear-gradient(180deg, rgba(35,32,39,0.97), rgba(27,26,32,0.97));
  border: 1px solid var(--line); box-shadow: 0 24px 70px rgba(0,0,0,0.6);
}
.duel-mark { text-align: center; font-size: 40px; color: var(--gold); text-shadow: 0 0 24px rgba(201,164,92,0.6); }
.duel-title { text-align: center; font-size: 24px; letter-spacing: 6px; color: var(--gold-bright); margin: 10px 0 14px; }
.duel-desc { font-size: 13px; line-height: 2; color: var(--muted-light); text-align: center; margin-bottom: 20px; }
.start-btn { width: 100%; }

/* 作答 */
.scoreboard { display: flex; align-items: center; justify-content: center; gap: 40px; padding: 14px 16px; border-radius: 12px; background: rgba(20,20,26,0.55); border: 1px solid rgba(138,138,146,0.25); margin-bottom: 14px; }
.side { display: flex; flex-direction: column; align-items: center; gap: 2px; }
.side-name { font-size: 12px; color: var(--muted-light); letter-spacing: 1px; }
.side-score { font-size: 28px; font-weight: 700; color: var(--gold-bright); }
.side.clock .side-score { color: #9bc4e8; font-variant-numeric: tabular-nums; }
.combo { font-size: 11px; color: var(--success); }
.combo.ghost { visibility: hidden; }

.round-info { font-size: 12px; color: var(--muted-light); letter-spacing: 1px; margin-bottom: 8px; }
.type-tag {
  display: inline-block; margin-left: 6px; padding: 1px 8px; border-radius: 8px;
  font-size: 11px; letter-spacing: 1px; color: var(--gold-bright);
  background: rgba(201,164,92,0.15); border: 1px solid rgba(201,164,92,0.35);
}
.type-tag.fill { color: #9bc4e8; background: rgba(120,160,200,0.12); border-color: rgba(120,160,200,0.35); }

.question { font-size: 15px; line-height: 1.9; color: var(--paper); margin-bottom: 16px; }
.options { display: flex; flex-direction: column; gap: 9px; }
.opt {
  display: flex; align-items: center; gap: 12px; text-align: left;
  padding: 12px 14px; border-radius: 9px; font-size: 14px; color: var(--paper);
  background: rgba(20,20,26,0.6); border: 1px solid rgba(138,138,146,0.3);
  transition: border-color 0.15s, background 0.15s;
}
.opt:hover { border-color: var(--gold); }
.opt:disabled { cursor: default; }
.opt-key {
  flex-shrink: 0; width: 22px; height: 22px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-size: 12px; color: var(--gold-bright); border: 1px solid var(--gold-dim);
}
.opt-text { line-height: 1.5; }
.opt.correct { border-color: var(--success); background: rgba(90,122,74,0.18); }
.opt.correct .opt-key { color: #cde3b8; border-color: #7a9a6a; }
.opt.wrong { border-color: var(--danger); background: rgba(138,58,58,0.18); }
.opt.dim { opacity: 0.45; }

.fill { display: flex; gap: 10px; }
.fill-input {
  flex: 1; padding: 12px 14px; border-radius: 9px; font-size: 15px; color: var(--paper);
  background: rgba(20,20,26,0.6); border: 1px solid rgba(138,138,146,0.3);
  outline: none; transition: border-color 0.15s;
}
.fill-input:focus { border-color: var(--gold); }
.fill-input:disabled { opacity: 0.6; }
.fill .btn { flex-shrink: 0; padding: 0 18px; }

.feedback { margin-top: 16px; padding: 12px 14px; border-radius: 9px; background: rgba(20,20,26,0.5); border: 1px solid rgba(138,138,146,0.3); }
.fb-line { font-size: 14px; letter-spacing: 1px; margin-bottom: 4px; }
.fb-line.ok { color: #a8d08d; }
.fb-line.bad { color: #d08d8d; }
.fb-answer { font-size: 12px; color: var(--muted-light); margin-bottom: 4px; }
.fb-explain { font-size: 12px; line-height: 1.8; color: var(--paper-2); margin: 8px 0 12px; }
.feedback .btn { width: 100%; }

/* 结算 */
.final-score { text-align: center; font-size: 44px; font-weight: 700; color: var(--gold-bright); margin: 6px 0; }
.result-sub { text-align: center; font-size: 13px; color: var(--muted-light); letter-spacing: 2px; margin-bottom: 18px; }
.actions { display: flex; gap: 12px; margin-bottom: 18px; }
.actions .btn { flex: 1; }

/* 答题记录 */
.rank-box { margin-top: 20px; padding-top: 14px; border-top: 1px dashed rgba(138,138,146,0.3); }
.rank-box h3 { font-size: 14px; color: var(--gold); letter-spacing: 3px; margin-bottom: 10px; }
.rank-head, .rank-row {
  display: grid; grid-template-columns: 32px 1.4fr 0.9fr 0.9fr 1fr; gap: 6px; align-items: center;
  font-size: 12px; padding: 7px 4px; color: var(--muted-light);
}
.rank-head { color: var(--muted); border-bottom: 1px solid rgba(138,138,146,0.3); }
.rank-row { border-bottom: 1px dashed rgba(138,138,146,0.15); }
.rk-no { color: var(--gold); }
.rk-name { color: var(--paper); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.rk-score { color: var(--gold-bright); }
.rk-result { color: var(--muted-light); text-align: center; font-variant-numeric: tabular-nums; }
</style>
