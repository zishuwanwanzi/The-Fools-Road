<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { api, hasUserToken } from '../api'
import { useGame, pushToast } from '../store/game'

// 抽卡系统：命运卡池（封印物/魔药/材料），软保底 + 硬保底。
const router = useRouter()
const game = useGame()

const info = ref(null)
const results = ref([])
const history = ref([])
const busy = ref(false)

const RARITY_COLOR = { common: '#8a8a94', rare: '#5a7a9a', epic: '#9a5a7a', legend: '#c9a45c' }
const RARITY_LABEL = { common: '普通', rare: '稀有', epic: '史诗', legend: '传说' }

const toPity = computed(() => info.value ? Math.max(0, info.value.hardPity - info.value.pity) : 0)

async function loadInfo() {
  if (!hasUserToken()) return
  try {
    const r = await api.gacha.info()
    info.value = r && r.data
  } catch (e) { /* 忽略 */ }
}

async function loadHistory() {
  if (!hasUserToken()) return
  try {
    const r = await api.gacha.history()
    history.value = (r && r.data && r.data.list) || []
  } catch (e) { /* 忽略 */ }
}

async function pull(count) {
  if (busy.value) return
  busy.value = true
  try {
    const r = await (count === 10 ? api.gacha.pull10() : api.gacha.pull())
    const d = r && r.data
    results.value = d.results || []
    game.coins = d.balance
    if (d.legendCount > 0) pushToast(`抽到 ${d.legendCount} 个传说！`, 'loot')
    await loadInfo()
    await loadHistory()
  } catch (e) {
    pushToast((e && e.message) || '抽卡失败', 'error')
  } finally {
    busy.value = false
  }
}

const back = () => router.push('/sourceburg')

onMounted(() => { loadInfo(); loadHistory() })
</script>

<template>
  <div class="page gc">
    <div class="gc-head">
      <button class="btn btn-ghost" @click="back">← 返回源堡</button>
      <div class="gc-title">
        <h2>命运卡池</h2>
        <p>转动命运之轮，抽取封印物与魔药</p>
      </div>
    </div>

    <div class="gc-body">
      <div v-if="!hasUserToken()" class="gc-empty">登录后才能抽取。</div>
      <template v-else>
        <!-- 概率与保底 -->
        <div class="gc-info" v-if="info">
          <div class="gc-rates">
            <span v-for="(rate, r) in info.rates" :key="r" class="gc-rate" :style="{ color: RARITY_COLOR[r] }">
              {{ RARITY_LABEL[r] }} {{ (rate * 100).toFixed(0) }}%
            </span>
          </div>
          <div class="gc-pity">
            距传说保底还差 <b>{{ toPity }}</b> 抽（{{ info.hardPity }} 抽硬保底，{{ info.softPity }} 抽起概率提升）
          </div>
        </div>

        <!-- 抽卡按钮 -->
        <div class="gc-actions">
          <button class="btn gc-pull" :disabled="busy" @click="pull(1)">
            单抽（{{ info ? info.pullCost : 100 }} 金币）
          </button>
          <button class="btn gc-pull ten" :disabled="busy" @click="pull(10)">
            十连（{{ info ? info.tenPullCost : 900 }} 金币）
          </button>
        </div>

        <!-- 抽卡结果 -->
        <div v-if="results.length" class="gc-results">
          <div class="gc-results-title">本次结果</div>
          <div class="gc-cards">
            <div v-for="(r, i) in results" :key="i" class="gc-card" :style="{ borderColor: RARITY_COLOR[r.rarity] }">
              <div class="gc-card-name">{{ r.name }}</div>
              <div class="gc-card-rarity" :style="{ color: RARITY_COLOR[r.rarity] }">{{ r.label }}</div>
            </div>
          </div>
        </div>

        <!-- 抽卡历史 -->
        <div class="gc-history" v-if="history.length">
          <div class="gc-results-title">最近记录</div>
          <div v-for="(h, i) in history" :key="i" class="gc-hist-item">
            <span class="gc-hist-name">{{ h.itemName }}</span>
            <span class="gc-hist-rarity" :style="{ color: RARITY_COLOR[h.rarity] }">{{ RARITY_LABEL[h.rarity] }}</span>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.gc { min-height: 100vh; }
.gc-head { display: flex; align-items: center; gap: 16px; padding: 20px 28px; border-bottom: 1px solid rgba(201,164,92,0.15); }
.gc-title h2 { margin: 0; font-family: var(--serif); color: var(--paper); font-size: 20px; }
.gc-title p { margin: 2px 0 0; color: var(--gold); font-size: 12px; opacity: 0.8; }

.gc-body { padding: 24px 28px; max-width: 720px; }
.gc-empty { color: #8a8a94; }

.gc-info { padding: 14px 16px; background: rgba(20,20,26,0.7); border: 1px solid rgba(201,164,92,0.18); border-radius: 6px; margin-bottom: 16px; }
.gc-rates { display: flex; gap: 16px; flex-wrap: wrap; margin-bottom: 8px; }
.gc-rate { font-size: 13px; }
.gc-pity { color: #8a8a94; font-size: 12px; }
.gc-pity b { color: var(--gold); }

.gc-actions { display: flex; gap: 12px; margin-bottom: 20px; }
.gc-pull { background: var(--gold); color: #14141a; border: none; padding: 12px 24px; font-size: 15px; }
.gc-pull.ten { background: #7a5a9a; color: #f0e6ff; }

.gc-results-title { color: var(--gold); font-size: 13px; letter-spacing: 1px; margin-bottom: 10px; }
.gc-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 10px; margin-bottom: 24px; }
.gc-card { padding: 14px; background: rgba(20,20,26,0.7); border: 1px solid; border-radius: 6px; text-align: center; }
.gc-card-name { color: var(--paper); font-size: 13px; margin-bottom: 6px; }
.gc-card-rarity { font-size: 12px; }

.gc-history { margin-top: 8px; }
.gc-hist-item { display: flex; justify-content: space-between; padding: 8px 4px; border-bottom: 1px solid rgba(201,164,92,0.1); }
.gc-hist-name { color: var(--paper); font-size: 13px; }
.gc-hist-rarity { font-size: 12px; }
</style>
