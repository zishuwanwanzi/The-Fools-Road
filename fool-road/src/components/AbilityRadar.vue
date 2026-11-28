<script setup>
import { ref, computed } from 'vue'
import { useGame } from '../store/game'
import {
  SUBJECTS,
  ATTRIBUTES,
  calcSubjectAbility,
  calcAttribute,
  classifySubject,
  powerStars
} from '../data/radar'
import RadarChart from './RadarChart.vue'

const props = defineProps({
  show: { type: Boolean, default: false }
})
const emit = defineEmits(['close'])

const game = useGame()
const tab = ref('subject')

const subjectAxes = SUBJECTS.map((s) => ({ key: s.key, name: s.name }))
const attrAxes = ATTRIBUTES.map((a) => ({ key: a.key, name: a.name }))

const subjectRes = computed(() =>
  calcSubjectAbility({
    career: game.profession,
    identity: game.modernIdentity,
    chapterProgress: game.chapterProgress,
    subjectCorrect: game.subjectCorrect
  })
)
const attrRes = computed(() =>
  calcAttribute({
    tarot: game.tarotIdentity,
    identity: game.modernIdentity,
    sequence: game.sequence,
    lossOfControl: game.lossOfControl,
    combo: game.combo
  })
)

const nativeKey = computed(() => SUBJECTS.find((s) => s.profession === game.profession)?.key || '')
const nativeName = computed(() => SUBJECTS.find((s) => s.key === nativeKey.value)?.name || '—')

const stars = computed(() => powerStars(subjectRes.value.values))

const subjectDiag = computed(() => {
  const vals = subjectRes.value.values
  const entries = SUBJECTS.map((s) => ({ key: s.key, name: s.name, v: vals[s.key] }))
  const max = entries.reduce((a, b) => (b.v > a.v ? b : a), entries[0])
  const min = entries.reduce((a, b) => (b.v < a.v ? b : a), entries[0])
  const pending = game.wrongBook.filter((w) => !w.mastered && classifySubject(w.subject) === min.key).length
  return { max, min, pending }
})

const attrDiag = computed(() => {
  const vals = attrRes.value.values
  const entries = ATTRIBUTES.map((a) => ({ key: a.key, name: a.name, v: vals[a.key] }))
  const max = entries.reduce((a, b) => (b.v > a.v ? b : a), entries[0])
  const min = entries.reduce((a, b) => (b.v < a.v ? b : a), entries[0])
  return { max, min }
})
</script>

<template>
  <transition name="fade">
    <div v-if="show" class="radar-mask" @click.self="emit('close')">
      <div class="radar-panel">
        <button class="rp-close" @click="emit('close')">✕</button>

        <div class="rp-head">
          <span class="rp-mark">◉</span>
          <h3>能力雷达图</h3>
          <p>愚者印记 · 成长总览</p>
        </div>

        <div class="rp-tabs">
          <button class="rp-tab" :class="{ active: tab === 'subject' }" @click="tab = 'subject'">学科能力</button>
          <button class="rp-tab" :class="{ active: tab === 'attr' }" @click="tab = 'attr'">角色属性</button>
        </div>

        <div class="rp-chart">
          <RadarChart
            v-if="tab === 'subject'"
            :axes="subjectAxes"
            :values="subjectRes.values"
            :breakdown="subjectRes.breakdown"
            color="#5a7a9a"
            fill="rgba(90, 122, 154, 0.32)"
            :native-key="nativeKey"
          />
          <RadarChart
            v-else
            :axes="attrAxes"
            :values="attrRes.values"
            :breakdown="attrRes.breakdown"
            color="#c9a45c"
            fill="rgba(201, 164, 92, 0.32)"
          />
        </div>

        <div class="rp-foot">
          <template v-if="tab === 'subject'">
            <div class="rp-stars">
              <span class="rp-stars-label">综合战力</span>
              <span class="rp-star">{{ '★'.repeat(stars) }}<i>{{ '☆'.repeat(5 - stars) }}</i></span>
            </div>
            <div class="rp-line">本命学科 <b>✦ {{ nativeName }}</b>（{{ game.profession || '未选职业' }}）</div>
            <div class="rp-line">最强轴 <b>{{ subjectDiag.max.name }} · {{ subjectDiag.max.v }}</b>　最弱轴 <b class="weak">{{ subjectDiag.min.name }} · {{ subjectDiag.min.v }}</b></div>
            <div class="rp-line weak-tip">最弱轴「{{ subjectDiag.min.name }}」待复习 <b>{{ subjectDiag.pending }}</b> 题 → 可前往封印室</div>
          </template>
          <template v-else>
            <div class="rp-line">最强属性 <b>{{ attrDiag.max.name }} · {{ attrDiag.max.v }}</b>　最弱属性 <b class="weak">{{ attrDiag.min.name }} · {{ attrDiag.min.v }}</b></div>
            <div class="rp-line weak-tip">抗污染 = 100 − 失控值（当前 {{ game.lossOfControl }}）　·　扮演 = 连续正确率 × 40</div>
          </template>
        </div>
      </div>
    </div>
  </transition>
</template>

<style scoped>
.radar-mask {
  position: fixed;
  inset: 0;
  z-index: 95;
  background: rgba(10, 10, 14, 0.82);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}
.radar-panel {
  position: relative;
  width: min(560px, 100%);
  max-height: 92vh;
  overflow-y: auto;
  padding: 24px 26px 22px;
  border-radius: 16px;
  background:
    radial-gradient(ellipse at 50% 0%, rgba(201, 164, 92, 0.08), transparent 60%),
    linear-gradient(180deg, #232027, #17161b);
  border: 1px solid var(--gold-dim);
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.7), 0 0 40px rgba(201, 164, 92, 0.12);
}
.rp-close {
  position: absolute;
  top: 12px;
  right: 14px;
  font-size: 18px;
  color: var(--muted-light);
  transition: color 0.18s ease, transform 0.18s ease;
}
.rp-close:hover { color: var(--gold-bright); transform: rotate(90deg); }

.rp-head { text-align: center; margin-bottom: 12px; }
.rp-mark { font-size: 22px; color: var(--gold); text-shadow: 0 0 16px rgba(201, 164, 92, 0.6); }
.rp-head h3 { font-size: 20px; letter-spacing: 5px; color: var(--gold-bright); margin: 4px 0 2px; }
.rp-head p { font-size: 11px; color: var(--muted); letter-spacing: 2px; }

.rp-tabs {
  display: flex;
  gap: 8px;
  justify-content: center;
  margin-bottom: 10px;
}
.rp-tab {
  padding: 7px 18px;
  font-size: 13px;
  letter-spacing: 2px;
  color: var(--muted-light);
  border: 1px solid rgba(138, 138, 146, 0.35);
  border-radius: 20px;
  transition: color 0.18s ease, border-color 0.18s ease, background 0.18s ease;
}
.rp-tab:hover { color: var(--gold-bright); border-color: var(--gold); }
.rp-tab.active {
  color: var(--gold-bright);
  border-color: var(--gold);
  background: rgba(201, 164, 92, 0.14);
}

.rp-chart { margin: 4px 0 8px; }

.rp-foot {
  border-top: 1px dashed rgba(201, 164, 92, 0.3);
  padding-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
  color: var(--muted-light);
  text-align: center;
}
.rp-stars { display: flex; align-items: center; justify-content: center; gap: 10px; }
.rp-stars-label { letter-spacing: 1px; }
.rp-star { color: var(--gold); font-size: 16px; letter-spacing: 2px; }
.rp-star i { font-style: normal; color: rgba(138, 138, 146, 0.5); }
.rp-line b { color: var(--gold-bright); }
.rp-line b.weak { color: #d08d8d; }
.rp-line.weak-tip { font-size: 12px; color: #b8b0a0; }
</style>
