<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useGame } from '../store/game'
import { tarotList } from '../data/tarot'

const router = useRouter()
const game = useGame()

const active = ref(null)
const foolTip = ref(false)

const fool = computed(() => tarotList.find(t => t.num === 0))
const others = computed(() => tarotList.filter(t => t.num !== 0))

function openCard(t) { active.value = t }

function lockedFool() {
  foolTip.value = true
  setTimeout(() => (foolTip.value = false), 1600)
}

function confirmTarot() {
  if (!active.value) return
  game.tarotIdentity = active.value.name
  game.progress = 'player-card'
  router.push('/player-card')
}

function close() { active.value = null }
</script>

<template>
  <div class="page">
    <div class="fog-bg"></div>
    <div class="page-head">
      <h2>选 择 你 的 塔 罗 身 份</h2>
      <p>22 张大阿卡纳 · 点击牌面查看描述</p>
    </div>

    <div class="tarot-scroll">
      <!-- 愚者：单独一排，不可选择 -->
      <div class="fool-row">
        <div class="tarot-card fool-card" @click="lockedFool">
          <img v-if="fool.img" :src="fool.img" :alt="fool.name" class="tarot-img" />
          <div class="tarot-label">{{ fool.roman }} · {{ fool.name }}</div>
          <div class="fool-tag">不可选择</div>
        </div>
      </div>

      <!-- 其余 21 张：每行 3 张，共 7 行 -->
      <div class="tarot-grid">
        <div v-for="t in others" :key="t.num" class="tarot-card" @click="openCard(t)">
          <img v-if="t.img" :src="t.img" :alt="t.name" class="tarot-img" />
          <div v-else class="tarot-placeholder">
            <div class="tp-roman">{{ t.roman }}</div>
            <div class="tp-symbol">✦</div>
            <div class="tp-name">{{ t.name }}</div>
          </div>
          <div class="tarot-label">{{ t.roman }} · {{ t.name }}</div>
        </div>
      </div>
    </div>

    <transition name="fade">
      <div class="modal" v-if="active" @click.self="close">
        <div class="modal-panel">
          <div class="modal-head">
            <div class="roman">{{ active.roman }}</div>
            <div class="name">{{ active.name }} <span class="en">{{ active.en }}</span></div>
            <div class="symbol">{{ active.symbol }}</div>
          </div>
          <div class="modal-body">
            <p class="keywords">牌面意象 · {{ active.keywords }}</p>
            <p class="desc">{{ active.desc }}</p>
          </div>
          <div class="modal-actions">
            <button class="btn btn-ghost" @click="close">再看看</button>
            <button class="btn btn-primary" @click="confirmTarot">以此身份前行</button>
          </div>
        </div>
      </div>
    </transition>

    <transition name="fade">
      <div class="fool-tip" v-if="foolTip">愚者乃宿命之牌 · 不可选择</div>
    </transition>
  </div>
</template>

<style scoped>
.tarot-scroll { position: relative; z-index: 2; flex: 1; overflow-y: auto; padding: 4px 20px 0; }

/* 愚者：单独一排，不可选择 */
.fool-row { display: flex; justify-content: center; padding-bottom: 16px; margin-bottom: 16px; border-bottom: 1px dashed rgba(201,164,92,0.3); }
.fool-card { width: 150px; position: relative; cursor: not-allowed; }
.fool-card .tarot-img { filter: grayscale(0.65) brightness(0.82); }
.fool-card:hover .tarot-img { transform: none; }
.fool-tag {
  position: absolute; top: 8px; left: 50%; transform: translateX(-50%); white-space: nowrap;
  padding: 3px 10px; border-radius: 20px; font-size: 11px; letter-spacing: 1px;
  background: rgba(20,20,26,0.88); border: 1px solid rgba(201,164,92,0.55); color: var(--gold);
}

/* 其余 21 张：每行 3 张，共 7 行 */
.tarot-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; padding-bottom: 12px; }

.tarot-card { cursor: pointer; display: flex; flex-direction: column; align-items: center; }
.tarot-card:hover .tarot-img, .tarot-card:hover .tarot-placeholder { transform: translateY(-3px); }
.tarot-img, .tarot-placeholder {
  width: 100%; aspect-ratio: 2 / 3; border-radius: 8px; object-fit: cover;
  border: 1px solid rgba(201,164,92,0.35); transition: transform 0.15s;
}
.tarot-placeholder {
  background: linear-gradient(170deg, #2a2730, #1b1a20);
  display: flex; flex-direction: column; align-items: center; justify-content: center;
}
.tp-roman { font-size: 22px; color: var(--gold); letter-spacing: 2px; }
.tp-symbol { color: var(--gold-dim); font-size: 16px; margin: 6px 0; }
.tp-name { font-size: 15px; color: var(--paper); letter-spacing: 2px; }
.tarot-label { margin-top: 6px; font-size: 11px; color: var(--muted); letter-spacing: 1px; }

.fool-tip {
  position: fixed; top: 18%; left: 50%; transform: translateX(-50%); z-index: 60;
  padding: 10px 20px; background: rgba(20,20,26,0.92); border: 1px solid var(--gold);
  border-radius: 10px; color: var(--gold-bright); font-size: 14px; letter-spacing: 2px;
}

.modal { position: fixed; inset: 0; z-index: 50; background: rgba(10,10,14,0.82); display: flex; align-items: center; justify-content: center; padding: 20px; }
.modal-panel { width: 100%; max-width: 440px; background: linear-gradient(180deg, #232027, #1b1a20); border: 1px solid var(--gold); border-radius: 14px; overflow: hidden; }
.modal-head { text-align: center; padding: 24px 20px 14px; border-bottom: 1px solid var(--line); }
.roman { font-size: 40px; color: var(--gold); line-height: 1; }
.name { font-size: 24px; color: var(--gold-bright); letter-spacing: 4px; margin-top: 8px; }
.name .en { font-size: 13px; color: var(--muted); letter-spacing: 1px; margin-left: 6px; }
.symbol { font-size: 13px; color: var(--muted-light); margin-top: 8px; letter-spacing: 2px; }
.modal-body { padding: 18px 22px; }
.keywords { font-size: 12px; color: var(--gold-dim); margin-bottom: 10px; letter-spacing: 1px; }
.desc { font-size: 15px; color: var(--paper); line-height: 1.9; }
.modal-actions { display: flex; gap: 12px; padding: 16px 22px; border-top: 1px solid var(--line); }
.modal-actions .btn { flex: 1; }
</style>
