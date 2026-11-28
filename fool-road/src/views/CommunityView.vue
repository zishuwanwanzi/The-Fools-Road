<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useGame } from '../store/game'
import { getActiveAnnouncements, getPublishedPosts, submitPost } from '../data/admin'

const router = useRouter()
const game = useGame()

const announcements = ref([])
const posts = ref([])

async function load() {
  try { announcements.value = await getActiveAnnouncements() } catch { announcements.value = [] }
  try { posts.value = await getPublishedPosts() } catch { posts.value = [] }
}
onMounted(load)

const draft = ref('')
const hint = ref('')
const hintOk = ref(false)

const author = computed(() => game.nickname || game.account || '匿名旅人')

function back() {
  router.push('/sourceburg')
}

async function submit() {
  const content = draft.value.trim()
  if (!content) {
    hint.value = '请输入内容后再提交'
    hintOk.value = false
    return
  }
  await submitPost(author.value, content)
  draft.value = ''
  hint.value = '已提交，审核通过后将展示在茶会中'
  hintOk.value = true
  try { posts.value = await getPublishedPosts() } catch { posts.value = [] }
}

async function refresh() {
  await load()
}

const fmt = (t) => (t ? new Date(t).toLocaleString('zh-CN') : '—')
</script>

<template>
  <div class="page cm">
    <div class="fog-bg"></div>

    <header class="cm-head">
      <button class="btn btn-ghost cm-back" @click="back">← 返回源堡</button>
      <div class="cm-title">
        <h2>灰雾茶会</h2>
        <p>塔罗会成员 · 公共留言</p>
      </div>
    </header>

    <div class="cm-body">
      <!-- 公告栏 -->
      <section class="cm-section">
        <div class="cm-sec-head">
          <span class="cm-sec-title">✦ 公告栏</span>
          <button class="cm-refresh" @click="refresh">↻ 刷新</button>
        </div>
        <div v-if="announcements.length" class="cm-announce">
          <div v-for="a in announcements" :key="a.id" class="cm-announce-item" :class="{ pinned: a.pinned }">
            <div class="cm-announce-title">
              <span v-if="a.pinned" class="cm-pin">置顶</span>
              {{ a.title }}
            </div>
            <p v-if="a.content" class="cm-announce-body">{{ a.content }}</p>
          </div>
        </div>
        <div v-else class="cm-empty">暂无公告</div>
      </section>

      <!-- 发帖 -->
      <section class="cm-section">
        <div class="cm-sec-head">
          <span class="cm-sec-title">✎ 留 言</span>
          <span class="cm-author">{{ author }}</span>
        </div>
        <textarea class="cm-input" v-model="draft" placeholder="写下你的见闻、疑问或心得……"></textarea>
        <div v-if="hint" class="cm-hint" :class="hintOk ? 'ok' : 'bad'">{{ hint }}</div>
        <button class="btn btn-primary cm-submit" @click="submit">提交留言</button>
      </section>

      <!-- 帖子列表 -->
      <section class="cm-section">
        <div class="cm-sec-head">
          <span class="cm-sec-title">◈ 已通过的留言</span>
          <span class="cm-count">{{ posts.length }} 条</span>
        </div>
        <div v-if="posts.length" class="cm-posts">
          <div v-for="p in posts" :key="p.id" class="cm-post">
            <div class="cm-post-meta">
              <span class="cm-post-author">{{ p.account }}</span>
              <span class="cm-post-time">{{ fmt(p.createdAt) }}</span>
            </div>
            <p class="cm-post-content">{{ p.content }}</p>
          </div>
        </div>
        <div v-else class="cm-empty">还没有人留言 · 来抢占第一条吧</div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.cm { display: flex; flex-direction: column; }
.cm-head {
  position: relative; z-index: 2; display: flex; align-items: center; gap: 14px;
  padding: 18px 20px calc(12px + env(safe-area-inset-top)); border-bottom: 1px solid rgba(201, 164, 92, 0.2);
}
.cm-back { flex-shrink: 0; }
.cm-title h2 { font-size: 20px; letter-spacing: 6px; color: var(--gold-bright); }
.cm-title p { font-size: 12px; color: var(--muted); letter-spacing: 2px; margin-top: 2px; }

.cm-body {
  position: relative; z-index: 1; flex: 1; overflow-y: auto;
  padding: 16px 20px calc(30px + env(safe-area-inset-bottom));
  display: flex; flex-direction: column; gap: 18px;
  max-width: 720px; width: 100%; margin: 0 auto;
}

.cm-section {
  background: linear-gradient(180deg, rgba(35, 32, 39, 0.82), rgba(27, 26, 32, 0.82));
  border: 1px solid rgba(201, 164, 92, 0.3); border-radius: 12px; padding: 16px;
}
.cm-sec-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
.cm-sec-title { font-size: 15px; letter-spacing: 3px; color: var(--gold); }
.cm-refresh { font-size: 12px; color: var(--muted-light); letter-spacing: 1px; transition: color .18s ease; }
.cm-refresh:hover { color: var(--gold-bright); }
.cm-author { font-size: 12px; color: var(--muted); letter-spacing: 1px; }
.cm-count { font-size: 12px; color: var(--muted); }

.cm-announce { display: flex; flex-direction: column; gap: 10px; }
.cm-announce-item {
  padding: 12px 14px; border-radius: 9px;
  background: rgba(201, 164, 92, 0.07); border: 1px solid rgba(201, 164, 92, 0.25);
}
.cm-announce-item.pinned { border-color: rgba(201, 164, 92, 0.55); background: rgba(201, 164, 92, 0.13); }
.cm-announce-title { font-size: 15px; color: var(--gold-bright); letter-spacing: 1px; display: flex; align-items: center; gap: 8px; }
.cm-pin {
  flex-shrink: 0; padding: 1px 8px; border-radius: 4px; font-size: 11px;
  color: #1a160d; background: var(--gold); letter-spacing: 1px;
}
.cm-announce-body { margin-top: 6px; font-size: 13px; line-height: 1.8; color: var(--paper-2); white-space: pre-wrap; }

.cm-input {
  width: 100%; min-height: 84px; resize: vertical; padding: 12px 14px;
  border-radius: 9px; font-size: 14px; line-height: 1.7; color: var(--paper);
  background: rgba(20, 20, 26, 0.6); border: 1px solid rgba(201, 164, 92, 0.28);
  font-family: var(--serif);
}
.cm-input:focus { border-color: var(--gold); }
.cm-input::placeholder { color: #5b5b63; }
.cm-hint { margin-top: 8px; font-size: 12px; letter-spacing: 1px; }
.cm-hint.ok { color: var(--success); }
.cm-hint.bad { color: #d08d8d; }
.cm-submit { margin-top: 12px; padding: 10px 20px; font-size: 14px; }

.cm-posts { display: flex; flex-direction: column; gap: 10px; }
.cm-post {
  padding: 12px 14px; border-radius: 9px;
  background: rgba(20, 20, 26, 0.5); border: 1px solid rgba(138, 138, 146, 0.22);
}
.cm-post-meta { display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px; }
.cm-post-author { font-size: 13px; color: var(--gold-bright); letter-spacing: 1px; }
.cm-post-time { font-size: 11px; color: var(--muted); }
.cm-post-content { font-size: 14px; line-height: 1.8; color: var(--paper); white-space: pre-wrap; }

.cm-empty { padding: 18px; text-align: center; font-size: 13px; color: var(--muted); letter-spacing: 2px; }
</style>
