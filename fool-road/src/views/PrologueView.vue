<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useGame } from '../store/game'
import { prologueScenes } from '../data/prologue'
import { useChapterPlayer } from '../composables/useChapterPlayer'

const router = useRouter()
const game = useGame()

const player = useChapterPlayer({
  scenes: prologueScenes,
  chapterId: null,
  onFinish: finish
})

const scene = player.scene
const line = player.line
const isFool = computed(() => line.value?.type === 'fool')
const isEmphasis = computed(() => line.value?.type === 'emphasis')
const currentImg = computed(() => line.value?.bg || scene.value?.img)

function finish() {
  game.prologueCleared = true
  game.progress = 'tarot'
  router.push('/tarot')
}

function skip() {
  player.skipToInteractive()
}
</script>

<template>
  <div class="page prologue" @click="player.onPageClick">
    <!-- 背景图层（全部叠放，当前显示） -->
    <div class="bg-layer">
      <img
        v-for="s in prologueScenes"
        :key="s.id"
        :src="s.img"
        :class="{ show: s.img === currentImg }"
        :alt="s.title"
      />
    </div>
    <div class="prologue-veil"></div>

    <!-- 顶部：场景标题 + 跳过 -->
    <div class="prologue-top" @click.stop>
      <span class="scene-tag">{{ scene.title }}</span>
      <div class="top-ctl">
        <button class="ctl-btn" :class="{ on: player.auto }" @click.stop="player.toggleAuto">{{ player.auto ? '自动 · 开' : '自动' }}</button>
        <button class="ctl-btn" @click.stop="player.prev">◂ 上一句</button>
        <button class="skip-btn" @click.stop="skip">跳过 ▸▸</button>
      </div>
    </div>

    <!-- 底部对话框 -->
    <div class="dialog" :class="{ emphasis: isEmphasis }" @click.stop="player.next">
      <div class="speaker" v-if="isFool">✦ 愚 者 ✦</div>
      <div class="line-text" :class="{ fool: isFool, emphasis: isEmphasis }">
        {{ line.text }}
      </div>
      <div class="continue-hint">
        <span>点 击 或 空 格 继 续</span> <span class="arrow">▸</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.prologue { cursor: pointer; }
.bg-layer { position: absolute; inset: 0; z-index: 0; }
.bg-layer img {
  position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover;
  opacity: 0; transition: opacity 1.2s ease;
}
.bg-layer img.show { opacity: 1; }
.prologue-veil {
  position: absolute; inset: 0; z-index: 1;
  background: linear-gradient(180deg, rgba(20,20,26,0.25) 0%, transparent 30%, transparent 55%, rgba(20,20,26,0.9) 100%);
}
.prologue-top {
  position: absolute; z-index: 3; top: 0; left: 0; right: 0;
  display: flex; align-items: center; justify-content: space-between;
  padding: 18px 20px calc(18px + env(safe-area-inset-top));
}
.scene-tag {
  font-size: 13px; letter-spacing: 3px; color: var(--gold-bright);
  padding: 6px 14px; border: 1px solid rgba(201,164,92,0.4); border-radius: 20px;
  background: rgba(20,20,26,0.4);
}
.skip-btn { font-size: 12px; color: var(--muted-light); letter-spacing: 2px; padding: 6px 12px; }
.top-ctl { display: flex; align-items: center; gap: 8px; }
.ctl-btn {
  font-size: 12px; color: var(--muted-light); letter-spacing: 1px; padding: 6px 12px;
  border: 1px solid rgba(138, 138, 146, 0.3); border-radius: 20px; background: rgba(20, 20, 26, 0.4);
  transition: color .18s ease, border-color .18s ease, transform .18s ease;
}
.ctl-btn:hover { color: var(--gold-bright); border-color: var(--gold); transform: translateY(-2px); }
.ctl-btn.on { color: var(--gold-bright); border-color: var(--gold); background: rgba(201, 164, 92, 0.16); }
.dialog {
  position: absolute; z-index: 2; left: 0; right: 0; bottom: 0;
  padding: 26px 28px calc(40px + env(safe-area-inset-bottom));
  display: flex; flex-direction: column; align-items: center;
}
.speaker { font-size: 14px; color: var(--gold); letter-spacing: 4px; margin-bottom: 10px; }
.line-text {
  max-width: 560px; text-align: center; font-size: 17px; line-height: 2;
  color: var(--paper); text-shadow: 0 2px 8px rgba(0,0,0,0.8); min-height: 3.4em;
}
.line-text.fool { color: var(--gold-bright); font-size: 18px; }
.line-text.emphasis { color: #f0e6d0; font-size: 22px; letter-spacing: 2px; font-weight: 600; text-shadow: 0 0 24px rgba(201,164,92,0.6); }
.continue-hint { margin-top: 16px; font-size: 11px; color: rgba(233,224,203,0.5); letter-spacing: 3px; display: flex; align-items: center; gap: 6px; }
.arrow { color: var(--gold); }
</style>
