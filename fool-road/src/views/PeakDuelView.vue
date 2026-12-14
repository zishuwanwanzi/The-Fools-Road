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
import { getDuelSession, submitDuelAnswers } from '../data/admin'
import { fetchLeaderboard } from '../data/leaderboard'
import { api, hasUserToken } from '../api'

const router = useRouter()
const game = useGame()

// 仅用于「自测练习」模式的本地记录；正式对决成绩一律存服务端
const PRACTICE_KEY = 'fool_road_duel_practice'
const LEGACY_KEY = 'fool_road_peak_rank'

// ===== 模式 =====
// official：管理员已发布当期命题 —— 全员同一套题，服务端判分，成绩入全服榜
// practice：尚未发布 —— 用八章娱乐题自测，仅在本地记录，不计入榜单
const mode = ref('practice')
const session = ref({ configId: null, endAt: null, questions: [] })
const loading = ref(true)

async function loadSession() {
  loading.value = true
  try {
    const s = await getDuelSession()
    session.value = {
      configId: s.configId || null,
      endAt: s.endAt || null,
      questions: Array.isArray(s.questions) ? s.questions : []
    }
    mode.value = session.value.questions.length ? 'official' : 'practice'
  } catch {
    mode.value = 'practice'
    session.value = { configId: null, endAt: null, questions: [] }
  } finally {
    loading.value = false
  }
}

// 练习题库：八章娱乐模式单选
function buildPracticePool() {
  const sets = [
    ['第一章', chapter1Quizzes], ['第二章', chapter2Quizzes], ['第三章', chapter3Quizzes],
    ['第四章', chapter4Quizzes], ['第五章', chapter5Quizzes], ['第六章', chapter6Quizzes],
    ['第七章', chapter7Quizzes], ['第八章', chapter8Quizzes]
  ]
  const arr = []
  for (const [no, set] of sets) {
    for (const key of Object.keys(set)) {
      const q = set[key]?.fun
      if (q && q.type === 'choice' && Array.isArray(q.options) && q.answer) {
        arr.push({ ...q, score: q.score || 20, from: no })
      }
    }
  }
  return arr
}

const prof = computed(() => professions.find((p) => p.name === game.profession) || professions[0])

const phase = ref('idle') // idle / playing / result
const round = ref([])
const idx = ref(0)
const picked = ref('')
const revealed = ref(false)
const answers = ref([])          // 官方模式：{ questionId, answer }
const playerCombo = ref(0)
const correctCount = ref(0)
const lastGain = ref(0)
const localScore = ref(0)        // 练习模式本地计分
const serverResult = ref(null)   // 官方模式服务端判分结果
const serverRank = ref(null)
const submitError = ref('')
const submitting = ref(false)
const fillInput = ref('')
const elapsed = ref(0)
let timer = null
let startTs = 0

// ===== 对决评级（段位，玩家无感知，仅展示「段位」「评级」）=====
const myRating = ref(1500)      // 我的对决评级分，无记录时为 1500
const ratingWins = ref(0)       // 对决胜场
const ratingMatches = ref(0)    // 对决总场
const opponents = ref([])       // 候选对手（评级相近，分差升序）
const loggedIn = ref(hasUserToken())

// 评级段位，贴合世界观，不出现算法字眼
function ratingTier(r) {
  const n = Number(r) || 1500
  if (n >= 2000) return '隐秘之上'
  if (n >= 1800) return '半神之阶'
  if (n >= 1600) return '序列行者'
  if (n >= 1500) return '初窥灰雾'
  if (n >= 1300) return '雾中潜行'
  return '迷失之雾'
}

async function loadElo() {
  if (!hasUserToken()) return
  try {
    const [r, m] = await Promise.all([api.duel.rating(), api.duel.match()])
    const ratingData = (r && r.data) || {}
    myRating.value = Number(ratingData.rating) || 1500
    ratingWins.value = Number(ratingData.wins) || 0
    ratingMatches.value = Number(ratingData.matches) || 0
    opponents.value = Array.isArray(m && m.data && m.data.opponents) ? m.data.opponents : []
  } catch {
    // 评级拉取失败不打断对决流程，保持初始值
  }
}

const isOfficial = computed(() => mode.value === 'official')
const cur = computed(() => round.value[idx.value] || null)
const isFill = (q) => !!(q && q.type === 'fill')
const myScore = computed(() => (isOfficial.value ? (serverResult.value?.score ?? 0) : localScore.value))
const isCorrect = computed(() => {
  if (!cur.value || !revealed.value) return false
  return checkAnswer(cur.value, picked.value)
})

function normalize(s) { return String(s == null ? '' : s).trim().toLowerCase() }
function checkAnswer(q, key) {
  if (isFill(q)) {
    return String(q.answer || '').split('|').some((a) => normalize(a) === normalize(key))
  }
  return normalize(key) === normalize(q.answer)
}

function shuffle(arr) {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const t = a[i]; a[i] = a[j]; a[j] = t
  }
  return a
}

function fmtClock(sec) {
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}
function fmtMs(ms) { return fmtClock(Math.floor((ms || 0) / 1000)) }
function fmtDate(t) {
  const d = new Date(t)
  return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`
}

function startClock() {
  startTs = Date.now()
  elapsed.value = 0
  clearInterval(timer)
  timer = setInterval(() => { elapsed.value = Math.floor((Date.now() - startTs) / 1000) }, 1000)
}

function start() {
  if (isOfficial.value) {
    round.value = session.value.questions.slice()
  } else {
    round.value = shuffle(buildPracticePool()).slice(0, 5)
  }
  if (!round.value.length) return
  idx.value = 0
  picked.value = ''
  fillInput.value = ''
  revealed.value = false
  answers.value = []
  playerCombo.value = 0
  correctCount.value = 0
  lastGain.value = 0
  localScore.value = 0
  serverResult.value = null
  serverRank.value = null
  submitError.value = ''
  phase.value = 'playing'
  startClock()
}

// 官方模式：记录答案后直接进入下一题（答案不下发，无法本地判分）
function recordOfficial(key) {
  const q = cur.value
  answers.value.push({ questionId: q.questionId, answer: key })
  advance()
}

function pick(key) {
  if (revealed.value) return
  if (isOfficial.value) { recordOfficial(key); return }
  resolveLocal(key)
}

function submitFill() {
  if (revealed.value) return
  if (!fillInput.value.trim()) return
  if (isOfficial.value) { recordOfficial(fillInput.value.trim()); return }
  resolveLocal(fillInput.value)
}

// 练习模式：本地判分并即时揭晓
function resolveLocal(key) {
  if (revealed.value) return
  picked.value = key
  revealed.value = true
  const ok = checkAnswer(cur.value, key)
  if (ok) {
    playerCombo.value += 1
    const mult = playerCombo.value >= 5 ? 1.5 : playerCombo.value >= 3 ? 1.2 : 1
    lastGain.value = Math.round(cur.value.score * mult)
    localScore.value += lastGain.value
    correctCount.value += 1
  } else {
    playerCombo.value = 0
    lastGain.value = 0
  }
}

function advance() {
  if (idx.value < round.value.length - 1) {
    idx.value += 1
    picked.value = ''
    fillInput.value = ''
    revealed.value = false
  } else {
    finish()
  }
}

function nextRound() { advance() }

async function finish() {
  clearInterval(timer)
  phase.value = 'result'
  if (isOfficial.value) {
    await submitOfficial()
  } else {
    const rank = loadLocal()
    rank.unshift({ correct: correctCount.value, total: round.value.length, score: localScore.value, time: elapsed.value, ts: Date.now() })
    localStorage.setItem(PRACTICE_KEY, JSON.stringify(rank.slice(0, 30)))
    refreshLocal()
  }
}

async function submitOfficial() {
  if (!hasUserToken()) { submitError.value = '未登录，成绩未上传'; return }
  submitting.value = true
  submitError.value = ''
  try {
    const r = await submitDuelAnswers(session.value.configId, answers.value, Date.now() - startTs)
    serverResult.value = r.result
    serverRank.value = r.myRank
    await loadBoard()
  } catch (e) {
    submitError.value = (e && e.message) || '成绩上传失败'
  } finally {
    submitting.value = false
  }
}

// ===== 全服榜 =====
const board = ref([])
async function loadBoard() {
  try {
    const list = await fetchLeaderboard('duel')
    board.value = (list || []).slice(0, 10)
  } catch { board.value = [] }
}

// ===== 本地练习记录 =====
function loadLocal() {
  try {
    const cur = localStorage.getItem(PRACTICE_KEY)
    if (cur) return JSON.parse(cur)
    // 兼容旧键（此前自测记录存在 fool_road_peak_rank）
    return JSON.parse(localStorage.getItem(LEGACY_KEY) || '[]')
  } catch { return [] }
}
const rankList = ref([])
function refreshLocal() { rankList.value = loadLocal().slice(0, 10) }

function optClass(key) {
  if (isOfficial.value) return picked.value === key ? 'picked' : ''
  if (!revealed.value) return ''
  if (key === cur.value.answer) return 'correct'
  if (key === picked.value) return 'wrong'
  return 'dim'
}

function back() { router.push('/sourceburg') }
function goLive() { router.push('/duel-live') }

onBeforeUnmount(() => clearInterval(timer))
onMounted(async () => {
  await loadSession()
  refreshLocal()
  loadElo()
  if (isOfficial.value) await loadBoard()
})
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

      <p v-if="isOfficial" class="duel-desc">
        当期命题已发布，全服作答同一套题。<br />
        由源堡核心判分，成绩计入全服榜 —— 答对越多、用时越短，名次越高。
      </p>
      <p v-else class="duel-desc">
        管理者尚未发布当期命题。<br />
        可先用八章娱乐题自测，成绩仅记录在本机，不计入全服榜。
      </p>

      <div class="mode-line">
        <span class="mode-tag" :class="{ official: isOfficial }">{{ isOfficial ? '正式对决' : '自测练习' }}</span>
        <span class="mode-sub">
          {{ isOfficial ? `${session.questions.length} 题 · 服务端判分` : '随机 5 题 · 本地判分' }}
        </span>
        <span v-if="isOfficial && session.endAt" class="mode-sub">截止 {{ fmtDate(session.endAt) }}</span>
      </div>

      <button class="btn btn-primary start-btn" :disabled="loading || !round.length && false" @click="start">
        {{ loading ? '正在读取命题…' : '开 始 作 答' }}
      </button>

      <!-- 实时对决入口（需登录） -->
      <button v-if="loggedIn" class="btn btn-ghost start-btn live-btn" @click="goLive">实 时 对 决</button>

      <!-- 全服榜 -->
      <div v-if="isOfficial && board.length" class="rank-box">
        <h3>全 服 榜</h3>
        <div class="rank-head"><span>#</span><span>玩家</span><span>答对</span><span>得分</span><span>用时</span></div>
        <div v-for="r in board" :key="r.id" class="rank-row">
          <span class="rk-no">{{ r.rank }}</span>
          <span class="rk-name">{{ r.nickname }}</span>
          <span class="rk-prof">{{ r.correct }}/{{ r.total }}</span>
          <span class="rk-score">{{ r.score }}</span>
          <span class="rk-result">{{ fmtMs(r.elapsedMs) }}</span>
        </div>
      </div>

      <!-- 本地练习记录 -->
      <div v-if="!isOfficial && rankList.length" class="rank-box">
        <h3>作 答 记 录（本机）</h3>
        <div class="rank-head"><span>#</span><span>时间</span><span>正确</span><span>得分</span><span>用时</span></div>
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
          <span class="side-score">{{ myScore }}</span>
          <span class="combo">{{ isOfficial ? `已作答 ${answers.length} 题` : `连击 ×${playerCombo}` }}</span>
        </div>
        <div class="side clock">
          <span class="side-name">用时</span>
          <span class="side-score clock-num">{{ fmtClock(elapsed) }}</span>
          <span class="combo ghost"></span>
        </div>
      </div>

      <div class="round-info">
        第 {{ idx + 1 }} / {{ round.length }} 题 · {{ cur.from || cur.subject || '巅峰命题' }}
        <span class="type-tag" :class="{ fill: isFill(cur) }">{{ isFill(cur) ? '填空' : '选择' }}</span>
      </div>

      <div class="question">{{ cur.question }}</div>

      <div v-if="!isFill(cur)" class="options">
        <button
          v-for="o in cur.options" :key="o.key"
          class="opt" :class="optClass(o.key)"
          :disabled="revealed" @click="pick(o.key)"
        >
          <span class="opt-key">{{ o.key }}</span>
          <span class="opt-text">{{ o.text }}</span>
        </button>
      </div>

      <div v-else class="fill">
        <input class="fill-input" v-model="fillInput" :disabled="revealed" placeholder="输入你的答案" @keyup.enter="submitFill" />
        <button class="btn btn-primary" :disabled="revealed || !fillInput.trim()" @click="submitFill">提 交</button>
      </div>

      <!-- 练习模式即时反馈 -->
      <div v-if="!isOfficial && revealed" class="feedback">
        <div class="fb-line" :class="isCorrect ? 'ok' : 'bad'">
          {{ isCorrect ? '✦ 你答对了' : '✧ 你答错了' }}<span v-if="isCorrect"> +{{ lastGain }}</span>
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

      <template v-if="isOfficial">
        <div v-if="submitting" class="result-sub">源堡核心正在判分…</div>
        <template v-else-if="serverResult">
          <div class="final-score">{{ serverResult.score }}</div>
          <p class="result-sub">
            答对 {{ serverResult.correct }} / {{ serverResult.total }} 题 · 用时 {{ fmtMs(serverResult.elapsedMs) }}
          </p>
          <p v-if="serverRank" class="result-sub">当前排名 <b class="rank-hl">第 {{ serverRank }} 名</b></p>
        </template>
        <p v-else class="result-sub bad-text">{{ submitError || '成绩未上传' }}</p>

        <div v-if="board.length" class="rank-box">
          <h3>全 服 榜</h3>
          <div class="rank-head"><span>#</span><span>玩家</span><span>答对</span><span>得分</span><span>用时</span></div>
          <div v-for="r in board" :key="r.id" class="rank-row">
            <span class="rk-no">{{ r.rank }}</span>
            <span class="rk-name">{{ r.nickname }}</span>
            <span class="rk-prof">{{ r.correct }}/{{ r.total }}</span>
            <span class="rk-score">{{ r.score }}</span>
            <span class="rk-result">{{ fmtMs(r.elapsedMs) }}</span>
          </div>
        </div>
      </template>

      <template v-else>
        <div class="final-score">{{ localScore }}</div>
        <p class="result-sub">答对 {{ correctCount }} / {{ round.length }} 题 · 用时 {{ fmtClock(elapsed) }}</p>
        <p class="result-sub dim-text">自测成绩仅记录在本机，不计入全服榜</p>
      </template>

      <!-- 巅峰对决 · 段位（登录后展示，未登录隐藏） -->
      <div v-if="loggedIn" class="elo-box">
        <h3>巅 峰 对 决 · 段 位</h3>
        <div class="elo-main">
          <div class="elo-num">{{ myRating }}</div>
          <div class="elo-meta">
            <span class="elo-tier">{{ ratingTier(myRating) }}</span>
            <span class="elo-label">对决评级</span>
          </div>
        </div>
        <p v-if="ratingMatches > 0" class="elo-sub">对决战绩 · 胜 {{ ratingWins }} / 总 {{ ratingMatches }}</p>
        <p v-else class="elo-sub dim-text">尚无对决记录 · 评级由对决胜负累积</p>

        <div class="elo-opp">
          <div class="elo-opp-title">候选对手（水平相近）</div>
          <div v-if="opponents.length" class="elo-opp-list">
            <div v-for="o in opponents" :key="o.id" class="elo-opp-row">
              <span class="elo-opp-name">旅人 #{{ o.id }}</span>
              <span class="elo-opp-rating">{{ o.rating }}</span>
            </div>
          </div>
          <div v-else class="elo-opp-empty">暂无候选对手</div>
        </div>
      </div>

      <div class="actions">
        <button class="btn btn-primary" @click="start">再 来 一 局</button>
        <button class="btn btn-ghost" @click="back">返 回 源 堡</button>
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
.duel-desc { font-size: 13px; line-height: 2; color: var(--muted-light); text-align: center; margin-bottom: 16px; }

.mode-line { display: flex; align-items: center; justify-content: center; gap: 10px; flex-wrap: wrap; margin-bottom: 16px; }
.mode-tag {
  padding: 3px 12px; border-radius: 12px; font-size: 12px; letter-spacing: 2px;
  color: var(--muted-light); border: 1px solid rgba(138,138,146,0.4);
}
.mode-tag.official { color: var(--gold-bright); border-color: var(--gold); background: rgba(201,164,92,0.14); }
.mode-sub { font-size: 11px; color: var(--muted); letter-spacing: 1px; }
.start-btn { width: 100%; }
.live-btn { margin-top: 10px; }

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
.opt.picked { border-color: var(--gold); background: rgba(201,164,92,0.12); }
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

.final-score { text-align: center; font-size: 44px; font-weight: 700; color: var(--gold-bright); margin: 6px 0; }
.result-sub { text-align: center; font-size: 13px; color: var(--muted-light); letter-spacing: 2px; margin-bottom: 8px; }
.result-sub .rank-hl { color: var(--gold-bright); }
.result-sub.bad-text { color: #d08d8d; }
.result-sub.dim-text { color: var(--muted); font-size: 12px; }
.actions { display: flex; gap: 12px; margin: 16px 0 0; }
.actions .btn { flex: 1; }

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

/* 巅峰对决 · 段位 */
.elo-box { margin-top: 20px; padding: 14px 16px; border-radius: 12px; background: rgba(20,20,26,0.5); border: 1px solid rgba(201,164,92,0.28); }
.elo-box h3 { font-size: 14px; color: var(--gold); letter-spacing: 3px; margin-bottom: 10px; }
.elo-main { display: flex; align-items: baseline; gap: 14px; }
.elo-num { font-size: 34px; font-weight: 700; color: var(--gold-bright); font-variant-numeric: tabular-nums; }
.elo-meta { display: flex; flex-direction: column; gap: 2px; }
.elo-tier { font-size: 13px; color: var(--gold-bright); letter-spacing: 2px; }
.elo-label { font-size: 11px; color: var(--muted); letter-spacing: 1px; }
.elo-sub { margin-top: 6px; font-size: 12px; color: var(--muted-light); letter-spacing: 1px; }
.elo-sub.dim-text { color: var(--muted); }
.elo-opp { margin-top: 12px; padding-top: 10px; border-top: 1px dashed rgba(138,138,146,0.3); }
.elo-opp-title { font-size: 12px; color: var(--muted-light); letter-spacing: 2px; margin-bottom: 8px; }
.elo-opp-list { display: flex; flex-direction: column; gap: 6px; }
.elo-opp-row { display: flex; align-items: center; justify-content: space-between; padding: 7px 10px; border-radius: 8px; background: rgba(20,20,26,0.5); border: 1px solid rgba(138,138,146,0.25); font-size: 12px; }
.elo-opp-name { color: var(--paper); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.elo-opp-rating { color: var(--gold-bright); font-variant-numeric: tabular-nums; }
.elo-opp-empty { font-size: 12px; color: var(--muted); letter-spacing: 1px; }
</style>
