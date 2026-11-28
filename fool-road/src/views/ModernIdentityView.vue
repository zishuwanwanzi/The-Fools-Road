<script setup>
import { ref, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { useGame } from '../store/game'
import { identities, identityTiers } from '../data/identities'

const router = useRouter()
const game = useGame()

const selected = ref(-1)

function tierOf(tk) { return identityTiers[tk] }

function confirmIdentity(p) {
  game.modernIdentity = p.name
  game.progress = 'mode'
  router.push('/mode')
}

function randomOne() {
  const idx = Math.floor(Math.random() * identities.length)
  selected.value = idx
  nextTick(() => {
    document.getElementById('card-' + idx)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  })
}
</script>

<template>
  <div class="page">
    <div class="fog-bg"></div>
    <div class="page-head">
      <h2>选 择 你 的 现 代 身 份</h2>
      <p>灰雾降临前，你的人生档案 · 选择其一，踏入源堡</p>
    </div>

    <div class="identity-scroll">
      <div class="identity-grid">
        <div
          v-for="(p, idx) in identities"
          :key="p.name"
          :id="'card-' + idx"
          class="id-card"
          :class="{ selected: selected === idx }"
          :style="{ borderColor: tierOf(p.tierKey).color + '66' }"
        >
          <div class="id-head">
            <div class="id-avatar" :style="{ background: `linear-gradient(160deg, ${tierOf(p.tierKey).color}33, #1b1a20)` }">
              <span class="id-avatar-char" :style="{ color: tierOf(p.tierKey).color }">{{ p.name[0] }}</span>
              <span v-if="p.tierKey === 'poor'" class="id-badge">逆袭</span>
              <span v-else-if="p.recommend" class="id-badge recommend">推荐</span>
            </div>
            <div class="id-name">{{ p.name }}</div>
            <div class="id-title">{{ p.title }}</div>
            <div class="id-tier" :style="{ color: tierOf(p.tierKey).color }">{{ tierOf(p.tierKey).label }} · 稀有度 {{ p.rarity }}</div>
          </div>

          <div class="id-body">
            <div class="arch-row" v-for="(v, k) in p.f" :key="k">
              <span class="arch-label">{{ k }}</span>
              <span class="arch-value">{{ v }}</span>
            </div>
            <div class="arch-remark" v-if="p.remark">{{ p.remark }}</div>
          </div>

          <button class="btn btn-primary id-confirm" @click="confirmIdentity(p)">以此身份前行</button>
        </div>
      </div>
    </div>

    <div class="page-actions">
      <button class="btn btn-ghost" @click="randomOne">随 机 一 个</button>
    </div>
  </div>
</template>

<style scoped>
.identity-scroll { position: relative; z-index: 2; flex: 1; overflow-y: auto; padding: 4px 20px 0; }
.identity-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; padding-bottom: 12px; }
@media (max-width: 900px) { .identity-grid { grid-template-columns: repeat(2, 1fr); } }
@media (max-width: 560px) { .identity-grid { grid-template-columns: 1fr; } }

.id-card {
  background: linear-gradient(180deg, rgba(35,32,39,0.92), rgba(27,26,32,0.92));
  border: 1px solid var(--line); border-radius: 12px; padding: 16px 14px;
  display: flex; flex-direction: column;
  transition: transform 0.18s, box-shadow 0.18s, border-color 0.18s;
}
.id-card:hover { transform: translateY(-4px); box-shadow: 0 12px 28px rgba(0,0,0,0.45); }
.id-card.selected { border-color: var(--gold); box-shadow: 0 0 0 1px var(--gold), 0 12px 32px rgba(0,0,0,0.5); }

.id-head { display: flex; flex-direction: column; align-items: center; text-align: center; padding-bottom: 12px; border-bottom: 1px solid rgba(201,164,92,0.2); }
.id-avatar {
  width: 60px; height: 60px; border-radius: 50%; margin-bottom: 8px;
  display: flex; align-items: center; justify-content: center; position: relative;
  border: 1px solid rgba(201,164,92,0.35);
}
.id-avatar-char { font-size: 28px; font-weight: 600; }
.id-badge {
  position: absolute; top: -4px; right: -6px; font-size: 10px; padding: 1px 5px; border-radius: 6px;
  background: #b0805a; color: #1a120a;
}
.id-badge.recommend { background: var(--gold); color: #1a160d; }
.id-name { font-size: 18px; color: var(--gold-bright); letter-spacing: 3px; }
.id-title { font-size: 13px; color: var(--muted-light); margin-top: 2px; }
.id-tier { font-size: 12px; margin-top: 6px; letter-spacing: 1px; }

.id-body { flex: 1; padding: 10px 2px; }
.arch-row { display: flex; flex-direction: column; gap: 2px; padding: 6px 0; border-bottom: 1px dashed rgba(201,164,92,0.12); }
.arch-label { color: var(--gold); font-size: 11px; letter-spacing: 1px; }
.arch-value { color: var(--paper); font-size: 12px; line-height: 1.55; }
.arch-remark {
  margin-top: 10px; padding: 9px 11px; background: rgba(201,164,92,0.08);
  border-left: 2px solid var(--gold); color: var(--muted-light); font-size: 12px; line-height: 1.7;
}

.id-confirm { margin-top: 12px; width: 100%; padding: 10px 12px; font-size: 14px; letter-spacing: 2px; }
</style>
