<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { buildTower } from '../data/tower'
import { useGame } from '../store/game'
import { professions } from '../data/professions'
import { classifySubject } from '../data/radar'
import { api, hasUserToken } from '../api'
import TowerProgress from '../components/TowerProgress.vue'

// 爬塔 · 无尽试炼：按层挑战怪物，答对即攻击，通关进入下一层。
// 左栏楼层列表、右栏通天塔进度；楼层状态：已通关（可重刷）/ 当前可挑战 / 未解锁。
const router = useRouter()
const game = useGame()

const tower = buildTower()

const playerAtk = computed(() => 15 + (9 - game.sequence) * 6)
const playerHp = computed(() => 100 + (9 - game.sequence) * 25)

// 当前可挑战的最高层 = 最高已通关层 + 1（首层恒可挑战）
const unlockedUntil = computed(() => game.towerHighest + 1)

function stateOf(f) {
  if (f.floor <= game.towerHighest) return 'cleared'
  if (f.floor <= unlockedUntil.value) return 'current'
  return 'locked'
}

function challenge(f) {
  if (stateOf(f) === 'locked') return
  router.push(`/battle/${f.floor}`)
}

const back = () => router.push('/sourceburg')

// IRT 自适应难度（与 BattleView 同源接口）：在爬塔列表页直接展示当前推荐难度
const adaptiveTarget = ref(null)
const adaptiveProb = ref(null)
const subject = computed(() => {
  const p = professions.find((x) => x.name === game.profession)
  return classifySubject(p?.subject || '') || 'algorithm'
})
function difficultyLabel(d) {
  if (d <= -0.5) return '简单'
  if (d >= 0.5) return '较难'
  return '适中'
}
onMounted(async () => {
  if (!hasUserToken()) return
  try {
    const r = await api.adaptive.next(subject.value, [-1, 0, 1])
    const d = Number(r && r.data && r.data.difficulty)
    if (Number.isFinite(d)) adaptiveTarget.value = d
    const p = Number(r && r.data && r.data.probability)
    if (Number.isFinite(p)) adaptiveProb.value = p
  } catch { /* 模型服务不可用时保持原样 */ }
})
</script>

<template>
  <div class="page tw">
    <div class="tw-head">
      <button class="btn btn-ghost" @click="back">← 返回源堡</button>
      <div class="tw-title">
        <h2>无尽试炼 · 爬塔</h2>
        <p>以知识为剑，逐层斩杀拦路的怪物</p>
      </div>
    </div>

    <div class="tw-status">
      <span>当前攻击力 <b>{{ playerAtk }}</b></span>
      <span>生命值 <b>{{ playerHp }}</b></span>
      <span>已通关 <b>{{ game.towerHighest }}</b> / {{ tower.length }} 层</span>
      <span v-if="adaptiveTarget != null">AI 智推难度 <b>{{ difficultyLabel(adaptiveTarget) }}</b><template v-if="adaptiveProb != null">（答对率约 {{ Math.round(adaptiveProb * 100) }}%）</template></span>
    </div>

    <div class="tw-layout">
      <!-- 左栏：楼层列表 -->
      <div class="tw-body">
        <div v-for="f in tower" :key="f.floor" class="tw-floor" :class="stateOf(f)">
          <div class="tw-floor-no">第 {{ f.floor }} 层</div>
          <div class="tw-monster">
            <div class="tw-mname">
              {{ f.monster.name }}
              <span v-if="stateOf(f) === 'cleared'" class="tw-done">✓ 已通关</span>
            </div>
            <div class="tw-mmeta">{{ f.monster.region }} · 序列 {{ f.monster.seq }} · 生命 {{ f.monster.hp }} · 攻击 {{ f.monster.atk }}</div>
          </div>
          <div class="tw-reward">✦ {{ Math.round(f.monster.coins * f.rewardMult) }} 金币</div>
          <button
            class="btn tw-go"
            :class="{ locked: stateOf(f) === 'locked' }"
            :disabled="stateOf(f) === 'locked'"
            @click="challenge(f)"
          >
            {{ stateOf(f) === 'cleared' ? '重刷' : stateOf(f) === 'locked' ? '未解锁' : '挑战' }}
          </button>
        </div>
      </div>

      <!-- 右栏：通天塔 -->
      <TowerProgress :current-floor="unlockedUntil" highlight-label="可挑战" />
    </div>
  </div>
</template>

<style scoped>
.tw { min-height: 100vh; }
.tw-head { display: flex; align-items: center; gap: 16px; padding: 20px 28px; border-bottom: 1px solid rgba(201,164,92,0.15); flex-shrink: 0; }
.tw-title h2 { margin: 0; font-family: var(--serif); color: var(--paper); font-size: 20px; }
.tw-title p { margin: 2px 0 0; color: var(--gold); font-size: 12px; opacity: 0.8; }

.tw-status { display: flex; gap: 24px; padding: 14px 28px 0; color: #8a8a94; font-size: 13px; flex-shrink: 0; }
.tw-status b { color: var(--gold); }

/* 左右两栏布局 */
.tw-layout {
  flex: 1;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 360px;
  gap: 0;
  min-height: 0;
}
@media (max-width: 860px) {
  .tw-layout { grid-template-columns: 1fr; overflow-y: auto; }
}

/* 关键修复：左栏独立滚动，不再被 .page 的 overflow:hidden 裁切 */
.tw-body {
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  padding: 16px 28px 32px;
  max-width: 820px;
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.tw-floor {
  display: flex; align-items: center; gap: 16px;
  background: rgba(20,20,26,0.7); border: 1px solid rgba(201,164,92,0.15);
  border-radius: 6px; padding: 12px 16px;
}
.tw-floor.current { border-color: var(--gold); box-shadow: 0 0 14px rgba(201,164,92,0.25); }
.tw-floor.cleared { border-color: rgba(90,122,74,0.5); }
.tw-floor.locked { opacity: 0.5; }
.tw-floor-no { color: var(--gold); font-size: 13px; width: 70px; flex-shrink: 0; }
.tw-floor.cleared .tw-floor-no { color: var(--success); }
.tw-monster { flex: 1; }
.tw-mname { color: var(--paper); font-size: 15px; font-family: var(--serif); }
.tw-done { color: var(--success); font-size: 11px; margin-left: 8px; }
.tw-mmeta { color: #8a8a94; font-size: 11px; margin-top: 2px; }
.tw-reward { color: var(--gold); font-size: 12px; width: 90px; text-align: right; flex-shrink: 0; }
.tw-go { background: var(--gold); color: #14141a; border: none; min-width: 64px; }
.tw-go.locked { background: rgba(138,138,146,0.25); color: #8a8a94; cursor: not-allowed; }
</style>
