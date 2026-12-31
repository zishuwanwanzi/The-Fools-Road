<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useGame, reviewWrong, pushToast, MASTERY_THRESHOLD } from '../store/game'
import { api, hasUserToken } from '../api'
import { questionBank } from '../data/questionBank'

const router = useRouter()
const game = useGame()

const tab = ref('pending') // pending（待复习）/ mastered（已掌握）

// 后端错题本（渐进对接）：登录且拉到数据时优先展示后端，否则退回本地存档
const remoteCards = ref([])
const remoteLoaded = ref(false)

// 到期需复习的错题数与最薄弱学科（登录时并行拉取，失败静默）
const dueCount = ref(0)
const weakList = ref([])

// 相似错题推荐缓存：cardKey → 推荐列表（作答后按 TF-IDF 相似度拉取）
const similarMap = reactive({})

// 统一卡片唯一标识：本地错题用 key（subject||question），后端卡片用 chapterId||quizKey||mode
function cardKey(w) {
  return w.key || `${w.chapterId || ''}||${w.quizKey || ''}||${w.mode || ''}`
}

// 后端卡片 → 页面统一形状（沿用本地字段名，key 由 quizKey 拼出，复用现有渲染与判分逻辑）
function toCardShape(card) {
  return {
    key: `${card.chapterId || ''}||${card.quizKey || ''}||${card.mode || ''}`,
    subject: card.subject || '未分类',
    question: card.question || '',
    options: card.options || [],
    answer: card.answer,
    explain: card.explain || '',
    type: card.type || 'choice',
    wrongCount: card.wrongCount ?? 1,
    mastery: card.mastery ?? 0,
    // 订正门槛 2 次：老数据 mastery 已达门槛但未标记的也算已订正
    mastered: !!card.mastered || (card.mastery ?? 0) >= MASTERY_THRESHOLD,
    chapterId: card.chapterId || '',
    quizKey: card.quizKey || '',
    mode: card.mode || ''
  }
}

onMounted(async () => {
  if (!hasUserToken()) return
  try {
    const res = await api.wrongBook.list()
    const cards = res?.data?.cards || []
    remoteCards.value = cards.map(toCardShape)
  } catch {
    // 后端未启动或接口异常：静默退回本地错题本
    remoteCards.value = []
  } finally {
    remoteLoaded.value = true
  }
  // 到期复习 + 推荐补强：并行拉取，各自失败静默，不影响错题本展示
  const [dueRes, weakRes] = await Promise.allSettled([
    api.wrongBook.due(),
    api.recommend.weak()
  ])
  if (dueRes.status === 'fulfilled') dueCount.value = (dueRes.value?.data?.cards || []).length
  if (weakRes.status === 'fulfilled') weakList.value = weakRes.value?.data?.list || []
})

// 展示来源：登录且拉到后端错题 → 后端；否则本地（渐进对接，不破坏老玩家）
const source = computed(() => {
  if (hasUserToken() && remoteLoaded.value && remoteCards.value.length) return remoteCards.value
  return game.wrongBook
})

// 是否已订正完成（连续答对达 2 次；订正后记录仍保留可见）
function isMastered(w) {
  return !!w.mastered || (Number(w.mastery) || 0) >= MASTERY_THRESHOLD
}

const pending = computed(() => source.value.filter((w) => !isMastered(w)))
const mastered = computed(() => source.value.filter((w) => isMastered(w)))
const list = computed(() => (tab.value === 'pending' ? pending.value : mastered.value))

// 推荐补强一句话：未接触（rate=null）标注「尚未涉猎」
const recommendText = computed(() => {
  if (!weakList.value.length) return ''
  const names = weakList.value.map((w) => {
    const n = w.name || w.subject || '未知学科'
    return w.rate === null ? `${n}（尚未涉猎）` : n
  })
  return `可优先补强「${names.join('」「')}」`
})

// 当前展开重做的题目 key；同一时刻只展开一道
const openKey = ref(null)

// 每道题的作答状态：key -> { picked, revealed, correct, fill, orderPicked }
const attempts = reactive({})

function stateFor(w) {
  const k = cardKey(w)
  if (!attempts[k]) {
    attempts[k] = { picked: '', revealed: false, correct: false, fill: '', orderPicked: [] }
  }
  return attempts[k]
}

function toggle(w) {
  const k = cardKey(w)
  if (openKey.value === k) {
    openKey.value = null
  } else {
    openKey.value = k
    resetAttempt(w)
    loadSimilar(w)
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

// 卡片复习状态乐观更新（服务端返回后用权威值覆盖）
function bumpCard(w, correct) {
  if (correct) {
    w.mastery = Math.min(MASTERY_THRESHOLD, (Number(w.mastery) || 0) + 1)
    if (w.mastery >= MASTERY_THRESHOLD) w.mastered = true
  } else {
    w.wrongCount = (Number(w.wrongCount) || 0) + 1
    w.mastery = 0
    w.mastered = false
  }
}

// 复习一次错题：本地存档 + 后端错题本同步 + 页面展示卡片立即更新
// 订正完成的门槛为连续答对 2 次；完成后卡片转入「已订正」，但仍保留在记录中可查看
function handleReview(w, correct) {
  const wasMastered = isMastered(w)
  const usingRemote = hasUserToken() && remoteLoaded.value && remoteCards.value.length > 0
  if (usingRemote && w.chapterId && w.quizKey) {
    bumpCard(w, correct)
    // 本地存档同步（错题本按 subject||question 存储，key 不同时不会命中）
    reviewWrong(cardKey(w), correct)
    api.wrongBook.review(w.chapterId, w.quizKey, w.mode, correct)
      .then((r) => {
        const card = r && r.data && r.data.card
        if (card) Object.assign(w, toCardShape(card))
      })
      .catch(() => { /* 后端不可用：保留乐观更新 */ })
  } else {
    reviewWrong(cardKey(w), correct)
  }
  if (correct && !wasMastered && isMastered(w)) {
    pushToast(`✦ 订正完成 · 已移入「已订正」记录（曾错 ${w.wrongCount} 次）`, 'achieve')
  }
  loadSimilar(w)
}

// 本地兜底相似度（服务端相似题不可用/本地错题本时才用）：汉字二元切词余弦
function bigrams(text) {
  const s = String(text || '').replace(/\s+/g, '')
  const out = []
  for (let i = 0; i < s.length - 1; i++) out.push(s.slice(i, i + 2))
  return out
}
function bankToLocalItem(q, score) {
  const options = (q.options || []).map((text, i) => ({ key: String.fromCharCode(65 + i), text }))
  const answer = typeof q.answer === 'number' ? String.fromCharCode(65 + q.answer) : q.answer
  return {
    key: 'bank:' + q.id,
    source: 'bank',
    subject: q.subject || '408题库',
    question: q.question || '',
    options,
    answer,
    explain: q.explain || '',
    score
  }
}

function localSimilar(w, limit = 4) {
  const base = bigrams(w.question)
  if (!base.length) return []
  const baseSet = new Set(base)
  const curKey = cardKey(w)
  const overlap = (text) => {
    const other = new Set(bigrams(text))
    let hit = 0
    for (const t of baseSet) if (other.has(t)) hit += 1
    return hit
  }
  const fromWrong = game.wrongBook
    .filter((x) => cardKey(x) !== curKey)
    .map((x) => ({
      ...x,
      score: overlap(x.question),
      source: 'wrong',
      options: (x.type || 'choice') === 'choice' ? (x.options || []) : [],
      answer: (x.type || 'choice') === 'choice' ? (x.answer || '') : '',
      explain: x.explain || ''
    }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => ({ key: cardKey(x), source: 'wrong', subject: x.subject || '未分类', question: x.question, options: x.options, answer: x.answer, explain: x.explain, score: x.score }))

  const out = fromWrong.slice()
  if (out.length < limit) {
    const bankHits = questionBank
      .filter((q) => q.question !== w.question)
      .map((q) => ({ q, score: overlap(q.question) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => (b.score - a.score) || ((b.q.subject === w.subject ? 1 : 0) - (a.q.subject === w.subject ? 1 : 0)))
      .slice(0, limit - out.length)
    for (const { q, score } of bankHits) out.push(bankToLocalItem(q, score))
  }
  return out
}

// 相似错题推荐：从错题本中找与当前题面最相似的其它题（TF-IDF 优先，失败/为空时本地兜底）
async function loadSimilar(w) {
  const k = cardKey(w)
  if (similarMap[k]) return
  let list = []
  if (hasUserToken() && w.chapterId && w.quizKey) {
    try {
      const r = await api.recommend.similar({ chapterId: w.chapterId, quizKey: w.quizKey, mode: w.mode, limit: 4 })
      list = (r && r.data && r.data.list) || []
    } catch {
      list = []
    }
  }
  if (!list.length) list = localSimilar(w)
  similarMap[k] = list
  // 预先初始化每道相似题的作答状态，避免渲染阶段动态创建响应式字段
  for (const simp of list) {
    if (!similarStates[simp.key]) similarStates[simp.key] = { open: false, picked: '', revealed: false, correct: false }
  }
}

// ===== 相似题作答（直接内联作答推荐出来的相似题） =====
const similarStates = reactive({})
function similarState(simp) {
  if (!similarStates[simp.key]) similarStates[simp.key] = { open: false, picked: '', revealed: false, correct: false }
  return similarStates[simp.key]
}
function toggleSimilar(simp) {
  const st = similarState(simp)
  st.open = !st.open
  if (st.open) { st.picked = ''; st.revealed = false; st.correct = false }
}
function pickSimilar(simp, key) {
  const st = similarState(simp)
  if (st.revealed) return
  st.picked = key
  st.revealed = true
  st.correct = key === simp.answer
}
function similarOptClass(simp, key) {
  const st = similarState(simp)
  if (!st.revealed) return ''
  if (key === simp.answer) return 'correct'
  if (key === st.picked) return 'wrong'
  return 'dim'
}
function similarRetry(simp) {
  const st = similarState(simp)
  st.picked = ''; st.revealed = false; st.correct = false
}
function similarRightText(simp) {
  const hit = (simp.options || []).find((o) => o.key === simp.answer)
  return hit ? hit.text : (simp.answer || '')
}

// 点击相似封印物：切到对应标签页并展开该错题
function openSimilar(simp) {
  const key = `${simp.chapterId || ''}||${simp.quizKey || ''}||${simp.mode || ''}`
  const card = source.value.find((x) => cardKey(x) === key)
  if (!card) return
  tab.value = card.mastered ? 'mastered' : 'pending'
  openKey.value = key
}

// choice：点选判对错
function pick(w, key) {
  const s = stateFor(w)
  if (s.revealed) return
  s.picked = key
  s.revealed = true
  s.correct = key === w.answer
  handleReview(w, s.correct)
}

// fill：输入判对错
function submitFill(w) {
  const s = stateFor(w)
  if (s.revealed || !s.fill.trim()) return
  s.revealed = true
  s.correct = s.fill.trim() === String(w.answer)
  handleReview(w, s.correct)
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
  handleReview(w, s.correct)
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
      <!-- 到期复习提示 -->
      <div v-if="dueCount > 0" class="sr-due">灰雾翻涌，{{ dueCount }} 道封印物已到复苏之期，等待降服。</div>

      <!-- 推荐补强 -->
      <div v-if="weakList.length" class="sr-hint"><span class="sr-hint-label">愚者低语</span>{{ recommendText }}</div>

      <!-- 统计与切换 -->
      <div class="sr-top">
        <div class="sr-stat">
          <div class="sr-stat-num">{{ pending.length }}</div>
          <div class="sr-stat-label">待订正（复习）</div>
        </div>
        <div class="sr-stat">
          <div class="sr-stat-num">{{ mastered.length }}</div>
          <div class="sr-stat-label">已订正</div>
        </div>
        <div class="sr-stat">
          <div class="sr-stat-num">{{ source.length }}</div>
          <div class="sr-stat-label">档案总数</div>
        </div>
      </div>

      <div class="sr-tabs">
        <button class="sr-tab" :class="{ active: tab === 'pending' }" @click="tab = 'pending'">
          待订正 <b>{{ pending.length }}</b>
        </button>
        <button class="sr-tab" :class="{ active: tab === 'mastered' }" @click="tab = 'mastered'">
          已订正（曾错记录） <b>{{ mastered.length }}</b>
        </button>
      </div>

      <!-- 空状态 -->
      <div v-if="!list.length" class="sr-empty">
        <div class="sr-empty-mark">◈</div>
        <p v-if="tab === 'pending'">没有待订正的错题。答错的题目会化作「封印物档案」收容在此，等待你重新降服。</p>
        <p v-else>还没有已订正的档案。连续答对 {{ MASTERY_THRESHOLD }} 次即可标记订正完成，曾经的错题记录会保留在此。</p>
      </div>

      <!-- 错题列表 -->
      <div class="sr-list">
        <div v-for="w in list" :key="cardKey(w)" class="sr-card" :class="{ mastered: isMastered(w) }">
          <div class="sr-card-head" @click="toggle(w)">
            <div class="sr-card-top">
              <span class="sr-tag">{{ w.subject }}</span>
              <span v-if="isMastered(w)" class="sr-done">✓ 订正完成</span>
            </div>
            <div class="sr-question">{{ w.question }}</div>
            <div class="sr-meta">
              <span class="sr-count">曾错 {{ w.wrongCount }} 次</span>
              <span class="sr-mastery" v-if="isMastered(w)">已订正 · 连续答对 {{ MASTERY_THRESHOLD }} 次</span>
              <span class="sr-mastery" v-else>订正进度 {{ w.mastery }} / {{ MASTERY_THRESHOLD }}</span>
              <span class="sr-arrow">{{ openKey === cardKey(w) ? '收起' : '重做 / 回顾' }}</span>
            </div>
          </div>

          <!-- 重做区 -->
          <div v-if="openKey === cardKey(w)" class="sr-review">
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
              <div v-if="isMastered(w)" class="sr-mastered-note">◈ 连续答对 {{ MASTERY_THRESHOLD }} 次，已订正完成；错题记录仍保留在此可回顾。</div>
              <div v-else class="sr-mastered-note">还需连续答对 {{ MASTERY_THRESHOLD - w.mastery }} 次即可标记订正完成。</div>
              <button class="btn btn-ghost sr-retry" @click="retry(w)">再 答 一 次</button>
            </div>

            <!-- 相似封印物：AI 相似度推荐，可直接作答（错题本内优先 + 408 题库补足） -->
            <div v-if="similarMap[cardKey(w)] && similarMap[cardKey(w)].length" class="sr-similar">
              <div class="sr-similar-title">相似封印物 · AI 同类强化（点击题目直接作答）</div>
              <div class="sr-similar-list">
                <div v-for="simp in similarMap[cardKey(w)]" :key="simp.key" class="sr-similar-card">
                  <button class="sr-similar-item" @click="toggleSimilar(simp)">
                    <span class="sr-similar-subject">{{ simp.subject }}</span>
                    <span class="sr-similar-q">{{ simp.question }}</span>
                    <span class="sr-similar-go">{{ similarState(simp).open ? '收起' : '作答' }}</span>
                  </button>
                  <div v-if="similarState(simp).open" class="sr-similar-review">
                    <template v-if="simp.options && simp.options.length">
                      <div class="sr-options">
                        <button
                          v-for="o in simp.options" :key="o.key" class="sr-opt"
                          :class="similarOptClass(simp, o.key)"
                          :disabled="similarState(simp).revealed"
                          @click="pickSimilar(simp, o.key)"
                        >
                          <span class="sr-opt-key">{{ o.key }}</span>
                          <span class="sr-opt-text">{{ o.text }}</span>
                        </button>
                      </div>
                      <div v-if="similarState(simp).revealed" class="sr-feedback" :class="similarState(simp).correct ? 'ok' : 'bad'">
                        <div class="sr-verdict">{{ similarState(simp).correct ? '✦ 降服成功' : '✧ 再度失控' }}</div>
                        <div class="sr-answer">正确：{{ similarRightText(simp) }}</div>
                        <div v-if="simp.explain" class="sr-explain">{{ simp.explain }}</div>
                        <button class="btn btn-ghost sr-retry" @click="similarRetry(simp)">再 答 一 次</button>
                      </div>
                    </template>
                    <template v-else>
                      <p class="sr-explain">该相似题暂无选项，可点击下方打开原错题回顾。</p>
                      <button class="btn btn-ghost sr-retry" @click="openSimilar(simp)">打开原错题</button>
                    </template>
                  </div>
                </div>
              </div>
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
.sr-due {
  max-width: 760px;
  margin: 0 auto 12px;
  padding: 11px 14px;
  font-size: 13px;
  letter-spacing: 1px;
  color: #d08d8d;
  border: 1px solid rgba(138, 58, 58, 0.55);
  border-radius: 10px;
  background: linear-gradient(90deg, rgba(138, 58, 58, 0.16), rgba(138, 58, 58, 0.05));
  box-shadow: inset 0 0 18px rgba(138, 58, 58, 0.12);
}
.sr-hint {
  max-width: 760px;
  margin: 0 auto 14px;
  padding: 11px 14px;
  font-size: 13px;
  letter-spacing: 1px;
  color: var(--paper);
  border: 1px solid var(--gold-dim);
  border-radius: 10px;
  background: linear-gradient(90deg, rgba(201, 164, 92, 0.1), rgba(201, 164, 92, 0.02));
}
.sr-hint-label { color: var(--gold-bright); margin-right: 6px; font-weight: 600; }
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
.sr-similar { margin-top: 12px; padding-top: 10px; border-top: 1px dashed rgba(201, 164, 92, 0.25); }
.sr-similar-title { font-size: 11px; letter-spacing: 2px; color: var(--gold); margin-bottom: 8px; }
.sr-similar-list { display: flex; flex-direction: column; gap: 6px; }
.sr-similar-item { display: flex; align-items: center; gap: 8px; text-align: left; width: 100%; padding: 9px 10px; border: none; border-radius: 0; background: transparent; cursor: pointer; }
.sr-similar-item:hover { background: rgba(201, 164, 92, 0.1); }
.sr-similar-subject { flex-shrink: 0; font-size: 10px; padding: 1px 6px; border: 1px solid rgba(201, 164, 92, 0.4); border-radius: 8px; color: var(--gold-bright); }
.sr-similar-q { font-size: 12px; color: var(--muted-light); line-height: 1.5; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; flex: 1; }
.sr-similar-card { border: 1px solid rgba(138, 138, 146, 0.22); border-radius: 9px; background: rgba(138, 138, 146, 0.04); overflow: hidden; }
.sr-similar-go { flex-shrink: 0; font-size: 11px; color: var(--gold-bright); padding: 1px 7px; border: 1px solid rgba(201, 164, 92, 0.4); border-radius: 8px; }
.sr-similar-review { padding: 10px 12px 12px; border-top: 1px dashed rgba(201, 164, 92, 0.22); background: rgba(20, 20, 26, 0.35); }
.sr-similar-review .sr-feedback { margin-top: 10px; }
.sr-retry { margin-top: 12px; width: 100%; }

@media (max-width: 900px) {
  .sr-head { padding: 18px 16px 8px; }
  .sr-body { padding: 12px 16px 28px; }
}
</style>
