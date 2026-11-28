<script setup>
import { useRouter } from 'vue-router'
import { useGame, progressRoute } from '../store/game'
import bg from '../assets/prologue/序章-源堡古堡.png'

const router = useRouter()
const game = useGame()

function start() {
  if (!game.account) {
    router.push('/login')
    return
  }
  // 已登录：按进度续玩。progress 停留在初始值 opening 时视为尚未建档，
  // 依次补齐 玩家指导 → 昵称，绝不让「开始游戏」跳回自己（否则表现为点击无反应）。
  if (!game.guideSeen) {
    router.push('/guide')
    return
  }
  if (!game.nickname) {
    router.push('/nickname')
    return
  }
  const target = progressRoute[game.progress]
  router.push(target && target !== '/' ? target : '/nickname')
}
</script>

<template>
  <div class="page opening">
    <div class="opening-bg" :style="{ backgroundImage: `url(${bg})` }"></div>
    <div class="opening-veil"></div>
    <div class="opening-content">
      <div class="opening-mark">✦</div>
      <h1 class="opening-title">愚 者 之 路</h1>
      <div class="opening-sub">THE FOOL'S PATH</div>
      <div class="divider" style="margin: 18px 0 26px"></div>
      <p class="opening-declare">同人作品 · 与原著版权方无关</p>
      <p class="opening-declare">非商业 · 学习生活类目</p>
      <button class="btn btn-primary opening-btn" @click="start">开 始 游 戏</button>
      <p class="opening-tip">灰雾之上，源堡静候</p>
    </div>
  </div>
</template>

<style scoped>
.opening { position: relative; align-items: center; justify-content: center; }
.opening-bg {
  position: absolute; inset: 0;
  background-size: cover; background-position: center;
  filter: saturate(0.8) brightness(0.55);
}
.opening-veil {
  position: absolute; inset: 0;
  background:
    radial-gradient(ellipse at 50% 40%, transparent 0%, rgba(20,20,26,0.55) 70%, rgba(20,20,26,0.9) 100%);
}
.opening-content {
  position: relative; z-index: 2;
  display: flex; flex-direction: column; align-items: center;
  text-align: center; padding: 24px;
  animation: rise 1.2s ease both;
}
@keyframes rise { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: none; } }
.opening-mark { font-size: 26px; color: var(--gold); margin-bottom: 14px; text-shadow: 0 0 20px rgba(201,164,92,0.8); }
.opening-title {
  font-size: 46px; letter-spacing: 14px; font-weight: 600;
  color: var(--gold-bright);
  text-shadow: 0 0 30px rgba(201,164,92,0.5), 0 2px 6px rgba(0,0,0,0.8);
}
.opening-sub { margin-top: 10px; font-size: 13px; letter-spacing: 6px; color: var(--muted-light); }
.opening-declare { font-size: 12px; color: rgba(233,224,203,0.6); letter-spacing: 2px; margin-top: 6px; }
.opening-btn { margin-top: 30px; padding: 15px 60px; font-size: 18px; letter-spacing: 8px; }
.opening-tip { margin-top: 22px; font-size: 12px; color: rgba(138,138,146,0.7); letter-spacing: 3px; }
</style>
