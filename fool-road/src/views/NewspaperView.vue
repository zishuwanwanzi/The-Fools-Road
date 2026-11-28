<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useGame, pushToast } from '../store/game'
import { newspapers, isNewspaperUnlocked, newspaperLockHint } from '../data/newspaper'
import officeImg from '../assets/newspaper/office.png'

const router = useRouter()
const game = useGame()
const bodyRef = ref(null)

const unlockedCount = computed(() => newspapers.filter((p) => isNewspaperUnlocked(p, game)).length)

function unlocked(p) { return isNewspaperUnlocked(p, game) }
function read(p) { return game.newspaperRead.includes(p.id) }

function typeLabel(p) {
  if (p.type === 'history') return '原著旧闻'
  if (p.type === 'chapter') return '章节当期'
  return '终局号外'
}

function open(p) {
  if (unlocked(p)) router.push(`/newspaper/${p.id}`)
  else pushToast(`本期尚未送达 · ${newspaperLockHint(p)}`, 'info')
}

// 返回列表时恢复上次滚动位置
onMounted(() => {
  const y = sessionStorage.getItem('np_scroll')
  if (y && bodyRef.value) bodyRef.value.scrollTop = Number(y) || 0
})
function saveScroll() {
  if (bodyRef.value) sessionStorage.setItem('np_scroll', String(bodyRef.value.scrollTop || 0))
}
</script>

<template>
  <div class="page np">
    <div class="fog-bg"></div>

    <header class="np-head">
      <button class="btn btn-ghost np-back" @click="router.push('/sourceburg')">← 返回源堡</button>
      <div class="np-head-title">
        <h2>灰雾深渊</h2>
        <p>雾里读报 · 灰雾周报</p>
      </div>
    </header>

    <div class="np-body" ref="bodyRef" @scroll="saveScroll">
      <!-- 报社头图 -->
      <section class="np-hero">
        <img class="np-hero-img" :src="officeImg" alt="灰雾报社" />
        <div class="np-hero-veil"></div>
        <div class="np-hero-content">
          <div class="np-en">THE GRAY FOG GAZETTE</div>
          <h1 class="np-masthead">灰雾周报</h1>
          <p class="np-slogan">雾里的真相，都在这里</p>
          <p class="np-desc">创刊于第五纪，专写这个世界「不该被写」的事。完成章节，报纸便从灰雾中送达。</p>
          <div class="np-count">已送达 <b>{{ unlockedCount }}</b> / {{ newspapers.length }} 期</div>
        </div>
      </section>

      <!-- 报纸列表 -->
      <section class="np-list">
        <article
          v-for="p in newspapers"
          :key="p.id"
          class="np-paper"
          :class="{ locked: !unlocked(p) }"
          @click="open(p)"
        >
          <div class="np-paper-no">
            <span class="np-no">{{ String(p.id).padStart(2, '0') }}</span>
            <span class="np-issue">{{ p.issue }}</span>
            <span class="np-date">{{ p.date }}</span>
          </div>
          <div class="np-paper-main">
            <div class="np-paper-meta">
              <span class="np-tag" :class="'t-' + p.type">{{ typeLabel(p) }}</span>
              <span v-if="unlocked(p) && !read(p)" class="np-new">未读</span>
            </div>
            <h3 class="np-headline">{{ p.headline }}</h3>
            <p class="np-subtitle">{{ p.subtitle }}</p>
          </div>
          <div class="np-paper-side">
            <template v-if="unlocked(p)">
              <span class="np-read">阅读 →</span>
            </template>
            <template v-else>
              <span class="np-lock">◈</span>
              <span class="np-lock-hint">{{ newspaperLockHint(p) }}</span>
            </template>
          </div>
        </article>
      </section>
    </div>
  </div>
</template>

<style scoped>
.np-head {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 22px 26px 10px;
}
.np-back { flex-shrink: 0; padding: 8px 16px; font-size: 13px; letter-spacing: 1px; }
.np-head-title h2 { font-size: 22px; letter-spacing: 6px; color: var(--gold-bright); font-weight: 600; }
.np-head-title p { font-size: 12px; color: var(--muted); letter-spacing: 2px; margin-top: 2px; }

.np-body {
  position: relative;
  z-index: 1;
  flex: 1;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  padding: 12px 28px 40px;
}

/* 报社头图 */
.np-hero {
  position: relative;
  max-width: 920px;
  margin: 0 auto 24px;
  border-radius: 16px;
  overflow: hidden;
  border: 1px solid var(--gold-dim);
  box-shadow: 0 12px 36px rgba(0, 0, 0, 0.45), 0 0 24px rgba(120, 90, 200, 0.12);
}
.np-hero-img { display: block; width: 100%; height: 240px; object-fit: cover; filter: saturate(0.95) brightness(0.92); }
.np-hero-veil { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(14, 13, 18, 0.1), rgba(14, 13, 18, 0.82)); }
.np-hero-content {
  position: absolute;
  left: 0; right: 0; bottom: 0;
  padding: 26px 28px 22px;
  text-align: center;
}
.np-en { font-size: 11px; letter-spacing: 4px; color: rgba(214, 196, 150, 0.85); }
.np-masthead {
  font-family: Georgia, 'Songti SC', 'STSong', serif;
  font-size: 40px;
  letter-spacing: 10px;
  color: #f0e4c4;
  text-shadow: 0 2px 14px rgba(0, 0, 0, 0.6), 0 0 26px rgba(201, 164, 92, 0.35);
  margin: 4px 0 6px;
}
.np-slogan { font-size: 14px; letter-spacing: 3px; color: var(--gold-bright); }
.np-desc { max-width: 560px; margin: 10px auto 0; font-size: 12px; line-height: 1.9; color: rgba(224, 216, 198, 0.82); letter-spacing: 1px; }
.np-count { margin-top: 12px; font-size: 13px; color: var(--muted-light); letter-spacing: 2px; }
.np-count b { color: var(--gold); font-size: 16px; }

/* 报纸列表 */
.np-list { max-width: 920px; margin: 0 auto; display: flex; flex-direction: column; gap: 16px; }
.np-paper {
  display: flex;
  align-items: stretch;
  gap: 20px;
  padding: 18px 22px;
  border-radius: 10px;
  border: 1px solid rgba(120, 90, 50, 0.35);
  background: linear-gradient(180deg, #efe4c8, #e7d9b6);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.42);
  cursor: pointer;
  transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
}
.np-paper:hover { transform: translateY(-3px); box-shadow: 0 14px 34px rgba(0, 0, 0, 0.5), 0 0 22px rgba(201, 164, 92, 0.2); border-color: rgba(201, 164, 92, 0.7); }

/* 左：期号 */
.np-paper-no {
  flex-shrink: 0;
  width: 96px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding-right: 20px;
  border-right: 1px dashed rgba(90, 70, 40, 0.35);
}
.np-no {
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 34px;
  font-weight: 700;
  line-height: 1;
  color: #5a4a2a;
}
.np-issue { font-size: 11px; color: #7a6642; letter-spacing: 1px; }
.np-date { font-size: 10px; color: #8a7650; letter-spacing: 1px; text-align: center; line-height: 1.5; }

/* 中：标题 */
.np-paper-main { flex: 1; display: flex; flex-direction: column; gap: 7px; min-width: 0; }
.np-paper-meta { display: flex; align-items: center; gap: 8px; }
.np-tag {
  font-size: 10px;
  letter-spacing: 2px;
  padding: 2px 9px;
  border-radius: 4px;
  border: 1px solid rgba(90, 70, 40, 0.4);
  color: #6b5836;
}
.np-tag.t-finale { border-color: rgba(120, 60, 40, 0.5); color: #8a4a30; background: rgba(150, 80, 50, 0.08); }
.np-new {
  font-size: 10px;
  letter-spacing: 1px;
  padding: 2px 7px;
  border-radius: 4px;
  color: #fff6e0;
  background: #b23b3b;
}
.np-headline {
  font-family: Georgia, 'Songti SC', 'STSong', serif;
  font-size: 21px;
  font-weight: 700;
  line-height: 1.4;
  color: #241d12;
  letter-spacing: 1px;
}
.np-subtitle { font-size: 13px; line-height: 1.7; color: #5f5136; letter-spacing: 0.5px; }

/* 右：状态 */
.np-paper-side {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  justify-content: center;
  gap: 5px;
  min-width: 96px;
  padding-left: 20px;
  border-left: 1px dashed rgba(90, 70, 40, 0.35);
}
.np-read { font-size: 14px; letter-spacing: 2px; color: #6b5836; }
.np-lock { font-size: 20px; color: #7d7567; }
.np-lock-hint { font-size: 11px; color: #7d7567; letter-spacing: 1px; text-align: right; line-height: 1.5; }

/* 未解锁：暗化 + 去饱和 */
.np-paper.locked {
  border-color: rgba(120, 120, 120, 0.28);
  background: linear-gradient(180deg, #2a282e, #222026);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
  cursor: default;
}
.np-paper.locked:hover { transform: none; border-color: rgba(120, 120, 120, 0.28); }
.np-paper.locked .np-no { color: #5d5a52; }
.np-paper.locked .np-issue,
.np-paper.locked .np-date { color: #56524a; }
.np-paper.locked .np-paper-no { border-right-color: rgba(120, 120, 120, 0.2); }
.np-paper.locked .np-paper-side { border-left-color: rgba(120, 120, 120, 0.2); }
.np-paper.locked .np-headline { color: #6a655c; }
.np-paper.locked .np-subtitle { color: #55524a; }
.np-paper.locked .np-tag { color: #5d5a52; border-color: rgba(120, 120, 120, 0.3); }

@media (max-width: 720px) {
  .np-paper { gap: 12px; padding: 14px; }
  .np-paper-no { width: 64px; padding-right: 12px; }
  .np-no { font-size: 26px; }
  .np-headline { font-size: 17px; }
  .np-paper-side { min-width: 0; padding-left: 12px; }
  .np-masthead { font-size: 30px; letter-spacing: 6px; }
}
</style>
