<script setup>
import { onMounted } from 'vue'
import { useGame } from './store/game'
import { loadRemoteOverrides } from './data/admin'

const game = useGame()

// 启动时预加载管理员题库覆盖（后台改题对玩家生效），失败静默降级本地
onMounted(() => { loadRemoteOverrides().catch(() => {}) })
</script>

<template>
  <router-view v-slot="{ Component }">
    <transition name="fade" mode="out-in">
      <component :is="Component" />
    </transition>
  </router-view>

  <!-- 全局提示（成就 / 失控） -->
  <div class="toast-layer">
    <transition-group name="toast">
      <div v-for="t in game.toasts" :key="t.id" class="toast" :class="t.kind">
        <span class="toast-mark">{{ t.kind === 'achieve' ? '✦' : '·' }}</span>
        <span>{{ t.text }}</span>
      </div>
    </transition-group>
  </div>
</template>

<style>
.toast-layer {
  position: fixed;
  top: calc(16px + env(safe-area-inset-top));
  left: 50%;
  transform: translateX(-50%);
  z-index: 9999;
  display: flex;
  flex-direction: column;
  gap: 8px;
  align-items: center;
  pointer-events: none;
}
.toast {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 20px;
  border-radius: 22px;
  font-size: 13px;
  letter-spacing: 2px;
  color: var(--gold-bright);
  background: rgba(24, 22, 20, 0.94);
  border: 1px solid rgba(201, 164, 92, 0.55);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.55), 0 0 20px rgba(201, 164, 92, 0.18);
  white-space: nowrap;
}
.toast .toast-mark {
  color: var(--gold);
}
.toast-enter-active,
.toast-leave-active {
  transition: opacity 0.3s ease, transform 0.3s ease;
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(-10px);
}
</style>
