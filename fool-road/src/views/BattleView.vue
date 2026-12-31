<script setup>
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { createBattle, playerAnswer, monsterAct, tickStatuses, resolve, battleRewards } from '../data/battle'
import { towerFloor, buildTower, floorReward } from '../data/tower'
import { useGame, markTowerCleared, pushToast } from '../store/game'
import { professions } from '../data/professions'
import { classifySubject } from '../data/radar'
import { questionBank } from '../data/questionBank'
import { pickTowerQuestion } from '../data/towerQuiz'
import { api, hasUserToken } from '../api'
import TowerProgress from '../components/TowerProgress.vue'

// 战斗界面：答题即攻击。答对造成知识伤害（连击提升），答错受怪物反噬。
// 左栏战斗、右栏「通天塔」显示试炼进度；通关后记录进度并进入下一层。
const router = useRouter()
const route = useRoute()
const game = useGame()

// 战斗题池：408 选择题题库（数据结构/算法设计/操作系统/计算机组成原理）
// difficulty 为 IRT 难度标度（简单 -1 / 中档 0 / 较难 1），由后端 IRT 按玩家能力挑难度
// 已出过的题记录在存档 towerAskedIds 中，跨楼层、跨会话去重，题库出完才重新轮换

// 学科 key：取玩家职业的本命学科，供 IRT 能力估计/自适应难度使用
const adaptiveSubject = computed(() => {
  const p = professions.find((x) => x.name === game.profession)
  return classifySubject(p?.subject || '') || 'algorithm'
})

// 当前层号：响应式读取路由参数，支持「进入下一层」跳转后组件复用
const floor = computed(() => Number(route.params.floor) || 1)
const floorDef = computed(() => towerFloor(floor.value))
const tower = buildTower()
const totalFloors = tower.length

const battle = ref(null)
const combo = ref(0)
const answered = ref(false)
const result = ref(null)
const rewards = ref(null)
const autoNextTimer = ref(null)
const nextTarget = ref('')

// IRT 自适应：当前推荐难度与答对概率（接口不可用时保持为空，仍可正常出题）
const adaptiveTarget = ref(null)
const adaptiveProb = ref(null)
const currentQ = ref(questionBank[0])

function difficultyLabel(d) {
  if (d <= -0.5) return '简单'
  if (d >= 0.5) return '较难'
  return '适中'
}

// 从 408 题库抽下一题：优先未出过、难度最接近 IRT 推荐值者；题库用尽才轮换重置
function pickNextQuestion() {
  const res = pickTowerQuestion({
    askedIds: game.towerAskedIds,
    targetDifficulty: adaptiveTarget.value,
    lastId: currentQ.value ? currentQ.value.id : null
  })
  game.towerAskedIds = res.askedIds
  currentQ.value = res.question
}

// 向服务端询问当前学科的建议难度（失败静默，不影响战斗）
async function refreshAdaptive() {
  if (!hasUserToken()) {
    adaptiveTarget.value = null
    adaptiveProb.value = null
    return
  }
  try {
    const r = await api.adaptive.next(adaptiveSubject.value, [-1, 0, 1])
    const d = Number(r && r.data && r.data.difficulty)
    if (Number.isFinite(d)) adaptiveTarget.value = d
    const p = Number(r && r.data && r.data.probability)
    if (Number.isFinite(p)) adaptiveProb.value = p
  } catch { /* 接口/模型服务不可用：保持原有固定题序 */ }
}

const playerAtk = computed(() => 15 + (9 - game.sequence) * 6)
const playerHp = computed(() => 100 + (9 - game.sequence) * 25)

const monsterHpPct = computed(() => battle.value ? Math.round(battle.value.monster.hp / battle.value.monster.maxHp * 100) : 0)
const playerHpPct = computed(() => battle.value ? Math.round(battle.value.player.hp / battle.value.player.maxHp * 100) : 0)

function statusText(target) {
  if (!target || !target.statuses || !target.statuses.length) return ''
  return target.statuses.map((s) => `${s.name}(${s.turns})`).join(' · ')
}

function startBattle() {
  clearAutoNext()
  if (!floorDef.value) {
    router.push('/tower')
    return
  }
  battle.value = createBattle(floorDef.value.monster, { atk: playerAtk.value, hp: playerHp.value, def: 2 })
  combo.value = 0
  answered.value = false
  result.value = null
  rewards.value = null
  adaptiveTarget.value = null
  adaptiveProb.value = null
  pickNextQuestion()
  refreshAdaptive()
}

// 通关统一处理：记录进度 → 后端发放首次通关金币（重刷为 0）→ 展示掉落 → 自动进下一层
async function onVictory() {
  const fr = floorReward(floor.value)
  const br = battleRewards(floorDef.value.monster)
  rewards.value = { coins: fr.coins, drops: br.drops }
  const r = await markTowerCleared(floor.value)
  if (r.rewardCoins > 0) pushToast(`第 ${floor.value} 层通关，入账 ${r.rewardCoins} 金币`, 'loot')
  else pushToast(`第 ${floor.value} 层通关，即将进入下一层`, 'loot')
  scheduleNext()
}

function clearAutoNext() {
  if (autoNextTimer.value) {
    clearTimeout(autoNextTimer.value)
    autoNextTimer.value = null
  }
  nextTarget.value = ''
}

function scheduleNext() {
  clearAutoNext()
  nextTarget.value = floor.value < totalFloors ? `/battle/${floor.value + 1}` : '/tower'
  autoNextTimer.value = setTimeout(() => {
    router.push(nextTarget.value)
  }, 1800)
}

function choose(optionIdx) {
  if (answered.value || !battle.value || battle.value.over) return
  const q = currentQ.value
  const correct = optionIdx === q.answer
  answered.value = true

  // 上报本题作答（按题目所属学科更新 IRT 能力），完成后刷新下一次建议难度
  if (hasUserToken()) {
    api.adaptive.answer(q.subjectKey || adaptiveSubject.value, q.difficulty, correct)
      .then(() => refreshAdaptive())
      .catch(() => {})
  }

  playerAnswer(battle.value, correct, combo.value)
  if (correct) combo.value += 1
  else combo.value = 0

  resolve(battle.value)
  if (battle.value.over) {
    if (battle.value.victory) onVictory()
    result.value = battle.value.victory
    return
  }

  // 怪物回合（含状态结算）
  tickStatuses(battle.value.player, battle.value)
  resolve(battle.value)
  if (battle.value.over) {
    result.value = false
    return
  }
  monsterAct(battle.value)
  tickStatuses(battle.value.monster, battle.value)
  resolve(battle.value)
  if (battle.value.over) {
    result.value = battle.value.victory
    if (battle.value.victory) onVictory()
    return
  }

  battle.value.turn += 1
  // 下一题：按启发式难度挑选，避免连续重复
  setTimeout(() => {
    pickNextQuestion()
    answered.value = false
  }, 300)
}

function nextFloor() {
  clearAutoNext()
  if (floor.value < totalFloors) router.push(`/battle/${floor.value + 1}`)
  else router.push('/tower')
}

const back = () => router.push('/tower')

// 关键修复：路由参数变化（进入下一层）时组件复用，需重新开战
watch(floor, () => startBattle(), { immediate: true })

onBeforeUnmount(clearAutoNext)
</script>

<template>
  <div class="page bt">
    <div class="bt-head">
      <button class="btn btn-ghost" @click="back">← 返回爬塔</button>
      <div class="bt-title">
        <h2>第 {{ floor }} 层 · {{ floorDef ? floorDef.monster.name : '未知' }}</h2>
        <p>{{ floorDef ? floorDef.monster.desc : '' }}</p>
      </div>
    </div>

    <div class="bt-layout">
      <!-- 左栏：战斗 -->
      <div class="bt-main" v-if="battle && floorDef">
        <!-- 怪物状态 -->
        <div class="bt-enemy">
          <div class="bt-hp-label">{{ battle.monster.name }} · 生命 {{ battle.monster.hp }}/{{ battle.monster.maxHp }}</div>
          <div class="bt-hpbar"><i :style="{ width: monsterHpPct + '%' }"></i></div>
          <div class="bt-status" v-if="statusText(battle.monster)">状态：{{ statusText(battle.monster) }}</div>
        </div>

        <!-- 玩家状态 -->
        <div class="bt-player">
          <div class="bt-hp-label">你 · 生命 {{ battle.player.hp }}/{{ battle.player.maxHp }} · 连击 {{ combo }}</div>
          <div class="bt-hpbar player"><i :style="{ width: playerHpPct + '%' }"></i></div>
        </div>

        <!-- 题目 -->
        <div v-if="!battle.over" class="bt-question">
          <div class="bt-q-label">
            第 {{ battle.turn }} 回合 · 答对即攻击<span v-if="currentQ.subject"> · {{ currentQ.subject }}</span>
            <template v-if="adaptiveTarget != null">
              · 智推难度 {{ difficultyLabel(adaptiveTarget) }}<template v-if="adaptiveProb != null">（答对率约 {{ Math.round(adaptiveProb * 100) }}%）</template>
            </template>
          </div>
          <div class="bt-q-text">{{ currentQ.question }}</div>
          <div class="bt-options">
            <button v-for="(opt, i) in currentQ.options" :key="i" class="bt-opt" @click="choose(i)">{{ opt }}</button>
          </div>
        </div>

        <!-- 战斗结果 -->
        <div v-else class="bt-result">
          <div class="bt-result-title" :class="{ win: battle.victory }">
            {{ battle.victory ? '✦ 胜利 ✦' : '✕ 败北 ✕' }}
          </div>
          <div v-if="battle.victory && rewards" class="bt-rewards">
            <div>获得 {{ rewards.coins }} 金币</div>
            <div v-for="d in rewards.drops" :key="d.name">{{ d.name }} × {{ d.qty }}</div>
          </div>
          <div v-if="battle.victory" class="bt-autonext">即将自动前往 {{ floor < totalFloors ? `第 ${floor + 1} 层` : '爬塔列表' }}…</div>
          <div class="bt-actions">
            <button v-if="battle.victory" class="btn bt-next" @click="nextFloor">
              {{ floor < totalFloors ? '进入下一层' : '返回爬塔' }}
            </button>
            <button class="btn btn-ghost" @click="startBattle">重新挑战</button>
          </div>
        </div>

        <!-- 战斗日志 -->
        <div class="bt-log">
          <div v-for="(line, i) in battle.log" :key="i" class="bt-log-line">{{ line }}</div>
        </div>
      </div>
      <div v-else class="bt-empty">该层不存在。</div>

      <!-- 右栏：通天塔 -->
      <TowerProgress :current-floor="floor" highlight-label="正在挑战" />
    </div>
  </div>
</template>

<style scoped>
.bt { min-height: 100vh; }
.bt-head { display: flex; align-items: flex-start; gap: 16px; padding: 20px 28px; border-bottom: 1px solid rgba(201,164,92,0.15); flex-shrink: 0; }
.bt-title h2 { margin: 0; font-family: var(--serif); color: var(--paper); font-size: 20px; }
.bt-title p { margin: 4px 0 0; color: #8a8a94; font-size: 12px; max-width: 560px; line-height: 1.6; }

/* 左右两栏布局 */
.bt-layout {
  flex: 1;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 360px;
  gap: 0;
  min-height: 0;
}
@media (max-width: 860px) {
  .bt-layout { grid-template-columns: 1fr; overflow-y: auto; }
}

/* 左栏战斗：独立滚动 */
.bt-main {
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  padding: 24px 28px 32px;
  max-width: 720px;
  width: 100%;
}
.bt-empty { color: #8a8a94; padding: 24px 28px; }

.bt-hp-label { color: var(--paper); font-size: 13px; margin-bottom: 6px; }
.bt-hpbar { height: 14px; background: rgba(20,20,26,0.9); border: 1px solid rgba(201,164,92,0.2); border-radius: 7px; overflow: hidden; }
.bt-hpbar i { display: block; height: 100%; background: linear-gradient(90deg, #8a3a3a, #c9a45c); border-radius: 7px; transition: width 0.3s; }
.bt-hpbar.player i { background: linear-gradient(90deg, #5a7a9a, #7a92ad); }
.bt-status { color: #c9a45c; font-size: 12px; margin-top: 4px; }
.bt-player { margin-top: 18px; }

.bt-question { margin-top: 24px; padding: 16px; background: rgba(20,20,26,0.7); border: 1px solid rgba(201,164,92,0.18); border-radius: 6px; }
.bt-q-label { color: var(--gold); font-size: 12px; margin-bottom: 8px; }
.bt-q-text { color: var(--paper); font-size: 16px; line-height: 1.6; margin-bottom: 14px; }
.bt-options { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.bt-opt { padding: 12px; background: rgba(20,20,26,0.6); color: var(--paper); border: 1px solid rgba(201,164,92,0.25); border-radius: 4px; cursor: pointer; font-size: 13px; text-align: left; }
.bt-opt:hover { border-color: var(--gold); }

.bt-result { margin-top: 24px; padding: 24px; text-align: center; background: rgba(20,20,26,0.7); border: 1px solid rgba(201,164,92,0.25); border-radius: 6px; }
.bt-result-title { font-size: 24px; font-family: var(--serif); color: var(--danger); margin-bottom: 12px; }
.bt-result-title.win { color: var(--gold); }
.bt-rewards { color: #8a8a94; font-size: 13px; margin-bottom: 8px; }
.bt-autonext { color: var(--spirit); font-size: 12px; margin-bottom: 14px; letter-spacing: 1px; }
.bt-actions { display: flex; gap: 10px; justify-content: center; }
.bt-next { background: var(--gold); color: #14141a; border: none; }

.bt-log { margin-top: 24px; padding: 12px 16px; background: rgba(20,20,26,0.5); border-radius: 4px; max-height: 160px; overflow-y: auto; }
.bt-log-line { color: #8a8a94; font-size: 12px; line-height: 1.7; }
</style>
