<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useGame } from '../store/game'

const router = useRouter()
const game = useGame()

const mode = ref(game.mode || 'learn')
const difficulty = ref(game.difficulty || 'casual')

const modes = [
  { key: 'learn', name: '学习', en: 'LEARN', tone: 'cold', desc: '答题闯关 · 用专业知识破解困境', color: '#5a7a9a' },
  { key: 'fun', name: '娱乐', en: 'FUN', tone: 'warm', desc: '解谜探索 · 机关线索推理解谜', color: '#c9a45c' }
]

const difficulties = [
  { key: 'casual', name: '休闲', desc: '轻松体验 · 容错率高' },
  { key: 'hardcore', name: '硬核', desc: '挑战自我 · 惩罚更重' }
]

function confirm() {
  game.mode = mode.value
  game.difficulty = difficulty.value
  game.progress = 'profession'
  router.push('/profession')
}
</script>

<template>
  <div class="page">
    <div class="fog-bg"></div>
    <div class="page-head">
      <h2>选 择 你 的 道 路</h2>
      <p>两扇门 · 通往同一片灰雾</p>
    </div>

    <div class="mode-content">
      <div class="doors">
        <div
          v-for="m in modes"
          :key="m.key"
          class="door"
          :class="[{ active: mode === m.key }, m.tone]"
          @click="mode = m.key"
        >
          <div class="door-frame">
            <div class="door-symbol">{{ m.key === 'learn' ? '☾' : '☀' }}</div>
            <div class="door-name">{{ m.name }}</div>
            <div class="door-en">{{ m.en }}</div>
            <div class="door-desc">{{ m.desc }}</div>
            <div class="door-handle"></div>
          </div>
        </div>
      </div>

      <div class="diff-section">
        <div class="diff-title">难 度</div>
        <div class="diff-btns">
          <button
            v-for="d in difficulties"
            :key="d.key"
            class="diff-btn"
            :class="{ active: difficulty === d.key }"
            @click="difficulty = d.key"
          >
            <span class="diff-name">{{ d.name }}</span>
            <span class="diff-desc">{{ d.desc }}</span>
          </button>
        </div>
      </div>
    </div>

    <div class="page-actions">
      <button class="btn btn-primary" style="min-width: 220px" @click="confirm">踏上此路</button>
    </div>
  </div>
</template>

<style scoped>
.mode-content { position: relative; z-index: 2; flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 0 24px; gap: 34px; }
.doors { display: flex; gap: 22px; width: 100%; max-width: 520px; }
.door { flex: 1; cursor: pointer; }
.door-frame {
  aspect-ratio: 3 / 4; border-radius: 12px 12px 4px 4px; padding: 24px 16px;
  display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center;
  border: 2px solid rgba(138,138,146,0.35); background: rgba(35,32,39,0.6);
  transition: all 0.25s; position: relative;
}
.door.cold .door-frame { background: linear-gradient(180deg, rgba(90,122,154,0.16), rgba(35,32,39,0.6)); }
.door.warm .door-frame { background: linear-gradient(180deg, rgba(201,164,92,0.16), rgba(35,32,39,0.6)); }
.door.active .door-frame {
  border-color: var(--gold); box-shadow: 0 0 30px rgba(201,164,92,0.3);
  transform: translateY(-4px);
}
.door-symbol { font-size: 40px; }
.door.cold .door-symbol { color: #5a7a9a; }
.door.warm .door-symbol { color: #c9a45c; }
.door-name { font-size: 26px; letter-spacing: 8px; color: var(--paper); margin-top: 12px; }
.door-en { font-size: 11px; letter-spacing: 4px; color: var(--muted); margin-top: 4px; }
.door-desc { font-size: 12px; color: var(--muted-light); margin-top: 14px; line-height: 1.7; }
.door-handle { width: 10px; height: 10px; border-radius: 50%; background: var(--gold); margin-top: 18px; box-shadow: 0 0 10px rgba(201,164,92,0.6); }

.diff-section { text-align: center; }
.diff-title { font-size: 13px; letter-spacing: 6px; color: var(--muted); margin-bottom: 12px; }
.diff-btns { display: flex; gap: 12px; }
.diff-btn {
  display: flex; flex-direction: column; align-items: center; gap: 3px;
  padding: 12px 26px; border-radius: 10px; border: 1px solid rgba(138,138,146,0.35);
  background: rgba(35,32,39,0.6); transition: all 0.2s;
}
.diff-btn.active { border-color: var(--gold); background: rgba(201,164,92,0.12); }
.diff-name { font-size: 16px; color: var(--paper); letter-spacing: 3px; }
.diff-desc { font-size: 11px; color: var(--muted); }
</style>
