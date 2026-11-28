<script setup>
import { ref, reactive, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useGame, reviewWrong, MASTERY_THRESHOLD } from '../store/game'

const router = useRouter()
const game = useGame()

const tab = ref('pending') // pending（待复习）/ mastered（已掌握）

const pending = computed(() => game.wrongBook.filter((w) => !w.mastered))
const mastered = computed(() => game.wrongBook.filter((w) => w.mastered))
const list = computed(() => (tab.value === 'pending' ? pending.value : mastered.value))

// 当前展开重做的题目 key；同一时刻只展开一道
const openKey = ref(null)

// 每道题的作答状态：key -> { picked, revealed, correct, fill, orderPicked }
const attempts = reactive({})

function stateFor(w) {
  if (!attempts[w.key]) {
    attempts[w.key] = { picked: '', revealed: false, correct: false, fill: '', orderPicked: [] }
  }
  return attempts[w.key]
}

function toggle(w) {
  if (openKey.value === w.key) {
    openKey.value = null
  } else {
    openKey.value = w.key
    resetAttempt(w)
  }
}

function resetAttempt(w) {
  const s = stateFor(w)
  s.picked = ''
  s.revealed = false
  s.correct = false
  s.fill = ''
  s.orderPicked = []
}

const isFill = (w) => w.type === 'fill'
const isOrder = (w) => w.type === 'order'

function answerText(w, key) {
  return w.options.find((o) => o.key === key)?.text || key
}

// choice：点选判对错
function pick(w, key) {
  const s = stateFor(w)
  if (s.revealed) return
  s.picked = key
  s.revealed = true
  s.correct = key === w.answer
  reviewWrong(w.key, s.correct)
}

// fill：输入判对错
function submitFill(w) {
  const s = stateFor(w)
  if (s.revealed || !s.fill.trim()) return
  s.revealed = true
  s.correct = s.fill.trim() === String(w.answer)
  reviewWrong(w.key, s.correct)
}

// order：点选排序后判对错
function pickOrder(w, key) {
  const s = stateFor(w)
  if (s.revealed) return
  if (s.orderPicked.includes(key)) s.orderPicked = s.orderPicked.filter((k) => k !== key)
  else s.orderPicked.push(key)
}
function submitOrder(w) {
  const s = stateFor(w)
  if (s.revealed) return
  if (s.orderPicked.length !== w.answer.length) return
  s.revealed = true
  s.correct = s.orderPicked.every((k, i) => k === w.answer[i])
  reviewWrong(w.key, s.correct)
}

function retry(w) {
  resetAttempt(w)
}

function optClass(w, key) {
  const s = stateFor(w)
  if (!s.revealed) return ''
  if (key === w.answer) return 'correct'
  if (key === s.picked) return 'wrong'
  return 'dim'
}

function orderOptClass(w, key) {
  return stateFor(w).orderPicked.includes(key) ? 'selected' : ''
}

// 正确答案的展示文本
function rightAnswerText(w) {
  if (isOrder(w)) return w.answer.map((k) => answerText(w, k)).join(' → ')
  if (isFill(w)) return String(w.answer)
  return answerText(w, w.answer)
}

function back() {
  router.push('/sourceburg')
}
</script>

<template>
  <div class="page sr">
    <div class="fog-bg"></div>

    <header class="sr-head">
      <button class="btn btn-ghost sr-back" @click="back">← 返回源堡</button>
      <div class="sr-title">
        <h2>封印室</h2>
        <p>月亮 · 埃姆林 · 封印物档案</p>
      </div>
    </header>

    <div class="sr-body">
      <!-- 统计与切换 -->
      <div class="sr-top">
        <div class="sr-stat">
          <div class="sr-stat-num">{{ pending.length }}</div>
          <div class="sr-stat-label">待封印（复习）</div>
        </div>
        <div class="sr-stat">
          <div class="sr-stat-num">{{ mastered.length }}</div>
          <div class="sr-stat-label">已掌握</div>
        </div>
        <div class="sr-stat">
          <div class="sr-stat-num">{{ game.wrongBook.length }}</div>
          <div class="sr-stat-label">档案总数</div>
        </div>
      </div>

      <div class="sr-tabs">
        <button class="sr-tab" :class="{ active: tab === 'pending' }" @click="tab = 'pending'">
          待复习 <b>{{ pending.length }}</b>
        </button>
        <button class="sr-tab" :class="{ active: tab === 'mastered' }" @click="tab = 'mastered'">
          已掌握 <b>{{ mastered.length }}</b>
        </button>
      </div>

      <!-- 空状态 -->
      <div v-if="!list.length" class="sr-empty">
        <div class="sr-empty-mark">◈</div>
        <p v-if="tab === 'pending'">没有待封印的错题。答错的题目会化作「封印物档案」收容在此，等待你重新降服。</p>
        <p v-else>还没有已掌握的档案。连续答对 {{ MASTERY_THRESHOLD }} 次，封印物便会归于平静。</p>
      </div>

      <!-- 错题列表 -->
      <div class="sr-list">
        <div v-for="w in list" :key="w.key" class="sr-card" :class="{ mastered: w.mastered }">
          <div class="sr-card-head" @click="toggle(w)">
            <div class="sr-card-top">
              <span class="sr-tag">{{ w.subject }}</span>
              <span v-if="w.mastered" class="sr-done">已掌握</span>
            </div>
            <div class="sr-question">{{ w.question }}</div>
            <div class="sr-meta">
              <span class="sr-count">封印 {{ w.wrongCount }} 次</span>
              <span class="sr-mastery">掌握 {{ w.mastery }} / {{ MASTERY_THRESHOLD }}</span>
              <span class="sr-arrow">{{ openKey === w.key ? '收起' : '重做 / 回顾' }}</span>
            </div>
          </div>

          <!-- 重做区 -->
          <div v-if="openKey === w.key" class="sr-review">
            <!-- choice -->
            <div v-if="!isFill(w) && !isOrder(w)" class="sr-options">
              <button
                v-for="o in w.options"
                :key="o.key"
                class="sr-opt"
                :class="optClass(w, o.key)"
                :disabled="stateFor(w).revealed"
                @click="pick(w, o.key)"
              >
                <span class="sr-opt-key">{{ o.key }}</span>
                <span class="sr-opt-text">{{ o.text }}</span>
              </button>
            </div>

            <!-- fill -->
            <div v-else-if="isFill(w)" class="sr-fill">
              <input
                v-model="stateFor(w).fill"
                class="sr-input"
                type="text"
                inputmode="numeric"
                placeholder="输入答案…"
                @keyup.enter="submitFill(w)"
              />
              <button class="btn btn-primary" @click="submitFill(w)">确 定</button>
            </div>

            <!-- order -->
            <div v-else class="sr-order">
              <div class="sr-order-picked">
                <span v-for="(k, i) in stateFor(w).orderPicked" :key="k" class="sr-seq" @click="pickOrder(w, k)">{{ i + 1 }}. {{ answerText(w, k) }}</span>
                <span v-if="!stateFor(w).orderPicked.length" class="sr-order-empty">依次点击下方线索，还原先后顺序</span>
              </div>
              <div class="sr-options">
                <button
                  v-for="o in w.options"
                  :key="o.key"
                  class="sr-opt sr-opt-order"
                  :class="orderOptClass(w, o.key)"
                  @click="pickOrder(w, o.key)"
                >
                  {{ o.text }}
                </button>
              </div>
              <button
                class="btn btn-primary sr-submit"
                :disabled="stateFor(w).orderPicked.length !== w.answer.length"
                @click="submitOrder(w)"
              >确 定 顺 序</button>
            </div>

            <!-- 判对错反馈 -->
            <div v-if="stateFor(w).revealed" class="sr-feedback" :class="stateFor(w).correct ? 'ok' : 'bad'">
              <div class="sr-verdict">{{ stateFor(w).correct ? '✦ 降服成功' : '✧ 再度失控' }}</div>
              <div class="sr-answer">正确：{{ rightAnswerText(w) }}</div>
              <div class="sr-explain">{{ w.explain }}</div>
              <div v-if="w.mastered" class="sr-mastered-note">◈ 连续答对，封印物已归于平静（已掌握）。</div>
              <div v-else class="sr-mastered-note">还需连续答对 {{ MASTERY_THRESHOLD - w.mastery }} 次方可掌握。</div>
              <button class="btn btn-ghost sr-retry" @click="retry(w)">再 答 一 次</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.sr-head {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 22px 26px 10px;
}
.sr-back { flex-shrink: 0; padding: 8px 16px; font-size: 13px; letter-spacing: 1px; }
.sr-title h2 { font-size: 22px; letter-spacing: 6px; color: var(--gold-bright); font-weight: 600; }
.sr-title p { font-size: 12px; color: var(--muted); letter-spacing: 2px; margin-top: 2px; }

.sr-body {
  position: relative;
  z-index: 1;
  flex: 1;
  overflow-y: auto;
  padding: 12px 28px 32px;
}
.sr-top {
  max-width: 760px;
  margin: 0 auto 16px;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}
.sr-stat {
  text-align: center;
  padding: 14px 10px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: linear-gradient(180deg, rgba(35, 32, 39, 0.7), rgba(27, 26, 32, 0.7));
}
.sr-stat-num { font-size: 24px; color: var(--gold-bright); font-weight: 600; }
.sr-stat-label { font-size: 11px; color: var(--muted); letter-spacing: 2px; margin-top: 4px; }

.sr-tabs {
  max-width: 760px;
  margin: 0 auto 18px;
  display: flex;
  gap: 8px;
}
.sr-tab {
  flex: 1;
  padding: 10px 16px;
  border-radius: 10px;
  font-size: 14px;
  letter-spacing: 2px;
  color: var(--muted-light);
  border: 1px solid var(--line);
  background: rgba(27, 26, 32, 0.6);
  transition: border-color 0.18s ease, color 0.18s ease, background 0.18s ease;
}
.sr-tab b { color: var(--gold); }
.sr-tab.active { color: var(--gold-bright); border-color: var(--gold); background: rgba(201, 164, 92, 0.1); }

.sr-empty {
  max-width: 760px;
  margin: 40px auto;
  text-align: center;
  color: var(--muted-light);
}
.sr-empty-mark { font-size: 34px; color: var(--gold-dim); margin-bottom: 12px; }
.sr-empty p { font-size: 13px; line-height: 2; letter-spacing: 1px; }

.sr-list {
  max-width: 760px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.sr-card {
  border: 1px solid var(--line);
  border-radius: 13px;
  background: linear-gradient(180deg, rgba(35, 32, 39, 0.9), rgba(27, 26, 32, 0.9));
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
  overflow: hidden;
}
.sr-card.mastered { border-color: rgba(90, 122, 74, 0.45); }
.sr-card-head { padding: 16px 18px; cursor: pointer; transition: background 0.18s ease; }
.sr-card-head:hover { background: rgba(201, 164, 92, 0.04); }
.sr-card-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 8px; }
.sr-tag {
  font-size: 11px;
  letter-spacing: 1px;
  color: var(--gold-bright);
  padding: 3px 9px;
  border-radius: 6px;
  border: 1px solid var(--gold-dim);
  background: rgba(201, 164, 92, 0.08);
}
.sr-done { font-size: 11px; color: #a8d08d; letter-spacing: 1px; }
.sr-question { font-size: 14px; line-height: 1.8; color: var(--paper); }
.sr-meta { display: flex; align-items: center; gap: 14px; margin-top: 10px; font-size: 11px; color: var(--muted); letter-spacing: 1px; }
.sr-count { color: #d08d8d; }
.sr-mastery { color: var(--muted-light); }
.sr-arrow { margin-left: auto; color: var(--gold); }

.sr-review { padding: 14px 18px 18px; border-top: 1px dashed rgba(201, 164, 92, 0.25); background: rgba(20, 20, 26, 0.4); }
.sr-options { display: flex; flex-direction: column; gap: 8px; }
.sr-opt {
  display: flex; align-items: center; gap: 12px; text-align: left;
  padding: 11px 13px; border-radius: 9px; font-size: 13px; color: var(--paper);
  background: rgba(20, 20, 26, 0.6); border: 1px solid rgba(138, 138, 146, 0.3);
  transition: border-color 0.15s, background 0.15s;
}
.sr-opt:hover:not(:disabled) { border-color: var(--gold); }
.sr-opt:disabled { cursor: not-allowed; }
.sr-opt-key {
  flex-shrink: 0; width: 22px; height: 22px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-size: 12px; color: var(--gold-bright); border: 1px solid var(--gold-dim);
}
.sr-opt-text { line-height: 1.5; }
.sr-opt.correct { border-color: var(--success); background: rgba(90, 122, 74, 0.18); }
.sr-opt.correct .sr-opt-key { color: #cde3b8; border-color: #7a9a6a; }
.sr-opt.wrong { border-color: var(--danger); background: rgba(138, 58, 58, 0.18); }
.sr-opt.dim { opacity: 0.45; }
.sr-opt-order { justify-content: center; }
.sr-opt-order.selected { border-color: var(--gold); background: rgba(201, 164, 92, 0.14); }

.sr-fill { display: flex; gap: 10px; }
.sr-input {
  flex: 1; padding: 11px 13px; border-radius: 8px; font-size: 14px;
  background: rgba(20, 20, 26, 0.7); border: 1px solid rgba(201, 164, 92, 0.28); color: var(--paper);
}
.sr-input:focus { border-color: var(--gold); }

.sr-order-picked { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; min-height: 30px; }
.sr-seq {
  padding: 5px 10px; border-radius: 6px; font-size: 12px; color: var(--gold-bright);
  background: rgba(201, 164, 92, 0.12); border: 1px solid var(--gold-dim); cursor: pointer;
}
.sr-order-empty { font-size: 12px; color: var(--muted); align-self: center; }
.sr-submit { width: 100%; margin-top: 12px; }

.sr-feedback { margin-top: 14px; padding: 12px 14px; border-radius: 9px; }
.sr-feedback.ok { background: rgba(90, 122, 74, 0.14); border: 1px solid rgba(90, 122, 74, 0.5); }
.sr-feedback.bad { background: rgba(138, 58, 58, 0.14); border: 1px solid rgba(138, 58, 58, 0.5); }
.sr-verdict { font-size: 15px; font-weight: 600; letter-spacing: 2px; margin-bottom: 6px; }
.sr-feedback.ok .sr-verdict { color: #a8d08d; }
.sr-feedback.bad .sr-verdict { color: #d08d8d; }
.sr-answer { font-size: 13px; color: var(--gold-bright); margin-bottom: 4px; }
.sr-explain { font-size: 13px; line-height: 1.8; color: var(--paper-2); }
.sr-mastered-note { margin-top: 8px; font-size: 11px; color: var(--muted-light); letter-spacing: 1px; }
.sr-retry { margin-top: 12px; width: 100%; }

@media (max-width: 900px) {
  .sr-head { padding: 18px 16px 8px; }
  .sr-body { padding: 12px 16px 28px; }
}
</style>
