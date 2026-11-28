<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useGame } from '../store/game'
import { tarotList } from '../data/tarot'

const router = useRouter()
const game = useGame()

const tarot = computed(() => tarotList.find(t => t.name === game.tarotIdentity) || tarotList[0])

// 从身份描述中取首句作为牌面寄语金句
const motto = computed(() => {
  const d = tarot.value.desc
  const idx = d.indexOf('。')
  return idx > -1 ? d.slice(0, idx + 1) : d
})

function confirm() {
  game.progress = 'sourceburg'
  router.push('/sourceburg')
}
</script>

<template>
  <div class="page">
    <div class="fog-bg"></div>
    <div class="pc-scroll">
      <div class="page-head">
        <h2>你 的 专 属 塔 罗 牌</h2>
        <p>灰雾为印 · 命运为签</p>
      </div>

      <div class="card-wrap">
        <div class="player-card">
          <div class="pc-inner">
            <div class="pc-top">
              <span class="pc-roman">{{ tarot.roman }}</span>
            </div>
            <div class="pc-figure">
              <div class="pc-eye">◉</div>
              <div class="pc-modern">{{ game.modernIdentity || '旅人' }}</div>
              <div class="pc-modern-sub">现代身份</div>
            </div>
            <div class="pc-bottom">
              <div class="pc-name">{{ tarot.name }} <span class="pc-en">{{ tarot.en }}</span></div>
              <div class="pc-motto">「{{ motto }}」</div>
              <div class="pc-nickname">—— {{ game.nickname || '旅人' }} ——</div>
            </div>
          </div>
        </div>
      </div>

      <div class="desc-box">
        <div class="desc-symbol">{{ tarot.symbol }}</div>
        <p class="desc-text">{{ tarot.desc }}</p>
      </div>

      <div class="page-actions">
        <button class="btn btn-primary" style="min-width: 220px" @click="confirm">确 认 · 继续</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.pc-scroll { position: relative; z-index: 2; flex: 1; overflow-y: auto; }
.card-wrap { display: flex; justify-content: center; padding: 10px 20px 0; }
.player-card {
  width: min(280px, 70vw); aspect-ratio: 2 / 3;
  background: linear-gradient(165deg, #2b2832, #14141a 55%, #1f1c25);
  border: 2px solid var(--gold);
  border-radius: 14px; padding: 8px;
  box-shadow: 0 0 40px rgba(201,164,92,0.25), 0 16px 40px rgba(0,0,0,0.5);
}
.pc-inner {
  width: 100%; height: 100%; border: 1px solid rgba(201,164,92,0.5); border-radius: 9px;
  display: flex; flex-direction: column; align-items: center; justify-content: space-between;
  padding: 18px 14px; position: relative; overflow: hidden;
}
.pc-inner::before {
  content: ""; position: absolute; inset: 0;
  background: radial-gradient(ellipse at 50% 45%, rgba(201,164,92,0.12), transparent 60%);
}
.pc-top { position: relative; z-index: 1; }
.pc-roman { font-size: 30px; color: var(--gold-bright); letter-spacing: 3px; }
.pc-figure { position: relative; z-index: 1; text-align: center; }
.pc-eye { font-size: 46px; color: var(--gold); text-shadow: 0 0 22px rgba(201,164,92,0.7); line-height: 1; }
.pc-modern { margin-top: 12px; font-size: 18px; color: var(--paper); letter-spacing: 4px; }
.pc-modern-sub { font-size: 10px; color: var(--muted); letter-spacing: 2px; margin-top: 4px; }
.pc-bottom { position: relative; z-index: 1; text-align: center; }
.pc-name { font-size: 20px; color: var(--gold-bright); letter-spacing: 3px; }
.pc-en { font-size: 11px; color: var(--muted); letter-spacing: 1px; display: block; margin-top: 2px; }
.pc-motto { font-size: 12px; color: var(--paper); margin-top: 10px; line-height: 1.7; opacity: 0.9; }
.pc-nickname { font-size: 12px; color: var(--gold-dim); margin-top: 10px; letter-spacing: 2px; }

.desc-box { margin: 20px auto; max-width: 440px; padding: 0 28px; text-align: center; }
.desc-symbol { font-size: 13px; color: var(--gold); letter-spacing: 3px; margin-bottom: 10px; }
.desc-text { font-size: 14px; color: var(--paper); line-height: 2; text-align: left; }
</style>
