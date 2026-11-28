<script setup>
import { useRouter } from 'vue-router'
import bg from '../assets/prologue/序章-陌生街道.png'

const router = useRouter()

function back() {
  router.push('/sourceburg')
}
</script>

<template>
  <div class="page prologue-end">
    <div class="pe-bg" :style="{ backgroundImage: `url(${bg})` }"></div>
    <div class="pe-veil"></div>

    <div class="pe-content">
      <div class="pe-mark">✦</div>
      <h2 class="pe-title">序 章 · 完</h2>
      <div class="divider" style="margin: 18px 0"></div>
      <p class="pe-text">灰雾已散，前路未知。</p>
      <p class="pe-text">你的名字，将从此写入历史。</p>
      <p class="pe-text dim">而你的冒险，才刚刚开始。</p>

      <div class="pe-actions">
        <button class="btn btn-primary" style="min-width: 200px" @click="router.push('/chapter1')">进 入 第 一 章</button>
        <button class="btn btn-ghost" style="min-width: 200px" @click="back">回 到 源 堡</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.prologue-end { align-items: center; justify-content: center; }
.pe-bg { position: absolute; inset: 0; background-size: cover; background-position: center; filter: brightness(0.5) saturate(0.85); }
.pe-veil { position: absolute; inset: 0; background: radial-gradient(ellipse at 50% 45%, transparent 0%, rgba(20,20,26,0.7) 100%); }
.pe-content { position: relative; z-index: 2; text-align: center; padding: 24px; animation: rise 1s ease both; }
@keyframes rise { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: none; } }
.pe-mark { font-size: 24px; color: var(--gold); margin-bottom: 12px; text-shadow: 0 0 20px rgba(201,164,92,0.8); }
.pe-title { font-size: 34px; letter-spacing: 12px; color: var(--gold-bright); text-shadow: 0 0 30px rgba(201,164,92,0.4); }
.pe-text { font-size: 15px; color: var(--paper); letter-spacing: 2px; line-height: 2; }
.pe-text.dim { color: var(--muted-light); }
.pe-actions { margin-top: 30px; display: flex; flex-direction: column; gap: 14px; align-items: center; }
</style>
