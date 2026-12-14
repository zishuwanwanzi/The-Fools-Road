<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { createBattle, playerAnswer, monsterAct, tickStatuses, resolve, battleRewards } from '../data/battle'
import { towerFloor } from '../data/tower'
import { useGame } from '../store/game'

// 战斗界面：答题即攻击。答对造成知识伤害（连击提升），答错受怪物反噬。
const router = useRouter()
const route = useRoute()
const game = useGame()

// 战斗题池（408 经典题，答对即攻击）
const QUESTIONS = [
  { q: 'CPU 执行一条机器指令的基本流程是？', options: ['取指 → 译码 → 执行', '编译 → 链接 → 运行', '输入 → 存储 → 输出', '读取 → 写入 → 计算'], answer: 0 },
  { q: '下列复杂度随 n 增大增长最快的是？', options: ['O(log n)', 'O(n)', 'O(n²)', 'O(2ⁿ)'], answer: 3 },
  { q: '进程与线程的主要区别是？', options: ['进程是资源分配单位，线程是调度单位', '线程是资源分配单位', '两者无区别', '进程比线程更轻量'], answer: 0 },
  { q: '栈的特点是？', options: ['先进先出', '后进先出', '随机访问', '两端操作'], answer: 1 },
  { q: '二分查找要求数据满足什么条件？', options: ['无序', '有序', '链表存储', '随机'], answer: 1 },
  { q: '死锁产生的四个必要条件不包括？', options: ['互斥', '请求与保持', '不剥夺', '抢占'], answer: 3 },
  { q: '下列排序算法平均时间复杂度最低的是？', options: ['冒泡', '快速', '选择', '插入'], answer: 1 },
  { q: 'TCP 三次握手中第二次发送的是？', options: ['SYN', 'SYN+ACK', 'ACK', 'FIN'], answer: 1 }
]

const floor = Number(route.params.floor) || 1
const floorDef = towerFloor(floor)

const battle = ref(null)
const qIndex = ref(0)
const combo = ref(0)
const answered = ref(false)
const result = ref(null)
const rewards = ref(null)

const playerAtk = 15 + (9 - game.sequence) * 6
const playerHp = 100 + (9 - game.sequence) * 25

const currentQ = computed(() => QUESTIONS[qIndex.value % QUESTIONS.length])

const monsterHpPct = computed(() => battle.value ? Math.round(battle.value.monster.hp / battle.value.monster.maxHp * 100) : 0)
const playerHpPct = computed(() => battle.value ? Math.round(battle.value.player.hp / battle.value.player.maxHp * 100) : 0)

function statusText(target) {
  if (!target || !target.statuses || !target.statuses.length) return ''
  return target.statuses.map((s) => `${s.name}(${s.turns})`).join(' · ')
}

function startBattle() {
  if (!floorDef) {
    router.push('/tower')
    return
  }
  battle.value = createBattle(floorDef.monster, { atk: playerAtk, hp: playerHp, def: 2 })
  combo.value = 0
  answered.value = false
  result.value = null
  rewards.value = null
}

function choose(optionIdx) {
  if (answered.value || !battle.value || battle.value.over) return
  const correct = optionIdx === currentQ.value.answer
  answered.value = true

  playerAnswer(battle.value, correct, combo.value)
  if (correct) combo.value += 1
  else combo.value = 0

  resolve(battle.value)
  if (battle.value.over) {
    if (battle.value.victory) {
      rewards.value = battleRewards(floorDef.monster)
    }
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
    return
  }

  battle.value.turn += 1
  // 下一题
  setTimeout(() => {
    qIndex.value += 1
    answered.value = false
  }, 300)
}

function nextFloor() {
  if (floor < 100) router.push(`/battle/${floor + 1}`)
}

const back = () => router.push('/tower')

onMounted(startBattle)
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

    <div class="bt-body" v-if="battle && floorDef">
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
        <div class="bt-q-label">第 {{ battle.turn }} 回合 · 答对即攻击</div>
        <div class="bt-q-text">{{ currentQ.q }}</div>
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
        <div class="bt-actions">
          <button v-if="battle.victory" class="btn bt-next" @click="nextFloor">挑战下一层</button>
          <button class="btn btn-ghost" @click="startBattle">重新挑战</button>
        </div>
      </div>

      <!-- 战斗日志 -->
      <div class="bt-log">
        <div v-for="(line, i) in battle.log" :key="i" class="bt-log-line">{{ line }}</div>
      </div>
    </div>

    <div v-else class="bt-empty">该层不存在。</div>
  </div>
</template>

<style scoped>
.bt { min-height: 100vh; }
.bt-head { display: flex; align-items: flex-start; gap: 16px; padding: 20px 28px; border-bottom: 1px solid rgba(201,164,92,0.15); }
.bt-title h2 { margin: 0; font-family: var(--serif); color: var(--paper); font-size: 20px; }
.bt-title p { margin: 4px 0 0; color: #8a8a94; font-size: 12px; max-width: 560px; line-height: 1.6; }

.bt-body { padding: 24px 28px; max-width: 640px; }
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
.bt-rewards { color: #8a8a94; font-size: 13px; margin-bottom: 16px; }
.bt-actions { display: flex; gap: 10px; justify-content: center; }
.bt-next { background: var(--gold); color: #14141a; border: none; }

.bt-log { margin-top: 24px; padding: 12px 16px; background: rgba(20,20,26,0.5); border-radius: 4px; max-height: 160px; overflow-y: auto; }
.bt-log-line { color: #8a8a94; font-size: 12px; line-height: 1.7; }
.bt-empty { color: #8a8a94; padding: 24px 28px; }
</style>
