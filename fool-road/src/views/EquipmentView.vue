<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { api, hasUserToken } from '../api'
import { useGame, refreshEquipBonuses, pushToast } from '../store/game'

// 封印物强化：装备随机词条 + 强化等级，词条加成作用于游戏数值。
const router = useRouter()
const game = useGame()

const artifacts = ref([])
const loading = ref(true)
const busyId = ref(null)

const MAX_LEVEL = 10

const AFFIX_LABEL = {
  spirit_max: '灵性上限',
  spirit_regen: '灵性回响',
  control_resist: '镇定',
  score_bonus: '智慧',
  combo_bonus: '眷顾'
}

async function loadArtifacts() {
  if (!hasUserToken()) {
    loading.value = false
    return
  }
  try {
    const r = await api.equipment.list()
    artifacts.value = (r && r.data && r.data.list) || []
  } catch (e) {
    /* 后端未启动或未登录时静默 */
  } finally {
    loading.value = false
  }
}

function enhanceCost(level) {
  return level * 100
}

async function enhance(art) {
  if (busyId.value || art.level >= MAX_LEVEL) return
  busyId.value = art.id
  try {
    const r = await api.equipment.enhance(art.id)
    const d = r && r.data
    art.level = d.level
    art.affixes = d.affixes
    game.coins = d.balance
    pushToast(`${art.name} 强化至 ${d.level} 级`, 'loot')
  } catch (e) {
    pushToast((e && e.message) || '强化失败', 'error')
  } finally {
    busyId.value = null
  }
}

async function toggleEquip(art) {
  if (busyId.value) return
  busyId.value = art.id
  try {
    const r = await api.equipment.equip(art.id, !art.equipped)
    art.equipped = (r && r.data && r.data.equipped) || false
    await refreshEquipBonuses()
  } catch (e) {
    pushToast((e && e.message) || '操作失败', 'error')
  } finally {
    busyId.value = null
  }
}

const back = () => router.push('/sourceburg')

onMounted(loadArtifacts)
</script>

<template>
  <div class="page eq">
    <div class="eq-head">
      <button class="btn btn-ghost" @click="back">← 返回源堡</button>
      <div class="eq-title">
        <h2>封印物 · 强化</h2>
        <p>词条随强化显现，加成作用于灵性与命运</p>
      </div>
    </div>

    <div class="eq-body">
      <div v-if="loading" class="eq-empty">正在唤起封印物…</div>
      <div v-else-if="!hasUserToken()" class="eq-empty">登录后才能查看与强化封印物。</div>
      <div v-else-if="!artifacts.length" class="eq-empty">
        尚未获得封印物。通关章节可获得对应的封印物。
      </div>

      <div v-else class="eq-list">
        <div v-for="art in artifacts" :key="art.id" class="eq-card" :class="{ on: art.equipped }">
          <div class="eq-card-head">
            <div>
              <div class="eq-name">{{ art.name }}</div>
              <div class="eq-no">{{ art.no }} · 强化 {{ art.level }}/{{ MAX_LEVEL }}</div>
            </div>
            <button class="btn eq-equip" :class="{ gold: art.equipped }" @click="toggleEquip(art)">
              {{ art.equipped ? '已装备' : '装备' }}
            </button>
          </div>

          <p class="eq-effect">{{ art.effect }}</p>

          <div class="eq-affixes">
            <div class="eq-affix-label">词条</div>
            <span v-for="(a, i) in art.affixes" :key="i" class="eq-affix">
              {{ a.name }} +{{ a.value }}
            </span>
            <span v-if="!art.affixes.length" class="eq-affix empty">无</span>
          </div>

          <div class="eq-foot">
            <button
              class="btn eq-enhance"
              :class="{ gold: art.level < MAX_LEVEL }"
              :disabled="art.level >= MAX_LEVEL || busyId === art.id"
              @click="enhance(art)"
            >
              {{ art.level >= MAX_LEVEL ? '已满级' : `强化（${enhanceCost(art.level)} 金币）` }}
            </button>
            <span class="eq-hint">每 3 级解锁一条新词条</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.eq { height: 100%; overflow-y: auto; overflow-x: hidden; -webkit-overflow-scrolling: touch; }
.eq-head { display: flex; align-items: center; gap: 16px; padding: 20px 28px; border-bottom: 1px solid rgba(201,164,92,0.15); }
.eq-title h2 { margin: 0; font-family: var(--serif); color: var(--paper); font-size: 20px; }
.eq-title p { margin: 2px 0 0; color: var(--gold); font-size: 12px; opacity: 0.8; }

.eq-body { padding: 24px 28px; max-width: 820px; }
.eq-empty { color: #8a8a94; font-size: 14px; }
.eq-list { display: flex; flex-direction: column; gap: 14px; }

.eq-card {
  background: rgba(20,20,26,0.7); border: 1px solid rgba(201,164,92,0.18);
  border-radius: 6px; padding: 16px;
}
.eq-card.on { border-color: var(--gold); box-shadow: 0 0 16px rgba(201,164,92,0.15); }
.eq-card-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.eq-name { color: var(--paper); font-size: 16px; font-family: var(--serif); }
.eq-no { color: #8a8a94; font-size: 12px; margin-top: 2px; }
.eq-effect { margin: 10px 0; color: #8a8a94; font-size: 12px; line-height: 1.6; }

.eq-affixes { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 14px; }
.eq-affix-label { color: #8a8a94; font-size: 11px; margin-right: 2px; }
.eq-affix {
  padding: 3px 10px; border: 1px solid rgba(90,122,154,0.4); border-radius: 3px;
  color: var(--spirit); font-size: 12px;
}
.eq-affix.empty { color: #8a8a94; border-color: rgba(138,138,148,0.3); }

.eq-foot { display: flex; align-items: center; gap: 12px; }
.eq-enhance { background: transparent; color: #8a8a94; border: 1px solid rgba(201,164,92,0.2); }
.eq-enhance.gold { background: var(--gold); color: #14141a; border-color: var(--gold); }
.eq-hint { color: #8a8a94; font-size: 11px; }
.eq-equip { background: transparent; color: #8a8a94; border: 1px solid rgba(201,164,92,0.2); min-width: 72px; }
.eq-equip.gold { color: var(--gold); border-color: var(--gold); }
</style>
