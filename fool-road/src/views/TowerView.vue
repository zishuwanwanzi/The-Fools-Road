<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { buildTower } from '../data/tower'
import { useGame } from '../store/game'

// 爬塔 · 无尽试炼：按层挑战怪物，答对即攻击，通关进入下一层。
const router = useRouter()
const game = useGame()

const tower = buildTower()

const playerAtk = computed(() => 15 + (9 - game.sequence) * 6)
const playerHp = computed(() => 100 + (9 - game.sequence) * 25)

function challenge(floor) {
  router.push(`/battle/${floor.floor}`)
}

const back = () => router.push('/sourceburg')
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
      <span>共 <b>{{ tower.length }}</b> 层</span>
    </div>

    <div class="tw-body">
      <div v-for="f in tower" :key="f.floor" class="tw-floor">
        <div class="tw-floor-no">第 {{ f.floor }} 层</div>
        <div class="tw-monster">
          <div class="tw-mname">{{ f.monster.name }}</div>
          <div class="tw-mmeta">{{ f.monster.region }} · 序列 {{ f.monster.seq }} · 生命 {{ f.monster.hp }} · 攻击 {{ f.monster.atk }}</div>
        </div>
        <div class="tw-reward">✦ {{ Math.round(f.monster.coins * f.rewardMult) }} 金币</div>
        <button class="btn tw-go" @click="challenge(f)">挑战</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.tw { min-height: 100vh; }
.tw-head { display: flex; align-items: center; gap: 16px; padding: 20px 28px; border-bottom: 1px solid rgba(201,164,92,0.15); }
.tw-title h2 { margin: 0; font-family: var(--serif); color: var(--paper); font-size: 20px; }
.tw-title p { margin: 2px 0 0; color: var(--gold); font-size: 12px; opacity: 0.8; }

.tw-status { display: flex; gap: 24px; padding: 16px 28px 0; color: #8a8a94; font-size: 13px; }
.tw-status b { color: var(--gold); }

.tw-body { padding: 16px 28px 32px; max-width: 760px; display: flex; flex-direction: column; gap: 10px; }
.tw-floor {
  display: flex; align-items: center; gap: 16px;
  background: rgba(20,20,26,0.7); border: 1px solid rgba(201,164,92,0.15);
  border-radius: 6px; padding: 12px 16px;
}
.tw-floor-no { color: var(--gold); font-size: 13px; width: 70px; flex-shrink: 0; }
.tw-monster { flex: 1; }
.tw-mname { color: var(--paper); font-size: 15px; font-family: var(--serif); }
.tw-mmeta { color: #8a8a94; font-size: 11px; margin-top: 2px; }
.tw-reward { color: var(--gold); font-size: 12px; width: 90px; text-align: right; }
.tw-go { background: var(--gold); color: #14141a; border: none; min-width: 64px; }
</style>
