<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { api, hasUserToken } from '../api'
import { useGame, pushToast } from '../store/game'

// 任务系统：主线 + 支线，进度由游戏事件（答对/通关/晋升/连击/购买）驱动，奖励金币。
const router = useRouter()
const game = useGame()

const tasks = ref([])
const loading = ref(true)
const claimingId = ref(null)

const TYPE_LABEL = { main: '主线', side: '支线', daily: '日常' }

const grouped = computed(() => {
  const g = { main: [], side: [], daily: [] }
  for (const t of tasks.value) {
    if (g[t.type]) g[t.type].push(t)
  }
  return g
})

async function loadTasks() {
  if (!hasUserToken()) {
    loading.value = false
    return
  }
  try {
    const r = await api.tasks.list()
    tasks.value = (r && r.data && r.data.list) || []
  } catch (e) {
    /* 未登录或后端未启动时静默 */
  } finally {
    loading.value = false
  }
}

async function claim(task) {
  if (task.claimed || !task.claimable || claimingId.value) return
  claimingId.value = task.id
  try {
    const r = await api.tasks.claim(task.id)
    const d = r && r.data
    task.claimed = true
    task.claimable = false
    if (d && d.rewardCoins > 0) {
      game.coins = d.balance
      pushToast(`任务「${task.title}」完成，入账 ${d.rewardCoins} 金币`, 'loot')
    }
  } catch (e) {
    pushToast((e && e.message) || '领取失败', 'error')
  } finally {
    claimingId.value = null
  }
}

function percent(t) {
  if (t.target <= 0) return 0
  return Math.min(100, Math.round((t.progress / t.target) * 100))
}

const back = () => router.push('/sourceburg')

onMounted(loadTasks)
</script>

<template>
  <div class="page tk">
    <div class="tk-head">
      <button class="btn btn-ghost" @click="back">← 返回源堡</button>
      <div class="tk-title">
        <h2>任务簿</h2>
        <p>命运的委托 · 完成了便有奖赏</p>
      </div>
    </div>

    <div class="tk-body">
      <div v-if="loading" class="tk-empty">正在翻开任务簿…</div>
      <div v-else-if="!hasUserToken()" class="tk-empty">登录后才能查看与领取任务。</div>
      <div v-else-if="!tasks.length" class="tk-empty">暂无任务。</div>

      <div v-else v-for="(list, type) in grouped" :key="type" class="tk-group">
        <div v-if="list.length" class="tk-group-title">{{ TYPE_LABEL[type] }}</div>
        <div v-for="t in list" :key="t.id" class="tk-item" :class="{ done: t.claimed }">
          <div class="tk-item-main">
            <div class="tk-item-head">
              <span class="tk-item-title">{{ t.title }}</span>
              <span class="tk-reward" v-if="t.rewardCoins > 0">✦ {{ t.rewardCoins }} 金币</span>
            </div>
            <p class="tk-desc">{{ t.description }}</p>
            <div class="tk-progress">
              <div class="tk-bar"><i :style="{ width: percent(t) + '%' }"></i></div>
              <span class="tk-num">{{ t.progress }}/{{ t.target }}</span>
            </div>
          </div>
          <button
            class="btn tk-claim"
            :class="{ gold: t.claimable }"
            :disabled="!t.claimable || claimingId === t.id"
            @click="claim(t)"
          >
            {{ t.claimed ? '已领取' : t.claimable ? '领取' : '进行中' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.tk { min-height: 100vh; }
.tk-head { display: flex; align-items: center; gap: 16px; padding: 20px 28px; border-bottom: 1px solid rgba(201,164,92,0.15); flex-shrink: 0; }
.tk-title h2 { margin: 0; font-family: var(--serif); color: var(--paper); font-size: 20px; }
.tk-title p { margin: 2px 0 0; color: var(--gold); font-size: 12px; opacity: 0.8; }

/* 关键修复：body 独立滚动，不再被 .page 的 overflow:hidden 裁切 */
.tk-body {
  flex: 1;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  padding: 24px 28px;
  max-width: 720px;
  width: 100%;
}
.tk-empty { color: #8a8a94; font-size: 14px; }
.tk-group { margin-bottom: 26px; }
.tk-group-title { color: var(--gold); font-size: 13px; letter-spacing: 1px; margin-bottom: 12px; }

.tk-item {
  display: flex; align-items: center; gap: 16px;
  background: rgba(20,20,26,0.7); border: 1px solid rgba(201,164,92,0.18);
  border-radius: 6px; padding: 14px 16px; margin-bottom: 10px;
}
.tk-item.done { opacity: 0.55; }
.tk-item-main { flex: 1; }
.tk-item-head { display: flex; align-items: center; gap: 10px; margin-bottom: 4px; }
.tk-item-title { color: var(--paper); font-size: 15px; font-family: var(--serif); }
.tk-reward { color: var(--gold); font-size: 12px; }
.tk-desc { margin: 0 0 8px; color: #8a8a94; font-size: 12px; }

.tk-progress { display: flex; align-items: center; gap: 10px; }
.tk-bar { flex: 1; height: 8px; background: rgba(201,164,92,0.12); border-radius: 4px; overflow: hidden; }
.tk-bar i { display: block; height: 100%; background: var(--spirit); border-radius: 4px; }
.tk-num { color: #8a8a94; font-size: 11px; width: 52px; text-align: right; }

.tk-claim { min-width: 72px; background: transparent; color: #8a8a94; border: 1px solid rgba(201,164,92,0.2); }
.tk-claim.gold { background: var(--gold); color: #14141a; border-color: var(--gold); }
.tk-claim:disabled { cursor: default; }
</style>
