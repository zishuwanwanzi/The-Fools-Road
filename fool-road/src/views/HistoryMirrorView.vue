<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useGame } from '../store/game'
import { historyEchoes } from '../data/historyMirror'
import QuizPanel from './QuizPanel.vue'

const router = useRouter()
const game = useGame()

// 当前正在「重演」的历史回响；null 表示处于图鉴视图
const active = ref(null)
// 正在查看「文字记录」的历史回响；null 表示未打开卷宗
const recordEcho = ref(null)

const clearedCount = computed(() => historyEchoes.filter((e) => isCleared(e)).length)
const allCollected = computed(() => clearedCount.value === historyEchoes.length)

const activeQuiz = computed(() => {
  if (!active.value) return null
  return active.value.quiz[game.mode] || active.value.quiz.learn
})

function isCleared(e) {
  return !!game.chapterProgress[e.chapterId]?.cleared
}

function replay(e) {
  if (!isCleared(e)) return
  active.value = e
}

function openRecord(e) {
  if (!isCleared(e)) return
  recordEcho.value = e
}

function back() {
  if (active.value) active.value = null
  else router.push('/sourceburg')
}
</script>

<template>
  <div class="page hm">
    <div class="fog-bg"></div>

    <header class="hm-head">
      <button class="btn btn-ghost hm-back" @click="back">{{ active ? '← 返回历史之镜' : '← 返回源堡' }}</button>
      <div class="hm-title">
        <h2>历史之镜</h2>
        <p>照见过往 · 历史回响</p>
      </div>
    </header>

    <!-- 图鉴视图 -->
    <div v-if="!active" class="hm-body">
      <div class="hm-progress">
        <div class="hm-progress-text">
          <span>历史回响收集</span>
          <b>{{ clearedCount }} / {{ historyEchoes.length }}</b>
        </div>
        <div class="hm-progress-bar">
          <i :style="{ width: (clearedCount / historyEchoes.length) * 100 + '%' }"></i>
        </div>
        <p class="hm-progress-hint" v-if="allCollected">三块历史回响已集齐——隐藏的真相，向「愚者之路」缓缓敞开。</p>
        <p class="hm-progress-hint" v-else>通关对应章节，历史回响便会显现在镜中。</p>
      </div>

      <div class="hm-grid">
        <div v-for="e in historyEchoes" :key="e.id" class="hm-card" :class="{ locked: !isCleared(e) }">
          <div class="hm-card-img">
            <img :src="e.img" :alt="e.name" />
            <div v-if="!isCleared(e)" class="hm-card-lock">◈ 尚未回响</div>
          </div>
          <div class="hm-card-body">
            <div class="hm-card-chapter">{{ e.chapterLabel }}</div>
            <div class="hm-card-name">{{ e.name }}</div>
            <div class="hm-card-tags">
              <span v-for="k in e.knowledge" :key="k" class="hm-tag">{{ k }}</span>
            </div>
            <p class="hm-card-blurb">{{ e.blurb }}</p>
            <div v-if="isCleared(e)" class="hm-card-actions">
              <button class="btn btn-ghost" @click="openRecord(e)">文字记录</button>
              <button class="btn btn-primary" @click="replay(e)">重演历史</button>
            </div>
            <button v-else class="btn" disabled>通关后解锁</button>
          </div>
        </div>
      </div>
    </div>

    <!-- 重演视图 -->
    <div v-else class="hm-replay">
      <div class="hm-replay-head">
        <div class="hm-replay-name">{{ active.name }}</div>
        <div class="hm-replay-tags">
          <span v-for="k in active.knowledge" :key="k" class="hm-tag">{{ k }}</span>
          <span class="hm-mode">{{ game.mode === 'learn' ? '学习模式' : '娱乐模式' }}</span>
        </div>
      </div>
      <QuizPanel :key="active.id" :quiz="activeQuiz" :mode="game.mode" @continue="active = null" />
    </div>

    <!-- 文字记录卷宗 -->
    <transition name="fade">
      <div v-if="recordEcho" class="hm-record-mask" @click.self="recordEcho = null">
        <div class="hm-record-card">
          <button class="hm-record-close" @click="recordEcho = null">✕</button>
          <div class="hm-record-head">
            <div class="hm-record-chapter">{{ recordEcho.chapterLabel }}</div>
            <div class="hm-record-name">{{ recordEcho.name }}</div>
            <div class="hm-card-tags">
              <span v-for="k in recordEcho.knowledge" :key="k" class="hm-tag">{{ k }}</span>
            </div>
          </div>
          <div class="hm-record-body">
            <p v-for="(p, i) in recordEcho.record" :key="i" class="hm-record-para">{{ p }}</p>
          </div>
        </div>
      </div>
    </transition>
  </div>
</template>

<style scoped>
.hm-head {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 22px 26px 10px;
}
.hm-back { flex-shrink: 0; padding: 8px 16px; font-size: 13px; letter-spacing: 1px; }
.hm-title h2 { font-size: 22px; letter-spacing: 6px; color: var(--gold-bright); font-weight: 600; }
.hm-title p { font-size: 12px; color: var(--muted); letter-spacing: 2px; margin-top: 2px; }

.hm-body {
  position: relative;
  z-index: 1;
  flex: 1;
  overflow-y: auto;
  padding: 12px 28px 32px;
}
.hm-progress {
  max-width: 920px;
  margin: 0 auto 20px;
  padding: 16px 20px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: linear-gradient(180deg, rgba(35, 32, 39, 0.7), rgba(27, 26, 32, 0.7));
}
.hm-progress-text {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 14px;
  color: var(--gold-bright);
  letter-spacing: 2px;
  margin-bottom: 10px;
}
.hm-progress-text b { color: var(--gold); font-size: 16px; }
.hm-progress-bar {
  height: 8px;
  border-radius: 4px;
  background: rgba(20, 20, 26, 0.7);
  overflow: hidden;
  border: 1px solid rgba(201, 164, 92, 0.25);
}
.hm-progress-bar i {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, #8a6f3a, #e3c887);
  border-radius: 4px;
  transition: width 0.4s ease;
}
.hm-progress-hint { margin-top: 10px; font-size: 12px; color: var(--muted-light); letter-spacing: 1px; }

.hm-grid {
  max-width: 920px;
  margin: 0 auto;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 18px;
}
.hm-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 14px;
  border: 1px solid var(--line);
  background: linear-gradient(180deg, rgba(35, 32, 39, 0.9), rgba(27, 26, 32, 0.9));
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.4);
  transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
}
.hm-card:hover { transform: translateY(-4px); box-shadow: 0 16px 40px rgba(0, 0, 0, 0.5); border-color: var(--gold); }
.hm-card.locked { opacity: 0.68; }
.hm-card.locked:hover { border-color: var(--line); }
.hm-card-img { position: relative; aspect-ratio: 4 / 3; overflow: hidden; }
.hm-card-img img { width: 100%; height: 100%; object-fit: cover; filter: saturate(0.85); }
.hm-card.locked .hm-card-img img { filter: saturate(0.2) brightness(0.6); }
.hm-card-lock {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(10, 10, 14, 0.45);
  font-size: 14px;
  letter-spacing: 3px;
  color: #cbbd9a;
}
.hm-card-body { display: flex; flex-direction: column; gap: 8px; padding: 16px; flex: 1; }
.hm-card-chapter { font-size: 11px; color: var(--muted); letter-spacing: 2px; }
.hm-card-name { font-size: 20px; color: var(--gold-bright); letter-spacing: 3px; }
.hm-card-tags { display: flex; gap: 6px; flex-wrap: wrap; }
.hm-tag {
  font-size: 11px;
  letter-spacing: 1px;
  color: var(--gold-bright);
  padding: 3px 9px;
  border-radius: 6px;
  border: 1px solid var(--gold-dim);
  background: rgba(201, 164, 92, 0.08);
}
.hm-card-blurb { font-size: 12px; line-height: 1.8; color: var(--paper-2); flex: 1; }
.hm-card-body .btn { width: 100%; padding: 10px 16px; font-size: 14px; letter-spacing: 2px; }
.hm-card-actions { display: flex; gap: 8px; }
.hm-card-actions .btn { flex: 1; width: auto; padding: 9px 10px; font-size: 13px; letter-spacing: 1px; }

.hm-replay {
  position: relative;
  z-index: 1;
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 12px 24px 32px;
  gap: 16px;
}
.hm-replay-head { text-align: center; }
.hm-replay-name { font-size: 24px; letter-spacing: 4px; color: var(--gold-bright); margin-bottom: 8px; }
.hm-replay-tags { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; align-items: center; }
.hm-mode { font-size: 11px; color: var(--muted); letter-spacing: 1px; }

/* 文字记录卷宗 */
.hm-record-mask {
  position: fixed; inset: 0; z-index: 90;
  background: rgba(10, 10, 14, 0.85);
  display: flex; align-items: center; justify-content: center; padding: 20px;
}
.hm-record-card {
  position: relative; width: min(620px, 94vw); max-height: 84vh; overflow-y: auto;
  padding: 26px 28px; border-radius: 16px;
  background: linear-gradient(180deg, #232027, #17161b);
  border: 1px solid var(--gold);
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.7), 0 0 40px rgba(201, 164, 92, 0.15);
}
.hm-record-close { position: absolute; top: 12px; right: 14px; font-size: 18px; color: var(--muted-light); transition: color 0.18s ease, transform 0.18s ease; }
.hm-record-close:hover { color: var(--gold-bright); transform: rotate(90deg); }
.hm-record-head { padding-right: 24px; margin-bottom: 16px; }
.hm-record-chapter { font-size: 12px; color: var(--muted); letter-spacing: 2px; margin-bottom: 4px; }
.hm-record-name { font-size: 22px; color: var(--gold-bright); letter-spacing: 3px; margin-bottom: 10px; }
.hm-record-body { display: flex; flex-direction: column; gap: 12px; padding-top: 14px; border-top: 1px dashed rgba(201, 164, 92, 0.3); }
.hm-record-para { font-size: 14px; line-height: 2; color: var(--paper); text-indent: 2em; }

@media (max-width: 900px) {
  .hm-grid { grid-template-columns: 1fr; }
  .hm-head { padding: 18px 16px 8px; }
}
</style>
