<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { api, hasUserToken } from '../api'
import { useGame, pushToast } from '../store/game'

// 好友系统：搜索添加、好友列表、申请处理、删除。
const router = useRouter()
const game = useGame()

const friends = ref([])
const requests = ref([])
const searchResults = ref([])
const query = ref('')

async function load() {
  if (!hasUserToken()) return
  try {
    const [f, r] = await Promise.all([api.friend.list(), api.friend.requests()])
    friends.value = (f && f.data && f.data.list) || []
    requests.value = (r && r.data && r.data.list) || []
  } catch (e) { /* 忽略 */ }
}

async function doSearch() {
  if (!query.value.trim()) return
  try {
    const r = await api.friend.search(query.value.trim())
    searchResults.value = (r && r.data && r.data.list) || []
  } catch (e) { /* 忽略 */ }
}

async function sendRequest(userId) {
  try {
    await api.friend.send(userId)
    pushToast('好友申请已发送', 'info')
    searchResults.value = []
    query.value = ''
  } catch (e) {
    pushToast((e && e.message) || '发送失败', 'error')
  }
}

async function accept(requestId) {
  try {
    await api.friend.accept(requestId)
    pushToast('已添加为好友', 'loot')
    await load()
  } catch (e) {
    pushToast((e && e.message) || '操作失败', 'error')
  }
}

async function reject(requestId) {
  try {
    await api.friend.reject(requestId)
    await load()
  } catch (e) { /* 忽略 */ }
}

async function removeFriend(friendId) {
  try {
    await api.friend.remove(friendId)
    await load()
  } catch (e) { /* 忽略 */ }
}

const back = () => router.push('/sourceburg')

onMounted(load)
</script>

<template>
  <div class="page fr">
    <div class="fr-head">
      <button class="btn btn-ghost" @click="back">← 返回源堡</button>
      <div class="fr-title">
        <h2>好友</h2>
        <p>结伴同行，共赴迷雾</p>
      </div>
    </div>

    <div class="fr-body">
      <div v-if="!hasUserToken()" class="fr-empty">登录后才能使用好友功能。</div>
      <template v-else>
        <!-- 搜索添加 -->
        <div class="fr-search">
          <input v-model="query" class="fr-input" placeholder="输入账号或昵称搜索" @keyup.enter="doSearch" />
          <button class="btn btn-gold" @click="doSearch">搜索</button>
        </div>
        <div v-if="searchResults.length" class="fr-section">
          <div class="fr-section-title">搜索结果</div>
          <div v-for="u in searchResults" :key="u.id" class="fr-row">
            <span class="fr-name">{{ u.name }}</span>
            <span class="fr-meta">{{ u.profession || '—' }} · 序列 {{ u.sequence }}</span>
            <button class="btn fr-add" @click="sendRequest(u.id)">添加</button>
          </div>
        </div>

        <!-- 好友申请 -->
        <div v-if="requests.length" class="fr-section">
          <div class="fr-section-title">好友申请（{{ requests.length }}）</div>
          <div v-for="r in requests" :key="r.id" class="fr-row">
            <span class="fr-name">{{ r.fromName }}</span>
            <span class="fr-meta">请求加你为好友</span>
            <button class="btn fr-add" @click="accept(r.id)">接受</button>
            <button class="btn fr-reject" @click="reject(r.id)">拒绝</button>
          </div>
        </div>

        <!-- 好友列表 -->
        <div class="fr-section">
          <div class="fr-section-title">我的好友（{{ friends.length }}）</div>
          <div v-if="!friends.length" class="fr-empty">还没有好友，快去添加吧。</div>
          <div v-for="f in friends" :key="f.id" class="fr-row">
            <span class="fr-name">{{ f.name }}</span>
            <span class="fr-meta">{{ f.profession || '—' }} · 序列 {{ f.sequence }} · 积分 {{ f.firstScore }}</span>
            <button class="btn fr-reject" @click="removeFriend(f.id)">删除</button>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.fr { height: 100%; overflow-y: auto; overflow-x: hidden; -webkit-overflow-scrolling: touch; }
.fr-head { display: flex; align-items: center; gap: 16px; padding: 20px 28px; border-bottom: 1px solid rgba(201,164,92,0.15); }
.fr-title h2 { margin: 0; font-family: var(--serif); color: var(--paper); font-size: 20px; }
.fr-title p { margin: 2px 0 0; color: var(--gold); font-size: 12px; opacity: 0.8; }

.fr-body { padding: 24px 28px; max-width: 640px; }
.fr-empty { color: #8a8a94; font-size: 13px; }
.fr-search { display: flex; gap: 10px; margin-bottom: 20px; }
.fr-input { flex: 1; background: #121218; color: var(--paper); border: 1px solid rgba(201,164,92,0.25); border-radius: 4px; padding: 10px; font-size: 13px; }

.fr-section { margin-bottom: 24px; }
.fr-section-title { color: var(--gold); font-size: 13px; letter-spacing: 1px; margin-bottom: 10px; }
.fr-row {
  display: flex; align-items: center; gap: 12px;
  background: rgba(20,20,26,0.7); border: 1px solid rgba(201,164,92,0.15);
  border-radius: 6px; padding: 10px 14px; margin-bottom: 8px;
}
.fr-name { color: var(--paper); font-size: 14px; }
.fr-meta { color: #8a8a94; font-size: 12px; flex: 1; }
.fr-add { background: var(--gold); color: #14141a; border: none; }
.fr-reject { background: transparent; color: #8a8a94; border: 1px solid rgba(201,164,92,0.2); }
.btn-gold { background: var(--gold); color: #14141a; border: none; }
</style>
