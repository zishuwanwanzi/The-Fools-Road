<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useGame, resetChapterProgress } from '../store/game'
import { chapters } from '../data/chapters'

const router = useRouter()
const game = useGame()

const toast = ref('')
let timer = null

function showToast(msg) {
  toast.value = msg
  clearTimeout(timer)
  timer = setTimeout(() => (toast.value = ''), 1600)
}

function back() {
  router.push('/sourceburg')
}

// 章节状态：cleared 已通关 / pending 待晋升 / progress 进行中 / available 可进入 / locked 未解锁
function status(c, idx) {
  const cp = game.chapterProgress[c.id]
  if (cp && cp.cleared) return 'cleared'
  // 剧情已读完、尚未完成晋升 → 待晋升（点击进入仪式室）
  if (cp && cp.storyCleared && !cp.cleared) return 'pending'
  const prevCleared = idx === 0 || (game.chapterProgress[chapters[idx - 1].id]?.cleared ?? false)
  if (!prevCleared) return 'locked'
  return cp ? 'progress' : 'available'
}

const statusText = { cleared: '已通关', pending: '待晋升', progress: '进行中', available: '可进入', locked: '未解锁' }

const pendingPick = ref(null)

function handleChapter(c, idx) {
  const s = status(c, idx)
  if (s === 'locked') {
    showToast('通关前一章后，方可踏上更高阶梯')
    return
  }
  if (s === 'pending') {
    pendingPick.value = c
    return
  }
  if (!c.route) {
    showToast(`「${c.no} · ${c.title}」尚未开启 · 敬请期待`)
    return
  }
  router.push(c.route)
}

function chooseRitual() {
  pendingPick.value = null
  router.push('/ritual-room')
}

function chooseReplay() {
  const c = pendingPick.value
  pendingPick.value = null
  if (!c || !c.route) return
  resetChapterProgress(c.id)
  router.push(c.route)
}

function closePick() {
  pendingPick.value = null
}

function replayPrologue() {
  if (!game.prologueCleared) {
    showToast('序章尚未通关')
    return
  }
  router.push('/prologue')
}

function travel() {
  showToast('快速旅行 · 敬请期待')
}
</script>

<template>
  <div class="page stair">
    <div class="stair-bg"></div>
    <div class="stair-veil"></div>

    <header class="stair-top">
      <button class="top-btn" @click="back">⌂ 源 堡</button>
      <div class="stair-title">
        <span class="stair-mark">◂</span>
        <span>灰雾阶梯 · 存档 / 旅行</span>
      </div>
      <button class="top-btn" @click="travel">地图</button>
    </header>

    <div class="stair-list">
      <p class="stair-intro">踏上阶梯，选择你要降临的时代</p>

      <!-- 序章 -->
      <button class="chapter-card prologue" :class="{ locked: !game.prologueCleared }" @click="replayPrologue">
        <span class="c-no">序章</span>
        <span class="c-body">
          <span class="c-title">初临</span>
          <span class="c-sub">廷根 · 穿越源堡</span>
        </span>
        <span class="c-state" :class="game.prologueCleared ? 'cleared' : 'locked'">
          {{ game.prologueCleared ? '已通关' : '未通关' }}
        </span>
      </button>

      <!-- 八章主线 -->
      <button
        v-for="(c, idx) in chapters"
        :key="c.id"
        class="chapter-card"
        :class="[status(c, idx)]"
        @click="handleChapter(c, idx)"
      >
        <span class="c-no">{{ c.no }}</span>
        <span class="c-body">
          <span class="c-title">{{ c.title }}</span>
          <span class="c-sub">{{ c.region }} · {{ c.subject }}</span>
          <span class="c-seq">序列 {{ c.seqFrom }} → {{ c.seqTo }}</span>
        </span>
        <span class="c-state" :class="status(c, idx)">{{ statusText[status(c, idx)] }}</span>
      </button>
    </div>

    <transition name="fade">
      <div class="toast" v-if="toast">{{ toast }}</div>
    </transition>

    <transition name="fade">
      <div v-if="pendingPick" class="sheet-mask" @click.self="closePick">
        <div class="sheet">
          <div class="sheet-title">{{ pendingPick.no }} · {{ pendingPick.title }}</div>
          <p class="sheet-sub">本章剧情已通关，等待晋升。若掌握度不足，可先去封印室重做错题，再重打本章剧情重新作答提升掌握度。</p>
          <button class="sheet-btn primary" @click="chooseRitual">进入晋升仪式</button>
          <button class="sheet-btn" @click="chooseReplay">重打本章复习</button>
          <button class="sheet-btn ghost" @click="closePick">取 消</button>
        </div>
      </div>
    </transition>
  </div>
</template>

<style scoped>
.stair { flex-direction: column; }
.stair-bg {
  position: absolute; inset: 0;
  background:
    radial-gradient(ellipse at 50% 0%, rgba(201, 164, 92, 0.14), transparent 50%),
    radial-gradient(ellipse at 50% 100%, rgba(90, 122, 154, 0.12), transparent 55%),
    #1b1a20;
}
.stair-veil { position: absolute; inset: 0; background: radial-gradient(ellipse at 50% 40%, transparent 0%, rgba(20,20,26,0.55) 100%); }

.stair-top {
  position: relative; z-index: 2; display: flex; align-items: center; justify-content: space-between;
  padding: 14px 18px calc(14px + env(safe-area-inset-top)); border-bottom: 1px solid rgba(201,164,92,0.2);
}
.top-btn { font-size: 13px; color: var(--muted-light); letter-spacing: 2px; padding: 8px 14px; border: 1px solid rgba(138,138,146,0.35); border-radius: 8px; transition: color .18s ease, border-color .18s ease, transform .18s ease; }
.top-btn:hover { color: var(--gold-bright); border-color: rgba(201,164,92,.55); transform: translateY(-2px); }
.stair-title { display: flex; align-items: center; gap: 8px; font-size: 15px; color: var(--gold-bright); letter-spacing: 3px; }
.stair-mark { color: var(--gold); }

.stair-list {
  position: relative; z-index: 2; flex: 1; min-height: 0; overflow-y: auto;
  max-width: 640px; width: 100%; margin: 0 auto; padding: 22px 18px calc(30px + env(safe-area-inset-bottom));
  display: flex; flex-direction: column; gap: 10px;
}
.stair-intro { text-align: center; font-size: 12px; color: var(--muted); letter-spacing: 4px; margin-bottom: 8px; }

.chapter-card {
  display: flex; align-items: center; gap: 16px; text-align: left; width: 100%;
  padding: 16px 18px; border-radius: 12px;
  background: linear-gradient(180deg, rgba(35,32,39,0.9), rgba(27,26,32,0.9));
  border: 1px solid rgba(138,138,146,0.3);
  transition: transform .18s ease, border-color .18s ease, box-shadow .18s ease, opacity .18s ease;
}
.chapter-card:hover { transform: translateY(-3px); border-color: rgba(201,164,92,.6); box-shadow: 0 10px 24px rgba(0,0,0,.45); }
.chapter-card.locked { opacity: 0.45; }
.chapter-card.locked:hover { transform: none; border-color: rgba(138,138,146,0.3); box-shadow: none; }

.c-no {
  flex-shrink: 0; width: 60px; text-align: center; font-size: 15px; letter-spacing: 2px;
  color: var(--gold-bright); padding: 8px 0; border-right: 1px dashed rgba(201,164,92,0.3);
}
.c-body { flex: 1; display: flex; flex-direction: column; gap: 3px; }
.c-title { font-size: 18px; color: var(--paper); letter-spacing: 4px; }
.c-sub { font-size: 12px; color: var(--muted); }
.c-seq { font-size: 11px; color: var(--gold-dim); letter-spacing: 1px; }
.c-state {
  flex-shrink: 0; font-size: 12px; letter-spacing: 2px; padding: 6px 12px; border-radius: 20px;
  border: 1px solid rgba(138,138,146,0.4); color: var(--muted-light);
}
.c-state.cleared { color: #c9b47a; border-color: rgba(201,164,92,0.6); background: rgba(201,164,92,0.1); }
.c-state.pending { color: #f0d9a0; border-color: rgba(230,201,138,0.8); background: rgba(230,201,138,0.18); animation: pendingPulse 1.8s ease-in-out infinite; }
.c-state.progress { color: #8fb8d8; border-color: rgba(127,164,196,0.6); background: rgba(127,164,196,0.1); }
.c-state.available { color: #9bc98a; border-color: rgba(155,201,138,0.55); background: rgba(155,201,138,0.1); }
.c-state.locked { color: var(--muted); }

@keyframes pendingPulse {
  0%, 100% { box-shadow: 0 0 0 rgba(230,201,138,0); }
  50% { box-shadow: 0 0 12px rgba(230,201,138,0.55); }
}

.chapter-card.prologue .c-no { width: 60px; }

.toast {
  position: fixed; top: 18%; left: 50%; transform: translateX(-50%); z-index: 60;
  padding: 12px 22px; background: rgba(20,20,26,0.92); border: 1px solid var(--gold);
  border-radius: 10px; color: var(--gold-bright); font-size: 14px; letter-spacing: 2px;
}
.fade-enter-active, .fade-leave-active { transition: opacity 0.25s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; }

.sheet-mask {
  position: fixed; inset: 0; z-index: 80;
  display: flex; align-items: center; justify-content: center;
  background: rgba(10, 10, 14, 0.66);
}
.sheet {
  width: min(88vw, 420px);
  padding: 26px 22px 20px;
  border-radius: 16px;
  text-align: center;
  background: linear-gradient(180deg, rgba(35, 32, 39, 0.98), rgba(24, 23, 28, 0.98));
  border: 1px solid rgba(201, 164, 92, 0.4);
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.6);
}
.sheet-title { font-size: 18px; letter-spacing: 3px; color: var(--gold-bright); font-weight: 600; }
.sheet-sub { font-size: 13px; line-height: 1.8; color: var(--muted-light); margin: 12px 0 20px; }
.sheet-btn {
  display: block; width: 100%; padding: 13px 16px; margin-top: 10px;
  border-radius: 10px; font-size: 14px; letter-spacing: 2px;
  color: var(--paper); border: 1px solid var(--line); background: rgba(27, 26, 32, 0.8);
  transition: transform 0.18s ease, border-color 0.18s ease, background 0.18s ease;
}
.sheet-btn:hover { transform: translateY(-2px); border-color: var(--gold); }
.sheet-btn.primary { color: #1b1a20; font-weight: 600; background: linear-gradient(180deg, #e8d3a0, #c9a44c); border-color: transparent; }
.sheet-btn.ghost { color: var(--muted); border-color: transparent; background: transparent; }
</style>
