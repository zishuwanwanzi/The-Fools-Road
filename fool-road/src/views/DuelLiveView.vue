<script setup>
import { ref, computed, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { useGame, pushToast } from '../store/game'
import { api, hasUserToken, getCurrentUser } from '../api'

const router = useRouter()
const game = useGame()

// ===== 实时对决：匹配 → 同题抢答 → 实时比分 → 结算 =====
// 题目答案只存服务端，前端不做本地判分，对错一律以 answer 接口返回的 correct 为准。
const phase = ref('idle') // idle / matching / playing / finished
const loggedIn = ref(hasUserToken())

const roomId = ref('')
const opponent = ref({ id: null, name: '' })   // 对手（id 用于区分事件归属）
const questions = ref([])                      // 配对成功时后端下发的不含答案题目
const index = ref(0)
const total = ref(0)
const question = ref(null)                     // 当前题 { id, question, options }
const myScore = ref(0)
const oppScore = ref(0)
const myFeedback = ref(null)                   // { correct, gained, answered } 我的作答反馈
const oppState = ref(null)                     // { answered, correct } 对手作答状态
const pickedKey = ref('')
const result = ref(null)                       // 结算 { winnerId, draw, scores, ratings }
const busy = ref(false)
const starting = ref(false)                    // 匹配请求进行中，防重复发起

let controller = null   // SSE 的 AbortController
let retryTimer = null   // 排队 SSE 掉线后的重连定时器
let decoder = null
let buf = ''            // SSE 半包缓冲

const myId = (getCurrentUser() && getCurrentUser().id) || null

const myName = computed(() => game.nickname || '旅人')
const oppName = computed(() => (opponent.value && opponent.value.name) || '对手')

// 用「对手 id」作为锚点区分双方（配对响应必带 opponent，比依赖本地用户 id 更可靠）
function isOpponent(id) {
  return opponent.value && opponent.value.id != null && Number(id) === Number(opponent.value.id)
}

// 把按玩家 id 键控的对象（scores / ratings）拆成「我的 / 对手的」两份
function splitByPlayer(obj) {
  let mine = null
  let opp = null
  for (const k in obj) {
    if (isOpponent(k)) opp = obj[k]
    else mine = obj[k]
  }
  return { mine, opp }
}

// ===== 匹配 =====
async function start() {
  if (!loggedIn.value) { pushToast('请先登录再进行实时对决', 'error'); return }
  if (starting.value || phase.value === 'matching') return
  starting.value = true
  resetForMatch()
  try {
    const res = await api.duelLive.match(myName.value)
    const r = (res && res.data) || {}
    handleMatchResult(r)
  } catch (e) {
    phase.value = 'idle'
    pushToast((e && e.message) || '匹配失败', 'error')
  } finally {
    starting.value = false
  }
}

function resetForMatch() {
  phase.value = 'matching'
  stopStream()
  clearTimeout(retryTimer)
  retryTimer = null
  roomId.value = ''
  opponent.value = { id: null, name: '' }
  questions.value = []
  question.value = null
  index.value = 0
  total.value = 0
  myScore.value = 0
  oppScore.value = 0
  myFeedback.value = null
  oppState.value = null
  pickedKey.value = ''
  result.value = null
}

function handleMatchResult(r) {
  if (!r) { phase.value = 'idle'; return }
  if (r.queued) {
    // 排队中：开排队 SSE 等 matched 事件（后端配对后主动广播，不再轮询 match）
    phase.value = 'matching'
    startStream()
    return
  }
  if (r.roomId) {
    roomId.value = r.roomId
    opponent.value = r.opponent || { id: null, name: '对手' }
    questions.value = Array.isArray(r.questions) ? r.questions : []
    total.value = questions.value.length
    if (questions.value.length) {
      index.value = 0
      question.value = questions.value[0]
    }
    phase.value = 'playing'
    startStream()
  }
}

// ===== SSE 订阅（fetch 流式，因为要带 Authorization 头，EventSource 不支持）=====
async function startStream() {
  stopStream()
  const token = localStorage.getItem('fool_road_user_token_v1') || ''
  // 有房间走房间订阅，排队阶段走 userId 订阅（等 matched 事件）
  const qs = roomId.value
    ? `roomId=${encodeURIComponent(roomId.value)}`
    : `userId=${encodeURIComponent(myId != null ? myId : 'me')}`
  controller = new AbortController()
  try {
    const res = await fetch(`/api/duel-live/stream?${qs}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal
    })
    if (!res.ok || !res.body) throw new Error('订阅对局失败')
    decoder = new TextDecoder('utf-8')
    buf = ''
    const reader = res.body.getReader()
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      handleChunk(decoder.decode(value, { stream: true }))
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return
    // 连接中断但仍在局中：提示即可，结算/对手事件仍由接口兜底
    if (phase.value === 'playing') {
      pushToast('实时连接中断，正在重连', 'error')
    } else if (phase.value === 'matching') {
      // 排队订阅掉线：稍后重连（不是轮询，只在断线时触发）
      scheduleReconnect()
    }
  }
}

function scheduleReconnect() {
  clearTimeout(retryTimer)
  retryTimer = setTimeout(() => {
    if (phase.value === 'matching') startStream()
  }, 2000)
}

// 按 \n\n 切帧，处理跨 chunk 的半包
function handleChunk(text) {
  buf += text
  let at
  while ((at = buf.indexOf('\n\n')) >= 0) {
    const block = buf.slice(0, at)
    buf = buf.slice(at + 2)
    if (block.trim()) parseEvent(block)
  }
}

function parseEvent(block) {
  let data = ''
  for (let line of block.split('\n')) {
    if (line.endsWith('\r')) line = line.slice(0, -1)
    if (line.startsWith(':')) continue // 心跳等注释行，忽略
    if (line.startsWith('data:')) data += line.slice(5).trimStart()
  }
  if (!data) return
  try {
    const msg = JSON.parse(data)
    const ev = msg && msg.event
    const payload = (msg && msg.data) || {}
    dispatch(ev, payload)
  } catch { /* 忽略无法解析的帧 */ }
}

function dispatch(ev, d) {
  switch (ev) {
    case 'matched': handleMatched(d); break              // 配对成功（排队订阅收到后进入房间）
    case 'question': handleQuestion(d); break            // 后端推送新题（不含答案）
    case 'opponent-answered': handleOpponentAnswered(d); break
    case 'result': handleResult(d); break                // 后端推送结算
    case 'answer': handleAnswer(d); break                // 房间快照（供对账）
    case 'cancel': handleCancel(d); break
    default: break
  }
}

function handleQuestion(d) {
  const q = (d && (d.question || d)) || null
  if (!q || !q.question) return
  question.value = q
  if (typeof d.index === 'number') index.value = d.index
  myFeedback.value = null
  oppState.value = null
  pickedKey.value = ''
}

// 配对成功：进入房间，把排队订阅切换成房间订阅（同一套 fetch 流，只换查询参数）
function handleMatched(d) {
  if (!d || !d.roomId) return
  roomId.value = d.roomId
  opponent.value = d.opponent || { id: null, name: '对手' }
  questions.value = Array.isArray(d.questions) ? d.questions : []
  total.value = typeof d.total === 'number' ? d.total : questions.value.length
  index.value = typeof d.index === 'number' ? d.index : 0
  question.value = d.question || (questions.value.length ? questions.value[index.value] : null)
  phase.value = 'playing'
  startStream()
}

function handleOpponentAnswered(d) {
  if (!d) return
  oppState.value = { answered: true, correct: !!d.correct }
  if (typeof d.score === 'number') oppScore.value = d.score
}

// 实际后端广播的 answer 事件：{ userId, correct, score, settled, room }
function handleAnswer(d) {
  if (!d) return
  if (d.settled) { handleResult(d.settled); return }
  if (d.room) applyRoom(d.room)
  if (isOpponent(d.userId)) {
    oppState.value = { answered: true, correct: !!d.correct }
  } else if (d.userId != null) {
    // 自己作答的广播，用于对账比分（与 HTTP 响应同源，绝对覆盖不重复加）
    if (!myFeedback.value) myFeedback.value = { correct: !!d.correct, gained: d.score || 0, answered: true }
  }
}

// 用房间快照绝对对账比分与题号，避免重复计分
function applyRoom(room) {
  if (Array.isArray(room.players)) {
    for (const p of room.players) {
      if (isOpponent(p.id)) oppScore.value = Number(p.score) || 0
      else myScore.value = Number(p.score) || 0
    }
  }
  if (typeof room.index === 'number' && room.index !== index.value) {
    index.value = room.index
    myFeedback.value = null
    oppState.value = null
    pickedKey.value = ''
  }
  if (room.question) question.value = room.question
  if (typeof room.total === 'number') total.value = room.total
}

function handleResult(d) {
  if (!d) return
  result.value = d
  if (d.scores) {
    const { mine, opp } = splitByPlayer(d.scores)
    if (mine != null) myScore.value = mine
    if (opp != null) oppScore.value = opp
  }
  phase.value = 'finished'
  stopStream()
}

function handleCancel(d) {
  if (!d) return
  // 对手退出对局
  if (isOpponent(d.userId)) {
    result.value = { cancelled: true }
    phase.value = 'finished'
    stopStream()
  }
}

function stopStream() {
  if (controller) {
    try { controller.abort() } catch { /* 已断开 */ }
    controller = null
  }
}

// ===== 作答 =====
async function pick(key) {
  if (!roomId.value || busy.value) return
  if (myFeedback.value && myFeedback.value.answered) return // 已答对这题，等对手
  busy.value = true
  pickedKey.value = key
  try {
    const res = await api.duelLive.answer(roomId.value, key)
    const r = (res && res.data) || {}
    myFeedback.value = { correct: !!r.correct, gained: Number(r.score) || 0, answered: !!r.answered }
    if (r.settled) { handleResult(r.settled); return }
  } catch (e) {
    pickedKey.value = ''
    pushToast((e && e.message) || '作答失败', 'error')
  } finally {
    busy.value = false
  }
}

function quit() {
  clearTimeout(retryTimer)
  retryTimer = null
  stopStream()
  const r = roomId.value
  const p = r ? api.duelLive.cancel(r) : api.duelLive.cancel(null)
  p.catch(() => {})
  roomId.value = ''
  phase.value = 'idle'
}

function again() { start() }
function back() { router.push('/peak-duel') }

// ===== 结算展示 =====
const verdict = computed(() => {
  const r = result.value
  if (!r) return ''
  if (r.cancelled) return '对 手 离 开'
  if (r.draw) return '平 局'
  if (r.winnerId != null && isOpponent(r.winnerId)) return '惜 败'
  return '胜 利'
})

const myRatingDelta = computed(() => {
  const r = result.value
  if (!r || !r.ratings) return null
  return splitByPlayer(r.ratings).mine || null
})

const statusText = computed(() => {
  const f = myFeedback.value
  if (f) {
    return f.correct ? `你答对了 +${f.gained} 分 · 等待对手作答` : '你答错了 · 等待对手作答'
  }
  if (oppState.value) {
    return oppState.value.correct ? '对手已答对 · 轮到你了' : '对手已作答 · 轮到你了'
  }
  return '先答对者得分更高 · 先 +2 / 后 +1'
})

function optClass(key) {
  if (!myFeedback.value) return pickedKey.value === key ? 'picked' : ''
  if (key === pickedKey.value) return myFeedback.value.correct ? 'correct' : 'wrong'
  return 'dim'
}

onBeforeUnmount(() => {
  clearTimeout(retryTimer)
  retryTimer = null
  stopStream()
  // 离开页面时尽力退出对局 / 排队（失败忽略）
  const r = roomId.value
  if (r) api.duelLive.cancel(r).catch(() => {})
  else if (phase.value === 'matching') api.duelLive.cancel(null).catch(() => {})
})
</script>

<template>
  <div class="page duel">
    <div class="fog-bg"></div>

    <header class="top">
      <button class="back-btn" @click="back">⌂ 源 堡</button>
      <span class="scene-tag">实 时 对 决</span>
      <span class="seq-tag">序列 {{ game.sequence }}</span>
    </header>

    <!-- 待机 -->
    <div v-if="phase === 'idle'" class="panel idle">
      <div class="duel-mark">✦</div>
      <h2 class="duel-title">实时对决</h2>
      <p v-if="loggedIn" class="duel-desc">
        与另一位旅人同题抢答，五题定胜负。<br />
        先答对者得 2 分、后答对者得 1 分，答错不得分。
      </p>
      <p v-else class="duel-desc">实时对决需登录账号，与全服旅人同题竞技。</p>

      <button v-if="loggedIn" class="btn btn-primary start-btn" :disabled="starting" @click="start">{{ starting ? '正在匹配…' : '开 始 实 时 对 决' }}</button>
      <button v-else class="btn btn-primary start-btn" @click="router.push('/login')">前 往 登 录</button>
    </div>

    <!-- 排队中 -->
    <div v-else-if="phase === 'matching'" class="panel idle">
      <div class="duel-mark spin">⋆</div>
      <h2 class="duel-title">等待对手…</h2>
      <p class="duel-desc">正在灰雾中为你寻找另一位旅人</p>
      <button class="btn btn-ghost start-btn" @click="quit">取 消 匹 配</button>
    </div>

    <!-- 对局 -->
    <div v-else-if="phase === 'playing' && question" class="panel play">
      <div class="scoreboard">
        <div class="side me">
          <span class="side-name">我 · {{ myName }}</span>
          <span class="side-score">{{ myScore }}</span>
        </div>
        <div class="side vs"><span class="vs-mark">VS</span></div>
        <div class="side opp">
          <span class="side-name">{{ oppName }}</span>
          <span class="side-score">{{ oppScore }}</span>
        </div>
      </div>

      <div class="round-info">第 {{ index + 1 }} / {{ total }} 题</div>
      <div class="question">{{ question.question }}</div>

      <div class="options">
        <button
          v-for="o in question.options" :key="o.key"
          class="opt" :class="optClass(o.key)"
          :disabled="!!myFeedback || busy" @click="pick(o.key)"
        >
          <span class="opt-key">{{ o.key }}</span>
          <span class="opt-text">{{ o.text }}</span>
        </button>
      </div>

      <div class="status" :class="{ ok: myFeedback && myFeedback.correct }">{{ statusText }}</div>
    </div>

    <!-- 结算 -->
    <div v-else-if="phase === 'finished'" class="panel result">
      <div class="duel-mark">✦</div>
      <h2 class="duel-title">{{ verdict }}</h2>

      <div class="final-row">
        <div class="final-side">
          <span class="final-name">我 · {{ myName }}</span>
          <span class="final-score">{{ myScore }}</span>
        </div>
        <span class="final-colon">:</span>
        <div class="final-side">
          <span class="final-name">{{ oppName }}</span>
          <span class="final-score">{{ oppScore }}</span>
        </div>
      </div>

      <p v-if="!result.cancelled && myRatingDelta" class="result-sub">
        评级 {{ myRatingDelta.before }} → {{ myRatingDelta.after }}
      </p>

      <div class="actions">
        <button class="btn btn-primary" @click="again">再 来 一 局</button>
        <button class="btn btn-ghost" @click="back">返 回</button>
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
.duel-mark.spin { animation: spin 1.6s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
.duel-title { text-align: center; font-size: 24px; letter-spacing: 6px; color: var(--gold-bright); margin: 10px 0 14px; }
.duel-desc { font-size: 13px; line-height: 2; color: var(--muted-light); text-align: center; margin-bottom: 16px; }
.start-btn { width: 100%; }

.scoreboard { display: flex; align-items: center; justify-content: center; gap: 28px; padding: 14px 16px; border-radius: 12px; background: rgba(20,20,26,0.55); border: 1px solid rgba(138,138,146,0.25); margin-bottom: 14px; }
.side { display: flex; flex-direction: column; align-items: center; gap: 2px; min-width: 0; }
.side-name { font-size: 12px; color: var(--muted-light); letter-spacing: 1px; max-width: 150px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.side-score { font-size: 28px; font-weight: 700; color: var(--gold-bright); font-variant-numeric: tabular-nums; }
.vs-mark { font-size: 13px; color: var(--muted); letter-spacing: 2px; }

.round-info { font-size: 12px; color: var(--muted-light); letter-spacing: 1px; margin-bottom: 8px; }
.question { font-size: 15px; line-height: 1.9; color: var(--paper); margin-bottom: 16px; }

.options { display: flex; flex-direction: column; gap: 9px; }
.opt {
  display: flex; align-items: center; gap: 12px; text-align: left;
  padding: 12px 14px; border-radius: 9px; font-size: 14px; color: var(--paper);
  background: rgba(20,20,26,0.6); border: 1px solid rgba(138,138,146,0.3);
  transition: border-color 0.15s, background 0.15s;
}
.opt:hover:not(:disabled) { border-color: var(--gold); }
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

.status { margin-top: 16px; padding: 10px 14px; border-radius: 9px; font-size: 13px; color: var(--muted-light); letter-spacing: 1px; background: rgba(20,20,26,0.5); border: 1px solid rgba(138,138,146,0.3); text-align: center; }
.status.ok { color: #a8d08d; border-color: rgba(90,122,74,0.45); }

.final-row { display: flex; align-items: center; justify-content: center; gap: 22px; margin: 10px 0 14px; }
.final-side { display: flex; flex-direction: column; align-items: center; gap: 4px; min-width: 0; }
.final-name { font-size: 12px; color: var(--muted-light); letter-spacing: 1px; max-width: 150px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.final-score { font-size: 40px; font-weight: 700; color: var(--gold-bright); font-variant-numeric: tabular-nums; }
.final-colon { font-size: 22px; color: var(--muted); }
.result-sub { text-align: center; font-size: 13px; color: var(--muted-light); letter-spacing: 2px; margin-bottom: 8px; }
.actions { display: flex; gap: 12px; margin: 16px 0 0; }
.actions .btn { flex: 1; }
</style>
