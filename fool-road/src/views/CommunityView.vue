<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useGame } from '../store/game'
import {
  getActiveAnnouncements, getPublishedPosts, submitPost,
  getPostReplies, submitReply, likePost
} from '../data/admin'

const router = useRouter()
const game = useGame()

const announcements = ref([])
const posts = ref([])
const boards = ref(['综合交流'])
const tags = ref([])
const board = ref('')

async function load() {
  try { announcements.value = await getActiveAnnouncements() } catch { announcements.value = [] }
  try {
    const r = await getPublishedPosts(board.value)
    posts.value = r.list || []
    boards.value = r.boards || ['综合交流']
    tags.value = r.tags || []
  } catch { posts.value = [] }
}
onMounted(load)

const author = computed(() => game.nickname || game.account || '匿名旅人')

function back() { router.push('/sourceburg') }
const draft = ref('')
const draftBoard = ref('综合交流')
const draftTags = ref([])
const hint = ref('')
const hintOk = ref(false)

function toggleTag(t) {
  const i = draftTags.value.indexOf(t)
  if (i >= 0) draftTags.value.splice(i, 1)
  else draftTags.value.push(t)
}

async function submit() {
  const content = draft.value.trim()
  if (!content) { hint.value = '请输入内容后再提交'; hintOk.value = false; return }
  await submitPost(author.value, content, draftBoard.value, draftTags.value)
  draft.value = ''
  draftTags.value = []
  hint.value = '已提交，审核通过后将展示在茶会中'
  hintOk.value = true
  await load()
}

async function refresh() { await load() }
function switchBoard(b) { board.value = b; load() }

// 回复（展开某帖）
const replyTarget = ref(null) // 当前展开回复的帖子 id
const replies = ref([])
const replyDraft = ref('')
const replyHint = ref('')

async function openReplies(p) {
  if (replyTarget.value === p.id) { replyTarget.value = null; return }
  replyTarget.value = p.id
  try { replies.value = await getPostReplies(p.id) } catch { replies.value = [] }
}
async function sendReply(p) {
  const content = replyDraft.value.trim()
  if (!content) { replyHint.value = '回复不能为空'; return }
  await submitReply(p.id, content, null)
  replyDraft.value = ''
  replyHint.value = '回复已提交，待审核'
  try { replies.value = await getPostReplies(p.id) } catch { replies.value = [] }
}
async function toggleLike(p) {
  try {
    const r = await likePost(p.id)
    p.likes = r.likes
  } catch { /* 未登录等，忽略 */ }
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
        <p>塔罗会成员 · 分区交流</p>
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
            <div class="cm-announce-title"><span v-if="a.pinned" class="cm-pin">置顶</span>{{ a.title }}</div>
            <p v-if="a.content" class="cm-announce-body">{{ a.content }}</p>
          </div>
        </div>
        <div v-else class="cm-empty">暂无公告</div>
      </section>

      <!-- 发帖 -->
      <section class="cm-section">
        <div class="cm-sec-head">
          <span class="cm-sec-title">✎ 发 帖</span>
          <span class="cm-author">{{ author }}</span>
        </div>
        <div class="cm-board-pills">
          <button v-for="b in boards" :key="b" class="cm-pill" :class="{ on: draftBoard === b }" @click="draftBoard = b">{{ b }}</button>
        </div>
        <textarea class="cm-input" v-model="draft" placeholder="写下你的见闻、疑问或心得……"></textarea>
        <div class="cm-tag-pills">
          <button v-for="t in tags" :key="t" class="cm-pill tag" :class="{ on: draftTags.includes(t) }" @click="toggleTag(t)">{{ t }}</button>
        </div>
        <div v-if="hint" class="cm-hint" :class="hintOk ? 'ok' : 'bad'">{{ hint }}</div>
        <button class="btn btn-primary cm-submit" @click="submit">提交发帖</button>
      </section>

      <!-- 分区筛选 -->
      <section class="cm-section">
        <div class="cm-sec-head">
          <span class="cm-sec-title">◈ 帖子</span>
          <span class="cm-count">{{ posts.length }} 条</span>
        </div>
        <div class="cm-board-pills">
          <button class="cm-pill" :class="{ on: board === '' }" @click="switchBoard('')">全部</button>
          <button v-for="b in boards" :key="b" class="cm-pill" :class="{ on: board === b }" @click="switchBoard(b)">{{ b }}</button>
        </div>

        <div v-if="posts.length" class="cm-posts">
          <div v-for="p in posts" :key="p.id" class="cm-post">
            <div class="cm-post-meta">
              <span class="cm-post-author">{{ p.nickname || p.account }}</span>
              <span class="cm-post-board">{{ p.board }}</span>
              <span class="cm-post-time">{{ fmt(p.createdAt) }}</span>
            </div>
            <div v-if="p.tags && p.tags.length" class="cm-post-tags">
              <span v-for="t in p.tags" :key="t" class="cm-tag">{{ t }}</span>
            </div>
            <p class="cm-post-content">{{ p.content }}</p>
            <div class="cm-post-actions">
              <button class="cm-act" @click="toggleLike(p)">♡ {{ p.likes }} 赞</button>
              <button class="cm-act" @click="openReplies(p)">↩ {{ p.replies }} 回复</button>
            </div>

            <!-- 回复区 -->
            <div v-if="replyTarget === p.id" class="cm-replies">
              <div v-if="replies.length">
                <div v-for="r in replies" :key="r.id" class="cm-reply">
                  <span class="cm-reply-author">{{ r.nickname || r.account }}</span>
                  <span class="cm-reply-time">{{ fmt(r.createdAt) }}</span>
                  <p class="cm-reply-content">{{ r.content }}</p>
                </div>
              </div>
              <div v-else class="cm-empty">暂无回复</div>
              <div class="cm-reply-box">
                <input class="cm-reply-input" v-model="replyDraft" placeholder="写下回复…" @keyup.enter="sendReply(p)" />
                <button class="cm-act" @click="sendReply(p)">回复</button>
              </div>
              <div v-if="replyHint" class="cm-hint">{{ replyHint }}</div>
            </div>
          </div>
        </div>
        <div v-else class="cm-empty">此分区还没有帖子 · 来发第一条吧</div>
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

.cm-board-pills, .cm-tag-pills { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; }
.cm-pill {
  padding: 4px 12px; border-radius: 14px; font-size: 12px; letter-spacing: 1px;
  color: var(--muted-light); border: 1px solid rgba(138, 138, 146, 0.3);
  transition: color .15s, border-color .15s, background .15s;
}
.cm-pill:hover { color: var(--gold-bright); border-color: var(--gold); }
.cm-pill.on { color: var(--gold-bright); border-color: var(--gold); background: rgba(201, 164, 92, 0.15); }
.cm-pill.tag { font-size: 11px; }

.cm-announce { display: flex; flex-direction: column; gap: 10px; }
.cm-announce-item { padding: 12px 14px; border-radius: 9px; background: rgba(201, 164, 92, 0.07); border: 1px solid rgba(201, 164, 92, 0.25); }
.cm-announce-item.pinned { border-color: rgba(201, 164, 92, 0.55); background: rgba(201, 164, 92, 0.13); }
.cm-announce-title { font-size: 15px; color: var(--gold-bright); letter-spacing: 1px; display: flex; align-items: center; gap: 8px; }
.cm-pin { flex-shrink: 0; padding: 1px 8px; border-radius: 4px; font-size: 11px; color: #1a160d; background: var(--gold); letter-spacing: 1px; }
.cm-announce-body { margin-top: 6px; font-size: 13px; line-height: 1.8; color: var(--paper-2); white-space: pre-wrap; }

.cm-input { width: 100%; min-height: 84px; resize: vertical; padding: 12px 14px; border-radius: 9px; font-size: 14px; line-height: 1.7; color: var(--paper); background: rgba(20, 20, 26, 0.6); border: 1px solid rgba(201, 164, 92, 0.28); font-family: var(--serif); }
.cm-input:focus { border-color: var(--gold); }
.cm-input::placeholder { color: #5b5b63; }
.cm-hint { margin-top: 8px; font-size: 12px; letter-spacing: 1px; }
.cm-hint.ok { color: var(--success); }
.cm-hint.bad { color: #d08d8d; }
.cm-submit { margin-top: 12px; padding: 10px 20px; font-size: 14px; }

.cm-posts { display: flex; flex-direction: column; gap: 10px; }
.cm-post { padding: 12px 14px; border-radius: 9px; background: rgba(20, 20, 26, 0.5); border: 1px solid rgba(138, 138, 146, 0.22); }
.cm-post-meta { display: flex; align-items: center; gap: 10px; margin-bottom: 6px; }
.cm-post-author { font-size: 13px; color: var(--gold-bright); letter-spacing: 1px; }
.cm-post-board { font-size: 11px; color: var(--spirit); padding: 1px 8px; border-radius: 8px; border: 1px solid rgba(90, 122, 154, 0.4); }
.cm-post-time { margin-left: auto; font-size: 11px; color: var(--muted); }
.cm-post-tags { display: flex; flex-wrap: wrap; gap: 5px; margin-bottom: 6px; }
.cm-tag { font-size: 10px; color: var(--muted-light); padding: 1px 7px; border-radius: 8px; border: 1px solid rgba(138, 138, 146, 0.3); }
.cm-post-content { font-size: 14px; line-height: 1.8; color: var(--paper); white-space: pre-wrap; }
.cm-post-actions { display: flex; gap: 14px; margin-top: 8px; }
.cm-act { font-size: 12px; color: var(--muted-light); letter-spacing: 1px; transition: color .15s; }
.cm-act:hover { color: var(--gold-bright); }

.cm-replies { margin-top: 10px; padding-top: 10px; border-top: 1px dashed rgba(138, 138, 146, 0.25); display: flex; flex-direction: column; gap: 8px; }
.cm-reply { padding: 8px 10px; border-radius: 8px; background: rgba(20, 20, 26, 0.5); }
.cm-reply-author { font-size: 12px; color: var(--gold-bright); }
.cm-reply-time { margin-left: 8px; font-size: 10px; color: var(--muted); }
.cm-reply-content { margin-top: 4px; font-size: 13px; line-height: 1.7; color: var(--paper-2); }
.cm-reply-box { display: flex; gap: 8px; margin-top: 4px; }
.cm-reply-input { flex: 1; padding: 8px 12px; border-radius: 8px; font-size: 13px; color: var(--paper); background: rgba(20, 20, 26, 0.6); border: 1px solid rgba(138, 138, 146, 0.3); font-family: var(--serif); }

.cm-empty { padding: 18px; text-align: center; font-size: 13px; color: var(--muted); letter-spacing: 2px; }
</style>
