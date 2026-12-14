<script setup>
import { ref, computed } from 'vue'
import {
  useGame,
  answerCorrect,
  answerWrong,
  useAbility,
  calmDown,
  comboMultiplier,
  recordWrong,
  recordSubjectCorrect,
  recordQuestionStat,
  isFirstAttempt
} from '../store/game'
import { professions } from '../data/professions'
import { abilityNames, abilityConfig } from '../data/achievements'
import { chapterById } from '../data/chapters'
import { classifySubject, SUBJECTS } from '../data/radar'
import { api, hasUserToken } from '../api'

const props = defineProps({
  quiz: { type: Object, required: true },
  mode: { type: String, default: 'learn' },
  quizKey: { type: String, default: '' }
})
const emit = defineEmits(['continue'])
const game = useGame()

const answered = ref(false)
const correct = ref(false)
const answer = ref('')
const orderPicked = ref([])
const multiStep = ref(0)
const multiAllDone = ref(false)
const lastGain = ref(0)
const lastPenalty = ref(0)
const lastMult = ref(1)
const showOverload = ref(false)
const excluded = ref([])
const hintText = ref('')
const abilityMsg = ref('')
const abilityMsgType = ref('')

const isMulti = computed(() => props.quiz.type === 'multi')
const curStep = computed(() => (isMulti.value ? props.quiz.steps[multiStep.value] : null))
const curOptions = computed(() => (isMulti.value ? curStep.value.options : props.quiz.options))
const curAnswer = computed(() => (isMulti.value ? curStep.value.answer : props.quiz.answer))
const curExplain = computed(() => (isMulti.value ? curStep.value.explain : props.quiz.explain))
const showNextStep = computed(() => isMulti.value && answered.value && !multiAllDone.value)
const showContinue = computed(() => answered.value && (!isMulti.value || multiAllDone.value))

const isChoiceLike = computed(() => props.quiz.type === 'choice' || isMulti.value)
const profession = computed(() => professions.find((p) => p.name === game.profession))
const isHardcore = computed(() => game.difficulty === 'hardcore')

function abilityName(kind) {
  return abilityNames[game.profession]?.[kind] || abilityConfig[kind].label
}
const abilityCost = (kind) => abilityConfig[kind].cost

/** 本命学科场景：灵性消耗 −30%（题目未标注时按所在章节学科推断） */
const isNativeField = computed(() => {
  if (!profession.value) return false
  const chapterSubject = chapterById(game.progress)?.subject || ''
  const field = `${props.quiz.field || ''}${props.quiz.subject || ''}${chapterSubject}`
  return field.includes(profession.value.subject)
})

const multNow = computed(() => comboMultiplier())

// ===== 上报后端（AI 幕后学习玩家数据，火后即忘，失败不阻断答题） =====
// 难度映射：题目分值 → IRT 难度标度（简单 -1 / 中档 0 / 难题 1）
function difficultyOf(score) {
  if (score <= 10) return -1
  if (score <= 20) return 0
  return 1
}

// 学科 key → 中文名（推荐系统按中文名聚合）
function subjectNameOf(kpId) {
  return SUBJECTS.find((s) => s.key === kpId)?.name || props.quiz.subject || ''
}

// 答题后上报后端：DKT 掌握度 + IRT 能力估计 + 推荐系统答题记录
function reportAnswerToBackend(ok) {
  if (!hasUserToken()) return
  const kpId = classifySubject(props.quiz.subject)
  if (!kpId) return
  const difficulty = difficultyOf(props.quiz.score)
  api.ai.recordMastery(kpId, ok).catch(() => {})
  api.adaptive.answer(kpId, difficulty, ok).catch(() => {})
  api.recommend.answer(game.progress, props.quizKey, props.mode, subjectNameOf(kpId), ok).catch(() => {})
}

function apply(ok, base) {
  const first = isFirstAttempt(game.progress, props.quizKey, props.mode)
  recordQuestionStat(game.progress, props.quizKey, props.mode, props.quiz, ok)
  reportAnswerToBackend(ok)
  if (ok) {
    const res = answerCorrect(base, first)
    lastGain.value = res.gain
    lastMult.value = res.multiplier
    const sk = classifySubject(props.quiz.subject)
    if (sk) recordSubjectCorrect(sk)
  } else {
    const res = answerWrong()
    lastPenalty.value = res.penalty
    if (res.overloaded) showOverload.value = true
  }
}

// 答错时写入封印室错题本（封印物档案）
function recordMistake(myAnswer) {
  const subject = props.quiz.subject
  const question = isMulti.value ? curStep.value.question : props.quiz.question
  const options = isMulti.value ? curStep.value.options : props.quiz.options
  const answer = curAnswer.value
  const explain = curExplain.value
  const type = isMulti.value ? curStep.value.type : props.quiz.type

  recordWrong({
    chapterId: game.progress,
    subject,
    question,
    options,
    answer,
    myAnswer,
    explain,
    type
  })

  // 后端错题本（火后即忘，失败不阻断）
  if (hasUserToken()) {
    api.wrongBook.record(game.progress, props.quizKey, props.mode, subject, question, options, answer, explain, type).catch(() => {})
  }
}

function pickChoice(key) {
  if (answered.value || excluded.value.includes(key)) return
  answer.value = key
  answered.value = true
  correct.value = key === curAnswer.value
  if (!correct.value) recordMistake(key)
  const s = isMulti.value ? Math.round(props.quiz.score / props.quiz.steps.length) : props.quiz.score
  apply(correct.value, s)
  if (isMulti.value && multiStep.value === props.quiz.steps.length - 1) multiAllDone.value = true
}
function submitFill() {
  if (answered.value) return
  answered.value = true
  correct.value = answer.value.trim() === String(props.quiz.answer)
  if (!correct.value) recordMistake(answer.value.trim())
  apply(correct.value, props.quiz.score)
}
function pickOrder(key) {
  if (answered.value) return
  if (orderPicked.value.includes(key)) orderPicked.value = orderPicked.value.filter((k) => k !== key)
  else orderPicked.value.push(key)
}
function orderText(key) {
  return props.quiz.options.find((o) => o.key === key)?.text || key
}
function submitOrder() {
  if (answered.value) return
  const a = props.quiz.answer
  correct.value = orderPicked.value.length === a.length && orderPicked.value.every((k, i) => k === a[i])
  answered.value = true
  if (!correct.value) recordMistake([...orderPicked.value])
  apply(correct.value, props.quiz.score)
}
function nextStep() {
  multiStep.value += 1
  answered.value = false
  correct.value = false
  answer.value = ''
  hintText.value = ''
  excluded.value = []
  abilityMsg.value = ''
}
function optClass(key) {
  if (excluded.value.includes(key)) return 'dim excluded'
  if (!answered.value) return ''
  if (key === curAnswer.value) return 'correct'
  if (key === answer.value) return 'wrong'
  return 'dim'
}
function orderOptClass(key) {
  return orderPicked.value.includes(key) ? 'selected' : ''
}

/** 动用能力：扣灵性（不足则透支） */
function tryAbility(kind) {
  const r = useAbility(kind, isNativeField.value)
  if (!r.ok) {
    abilityMsg.value = r.reason
    abilityMsgType.value = 'bad'
    return false
  }
  abilityMsg.value =
    r.overdraft > 0
      ? `灵性不足，透支 ${r.overdraft} 点 · 失控值 +${r.overdraft * 3}`
      : `消耗灵性 ${r.cost} 点`
  abilityMsgType.value = r.overdraft > 0 ? 'bad' : 'ok'
  return true
}

function doInsight() {
  if (answered.value) return
  if (!tryAbility('insight')) return
  hintText.value = curExplain.value || '（此处没有更多线索）'
}

function doExclude() {
  if (answered.value) return
  if (!isChoiceLike.value) {
    if (!tryAbility('insight')) return
    hintText.value = curExplain.value || '（此处没有更多线索）'
    return
  }
  const wrongKeys = curOptions.value
    .filter((o) => o.key !== curAnswer.value && !excluded.value.includes(o.key))
    .map((o) => o.key)
  if (!wrongKeys.length) {
    abilityMsg.value = '已无可排除的错误选项'
    abilityMsgType.value = 'bad'
    return
  }
  if (!tryAbility('exclude')) return
  excluded.value.push(wrongKeys[0])
}

function doReveal() {
  if (answered.value) return
  if (!isChoiceLike.value && props.quiz.type !== 'fill' && props.quiz.type !== 'order') return
  if (!tryAbility('reveal')) return
  if (props.quiz.type === 'fill') hintText.value = `真相：${props.quiz.answer}`
  else if (props.quiz.type === 'order') hintText.value = `正确顺序：${props.quiz.answer.map(orderText).join(' → ')}`
  else hintText.value = `正确选项：${curAnswer.value}`
}

function acknowledgeOverload() {
  showOverload.value = false
  calmDown()
}
</script>

<template>
  <div class="quiz-panel">
    <div class="q-head">
      <span class="q-subject">{{ quiz.subject }}</span>
      <span class="q-mode">{{ mode === 'learn' ? '学习模式' : '娱乐模式' }} · {{ isHardcore ? '硬核' : '休闲' }}</span>
    </div>

    <!-- 状态条 -->
    <div class="q-status">
      <span class="qs"><i class="dot blue"></i>灵性 {{ game.spirituality }}</span>
      <span class="qs"><i class="dot red"></i>失控 {{ game.lossOfControl }}</span>
      <span class="qs">连击 <b class="gold">×{{ game.combo }}</b><em v-if="multNow > 1">·{{ multNow }}倍</em></span>
      <span class="qs">积分 <b>{{ game.score }}</b></span>
    </div>

    <div class="q-question">{{ quiz.question }}</div>
    <div v-if="isMulti" class="q-progress">第 {{ multiStep + 1 }} / {{ quiz.steps.length }} 步</div>

    <!-- 单选 / 多步选择 -->
    <div v-if="quiz.type === 'choice' || isMulti" class="q-options">
      <button
        v-for="o in curOptions"
        :key="o.key"
        class="q-opt"
        :class="optClass(o.key)"
        :disabled="excluded.includes(o.key)"
        @click="pickChoice(o.key)"
      >
        <span class="q-opt-key">{{ o.key }}</span>
        <span class="q-opt-text">{{ o.text }}</span>
      </button>
    </div>

    <!-- 填空 -->
    <div v-else-if="quiz.type === 'fill'" class="q-fill">
      <input v-model="answer" class="q-input" type="text" inputmode="numeric" placeholder="输入答案…" @keyup.enter="submitFill" />
      <button class="btn btn-primary" @click="submitFill">确 定</button>
    </div>

    <!-- 排序 -->
    <div v-else-if="quiz.type === 'order'" class="q-order">
      <div class="q-order-picked">
        <span v-for="(k, i) in orderPicked" :key="k" class="q-seq" @click="pickOrder(k)">{{ i + 1 }}. {{ orderText(k) }}</span>
        <span v-if="!orderPicked.length" class="q-order-empty">依次点击下方线索，还原先后顺序</span>
      </div>
      <div class="q-options">
        <button
          v-for="o in quiz.options"
          :key="o.key"
          class="q-opt q-opt-order"
          :class="orderOptClass(o.key)"
          @click="pickOrder(o.key)"
        >
          {{ o.text }}
        </button>
      </div>
      <button class="btn btn-primary q-submit" :disabled="orderPicked.length !== quiz.answer.length" @click="submitOrder">确 定 顺 序</button>
    </div>

    <!-- 职业能力 -->
    <div v-if="!answered && profession" class="q-abilities">
      <div class="q-prof">职业 · {{ profession.name }} <span>（本命 {{ profession.subject }}）</span></div>
      <div class="ab-row">
        <button class="q-ability" @click="doInsight">
          <span class="ab-name">{{ abilityName('insight') }}</span>
          <span class="ab-cost">灵性 {{ isNativeField ? Math.round(abilityCost('insight') * 0.7) : abilityCost('insight') }}</span>
        </button>
        <button class="q-ability" @click="doExclude">
          <span class="ab-name">{{ abilityName('exclude') }}</span>
          <span class="ab-cost">灵性 {{ isNativeField ? Math.round(abilityCost('exclude') * 0.7) : abilityCost('exclude') }}</span>
        </button>
        <button v-if="!isHardcore" class="q-ability" @click="doReveal">
          <span class="ab-name">{{ abilityName('reveal') }}</span>
          <span class="ab-cost">灵性 {{ isNativeField ? Math.round(abilityCost('reveal') * 0.7) : abilityCost('reveal') }}</span>
        </button>
      </div>
      <div v-if="abilityMsg" class="ab-msg" :class="abilityMsgType">{{ abilityMsg }}</div>
      <div v-if="hintText" class="q-hint">✦ {{ hintText }}</div>
    </div>

    <!-- 反馈 -->
    <div v-if="answered" class="q-feedback" :class="correct ? 'ok' : 'bad'">
      <div class="q-verdict">{{ correct ? '✦ 正确' : '✧ 错误' }}</div>
      <div class="q-explain">{{ curExplain }}</div>
      <div class="q-delta" :class="correct ? 'ok' : 'bad'">
        <template v-if="correct">
          积分 +{{ lastGain }}<span v-if="lastMult > 1" class="mult">（连击 {{ lastMult }} 倍）</span>
        </template>
        <template v-else>失控值 +{{ lastPenalty }}</template>
      </div>
    </div>

    <!-- 失控事件 -->
    <div v-if="showOverload" class="q-overload">
      <div class="ov-title">失控</div>
      <div class="ov-text">理智的弦崩断了。但你并未失去进度——这只是提醒你，去「封印室」复习薄弱之处，冷静之后重新出发。</div>
      <button class="btn btn-primary ov-btn" @click="acknowledgeOverload">我 明 白 了</button>
    </div>

    <button v-if="showNextStep" class="btn btn-primary q-next" @click="nextStep">下 一 步</button>
    <button v-else-if="showContinue" class="btn btn-primary q-next" @click="emit('continue')">继 续</button>
  </div>
</template>

<style scoped>
.quiz-panel {
  width: min(580px, 92vw);
  max-height: 86vh;
  overflow-y: auto;
  padding: 22px 24px;
  border-radius: 14px;
  background: linear-gradient(180deg, rgba(35, 32, 39, 0.97), rgba(27, 26, 32, 0.97));
  border: 1px solid var(--line);
  box-shadow: 0 24px 70px rgba(0, 0, 0, 0.6), inset 0 0 40px rgba(201, 164, 92, 0.04);
}
.q-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; }
.q-subject { font-size: 13px; letter-spacing: 2px; color: var(--gold-bright); }
.q-mode { font-size: 11px; color: var(--muted); letter-spacing: 1px; }

.q-status {
  display: flex; flex-wrap: wrap; gap: 10px; align-items: center;
  padding: 8px 10px; margin-bottom: 12px; border-radius: 8px;
  background: rgba(20, 20, 26, 0.55); border: 1px solid rgba(138, 138, 146, 0.2);
  font-size: 11px; color: var(--muted-light); letter-spacing: 1px;
}
.qs { display: inline-flex; align-items: center; gap: 4px; }
.qs b { color: var(--paper); }
.qs b.gold { color: var(--gold-bright); }
.qs em { font-style: normal; color: var(--success); }
.dot { width: 7px; height: 7px; border-radius: 50%; display: inline-block; }
.dot.blue { background: #5a7a9a; box-shadow: 0 0 6px #5a7a9a; }
.dot.red { background: #8a3a3a; box-shadow: 0 0 6px #8a3a3a; }

.q-question { font-size: 15px; line-height: 1.9; color: var(--paper); margin-bottom: 14px; }
.q-progress { font-size: 12px; color: var(--muted-light); margin-bottom: 10px; letter-spacing: 1px; }
.q-options { display: flex; flex-direction: column; gap: 9px; }
.q-opt {
  display: flex; align-items: center; gap: 12px; text-align: left;
  padding: 12px 14px; border-radius: 9px; font-size: 14px; color: var(--paper);
  background: rgba(20, 20, 26, 0.6); border: 1px solid rgba(138, 138, 146, 0.3);
  transition: border-color 0.15s, background 0.15s;
}
.q-opt:hover { border-color: var(--gold); }
.q-opt:disabled { cursor: not-allowed; }
.q-opt-key {
  flex-shrink: 0; width: 22px; height: 22px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-size: 12px; color: var(--gold-bright); border: 1px solid var(--gold-dim);
}
.q-opt-text { line-height: 1.5; }
.q-opt.correct { border-color: var(--success); background: rgba(90, 122, 74, 0.18); }
.q-opt.correct .q-opt-key { color: #cde3b8; border-color: #7a9a6a; }
.q-opt.wrong { border-color: var(--danger); background: rgba(138, 58, 58, 0.18); }
.q-opt.dim { opacity: 0.45; }
.q-opt.excluded { opacity: 0.3; text-decoration: line-through; }
.q-opt-order { justify-content: center; }
.q-opt-order.selected { border-color: var(--gold); background: rgba(201, 164, 92, 0.14); }
.q-fill { display: flex; gap: 10px; }
.q-input {
  flex: 1; padding: 12px 14px; border-radius: 8px; font-size: 15px;
  background: rgba(20, 20, 26, 0.7); border: 1px solid rgba(201, 164, 92, 0.28); color: var(--paper);
}
.q-input:focus { border-color: var(--gold); }
.q-order-picked { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; min-height: 30px; }
.q-seq {
  padding: 5px 10px; border-radius: 6px; font-size: 12px; color: var(--gold-bright);
  background: rgba(201, 164, 92, 0.12); border: 1px solid var(--gold-dim); cursor: pointer;
}
.q-order-empty { font-size: 12px; color: var(--muted); align-self: center; }
.q-submit { width: 100%; margin-top: 12px; }

.q-abilities { margin-top: 14px; padding-top: 12px; border-top: 1px dashed rgba(138, 138, 146, 0.25); }
.q-prof { font-size: 11px; color: var(--muted); letter-spacing: 1px; margin-bottom: 8px; }
.q-prof span { color: var(--muted-light); }
.ab-row { display: flex; gap: 8px; }
.q-ability {
  flex: 1; display: flex; flex-direction: column; align-items: center; gap: 3px;
  padding: 9px 6px; border-radius: 8px; cursor: pointer;
  background: rgba(201, 164, 92, 0.08); border: 1px solid rgba(201, 164, 92, 0.3);
  transition: border-color 0.15s, background 0.15s, transform 0.15s;
}
.q-ability:hover { border-color: var(--gold); background: rgba(201, 164, 92, 0.16); transform: translateY(-1px); }
.ab-name { font-size: 13px; color: var(--gold-bright); letter-spacing: 1px; }
.ab-cost { font-size: 10px; color: var(--muted); }
.ab-msg { margin-top: 8px; font-size: 11px; letter-spacing: 1px; }
.ab-msg.ok { color: var(--muted-light); }
.ab-msg.bad { color: #d08d8d; }
.q-hint {
  margin-top: 8px; padding: 8px 10px; border-radius: 7px; font-size: 12px; line-height: 1.7;
  color: #e3d6b6; background: rgba(201, 164, 92, 0.08); border-left: 2px solid var(--gold);
}

.q-feedback { margin-top: 16px; padding: 12px 14px; border-radius: 9px; }
.q-feedback.ok { background: rgba(90, 122, 74, 0.14); border: 1px solid rgba(90, 122, 74, 0.5); }
.q-feedback.bad { background: rgba(138, 58, 58, 0.14); border: 1px solid rgba(138, 58, 58, 0.5); }
.q-verdict { font-size: 16px; font-weight: 600; letter-spacing: 2px; margin-bottom: 6px; }
.q-feedback.ok .q-verdict { color: #a8d08d; }
.q-feedback.bad .q-verdict { color: #d08d8d; }
.q-explain { font-size: 13px; line-height: 1.8; color: var(--paper-2); }
.q-delta { margin-top: 6px; font-size: 12px; letter-spacing: 1px; }
.q-delta.ok { color: #a8d08d; }
.q-delta.bad { color: #d08d8d; }
.q-delta .mult { color: var(--gold-bright); }

.q-overload {
  margin-top: 14px; padding: 14px; border-radius: 9px;
  background: rgba(138, 58, 58, 0.16); border: 1px solid rgba(138, 58, 58, 0.6);
}
.ov-title { font-size: 15px; letter-spacing: 4px; color: #d08d8d; margin-bottom: 6px; }
.ov-text { font-size: 12px; line-height: 1.8; color: var(--paper-2); margin-bottom: 8px; }
.ov-btn { width: 100%; }

.q-next { width: 100%; margin-top: 14px; }
</style>
