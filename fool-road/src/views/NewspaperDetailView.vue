<script setup>
import { computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useGame, markNewspaperRead } from '../store/game'
import { newspapers, isNewspaperUnlocked, newspaperLockHint } from '../data/newspaper'

const route = useRoute()
const router = useRouter()
const game = useGame()

const paper = computed(() => newspapers.find((p) => p.id === Number(route.params.id)))
const unlocked = computed(() => !!paper.value && isNewspaperUnlocked(paper.value, game))

const displayHeadline = computed(() => {
  const p = paper.value
  if (!p) return ''
  if (p.type === 'finale') return p.endings[game.ending]?.headline || '（尚未达成结局）'
  return p.headline
})

const displayBody = computed(() => {
  const p = paper.value
  if (!p) return []
  if (p.type === 'finale') return p.endings[game.ending]?.body || []
  return p.body
})

function typeLabel(p) {
  if (p.type === 'history') return '原著旧闻'
  if (p.type === 'chapter') return '章节当期'
  return '终局号外'
}

onMounted(() => {
  if (paper.value && unlocked.value) markNewspaperRead(paper.value.id)
})
</script>

<template>
  <div class="page nd">
    <div class="fog-bg"></div>

    <header class="nd-head">
      <button class="btn btn-ghost nd-back" @click="router.push('/newspaper')">← 返回报社</button>
    </header>

    <div class="nd-body">
      <!-- 未解锁（直接输入地址） -->
      <div v-if="!unlocked" class="nd-locked">
        <div class="nd-locked-icon">◈</div>
        <p>本期报纸尚未从灰雾中送达</p>
        <p class="nd-locked-hint" v-if="paper">{{ newspaperLockHint(paper) }}</p>
        <button class="btn btn-ghost" @click="router.push('/newspaper')">返回报社</button>
      </div>

      <!-- 报纸版面 -->
      <article v-else class="nd-paper">
        <header class="nd-masthead">
          <div class="nd-masthead-top">
            <span class="nd-masthead-side">{{ paper.price }}</span>
            <h1 class="nd-title">
              灰雾周报
              <em v-if="paper.type === 'finale'" class="nd-extra">终局号外</em>
            </h1>
            <span class="nd-masthead-side nd-issue">{{ paper.issue }}</span>
          </div>
          <div class="nd-rule"><span></span></div>
          <div class="nd-masthead-sub">
            <span>THE GRAY FOG GAZETTE</span>
            <span>{{ paper.date }}</span>
          </div>
        </header>

        <div class="nd-front">
          <span class="nd-tag" :class="'t-' + paper.type">{{ typeLabel(paper) }}</span>
          <h2 class="nd-headline">{{ displayHeadline }}</h2>
          <p v-if="paper.subtitle" class="nd-sub">{{ paper.subtitle }}</p>
        </div>

        <div class="nd-columns">
          <div class="nd-article">
            <p v-for="(para, i) in displayBody" :key="i" class="nd-para">{{ para }}</p>
            <div class="nd-sign">—— 灰雾周报 · 雾中客 谨记</div>
          </div>

          <aside class="nd-aside">
            <div class="nd-aside-title">边 栏 · 碎语</div>
            <p v-for="(note, i) in paper.sidenotes" :key="i" class="nd-note">
              <i>{{ i + 1 }}</i>{{ note }}
            </p>
          </aside>
        </div>
      </article>
    </div>
  </div>
</template>

<style scoped>
.nd-head {
  position: relative;
  z-index: 2;
  padding: 20px 26px 8px;
}
.nd-back { padding: 8px 16px; font-size: 13px; letter-spacing: 1px; }

.nd-body {
  position: relative;
  z-index: 1;
  flex: 1;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  padding: 8px 24px 44px;
}

/* 未解锁占位 */
.nd-locked {
  max-width: 460px;
  margin: 60px auto;
  text-align: center;
  padding: 40px 28px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: rgba(26, 24, 30, 0.6);
}
.nd-locked-icon { font-size: 30px; color: var(--muted-light); margin-bottom: 12px; }
.nd-locked p { font-size: 15px; color: var(--paper); letter-spacing: 2px; }
.nd-locked-hint { margin-top: 8px; font-size: 12px; color: var(--muted); letter-spacing: 1px; }
.nd-locked .btn { margin-top: 20px; }

/* 报纸纸张 */
.nd-paper {
  max-width: 820px;
  margin: 0 auto;
  padding: 30px 36px 38px;
  border-radius: 6px;
  border: 1px solid rgba(120, 90, 50, 0.4);
  background:
    linear-gradient(180deg, #f0e6cc, #e9dcbc 60%, #e4d5b2);
  box-shadow: 0 18px 50px rgba(0, 0, 0, 0.55), inset 0 0 60px rgba(120, 90, 40, 0.06);
  color: #2c241a;
}

/* 报头 */
.nd-masthead { border-bottom: 2px solid #3a2f1e; padding-bottom: 12px; margin-bottom: 20px; }
.nd-masthead-top { display: flex; align-items: flex-end; justify-content: space-between; gap: 14px; }
.nd-masthead-side {
  flex-shrink: 0;
  font-size: 11px;
  letter-spacing: 1px;
  color: #6b5836;
  max-width: 180px;
  text-align: center;
  line-height: 1.5;
}
.nd-issue { text-align: center; }
.nd-title {
  font-family: Georgia, 'Songti SC', 'STSong', serif;
  font-size: 46px;
  font-weight: 700;
  letter-spacing: 12px;
  color: #1f1a12;
  text-align: center;
  line-height: 1.1;
}
.nd-extra {
  display: block;
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 6px;
  color: #a33c2e;
  margin-top: 6px;
  font-style: normal;
}
.nd-rule { display: flex; align-items: center; margin: 12px 0 10px; }
.nd-rule span { flex: 1; height: 1px; background: #3a2f1e; }
.nd-masthead-sub {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  letter-spacing: 2px;
  color: #6b5836;
}

/* 头版标题 */
.nd-front { margin-bottom: 20px; padding-bottom: 18px; border-bottom: 1px dashed rgba(90, 70, 40, 0.4); }
.nd-tag {
  display: inline-block;
  font-size: 11px;
  letter-spacing: 3px;
  padding: 3px 12px;
  border: 1px solid rgba(90, 70, 40, 0.5);
  color: #6b5836;
  margin-bottom: 12px;
}
.nd-tag.t-finale { border-color: rgba(150, 60, 40, 0.6); color: #a33c2e; background: rgba(163, 60, 46, 0.06); }
.nd-headline {
  font-family: Georgia, 'Songti SC', 'STSong', serif;
  font-size: 28px;
  font-weight: 700;
  line-height: 1.45;
  letter-spacing: 2px;
  color: #1f1a12;
}
.nd-sub { margin-top: 10px; font-size: 14px; line-height: 1.8; color: #5a4a2e; letter-spacing: 1px; }

/* 主栏 + 边栏 */
.nd-columns { display: grid; grid-template-columns: 1fr 220px; gap: 28px; }
.nd-article { min-width: 0; }
.nd-para {
  font-family: Georgia, 'Songti SC', 'STSong', serif;
  font-size: 15px;
  line-height: 2.1;
  color: #33291c;
  text-align: justify;
  text-indent: 2em;
  margin-bottom: 12px;
  letter-spacing: 0.5px;
}
.nd-sign { margin-top: 20px; text-align: right; font-size: 13px; letter-spacing: 2px; color: #6b5836; }

.nd-aside {
  border-left: 1px solid rgba(90, 70, 40, 0.45);
  padding-left: 20px;
}
.nd-aside-title {
  font-size: 13px;
  letter-spacing: 4px;
  color: #1f1a12;
  font-weight: 700;
  margin-bottom: 14px;
  padding-bottom: 8px;
  border-bottom: 1px solid rgba(90, 70, 40, 0.4);
}
.nd-note {
  font-size: 12px;
  line-height: 1.9;
  color: #5a4a2e;
  margin-bottom: 12px;
  letter-spacing: 0.5px;
}
.nd-note i {
  display: inline-block;
  font-style: normal;
  font-size: 10px;
  width: 16px;
  height: 16px;
  line-height: 16px;
  text-align: center;
  border-radius: 50%;
  border: 1px solid rgba(90, 70, 40, 0.5);
  color: #6b5836;
  margin-right: 8px;
}

@media (max-width: 720px) {
  .nd-paper { padding: 20px 18px 28px; }
  .nd-title { font-size: 32px; letter-spacing: 6px; }
  .nd-headline { font-size: 22px; }
  .nd-columns { grid-template-columns: 1fr; gap: 20px; }
  .nd-aside { border-left: none; border-top: 1px solid rgba(90, 70, 40, 0.45); padding-left: 0; padding-top: 16px; }
  .nd-masthead-side { max-width: 90px; font-size: 10px; }
}
</style>
