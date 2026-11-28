<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useGame } from '../store/game'

const router = useRouter()
const game = useGame()

const tab = ref('material') // potion / material / artifact

const TABS = [
  { key: 'potion', name: '魔药', icon: '⚗' },
  { key: 'material', name: '非凡材料', icon: '✧' },
  { key: 'artifact', name: '非凡物品', icon: '◈' }
]

const items = computed(() => Object.values(game.inventory.items))

const groups = computed(() => ({
  potion: items.value.filter((i) => i.type === 'potion'),
  material: items.value.filter((i) => i.type === 'material').sort((a, b) => (b.seq || 0) - (a.seq || 0)),
  artifact: items.value.filter((i) => i.type === 'artifact')
}))

const countOf = (key) => groups.value[key].reduce((n, i) => n + (i.qty || 0), 0)

function iconOf(it) {
  if (it.type === 'potion') return '⚗'
  if (it.type === 'artifact') return '◈'
  return it.role === 'main' ? '◆' : '◇'
}

function roleName(it) {
  if (it.type === 'potion') return '魔药'
  if (it.type === 'artifact') return it.no || '封印物'
  return it.role === 'main' ? '主材料' : '辅助材料'
}

function rarityKey(it) {
  const map = { 普通: 'common', 稀有: 'rare', 史诗: 'epic', 传说: 'legend' }
  return map[it.rarity] || 'common'
}

const back = () => router.push('/sourceburg')
</script>

<template>
  <div class="page inv">
    <div class="fog-bg"></div>

    <header class="inv-head">
      <button class="btn btn-ghost inv-back" @click="back">← 返回源堡</button>
      <div class="inv-title">
        <h2>背包</h2>
        <p>{{ game.nickname || '旅人' }} · {{ game.profession }}途径 · 序列 {{ game.sequence }}</p>
      </div>
      <div class="inv-total">共 {{ items.length ? items.reduce((n, i) => n + i.qty, 0) : 0 }} 件</div>
    </header>

    <div class="inv-body">
      <div class="inv-tabs">
        <button
          v-for="t in TABS" :key="t.key"
          class="inv-tab" :class="{ active: tab === t.key }"
          @click="tab = t.key"
        >
          <span class="it-icon">{{ t.icon }}</span>
          <span class="it-name">{{ t.name }}</span>
          <i class="it-count">{{ countOf(t.key) }}</i>
        </button>
      </div>

      <div class="inv-list">
        <template v-if="groups[tab].length">
          <div v-for="it in groups[tab]" :key="it.name" class="inv-card">
            <span class="ic-icon">{{ iconOf(it) }}</span>
            <div class="ic-main">
              <div class="ic-name">
                {{ it.name }}
                <span class="ic-qty">×{{ it.qty }}</span>
              </div>
              <div class="ic-meta">
                <span class="ic-role" :class="rarityKey(it)">{{ it.rarity }}</span>
                <span class="ic-use">{{ it.use }}</span>
              </div>
              <p v-if="it.desc" class="ic-desc">{{ it.desc }}</p>
            </div>
          </div>
        </template>
        <div v-else class="inv-empty">
          <div class="ie-icon">{{ TABS.find((t) => t.key === tab).icon }}</div>
          <div class="ie-title">此处空空如也</div>
          <div class="ie-text">通关章节可获得晋升魔药、非凡材料与封印物。</div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.inv { display: flex; flex-direction: column; }

.inv-head {
  position: relative; z-index: 2;
  display: flex; align-items: center; gap: 14px;
  padding: 16px 18px 12px; border-bottom: 1px solid rgba(201, 164, 92, 0.2);
  background: rgba(20, 20, 26, 0.5);
}
.inv-back { flex-shrink: 0; }
.inv-title { flex: 1; }
.inv-title h2 { font-size: 20px; color: var(--gold-bright); letter-spacing: 4px; }
.inv-title p { font-size: 11px; color: var(--muted); letter-spacing: 1px; margin-top: 2px; }
.inv-total { font-size: 12px; color: var(--muted-light); letter-spacing: 1px; }

.inv-body {
  position: relative; z-index: 2; flex: 1; min-height: 0;
  max-width: 860px; width: 100%; margin: 0 auto;
  padding: 18px 18px 28px; display: flex; flex-direction: column;
}

.inv-tabs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 16px; }
.inv-tab {
  display: flex; align-items: center; justify-content: center; gap: 8px;
  padding: 11px 8px; border: 1px solid rgba(201, 164, 92, 0.24);
  border-radius: 10px; background: rgba(35, 32, 39, 0.7);
  cursor: pointer; transition: all 0.16s ease;
}
.inv-tab:hover { border-color: var(--gold-dim); color: var(--gold-bright); }
.inv-tab.active {
  color: #1d1b18; background: linear-gradient(180deg, #e2c98f, #c9a45c);
  border-color: var(--gold); box-shadow: 0 0 16px rgba(201, 164, 92, 0.3);
}
.inv-tab.active .it-icon, .inv-tab.active .it-name { color: #1d1b18; }
.it-icon { font-size: 14px; color: var(--gold); }
.it-name { font-size: 13px; letter-spacing: 2px; color: var(--muted-light); }
.it-count {
  font-style: normal; font-size: 10px; padding: 1px 7px; border-radius: 9px;
  background: rgba(0, 0, 0, 0.4); color: var(--gold-bright);
}
.inv-tab.active .it-count { background: rgba(0, 0, 0, 0.25); color: #1d1b18; }

.inv-list { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 8px; padding-right: 2px; }

.inv-card {
  display: flex; gap: 14px; align-items: flex-start;
  padding: 13px 16px; border: 1px solid rgba(201, 164, 92, 0.18);
  border-radius: 12px; background: linear-gradient(180deg, rgba(35, 32, 39, 0.88), rgba(27, 26, 32, 0.88));
  transition: border-color 0.16s ease, transform 0.16s ease;
}
.inv-card:hover { border-color: rgba(201, 164, 92, 0.45); transform: translateX(3px); }
.ic-icon {
  flex-shrink: 0; width: 40px; height: 40px; border-radius: 9px;
  display: flex; align-items: center; justify-content: center; font-size: 19px;
  color: var(--gold-bright); border: 1px solid rgba(201, 164, 92, 0.4);
  background: rgba(201, 164, 92, 0.08);
}
.ic-main { flex: 1; min-width: 0; }
.ic-name { font-size: 14px; color: var(--paper); letter-spacing: 1px; line-height: 1.5; }
.ic-qty { font-size: 12px; color: var(--gold-bright); margin-left: 6px; }
.ic-meta { display: flex; align-items: center; gap: 8px; margin-top: 4px; }
.ic-role { font-size: 9px; padding: 1px 7px; border-radius: 4px; letter-spacing: 1px; flex-shrink: 0; }
.ic-role.common { color: #9aa7b0; border: 1px solid rgba(154, 167, 176, 0.4); }
.ic-role.rare { color: #8fb3d4; border: 1px solid rgba(143, 179, 212, 0.45); }
.ic-role.epic { color: #b78cff; border: 1px solid rgba(183, 140, 255, 0.45); }
.ic-role.legend { color: var(--gold-bright); border: 1px solid rgba(227, 200, 135, 0.55); background: rgba(201, 164, 92, 0.1); }
.ic-use { font-size: 11px; color: var(--muted-light); letter-spacing: 1px; }
.ic-desc { margin-top: 6px; font-size: 12px; line-height: 1.7; color: var(--muted); }

.inv-empty {
  flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 6px; padding: 60px 20px; text-align: center;
}
.ie-icon { font-size: 40px; color: var(--gold-dim); opacity: 0.6; }
.ie-title { font-size: 16px; color: var(--muted-light); letter-spacing: 3px; }
.ie-text { font-size: 12px; color: var(--muted); letter-spacing: 1px; }

@media (max-width: 640px) {
  .inv-head { flex-wrap: wrap; }
  .inv-total { width: 100%; margin-left: 0; }
}
</style>
