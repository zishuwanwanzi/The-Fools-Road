<script setup>
import { useRouter } from 'vue-router'
import { useGame } from '../store/game'
import { professions, professionCost } from '../data/professions'

const router = useRouter()
const game = useGame()

const themes = {
  '占卜家': { color: '#7aa8d9', soft: 'rgba(122,168,217,0.16)', icon: '✦' },
  '通识者': { color: '#c9a45c', soft: 'rgba(201,164,92,0.16)', icon: '◉' },
  '仲裁人': { color: '#c8ccd4', soft: 'rgba(200,204,212,0.16)', icon: '◆' },
  '学徒':   { color: '#a08ad0', soft: 'rgba(160,138,208,0.16)', icon: '◈' },
  '窥秘人': { color: '#6fbfb8', soft: 'rgba(111,191,184,0.16)', icon: '◐' },
  '观众':   { color: '#d68ab0', soft: 'rgba(214,138,176,0.16)', icon: '◎' },
  '怪物':   { color: '#d0875a', soft: 'rgba(208,135,90,0.16)', icon: '✧' },
  '阅读者': { color: '#8aa8d9', soft: 'rgba(138,168,217,0.16)', icon: '❖' }
}

function themeOf(p) {
  return themes[p.name] || { color: '#c9a45c', soft: 'rgba(201,164,92,0.16)', icon: '✦' }
}

function cardStyle(p) {
  const t = themeOf(p)
  return { '--pc': t.color, '--pc-soft': t.soft }
}

function choose(p) {
  game.profession = p.name
  game.progress = 'prologue'
  router.push('/prologue')
}
</script>

<template>
  <div class="page">
    <div class="fog-bg"></div>
    <div class="page-head">
      <h2>选 择 你 的 途 径</h2>
      <p>八条途径 · 每一条都通向序列 0 的真相</p>
    </div>

    <div class="prof-scroll">
      <div class="prof-grid">
        <div v-for="(p, i) in professions" :key="p.name" class="prof-card" :style="cardStyle(p)">
          <div class="prof-top">
            <span class="prof-icon">{{ themeOf(p).icon }}</span>
            <span class="prof-index">0{{ i + 1 }}</span>
          </div>
          <div class="prof-name">{{ p.name }}</div>
          <div class="prof-seq0">{{ p.pathway }}途径 · 序列0「{{ p.seq0 }}」</div>

          <div class="prof-meta">
            <span class="meta-chip">主学科 · {{ p.subject }}</span>
            <span class="meta-chip">核心动作 · {{ p.action }}</span>
            <span class="meta-chip">认知策略 · {{ p.strategy }}</span>
          </div>

          <div class="prof-abilities">
            <div class="ab-row"><b>低序列</b><span>{{ p.abilities.low }}</span></div>
            <div class="ab-row"><b>中序列</b><span>{{ p.abilities.mid }}</span></div>
            <div class="ab-row"><b>高序列</b><span>{{ p.abilities.high }}</span></div>
          </div>

          <button class="prof-confirm" @click="choose(p)">选择此途径</button>
        </div>
      </div>

      <div class="cost-note">
        <span class="cost-title">代 价 机 制</span>
        <span class="cost-item">· {{ professionCost.spirituality }}</span>
        <span class="cost-item">· {{ professionCost.overdraft }}</span>
        <span class="cost-item">· {{ professionCost.bonus }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.prof-scroll { position: relative; z-index: 2; flex: 1; overflow-y: auto; padding: 4px 20px 0; }
.prof-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 18px; padding-bottom: 14px; max-width: 1000px; margin: 0 auto; }
@media (max-width: 640px) { .prof-grid { grid-template-columns: 1fr; } }

.prof-card {
  position: relative; overflow: hidden;
  background: linear-gradient(180deg, rgba(35,32,39,0.92), rgba(27,26,32,0.94));
  border: 1px solid var(--line); border-radius: 16px; padding: 20px 20px 18px;
  display: flex; flex-direction: column;
  transition: transform .2s ease, box-shadow .2s ease, border-color .2s ease;
}
.prof-card::before {
  content: ""; position: absolute; top: 0; left: 0; right: 0; height: 3px;
  background: linear-gradient(90deg, transparent, var(--pc), transparent);
}
.prof-card::after {
  content: ""; position: absolute; top: -60px; right: -60px; width: 180px; height: 180px;
  border-radius: 50%; background: radial-gradient(circle, var(--pc-soft), transparent 70%);
  pointer-events: none;
}
.prof-card:hover { transform: translateY(-4px); border-color: var(--pc); box-shadow: 0 14px 32px rgba(0,0,0,.45), 0 0 22px var(--pc-soft); }

.prof-top { display: flex; align-items: center; justify-content: space-between; }
.prof-icon { font-size: 26px; color: var(--pc); text-shadow: 0 0 14px var(--pc-soft); }
.prof-index { font-size: 12px; color: var(--muted); letter-spacing: 2px; border: 1px solid var(--pc); padding: 1px 7px; border-radius: 12px; }

.prof-name { font-size: 28px; color: var(--gold-bright); letter-spacing: 4px; margin-top: 10px; }
.prof-seq0 { font-size: 12px; color: var(--pc); letter-spacing: 1px; margin-top: 4px; }

.prof-meta { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 14px; }
.meta-chip { font-size: 12px; color: var(--paper); padding: 4px 10px; border-radius: 20px; background: var(--pc-soft); }

.prof-abilities { margin-top: 14px; margin-bottom: 14px; display: flex; flex-direction: column; gap: 8px; }
.ab-row { display: flex; gap: 8px; font-size: 13px; line-height: 1.6; }
.ab-row b { flex-shrink: 0; min-width: 44px; color: var(--pc); font-weight: 600; letter-spacing: 1px; }
.ab-row span { color: var(--paper); }

.prof-confirm {
  margin-top: auto; padding: 12px; border-radius: 9px; text-align: center;
  font-size: 15px; letter-spacing: 3px; cursor: pointer; border: 1px solid var(--pc);
  color: var(--pc); background: var(--pc-soft); transition: all .18s ease;
}
.prof-confirm:hover { background: var(--pc); color: #14140f; box-shadow: 0 0 20px var(--pc-soft); }

.cost-note {
  margin-top: 4px; margin-bottom: 14px; padding: 14px 18px; border-radius: 12px;
  background: linear-gradient(180deg, rgba(35,32,39,0.85), rgba(27,26,32,0.85));
  border: 1px solid var(--line); display: flex; flex-wrap: wrap; gap: 6px 18px; align-items: center;
  max-width: 1000px; margin-left: auto; margin-right: auto;
}
.cost-title { color: var(--gold); font-size: 13px; letter-spacing: 3px; font-weight: 600; }
.cost-item { color: var(--muted-light); font-size: 13px; line-height: 1.6; }
</style>
