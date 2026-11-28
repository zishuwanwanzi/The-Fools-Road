<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useGame, consultStars, unlockStarHint, getStarHint, pushToast } from '../store/game'
import { chapters, chapterById } from '../data/chapters'
import { chapter1Quizzes } from '../data/chapter1'
import { chapter2Quizzes } from '../data/chapter2'
import { chapter3Quizzes } from '../data/chapter3'
import { chapter4Quizzes } from '../data/chapter4'
import { chapter5Quizzes } from '../data/chapter5'
import { chapter6Quizzes } from '../data/chapter6'
import { chapter7Quizzes } from '../data/chapter7'
import { chapter8Quizzes } from '../data/chapter8'

const router = useRouter()
const game = useGame()

const HINT_COST = 10   // 星象提示（解析 / 思路）
const REVEAL_COST = 30 // 窥见命运（直接揭示答案）

const isHardcore = computed(() => game.difficulty === 'hardcore')

const chapterData = [
  { id: 'chapter1', quizzes: chapter1Quizzes },
  { id: 'chapter2', quizzes: chapter2Quizzes },
  { id: 'chapter3', quizzes: chapter3Quizzes },
  { id: 'chapter4', quizzes: chapter4Quizzes },
  { id: 'chapter5', quizzes: chapter5Quizzes },
  { id: 'chapter6', quizzes: chapter6Quizzes },
  { id: 'chapter7', quizzes: chapter7Quizzes },
  { id: 'chapter8', quizzes: chapter8Quizzes }
]

// 当前观测目标：正处章节优先；否则取第一个未通关章节；全通后锁定第八章
const currentChapterId = computed(() => {
  if (/^chapter[1-8]$/.test(game.progress)) return game.progress
  for (const c of chapters) {
    if (!game.chapterProgress[c.id]?.cleared) return c.id
  }
  return 'chapter8'
})

const currentChapter = computed(() => chapterById(currentChapterId.value))

const items = computed(() => {
  const cd = chapterData.find((c) => c.id === currentChapterId.value)
  if (!cd) return []
  return Object.entries(cd.quizzes).map(([key, q]) => ({
    key,
    quiz: q[game.mode] || q.learn
  }))
})

const typeLabel = { choice: '选择', fill: '填空', order: '排序', multi: '多步' }

function hasHint(item) {
  return !!getStarHint(currentChapterId.value, item.key).hint
}
function hasReveal(item) {
  return !!getStarHint(currentChapterId.value, item.key).reveal
}

function buyHint(item) {
  if (isHardcore.value || hasHint(item)) return
  const r = consultStars(HINT_COST)
  unlockStarHint(currentChapterId.value, item.key, 'hint')
  pushToast(
    r.overdraft > 0
      ? `灵性不足，透支 ${r.overdraft} 点 · 失控 +${r.overdraft * 3}`
      : `星象显现 · 消耗灵性 ${r.cost} 点`
  )
}

function buyReveal(item) {
  if (isHardcore.value || hasReveal(item)) return
  const r = consultStars(REVEAL_COST)
  unlockStarHint(currentChapterId.value, item.key, 'reveal')
  pushToast(
    r.overdraft > 0
      ? `灵性不足，透支 ${r.overdraft} 点 · 失控 +${r.overdraft * 3}`
      : `命运已窥见 · 消耗灵性 ${r.cost} 点`
  )
}

function optText(q, key) {
  const o = (q.options || []).find((o) => o.key === key)
  return o ? `${o.key} · ${o.text}` : key
}
function singleAnswer(q) {
  if (!q) return ''
  if (q.type === 'fill') return String(q.answer)
  if (q.type === 'order') return (q.answer || []).map((k) => optText(q, k)).join(' → ')
  return optText(q, q.answer)
}
function answerText(q) {
  if (q.type === 'multi') {
    return (q.steps || []).map((s, i) => `第 ${i + 1} 步 · ${singleAnswer(s)}`).join('；')
  }
  return singleAnswer(q)
}

function back() {
  router.push('/sourceburg')
}
</script>

<template>
  <div class="page as">
    <div class="fog-bg"></div>

    <header class="as-head">
      <button class="btn btn-ghost as-back" @click="back">← 返回源堡</button>
      <div class="as-title">
        <h2>占星室</h2>
        <p>隐者 · 嘉德丽雅 · 星界观测</p>
      </div>
    </header>

    <div class="as-body">
      <!-- 星盘：当前章节信息 -->
      <div class="as-top">
        <div class="as-orbit">✧</div>
        <div class="as-top-info">
          <div class="as-chapter">{{ currentChapter.no }} · {{ currentChapter.title }}</div>
          <div class="as-sub">区域 {{ currentChapter.region }} · {{ currentChapter.subject }}</div>
        </div>
        <div class="as-spirit">
          <div class="as-spirit-num">{{ game.spirituality }}<i>/{{ game.spiritualityMax }}</i></div>
          <div class="as-spirit-label">灵性</div>
        </div>
      </div>

      <div class="as-tip">
        <span>◈ 消耗灵性，向隐者求助当前章节的星象启示；灵性不足则透支，透支会累积失控。</span>
        <span v-if="isHardcore" class="as-hardcore">硬核模式 · 隐者收起了星图：无提示，唯有自己直面命运。</span>
      </div>

      <!-- 求助列表 -->
      <div class="as-list">
        <div v-for="(item, idx) in items" :key="item.key" class="as-card">
          <div class="as-card-head">
            <span class="as-idx">{{ idx + 1 }}</span>
            <span class="as-type">{{ typeLabel[item.quiz.type] || item.quiz.type }}</span>
            <span class="as-tag">{{ item.quiz.subject }}</span>
          </div>
          <div class="as-question">{{ item.quiz.question }}</div>

          <div class="as-actions">
            <button class="as-btn" :class="{ done: hasHint(item) }" :disabled="isHardcore || hasHint(item)" @click="buyHint(item)">
              <span class="as-btn-name">星象提示</span>
              <span class="as-btn-cost">灵性 {{ HINT_COST }}</span>
            </button>
            <button class="as-btn as-btn-reveal" :class="{ done: hasReveal(item) }" :disabled="isHardcore || hasReveal(item)" @click="buyReveal(item)">
              <span class="as-btn-name">窥见命运</span>
              <span class="as-btn-cost">灵性 {{ REVEAL_COST }}</span>
            </button>
          </div>

          <div v-if="hasHint(item)" class="as-reveal as-hint">
            <div class="as-reveal-title">✦ 星象提示</div>
            <div class="as-reveal-text">{{ item.quiz.explain || '（此处没有更多线索）' }}</div>
          </div>
          <div v-if="hasReveal(item)" class="as-reveal as-answer">
            <div class="as-reveal-title">◈ 窥见命运</div>
            <div class="as-reveal-answer">{{ answerText(item.quiz) }}</div>
            <div class="as-reveal-text">{{ item.quiz.explain }}</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.as-head {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 22px 26px 10px;
}
.as-back { flex-shrink: 0; padding: 8px 16px; font-size: 13px; letter-spacing: 1px; }
.as-title h2 { font-size: 22px; letter-spacing: 6px; color: var(--gold-bright); font-weight: 600; }
.as-title p { font-size: 12px; color: var(--muted); letter-spacing: 2px; margin-top: 2px; }

.as-body {
  position: relative;
  z-index: 1;
  flex: 1;
  overflow-y: auto;
  padding: 12px 28px 32px;
}

/* 星盘信息卡（冷蓝 · 星界） */
.as-top {
  max-width: 760px;
  margin: 0 auto 12px;
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 18px 20px;
  border-radius: 14px;
  border: 1px solid rgba(90, 122, 154, 0.5);
  background:
    radial-gradient(ellipse at 18% 50%, rgba(90, 122, 154, 0.22), transparent 60%),
    linear-gradient(180deg, rgba(30, 38, 50, 0.7), rgba(22, 26, 34, 0.7));
}
.as-orbit {
  flex-shrink: 0; width: 52px; height: 52px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-size: 26px; color: #b8cfe0;
  border: 1px solid rgba(122, 154, 184, 0.6);
  background: radial-gradient(circle, rgba(90, 122, 154, 0.25), transparent 70%);
  box-shadow: 0 0 18px rgba(90, 122, 154, 0.35);
}
.as-top-info { flex: 1; min-width: 0; }
.as-chapter { font-size: 16px; letter-spacing: 2px; color: #cfe0ee; margin-bottom: 4px; }
.as-sub { font-size: 12px; color: var(--muted-light); letter-spacing: 1px; }
.as-spirit { text-align: right; flex-shrink: 0; }
.as-spirit-num { font-size: 22px; color: #cfe0ee; font-weight: 600; }
.as-spirit-num i { font-style: normal; font-size: 12px; color: var(--muted); }
.as-spirit-label { font-size: 11px; color: var(--muted); letter-spacing: 2px; margin-top: 2px; }

.as-tip {
  max-width: 760px;
  margin: 0 auto 18px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
  line-height: 1.8;
  color: var(--muted-light);
  letter-spacing: 1px;
}
.as-hardcore { color: #d08d8d; }

.as-list {
  max-width: 760px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.as-card {
  border: 1px solid var(--line);
  border-radius: 13px;
  background: linear-gradient(180deg, rgba(35, 32, 39, 0.9), rgba(27, 26, 32, 0.9));
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
  padding: 16px 18px;
}
.as-card-head { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; }
.as-idx {
  flex-shrink: 0; width: 24px; height: 24px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-size: 12px; color: #cfe0ee; border: 1px solid rgba(122, 154, 184, 0.55);
}
.as-type {
  font-size: 11px; color: #b8cfe0; letter-spacing: 1px;
  padding: 2px 8px; border-radius: 6px; border: 1px solid rgba(90, 122, 154, 0.4);
}
.as-tag {
  font-size: 11px; letter-spacing: 1px; color: var(--gold-bright);
  padding: 3px 9px; border-radius: 6px; border: 1px solid var(--gold-dim);
  background: rgba(201, 164, 92, 0.08);
}
.as-question { font-size: 14px; line-height: 1.8; color: var(--paper); margin-bottom: 14px; }

.as-actions { display: flex; gap: 8px; }
.as-btn {
  flex: 1; display: flex; flex-direction: column; align-items: center; gap: 3px;
  padding: 9px 6px; border-radius: 8px; cursor: pointer;
  background: rgba(90, 122, 154, 0.1); border: 1px solid rgba(90, 122, 154, 0.4);
  transition: border-color 0.15s, background 0.15s, transform 0.15s;
}
.as-btn:hover:not(:disabled) { border-color: #8fb3d4; background: rgba(90, 122, 154, 0.2); transform: translateY(-1px); }
.as-btn:disabled { cursor: not-allowed; }
.as-btn.done { border-color: rgba(90, 122, 154, 0.6); background: rgba(90, 122, 154, 0.18); }
.as-btn-name { font-size: 13px; color: #cfe0ee; letter-spacing: 1px; }
.as-btn-cost { font-size: 10px; color: var(--muted); }
.as-btn-reveal { background: rgba(201, 164, 92, 0.08); border-color: rgba(201, 164, 92, 0.32); }
.as-btn-reveal:hover:not(:disabled) { border-color: var(--gold); background: rgba(201, 164, 92, 0.16); }
.as-btn-reveal.done { border-color: var(--gold-dim); background: rgba(201, 164, 92, 0.14); }

.as-reveal { margin-top: 12px; padding: 12px 14px; border-radius: 9px; }
.as-hint { background: rgba(90, 122, 154, 0.12); border: 1px solid rgba(90, 122, 154, 0.45); }
.as-answer { background: rgba(201, 164, 92, 0.1); border: 1px solid rgba(201, 164, 92, 0.45); }
.as-reveal-title { font-size: 13px; font-weight: 600; letter-spacing: 2px; margin-bottom: 6px; }
.as-hint .as-reveal-title { color: #b8cfe0; }
.as-answer .as-reveal-title { color: var(--gold-bright); }
.as-reveal-text { font-size: 13px; line-height: 1.8; color: var(--paper-2); }
.as-reveal-answer { font-size: 13px; line-height: 1.7; color: var(--gold-bright); margin-bottom: 6px; }

@media (max-width: 900px) {
  .as-head { padding: 18px 16px 8px; }
  .as-body { padding: 12px 16px 28px; }
}
</style>
