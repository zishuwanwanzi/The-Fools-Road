<script setup>
import { ref, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useGame } from '../store/game'
import { chapters, chapterById } from '../data/chapters'
import { buildLoot, chapterCoinReward } from '../data/ascension'

const route = useRoute()
const router = useRouter()
const game = useGame()

const toast = ref('')
let timer = null

const chapter = computed(() => chapterById(route.query.chapter) || chapters[0])
const nextChapter = computed(() => {
  const idx = chapters.findIndex((c) => c.id === chapter.value?.id)
  return idx >= 0 && idx < chapters.length - 1 ? chapters[idx + 1] : null
})

// 终章（第八章）结局展示
const endingInfo = computed(() => {
  if (chapter.value?.id !== 'chapter8') return null
  const map = {
    A: { title: '愚者 · 继承之路', note: '你成为了新的愚者，永远地，成为了灰雾之上的一部分。' },
    B: { title: '守望 · 人性之路', note: '你以凡人之躯守护了世界，回到了灰雾之下的人间。' },
    C: { title: '隐线 · 火种', note: '你揭开了愚者位格最初的真相，接过了传承的火种。' }
  }
  return map[game.ending] || null
})

// 第一~七章：剧情已读完但尚未完成晋升仪式（待晋升）
const pendingAscension = computed(() => {
  if (!chapter.value || chapter.value.id === 'chapter8') return false
  const cp = game.chapterProgress[chapter.value.id]
  return !!cp?.storyCleared && !cp?.cleared
})

// 本章实际发放的收获（古灵阁经济闭环）：通关金币 + 对应封印物。
// 晋升魔药与材料不再随通关掉落，需前往古灵阁柜台购买，这里不再把材料列为「已收入背包」。
const coinReward = computed(() => chapterCoinReward(chapter.value?.id))
const loot = computed(() => {
  if (!chapter.value || chapter.value.id === 'chapter8') return []
  return buildLoot(game.profession, chapter.value.seqTo, chapter.value.id)
    .filter((it) => it.type === 'artifact')
})

function lootIcon(it) {
  if (it.type === 'potion') return '⚗'
  if (it.type === 'artifact') return '◈'
  return it.role === 'main' ? '◆' : '◇'
}
function lootLabel(it) {
  if (it.type === 'potion') return '魔药'
  if (it.type === 'artifact') return '封印物'
  return it.role === 'main' ? '主材料' : '辅助材料'
}

function showToast(msg) {
  toast.value = msg
  clearTimeout(timer)
  timer = setTimeout(() => (toast.value = ''), 1600)
}

function goNext() {
  if (pendingAscension.value) {
    router.push('/ritual-room')
    return
  }
  const n = nextChapter.value
  if (!n) {
    router.push('/sourceburg')
    return
  }
  if (!n.route) {
    showToast(`「${n.no} · ${n.title}」尚未开启 · 敬请期待`)
    return
  }
  router.push(n.route)
}

function back() {
  router.push('/sourceburg')
}
</script>

<template>
  <div class="page clear">
    <div class="clear-bg"></div>
    <div class="clear-veil"></div>

    <div class="clear-panel">
      <div class="clear-mark">✦</div>
      <div class="clear-tag">{{ endingInfo ? '全 剧 终' : (pendingAscension ? '待 晋 升' : '序 列 晋 升') }}</div>
      <h2 class="clear-title">{{ endingInfo ? endingInfo.title : chapter.no + ' · ' + chapter.title }}</h2>
      <div class="divider"></div>

      <div v-if="endingInfo" class="clear-ending">— 愚 者 之 路 · 完 —</div>
      <div v-else class="clear-seq">
        <span class="seq-num from">序列 {{ chapter.seqFrom }}</span>
        <span class="seq-arrow">→</span>
        <span class="seq-num to">序列 {{ chapter.seqTo }}</span>
      </div>

      <!-- 本章收获：金币 + 封印物（材料需到古灵阁购买） -->
      <div v-if="coinReward || loot.length" class="loot">
        <div class="loot-title">✦ 本章收获 · 已入账</div>
        <div class="loot-grid">
          <div v-if="coinReward" class="loot-item">
            <span class="loot-icon">◉</span>
            <span class="loot-name">古灵阁金币</span>
            <span class="loot-tag">+{{ coinReward }}</span>
          </div>
          <div v-for="it in loot" :key="it.name" class="loot-item">
            <span class="loot-icon">{{ lootIcon(it) }}</span>
            <span class="loot-name">{{ it.name }}</span>
            <span class="loot-tag">{{ lootLabel(it) }}</span>
          </div>
        </div>
        <p v-if="pendingAscension" class="loot-tip">晋升魔药与材料不随剧情掉落，请查阅藏书室「途径全典」后在古灵阁柜台购买。</p>
        <div class="loot-links">
          <button v-if="pendingAscension" class="loot-open" @click="router.push('/gulingge')">前往古灵阁 →</button>
          <button class="loot-open" @click="router.push('/inventory')">查看背包 →</button>
        </div>
      </div>

      <div class="clear-meta">
        <div class="meta-row"><span>地点</span><b>{{ chapter.region }}</b></div>
        <div class="meta-row"><span>积分</span><b>{{ game.score }}</b></div>
        <div class="meta-row"><span>失控值</span><b>{{ game.lossOfControl }} / 100</b></div>
      </div>

      <p class="clear-note">{{ endingInfo ? endingInfo.note : (pendingAscension ? '剧情已尽，晋升的祭坛已在源堡仪式室为你点亮。' : '灰雾翻涌，命运之线再度延展。') }}</p>

      <div class="clear-actions">
        <button class="btn btn-primary" style="min-width: 200px" @click="goNext">
          <template v-if="pendingAscension">前往仪式室 · 完成晋升 →</template>
          <template v-else>{{ nextChapter ? `进入 ${nextChapter.no} · ${nextChapter.title} →` : '回 到 源 堡' }}</template>
        </button>
        <button v-if="!pendingAscension && nextChapter" class="btn btn-ghost" style="min-width: 200px" @click="back">回 到 源 堡</button>
      </div>
    </div>

    <transition name="fade">
      <div class="toast" v-if="toast">{{ toast }}</div>
    </transition>
  </div>
</template>

<style scoped>
.clear { align-items: center; justify-content: center; }
.clear-bg {
  position: absolute; inset: 0;
  background:
    radial-gradient(ellipse at 50% 30%, rgba(201, 164, 92, 0.18), transparent 55%),
    radial-gradient(ellipse at 50% 90%, rgba(90, 122, 154, 0.12), transparent 50%),
    #1b1a20;
}
.clear-veil { position: absolute; inset: 0; background: radial-gradient(ellipse at 50% 45%, transparent 0%, rgba(20,20,26,0.6) 100%); }
.clear-panel { position: relative; z-index: 2; text-align: center; padding: 32px 26px; max-width: 440px; width: 100%; animation: rise 0.9s ease both; }
@keyframes rise { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: none; } }
.clear-mark { font-size: 26px; color: var(--gold); margin-bottom: 10px; text-shadow: 0 0 22px rgba(201,164,92,0.8); }
.clear-tag { font-size: 12px; letter-spacing: 6px; color: var(--muted-light); }
.clear-title { font-size: 30px; letter-spacing: 8px; color: var(--gold-bright); margin: 8px 0 4px; text-shadow: 0 0 30px rgba(201,164,92,0.4); }
.clear-seq { display: flex; align-items: center; justify-content: center; gap: 18px; margin: 20px 0 16px; }
.seq-num { font-size: 24px; letter-spacing: 3px; padding: 10px 18px; border-radius: 10px; }
.seq-num.from { color: var(--muted-light); border: 1px solid rgba(138,138,146,0.4); background: rgba(138,138,146,0.08); }
.seq-arrow { color: var(--gold); font-size: 22px; }
.seq-num.to { color: #1a160d; background: linear-gradient(180deg, #e0c080, #c9a45c); border: 1px solid #e8cf96; box-shadow: 0 0 24px rgba(201,164,92,0.5); }
.clear-ending { margin: 20px 0 16px; font-size: 15px; letter-spacing: 4px; color: var(--gold); text-shadow: 0 0 18px rgba(201,164,92,0.5); }

/* 本章收获 */
.loot { margin: 4px 0 6px; padding: 12px 14px; border: 1px solid rgba(201,164,92,.35); border-radius: 12px; background: rgba(201,164,92,.06); }
.loot-title { font-size: 12px; letter-spacing: 3px; color: var(--gold); margin-bottom: 10px; }
.loot-grid { display: flex; flex-direction: column; gap: 6px; max-height: 200px; overflow-y: auto; }
.loot-item { display: flex; align-items: center; gap: 9px; padding: 6px 8px; border-radius: 8px; background: rgba(0,0,0,.18); }
.loot-icon { flex-shrink: 0; font-size: 14px; color: var(--gold-bright); }
.loot-name { flex: 1; text-align: left; font-size: 12px; color: var(--paper); line-height: 1.4; }
.loot-tag { flex-shrink: 0; font-size: 10px; color: var(--muted-light); padding: 1px 7px; border: 1px solid rgba(201,164,92,.4); border-radius: 9px; }
.loot-tip { margin: 10px 2px 0; font-size: 11px; line-height: 1.6; color: var(--muted); text-align: left; }
.loot-links { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; }
.loot-open { margin-top: 10px; font-size: 12px; letter-spacing: 2px; color: var(--gold-bright); padding: 6px 14px; border: 1px solid rgba(201,164,92,.5); border-radius: 16px; background: rgba(201,164,92,.1); cursor: pointer; transition: background .18s ease, transform .18s ease; }
.loot-open:hover { background: rgba(201,164,92,.2); transform: translateY(-2px); }

.clear-meta { display: flex; flex-direction: column; gap: 8px; margin: 8px 0 4px; }
.meta-row { display: flex; justify-content: space-between; font-size: 14px; color: var(--muted-light); padding: 8px 4px; border-bottom: 1px dashed rgba(201,164,92,0.22); }
.meta-row b { color: var(--paper); font-weight: 500; }
.clear-note { font-size: 13px; color: var(--muted); letter-spacing: 2px; margin: 16px 0 22px; }
.clear-actions { display: flex; flex-direction: column; gap: 12px; align-items: center; }
.toast {
  position: fixed; top: 18%; left: 50%; transform: translateX(-50%); z-index: 60;
  padding: 12px 22px; background: rgba(20,20,26,0.92); border: 1px solid var(--gold);
  border-radius: 10px; color: var(--gold-bright); font-size: 14px; letter-spacing: 2px;
}
.fade-enter-active, .fade-leave-active { transition: opacity 0.25s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
