<script setup>
import { ref, reactive, computed, watch } from 'vue'

const props = defineProps({
  axes: { type: Array, required: true },       // [{ key, name }]
  values: { type: Object, required: true },    // { key: number 0-100 }
  breakdown: { type: Object, default: () => ({}) },
  color: { type: String, default: '#5a7a9a' },
  fill: { type: String, default: 'rgba(90, 122, 154, 0.32)' },
  nativeKey: { type: String, default: '' }
})

const SIZE = 320
const CX = 160
const CY = 160
const R = 108
const LABEL_R = 134
const LEVELS = [20, 40, 60, 80, 100]

const display = reactive({})
const hover = ref('')

// 轴坐标：第 i 根轴、取值 val（0-100）→ 点
function pt(i, val) {
  const n = props.axes.length
  const angle = (2 * Math.PI * i) / n - Math.PI / 2
  const r = (val / 100) * R
  return { x: CX + r * Math.cos(angle), y: CY + r * Math.sin(angle) }
}

// 数值插值动画（0.3 秒线性）
watch(
  () => props.values,
  (nv, ov) => {
    const keys = props.axes.map((a) => a.key)
    const from = {}
    const to = {}
    keys.forEach((k) => {
      from[k] = ov ? (ov[k] ?? 0) : 0
      to[k] = nv[k] ?? 0
    })
    const start = performance.now()
    const dur = 300
    const step = (now) => {
      const t = Math.min(1, (now - start) / dur)
      keys.forEach((k) => {
        display[k] = from[k] + (to[k] - from[k]) * t
      })
      if (t < 1) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  },
  { immediate: true, deep: true }
)

const gridPoints = (lv) => props.axes.map((_, i) => pt(i, lv).x + ',' + pt(i, lv).y).join(' ')

const polyPoints = computed(() =>
  props.axes.map((a, i) => pt(i, display[a.key] ?? 0).x + ',' + pt(i, display[a.key] ?? 0).y).join(' ')
)

const vertexPoints = computed(() =>
  props.axes.map((a, i) => ({ ...pt(i, display[a.key] ?? 0), key: a.key }))
)

const labelPoints = computed(() => props.axes.map((a, i) => pt(i, 100)))

const BREAKDOWN_LABELS = {
  base: '基础',
  native: '本命',
  identity: '身份',
  chapter: '章节',
  proficiency: '熟练',
  tarot: '塔罗',
  sequence: '序列',
  dynamic: '动态'
}

const hoverData = computed(() => {
  if (!hover.value) return null
  const a = props.axes.find((x) => x.key === hover.value)
  if (!a) return null
  const b = props.breakdown[a.key] || {}
  const parts = []
  ;['base', 'native', 'tarot', 'identity', 'chapter', 'sequence', 'proficiency', 'dynamic'].forEach((k) => {
    if (b[k] != null && b[k] !== 0) parts.push(`${BREAKDOWN_LABELS[k]} ${b[k]}`)
  })
  return {
    name: a.name,
    value: Math.round(display[a.key] ?? 0),
    text: parts.length ? parts.join(' + ') : ''
  }
})
</script>

<template>
  <div class="radar">
    <svg :viewBox="`0 0 ${SIZE} ${SIZE}`" class="radar-svg">
      <!-- 同心网格 -->
      <polygon v-for="lv in LEVELS" :key="lv" :points="gridPoints(lv)" class="grid" />

      <!-- 轴线 -->
      <line
        v-for="(a, i) in axes"
        :key="a.key"
        :x1="CX" :y1="CY"
        :x2="labelPoints[i].x" :y2="labelPoints[i].y"
        class="axis"
      />

      <!-- 能力多边形 -->
      <polygon :points="polyPoints" class="area" :fill="fill" :stroke="color" />

      <!-- 顶点 -->
      <circle
        v-for="(v, i) in vertexPoints"
        :key="v.key"
        :cx="v.x" :cy="v.y" r="3"
        class="vertex"
        :fill="color"
      />

      <!-- 轴标签 + 本命星标记 -->
      <text
        v-for="(a, i) in axes"
        :key="a.key"
        :x="labelPoints[i].x" :y="labelPoints[i].y"
        class="label"
        :class="{ native: a.key === nativeKey }"
        text-anchor="middle"
        dominant-baseline="middle"
      >{{ a.name }}</text>
      <text
        v-if="nativeKey"
        :x="labelPoints[axes.findIndex((x) => x.key === nativeKey)].x"
        :y="labelPoints[axes.findIndex((x) => x.key === nativeKey)].y - 14"
        class="star" text-anchor="middle"
      >✦</text>

      <!-- 悬停热区 -->
      <circle
        v-for="(v, i) in vertexPoints"
        :key="'h' + v.key"
        :cx="v.x" :cy="v.y" r="16"
        class="hit"
        @mouseenter="hover = v.key"
        @mouseleave="hover = ''"
      />
    </svg>

    <!-- 悬停信息 -->
    <div class="radar-tip" :class="{ show: hoverData }">
      <template v-if="hoverData">
        <div class="tip-title">{{ hoverData.name }} · <b>{{ hoverData.value }}</b></div>
        <div v-if="hoverData.text" class="tip-text">{{ hoverData.text }}</div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.radar {
  position: relative;
  width: min(420px, 100%);
  aspect-ratio: 1;
  margin: 0 auto;
}
.radar-svg {
  width: 100%;
  height: 100%;
  display: block;
}
.grid {
  fill: none;
  stroke: #8a8a92;
  stroke-opacity: 0.28;
  stroke-width: 0.7;
}
.axis {
  stroke: #8a8a92;
  stroke-opacity: 0.3;
  stroke-width: 0.7;
}
.area {
  stroke-width: 1.6;
  transition: fill 0.2s ease, stroke 0.2s ease;
}
.vertex {
  stroke: rgba(20, 20, 26, 0.8);
  stroke-width: 1;
}
.label {
  font-size: 12px;
  fill: #cfd0d6;
  letter-spacing: 1px;
  user-select: none;
  pointer-events: none;
}
.label.native {
  fill: #f0d58c;
  font-weight: 600;
}
.star {
  font-size: 14px;
  fill: #f0d58c;
  pointer-events: none;
}
.hit {
  fill: transparent;
  cursor: default;
}
.radar-tip {
  position: absolute;
  left: 50%;
  bottom: -6px;
  transform: translateX(-50%) translateY(8px);
  min-width: 150px;
  max-width: 320px;
  padding: 8px 12px;
  border-radius: 8px;
  text-align: center;
  background: rgba(20, 20, 26, 0.95);
  border: 1px solid var(--gold-dim);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.15s ease, transform 0.15s ease;
  z-index: 5;
}
.radar-tip.show {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}
.tip-title {
  font-size: 13px;
  color: var(--paper);
  letter-spacing: 1px;
}
.tip-title b {
  color: var(--gold-bright);
}
.tip-text {
  margin-top: 3px;
  font-size: 11px;
  color: var(--muted-light);
  line-height: 1.6;
}
</style>
