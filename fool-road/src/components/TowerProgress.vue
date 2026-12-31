<script setup>
import { computed } from 'vue'
import { buildTower } from '../data/tower'
import { useGame } from '../store/game'

// 通天塔：无尽试炼进度侧栏（爬塔列表页与战斗页共用）。
// 自下而上展示 30 层，已通关金色、当前层高亮、未解锁灰暗。
const props = defineProps({
  currentFloor: { type: Number, default: 1 },      // 当前层（战斗页=正在打的层；列表页=可挑战层）
  highlightLabel: { type: String, default: '正在挑战' } // 当前层高亮文案
})

const game = useGame()
const tower = buildTower()
const totalFloors = tower.length

const clearedCount = computed(() => Math.min(Math.max(game.towerHighest, 0), totalFloors))
const percent = computed(() => totalFloors ? Math.round((clearedCount.value / totalFloors) * 100) : 0)

function floorState(f) {
  if (f.floor <= game.towerHighest) return 'cleared'
  if (f.floor === props.currentFloor) return 'current'
  return 'locked'
}
</script>

<template>
  <aside class="tp">
    <div class="tp-head">
      <div class="tp-glyph">⟡</div>
      <div class="tp-head-txt">
        <div class="tp-title">通天塔</div>
        <div class="tp-sub">无尽试炼 · 逐层登临</div>
      </div>
    </div>

    <div class="tp-current">
      <span class="tp-cur-label">当前层</span>
      <div class="tp-cur-floor">第 <b>{{ currentFloor }}</b> 层</div>
      <span class="tp-cur-total">共 {{ totalFloors }} 层</span>
    </div>

    <div class="tp-progress">
      <div class="tp-progress-meta">
        <span>已登临 <b>{{ clearedCount }}</b> 层</span>
        <span>{{ percent }}%</span>
      </div>
      <div class="tp-progress-bar"><i :style="{ width: percent + '%' }"></i></div>
    </div>

    <div class="tp-floors">
      <div
        v-for="f in tower.slice().reverse()"
        :key="f.floor"
        class="tp-floor"
        :class="[floorState(f), { active: f.floor === currentFloor }]"
      >
        <span class="tp-no">{{ f.floor }}</span>
        <span class="tp-name">{{ f.floor === currentFloor ? `◈ ${highlightLabel}` : f.monster.name }}</span>
        <span v-if="floorState(f) === 'cleared'" class="tp-ok">✓</span>
      </div>
    </div>
  </aside>
</template>

<style scoped>
.tp {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  padding: 22px 22px 30px;
  border-left: 1px solid rgba(201, 164, 92, 0.18);
  background: linear-gradient(180deg, rgba(35, 32, 39, 0.72), rgba(20, 20,26, 0.5));
}
@media (max-width: 860px) {
  .tp { border-left: none; border-top: 1px solid rgba(201, 164, 92, 0.18); }
}
.tp-head { display: flex; align-items: center; gap: 13px; margin-bottom: 20px; }
.tp-glyph {
  width: 50px; height: 50px; border-radius: 12px;
  display: flex; align-items: center; justify-content: center;
  font-size: 26px; color: var(--gold-bright);
  background: rgba(201, 164, 92, 0.14); border: 1px solid rgba(201, 164, 92, 0.45);
  box-shadow: 0 0 18px rgba(201, 164, 92, 0.3);
}
.tp-title { font-family: var(--serif); font-size: 20px; letter-spacing: 4px; color: var(--gold-bright); }
.tp-sub { font-size: 11px; color: var(--muted); letter-spacing: 1px; }

.tp-current {
  text-align: center;
  padding: 18px 12px;
  border: 1px solid rgba(201, 164, 92, 0.32);
  border-radius: 12px;
  background: radial-gradient(circle at 50% 0%, rgba(201, 164, 92, 0.16), rgba(201, 164, 92, 0.04));
  margin-bottom: 16px;
}
.tp-cur-label { display: block; font-size: 12px; color: var(--muted); letter-spacing: 3px; }
.tp-cur-floor { font-family: var(--serif); font-size: 26px; color: var(--paper); margin: 4px 0 2px; }
.tp-cur-floor b { font-size: 40px; color: var(--gold-bright); text-shadow: 0 0 20px rgba(201, 164, 92, 0.45); }
.tp-cur-total { font-size: 12px; color: var(--muted-light); }

.tp-progress { margin-bottom: 18px; }
.tp-progress-meta { display: flex; justify-content: space-between; font-size: 13px; color: var(--muted-light); margin-bottom: 7px; }
.tp-progress-meta b { color: var(--gold-bright); }
.tp-progress-bar { height: 10px; background: rgba(201, 164, 92, 0.12); border-radius: 6px; overflow: hidden; }
.tp-progress-bar i { display: block; height: 100%; background: linear-gradient(90deg, var(--gold-dim), var(--gold-bright)); border-radius: 6px; transition: width 0.4s ease; }

.tp-floors { display: flex; flex-direction: column; gap: 5px; }
.tp-floor {
  display: flex; align-items: center; gap: 10px;
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid transparent;
  font-size: 13px;
  color: var(--muted);
  transition: background 0.15s ease, border-color 0.15s ease;
}
.tp-floor.cleared { color: var(--gold); background: rgba(201, 164, 92, 0.09); }
.tp-floor.cleared .tp-ok { color: var(--success); }
.tp-floor.current {
  color: var(--paper);
  border-color: var(--gold);
  background: rgba(201, 164, 92, 0.18);
  box-shadow: 0 0 14px rgba(201, 164, 92, 0.35);
}
.tp-floor.locked { opacity: 0.42; }
.tp-no {
  width: 30px; height: 30px; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
  border-radius: 8px;
  background: rgba(20, 20, 26, 0.65);
  font-family: var(--serif);
  font-size: 14px;
}
.tp-floor.current .tp-no { background: var(--gold); color: #14141a; font-weight: 600; }
.tp-name { flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tp-ok { flex-shrink: 0; }
</style>
