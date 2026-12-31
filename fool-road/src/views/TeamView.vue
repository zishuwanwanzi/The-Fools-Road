<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { api, hasUserToken, getCurrentUser } from '../api'
import { useGame, pushToast } from '../store/game'

// 组队系统：创建/加入/退出/解散 + 组队刷题闯关（全队累计答对达目标）。
const router = useRouter()
const game = useGame()

const team = ref(null)
const nameInput = ref('')
const joinId = ref('')
const myId = computed(() => Number((getCurrentUser() || {}).id) || 0)

// 队伍搜索/浏览（未入队时展示可加入的队伍）
const teams = ref([])
const teamQuery = ref('')
const teamsLoading = ref(false)

// 组队刷题
const session = ref(null)
const QUESTIONS = [
  { q: 'CPU 执行指令的流程是？', options: ['取指→译码→执行', '编译→链接→运行', '输入→存储→输出', '读取→写入→计算'], answer: 0 },
  { q: '增长最快的复杂度是？', options: ['O(log n)', 'O(n)', 'O(n²)', 'O(2ⁿ)'], answer: 3 },
  { q: '栈的特点是？', options: ['先进先出', '后进先出', '随机访问', '两端操作'], answer: 1 },
  { q: '二分查找要求？', options: ['无序', '有序', '链表', '随机'], answer: 1 },
  { q: '排序平均最快的是？', options: ['冒泡', '快速', '选择', '插入'], answer: 1 }
]
const qIndex = ref(0)
const currentQ = computed(() => QUESTIONS[qIndex.value % QUESTIONS.length])

async function loadTeam() {
  if (!hasUserToken()) return
  try {
    const r = await api.team.my()
    team.value = (r && r.data && r.data.team) || null
    if (team.value) await loadSession(team.value.id)
  } catch (e) { /* 忽略 */ }
  if (!team.value) await loadTeams()
}

async function loadTeams() {
  if (!hasUserToken()) return
  teamsLoading.value = true
  try {
    const r = await api.team.list(teamQuery.value.trim())
    teams.value = (r && r.data && r.data.list) || []
  } catch (e) {
    teams.value = []
  } finally {
    teamsLoading.value = false
  }
}

async function joinTeamById(id) {
  try {
    await api.team.join(Number(id))
    pushToast('已加入队伍', 'loot')
    teamQuery.value = ''
    await loadTeam()
  } catch (e) {
    pushToast((e && e.message) || '加入失败', 'error')
  }
}

async function loadSession(teamId) {
  try {
    const r = await api.team.currentSession(teamId)
    session.value = (r && r.data && r.data.session) || null
  } catch (e) { /* 忽略 */ }
}

async function createTeam() {
  try {
    await api.team.create(nameInput.value || '知识远征队')
    pushToast('队伍已创建', 'loot')
    nameInput.value = ''
    await loadTeam()
  } catch (e) {
    pushToast((e && e.message) || '创建失败', 'error')
  }
}

async function joinTeam() {
  if (!joinId.value) { pushToast('请输入队伍编号', 'error'); return }
  await joinTeamById(joinId.value)
}

async function leaveTeam() {
  try {
    await api.team.leave(team.value.id)
    team.value = null
    session.value = null
    pushToast('已退出队伍', 'info')
    await loadTeams()
  } catch (e) {
    pushToast((e && e.message) || '退出失败', 'error')
  }
}

async function disbandTeam() {
  try {
    await api.team.disband(team.value.id)
    team.value = null
    session.value = null
    pushToast('队伍已解散', 'info')
    await loadTeams()
  } catch (e) {
    pushToast((e && e.message) || '解散失败', 'error')
  }
}

async function startSession() {
  try {
    const r = await api.team.startSession(team.value.id, 10)
    // 注意带上 sessionId：答题接口需要会话 id，缺失会导致提交失败
    session.value = { id: r.data.sessionId, target: r.data.target, correct: 0, status: 'active' }
  } catch (e) {
    pushToast((e && e.message) || '开始失败', 'error')
  }
}

async function refreshSession() {
  if (!team.value) return
  await loadSession(team.value.id)
}

async function answer(optionIdx) {
  if (!session.value || session.value.status !== 'active') return
  const correct = optionIdx === currentQ.value.answer
  try {
    const r = await api.team.answer(team.value.id, session.value.id, correct)
    session.value = { ...session.value, correct: r.data.correct, status: r.data.completed ? 'completed' : 'active' }
    if (r.data.completed) pushToast('闯关成功！全队累计答对达标', 'loot')
    qIndex.value += 1
  } catch (e) {
    pushToast((e && e.message) || '提交失败', 'error')
  }
}

const pct = computed(() => session.value ? Math.round(session.value.correct / session.value.target * 100) : 0)

const back = () => router.push('/sourceburg')

onMounted(loadTeam)
</script>

<template>
  <div class="page tm">
    <div class="tm-head">
      <button class="btn btn-ghost" @click="back">← 返回源堡</button>
      <div class="tm-title">
        <h2>队伍 · 组队刷题</h2>
        <p>与好友并肩，共闯知识关卡</p>
      </div>
    </div>

    <div class="tm-body">
      <div v-if="!hasUserToken()" class="tm-empty">登录后才能组队。</div>

      <!-- 无队伍 -->
      <div v-else-if="!team" class="tm-no-team">
        <div class="tm-create">
          <div class="tm-label">创建队伍</div>
          <div class="tm-row">
            <input v-model="nameInput" class="tm-input" placeholder="队伍名称" />
            <button class="btn btn-gold" @click="createTeam">创建</button>
          </div>
        </div>
        <div class="tm-create">
          <div class="tm-label">加入队伍（输入队伍编号）</div>
          <div class="tm-row">
            <input v-model="joinId" class="tm-input" type="number" placeholder="队伍 ID" />
            <button class="btn btn-gold" @click="joinTeam">加入</button>
          </div>
        </div>

        <!-- 搜索并加入队伍 -->
        <div class="tm-create tm-search">
          <div class="tm-label">搜索队伍</div>
          <div class="tm-row">
            <input v-model="teamQuery" class="tm-input" placeholder="输入队伍名称关键词，回车搜索"
              @keyup.enter="loadTeams" />
            <button class="btn btn-gold" :disabled="teamsLoading" @click="loadTeams">{{ teamsLoading ? '搜索中…' : '搜索' }}</button>
          </div>
          <div v-if="teams.length" class="tm-team-list">
            <div v-for="g in teams" :key="g.id" class="tm-team-item">
              <div class="tm-team-item-main">
                <div class="tm-team-item-name">{{ g.name }}</div>
                <div class="tm-team-item-meta">编号 #{{ g.id }} · 队长 {{ g.leader }} · {{ g.memberCount }}/{{ g.capacity }} 人</div>
              </div>
              <button class="btn tm-join-btn" :disabled="g.full" @click="joinTeamById(g.id)">
                {{ g.full ? '已满' : '加入' }}
              </button>
            </div>
          </div>
          <div v-else class="tm-team-empty">{{ teamQuery ? '没有找到匹配的队伍' : '暂无可加入的队伍，创建一个吧' }}</div>
        </div>
      </div>

      <!-- 有队伍 -->
      <div v-else class="tm-team">
        <div class="tm-team-head">
          <div>
            <div class="tm-team-name">{{ team.name }}</div>
            <div class="tm-team-meta">队长 #{{ team.leaderId }} · {{ team.members.length }} 人</div>
          </div>
          <div class="tm-team-actions">
            <button class="btn tm-ghost" @click="refreshSession">刷新进度</button>
            <button v-if="team.leaderId !== myId" class="btn tm-ghost" @click="leaveTeam">退出</button>
            <button v-if="team.leaderId === myId" class="btn tm-danger" @click="disbandTeam">解散</button>
          </div>
        </div>

        <div class="tm-members">
          <div class="tm-label">成员</div>
          <div v-for="m in team.members" :key="m.id" class="tm-member">
            <span class="tm-mname">{{ m.name }}</span>
            <span class="tm-mmeta">{{ m.profession || '—' }} · 序列 {{ m.sequence }}</span>
          </div>
        </div>

        <!-- 组队刷题 -->
        <div class="tm-session">
          <div class="tm-label">组队刷题闯关</div>
          <div v-if="!session" class="tm-session-empty">
            尚未开始闯关。全队累计答对 {{ 10 }} 题即可通关。
            <div><button class="btn btn-gold" @click="startSession">开始闯关</button></div>
          </div>
          <div v-else-if="session.status === 'completed'" class="tm-session-done">
            ✦ 闯关成功！全队累计答对 {{ session.correct }} / {{ session.target }} 题
            <div><button class="btn btn-gold" @click="startSession">再闯一次</button></div>
          </div>
          <div v-else class="tm-session-active">
            <div class="tm-progress">
              <div class="tm-bar"><i :style="{ width: pct + '%' }"></i></div>
              <span class="tm-num">{{ session.correct }}/{{ session.target }}</span>
            </div>
            <div class="tm-q-text">{{ currentQ.q }}</div>
            <div class="tm-q-options">
              <button v-for="(opt, i) in currentQ.options" :key="i" class="tm-opt" @click="answer(i)">{{ opt }}</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.tm { height: 100%; overflow-y: auto; overflow-x: hidden; -webkit-overflow-scrolling: touch; }
.tm-head { display: flex; align-items: center; gap: 16px; padding: 20px 28px; border-bottom: 1px solid rgba(201,164,92,0.15); }
.tm-title h2 { margin: 0; font-family: var(--serif); color: var(--paper); font-size: 20px; }
.tm-title p { margin: 2px 0 0; color: var(--gold); font-size: 12px; opacity: 0.8; }

.tm-body { padding: 24px 28px; max-width: 640px; }
.tm-empty { color: #8a8a94; font-size: 13px; }
.tm-no-team { display: flex; flex-direction: column; gap: 20px; }
.tm-create { display: flex; flex-direction: column; gap: 8px; }
.tm-label { color: var(--gold); font-size: 12px; letter-spacing: 1px; }
.tm-row { display: flex; gap: 10px; }
.tm-input { flex: 1; background: #121218; color: var(--paper); border: 1px solid rgba(201,164,92,0.25); border-radius: 4px; padding: 10px; font-size: 13px; }

.tm-team { display: flex; flex-direction: column; gap: 18px; }
.tm-team-head { display: flex; justify-content: space-between; align-items: center; }
.tm-team-name { color: var(--paper); font-size: 18px; font-family: var(--serif); }
.tm-team-meta { color: #8a8a94; font-size: 12px; }
.tm-team-actions { display: flex; gap: 8px; }
.tm-ghost { background: transparent; color: #8a8a94; border: 1px solid rgba(201,164,92,0.2); }
.tm-danger { background: transparent; color: var(--danger); border: 1px solid rgba(138,58,58,0.5); }

.tm-members { display: flex; flex-direction: column; gap: 8px; }
.tm-member { display: flex; justify-content: space-between; padding: 10px 14px; background: rgba(20,20,26,0.7); border: 1px solid rgba(201,164,92,0.15); border-radius: 6px; }
.tm-mname { color: var(--paper); font-size: 14px; }
.tm-mmeta { color: #8a8a94; font-size: 12px; }

.tm-session { display: flex; flex-direction: column; gap: 10px; }
.tm-session-empty, .tm-session-done { color: #8a8a94; font-size: 13px; line-height: 1.7; }
.tm-session-done { color: var(--gold); }
.tm-session-active { padding: 14px; background: rgba(20,20,26,0.7); border: 1px solid rgba(201,164,92,0.18); border-radius: 6px; }
.tm-progress { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; }
.tm-bar { flex: 1; height: 10px; background: rgba(201,164,92,0.12); border-radius: 5px; overflow: hidden; }
.tm-bar i { display: block; height: 100%; background: var(--spirit); border-radius: 5px; }
.tm-num { color: #8a8a94; font-size: 12px; }
.tm-q-text { color: var(--paper); font-size: 15px; margin-bottom: 12px; }
.tm-q-options { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.tm-opt { padding: 10px; background: rgba(20,20,26,0.6); color: var(--paper); border: 1px solid rgba(201,164,92,0.25); border-radius: 4px; cursor: pointer; font-size: 13px; text-align: left; }
.tm-opt:hover { border-color: var(--gold); }

.btn-gold { background: var(--gold); color: #14141a; border: none; }

.tm-team-list { display: flex; flex-direction: column; gap: 8px; margin-top: 8px; }
.tm-team-item { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 10px 12px; background: rgba(20,20,26,0.7); border: 1px solid rgba(201,164,92,0.15); border-radius: 6px; }
.tm-team-item-name { color: var(--paper); font-size: 14px; }
.tm-team-item-meta { color: #8a8a94; font-size: 12px; }
.tm-join-btn { background: var(--gold); color: #14141a; border: none; flex-shrink: 0; }
.tm-join-btn:disabled { opacity: 0.45; cursor: not-allowed; }
.tm-team-empty { color: #8a8a94; font-size: 12px; }
</style>
