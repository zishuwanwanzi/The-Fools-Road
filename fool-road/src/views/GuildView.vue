<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { api, hasUserToken, getCurrentUser } from '../api'
import { pushToast } from '../store/game'

// 公会系统：创建/加入、成员管理、贡献金币、审批入会、排行、公告、转让、解散。
const router = useRouter()

const guild = ref(null)
const rank = ref([])
const applications = ref([])
const progress = ref(null)
const loading = ref(false)
const busy = ref('')   // 正在进行的写操作标识，防重复提交
function isBusy(k) { return busy.value === k }

const nameInput = ref('')
const mottoInput = ref('')

// 当前登录用户 id（登录返回的用户对象里有 id）
const myId = computed(() => (getCurrentUser() || {}).id)

const roleLabel = (role) => ({ leader: '会长', elder: '长老', member: '成员' }[role] || '成员')
const isManager = (role) => role === 'leader' || role === 'elder'

const myRole = computed(() => (guild.value && guild.value.myRole) || 'member')
const isLeader = computed(() => myRole.value === 'leader')
const isManagerView = computed(() => isManager(myRole.value))

// 我所在公会之外的其他公会（用于「有公会」时仍能浏览全服公会名录），保留全服排名序号
const otherGuilds = computed(() =>
  (rank.value || [])
    .map((g, i) => ({ ...g, rankNo: i + 1 }))
    .filter((g) => !guild.value || Number(g.id) !== Number(guild.value.id))
)

const leaderName = computed(() => {
  const g = guild.value
  if (!g) return ''
  const leader = (g.members || []).find((m) => m.role === 'leader')
  return leader ? leader.name : `#${g.leaderId}`
})

async function loadGuild() {
  if (!hasUserToken()) return
  loading.value = true
  try {
    const r = await api.guild.my()
    guild.value = (r && r.data && r.data.guild) || null
    if (guild.value) await loadProgress()
    if (guild.value && isManagerView.value) await loadApplications()
  } catch (e) {
    pushToast((e && e.message) || '公会信息加载失败', 'error')
  } finally {
    loading.value = false
  }
  // 成员同样刷新公会名录，保证能看到全服其他公会
  loadRank()
}

async function loadProgress() {
  try {
    const r = await api.guild.progress()
    progress.value = (r && r.data) || null
  } catch (e) { /* 无公会或加载失败忽略 */ }
}

async function claimStage() {
  if (busy.value) return
  busy.value = 'claim'
  try {
    const r = await api.guild.claimStage()
    pushToast(r && r.data && r.data.claimed === false ? '本阶段奖励已领取过' : '阶段奖励已领取，公会等级提升', 'loot')
    await loadProgress()
    await loadGuild()
  } catch (e) {
    pushToast((e && e.message) || '领取失败', 'error')
  } finally {
    busy.value = ''
  }
}

async function loadRank() {
  try {
    const r = await api.guild.rank()
    rank.value = (r && r.data && r.data.list) || []
  } catch (e) {
    pushToast((e && e.message) || '公会排行加载失败', 'error')
  }
}

async function loadApplications() {
  try {
    const r = await api.guild.applications()
    applications.value = (r && r.data && r.data.list) || []
  } catch (e) { /* 非管理身份 403，忽略 */ }
}

async function createGuild() {
  if (busy.value) return
  if (!nameInput.value.trim()) { pushToast('请填写公会名称', 'error'); return }
  busy.value = 'create'
  try {
    await api.guild.create(nameInput.value.trim(), mottoInput.value.trim())
    pushToast('公会已建立，你就是会长', 'loot')
    nameInput.value = ''
    mottoInput.value = ''
    await loadGuild()
    await loadRank()
  } catch (e) {
    pushToast((e && e.message) || '创建失败', 'error')
  } finally {
    busy.value = ''
  }
}

async function applyGuild(g) {
  if (busy.value) return
  const message = window.prompt(`申请加入「${g.name}」，留下你的留言：`, '')
  if (message === null) return
  busy.value = 'apply:' + g.id
  try {
    await api.guild.apply(g.id, message || '')
    pushToast(`入会申请已递交「${g.name}」`, 'info')
  } catch (e) {
    pushToast((e && e.message) || '申请失败', 'error')
  } finally {
    busy.value = ''
  }
}

async function contribute() {
  if (busy.value) return
  const raw = window.prompt('贡献金币（将消耗你的金币）：', '100')
  if (raw === null) return
  const amount = Math.floor(Number(raw))
  if (!Number.isFinite(amount) || amount <= 0) { pushToast('请输入正整数金币数', 'error'); return }
  busy.value = 'contribute'
  try {
    await api.guild.contribute(amount)
    pushToast(`贡献 ${amount} 金币`, 'loot')
    await loadGuild()
  } catch (e) {
    pushToast((e && e.message) || '贡献失败', 'error')
  } finally {
    busy.value = ''
  }
}

async function setAnnouncement() {
  if (busy.value) return
  const content = window.prompt('设置公会公告：', guild.value.announcement || '')
  if (content === null) return
  busy.value = 'announce'
  try {
    await api.guild.announcement(content.trim())
    pushToast('公告已更新', 'loot')
    await loadGuild()
  } catch (e) {
    pushToast((e && e.message) || '公告设置失败', 'error')
  } finally {
    busy.value = ''
  }
}

async function approveApplication(app, approve) {
  if (busy.value) return
  busy.value = 'appr:' + app.id
  try {
    await api.guild.approve(app.id, approve)
    pushToast(approve ? `已通过 ${app.name} 的入会申请` : `已拒绝 ${app.name} 的入会申请`, 'info')
    await loadApplications()
    await loadGuild()
  } catch (e) {
    pushToast((e && e.message) || '操作失败', 'error')
  } finally {
    busy.value = ''
  }
}

async function transferLeader() {
  if (busy.value) return
  const raw = window.prompt('输入目标成员的用户 ID（见下方成员列表）：', '')
  if (raw === null) return
  const targetUserId = Number(raw)
  if (!Number.isFinite(targetUserId) || targetUserId <= 0) { pushToast('请输入有效的成员 ID', 'error'); return }
  if (!window.confirm('转让后你将成为长老，确定转让会长？')) return
  busy.value = 'transfer'
  try {
    await api.guild.transfer(targetUserId)
    pushToast('会长已转让', 'loot')
    await loadGuild()
  } catch (e) {
    pushToast((e && e.message) || '转让失败', 'error')
  } finally {
    busy.value = ''
  }
}

async function leaveGuild() {
  if (busy.value) return
  if (!window.confirm('确定退出公会？')) return
  busy.value = 'leave'
  try {
    await api.guild.leave()
    guild.value = null
    applications.value = []
    pushToast('已退出公会', 'info')
    await loadRank()
  } catch (e) {
    pushToast((e && e.message) || '退出失败', 'error')
  } finally {
    busy.value = ''
  }
}

async function disbandGuild() {
  if (busy.value) return
  if (!window.confirm('确定解散公会？此操作不可恢复。')) return
  busy.value = 'disband'
  try {
    await api.guild.disband()
    guild.value = null
    applications.value = []
    pushToast('公会已解散', 'info')
    await loadRank()
  } catch (e) {
    pushToast((e && e.message) || '解散失败', 'error')
  } finally {
    busy.value = ''
  }
}

const back = () => router.push('/sourceburg')

onMounted(() => {
  loadGuild()
  loadRank()
})
</script>

<template>
  <div class="page gd">
    <div class="gd-head">
      <button class="btn btn-ghost" @click="back">← 返回源堡</button>
      <div class="gd-title">
        <h2>公会 · 隐秘集会</h2>
        <p>结社而行，共赴灰雾之上</p>
      </div>
    </div>

    <div class="gd-body">
      <div v-if="!hasUserToken()" class="gd-empty">登录后才能加入公会。</div>

      <!-- 加载中 -->
      <div v-else-if="loading" class="gd-loading">灰雾翻涌，正在读取集会名录……</div>

      <!-- 无公会：创建 + 排行 -->
      <div v-else-if="!guild" class="gd-no-guild">
        <div class="gd-create">
          <div class="gd-label">创建公会</div>
          <div class="gd-row">
            <input v-model="nameInput" class="gd-input" placeholder="公会名称" />
          </div>
          <div class="gd-row">
            <input v-model="mottoInput" class="gd-input" placeholder="公会宣言（可选）" />
            <button class="btn btn-gold" :disabled="busy !== ''" @click="createGuild">{{ isBusy('create') ? '处理中…' : '创建' }}</button>
          </div>
        </div>

        <div class="gd-rank">
          <div class="gd-label">公会排行</div>
          <div v-if="!rank.length" class="gd-rank-empty">暂无公会 · 灰雾之下尚无集会</div>
          <div v-for="(g, i) in rank" :key="g.id" class="gd-rank-item">
            <div class="gd-rank-left">
              <span class="gd-rank-no">#{{ i + 1 }}</span>
              <div class="gd-rank-main">
                <div class="gd-rank-name">{{ g.name }}</div>
                <div class="gd-rank-meta">
                  等级 {{ g.level }} · 总贡献 {{ g.totalContribution }} · {{ g.memberCount }} 人 · 会长 {{ g.leader }}
                </div>
                <div v-if="g.motto" class="gd-rank-motto">{{ g.motto }}</div>
              </div>
            </div>
            <button class="btn gd-apply" :disabled="busy !== ''" @click="applyGuild(g)">{{ isBusy('apply:' + g.id) ? '处理中…' : '申请加入' }}</button>
          </div>
        </div>
      </div>

      <!-- 有公会 -->
      <div v-else class="gd-guild">
        <div class="gd-guild-head">
          <div>
            <div class="gd-guild-name">{{ guild.name }}</div>
            <div class="gd-guild-meta">
              等级 {{ guild.level }} · 总贡献 {{ guild.totalContribution }} · 会长 {{ leaderName }} · 我的身份 {{ roleLabel(myRole) }}
            </div>
          </div>
          <div class="gd-guild-actions">
            <button class="btn gd-ghost" :disabled="busy !== ''" @click="contribute">{{ isBusy('contribute') ? '处理中…' : '贡献金币' }}</button>
            <button v-if="isManagerView" class="btn gd-ghost" :disabled="busy !== ''" @click="setAnnouncement">{{ isBusy('announce') ? '处理中…' : '设置公告' }}</button>
            <button v-if="isLeader" class="btn gd-ghost" :disabled="busy !== ''" @click="transferLeader">{{ isBusy('transfer') ? '处理中…' : '转让会长' }}</button>
            <button v-if="!isLeader" class="btn gd-ghost" :disabled="busy !== ''" @click="leaveGuild">{{ isBusy('leave') ? '处理中…' : '退出公会' }}</button>
            <button v-if="isLeader" class="btn gd-danger" :disabled="busy !== ''" @click="disbandGuild">{{ isBusy('disband') ? '处理中…' : '解散公会' }}</button>
          </div>
        </div>

        <div v-if="guild.motto" class="gd-motto">「{{ guild.motto }}」</div>
        <div class="gd-announce">
          <span class="gd-announce-label">公会公告</span>
          <span class="gd-announce-text">{{ guild.announcement || '暂无公告' }}</span>
        </div>

        <div v-if="progress" class="gd-progress">
          <div class="gd-label">公会征途 · {{ progress.nextStageName || '已登峰造极' }}</div>
          <div class="gd-progress-bar"><i :style="{ width: (progress.progress || 0) + '%' }"></i></div>
          <div class="gd-progress-meta">
            累计贡献 {{ progress.totalContribution }} / 下一目标 {{ progress.nextTarget || '—' }}
            <button v-if="progress.reachedStage > 0" class="btn gd-ghost gd-claim" :disabled="busy !== ''" @click="claimStage">{{ isBusy('claim') ? '处理中…' : '领取阶段奖励' }}</button>
          </div>
        </div>

        <div class="gd-members">
          <div class="gd-label">成员 · 我的贡献 {{ guild.myContribution }}</div>
          <div v-for="m in guild.members" :key="m.userId" class="gd-member">
            <div class="gd-member-left">
              <span class="gd-mname">{{ m.name }}<i v-if="m.userId === myId" class="gd-me">我</i></span>
              <span class="gd-role" :class="m.role">{{ roleLabel(m.role) }}</span>
            </div>
            <span class="gd-mmeta">
              {{ m.profession || '—' }} · 序列 {{ m.sequence }} · 贡献 {{ m.contribution }} · ID {{ m.userId }}
            </span>
          </div>
        </div>

        <div v-if="isManagerView" class="gd-apps">
          <div class="gd-label">入会申请</div>
          <div v-if="!applications.length" class="gd-apps-empty">暂无待审批的入会申请</div>
          <div v-for="a in applications" :key="a.id" class="gd-app">
            <div class="gd-app-main">
              <div class="gd-app-name">{{ a.name }}</div>
              <div class="gd-app-meta">{{ a.profession || '—' }} · 序列 {{ a.sequence }}</div>
              <div v-if="a.message" class="gd-app-msg">「{{ a.message }}」</div>
            </div>
            <div class="gd-app-actions">
              <button class="btn gd-ok" :disabled="busy !== ''" @click="approveApplication(a, true)">{{ isBusy('appr:' + a.id) ? '处理中…' : '通过' }}</button>
              <button class="btn gd-no" :disabled="busy !== ''" @click="approveApplication(a, false)">{{ isBusy('appr:' + a.id) ? '处理中…' : '拒绝' }}</button>
            </div>
          </div>
        </div>

        <!-- 公会名录：已在公会时仍可浏览全服其他公会 -->
        <div class="gd-rank gd-rank-others">
          <div class="gd-label">公会名录 · 其他公会（{{ otherGuilds.length }}）</div>
          <div v-if="!otherGuilds.length" class="gd-rank-empty">暂无其他公会 · 灰雾之下静待新的集会</div>
          <div v-for="g in otherGuilds" :key="g.id" class="gd-rank-item">
            <div class="gd-rank-left">
              <span class="gd-rank-no">#{{ g.rankNo }}</span>
              <div class="gd-rank-main">
                <div class="gd-rank-name">{{ g.name }}</div>
                <div class="gd-rank-meta">
                  等级 {{ g.level }} · 总贡献 {{ g.totalContribution }} · {{ g.memberCount }} 人 · 会长 {{ g.leader }}
                </div>
                <div v-if="g.motto" class="gd-rank-motto">{{ g.motto }}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.gd { height: 100%; overflow-y: auto; overflow-x: hidden; -webkit-overflow-scrolling: touch; }
.gd-head { display: flex; align-items: center; gap: 16px; padding: 20px 28px; border-bottom: 1px solid rgba(201,164,92,0.15); }
.gd-title h2 { margin: 0; font-family: var(--serif); color: var(--paper); font-size: 20px; }
.gd-title p { margin: 2px 0 0; color: var(--gold); font-size: 12px; opacity: 0.8; }

.gd-body { padding: 24px 28px; max-width: 760px; }
.gd-empty { color: #8a8a94; font-size: 13px; }
.gd-loading { color: #8a8a94; font-size: 13px; padding: 16px 0; }
.gd-body button:disabled { opacity: .5; cursor: not-allowed; }
.gd-no-guild { display: flex; flex-direction: column; gap: 20px; }
.gd-create { display: flex; flex-direction: column; gap: 8px; }
.gd-label { color: var(--gold); font-size: 12px; letter-spacing: 1px; }
.gd-row { display: flex; gap: 10px; }
.gd-input { flex: 1; background: #121218; color: var(--paper); border: 1px solid rgba(201,164,92,0.25); border-radius: 4px; padding: 10px; font-size: 13px; }

.gd-rank { display: flex; flex-direction: column; gap: 8px; }
.gd-rank-empty { color: #8a8a94; font-size: 13px; }
.gd-rank-item { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 12px 14px; background: rgba(20,20,26,0.7); border: 1px solid rgba(201,164,92,0.15); border-radius: 6px; }
.gd-rank-left { display: flex; gap: 12px; align-items: center; min-width: 0; }
.gd-rank-no { color: var(--gold); font-size: 14px; flex-shrink: 0; }
.gd-rank-main { min-width: 0; }
.gd-rank-name { color: var(--paper); font-size: 15px; }
.gd-rank-meta { color: #8a8a94; font-size: 12px; }
.gd-rank-motto { color: var(--gold); font-size: 12px; opacity: 0.8; margin-top: 2px; }
.gd-apply { background: transparent; color: var(--gold); border: 1px solid rgba(201,164,92,0.35); flex-shrink: 0; }

.gd-guild { display: flex; flex-direction: column; gap: 16px; }
.gd-guild-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; }
.gd-guild-name { color: var(--paper); font-size: 20px; font-family: var(--serif); }
.gd-guild-meta { color: #8a8a94; font-size: 12px; }
.gd-guild-actions { display: flex; gap: 8px; flex-wrap: wrap; }
.gd-ghost { background: transparent; color: #8a8a94; border: 1px solid rgba(201,164,92,0.2); }
.gd-danger { background: transparent; color: var(--danger); border: 1px solid rgba(138,58,58,0.5); }

.gd-motto { color: var(--gold); font-size: 13px; opacity: 0.9; }
.gd-announce { display: flex; gap: 10px; align-items: baseline; padding: 10px 14px; background: rgba(20,20,26,0.7); border: 1px solid rgba(201,164,92,0.15); border-radius: 6px; }
.gd-announce-label { color: var(--gold); font-size: 12px; flex-shrink: 0; }
.gd-announce-text { color: var(--paper); font-size: 13px; white-space: pre-wrap; }

.gd-progress { padding: 12px 14px; background: rgba(20,20,26,0.7); border: 1px solid rgba(201,164,92,0.15); border-radius: 6px; }
.gd-progress-bar { height: 8px; border-radius: 4px; background: rgba(138,138,146,0.25); overflow: hidden; margin: 8px 0; }
.gd-progress-bar i { display: block; height: 100%; background: var(--gold); transition: width .3s ease; }
.gd-progress-meta { display: flex; justify-content: space-between; align-items: center; font-size: 12px; color: var(--muted-light); }
.gd-claim { margin-left: 8px; }

.gd-members { display: flex; flex-direction: column; gap: 8px; }
.gd-member { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 10px 14px; background: rgba(20,20,26,0.7); border: 1px solid rgba(201,164,92,0.15); border-radius: 6px; }
.gd-member-left { display: flex; align-items: center; gap: 8px; }
.gd-mname { color: var(--paper); font-size: 14px; }
.gd-me { font-style: normal; margin-left: 6px; padding: 1px 6px; border-radius: 4px; font-size: 11px; color: #1a160d; background: var(--gold); }
.gd-role { padding: 1px 8px; border-radius: 4px; font-size: 11px; letter-spacing: 1px; }
.gd-role.leader { color: #1a160d; background: var(--gold); }
.gd-role.elder { color: var(--gold-bright); background: rgba(201,164,92,0.16); border: 1px solid rgba(201,164,92,0.4); }
.gd-role.member { color: #8a8a94; background: rgba(138,138,146,0.14); }
.gd-mmeta { color: #8a8a94; font-size: 12px; flex-shrink: 0; }

.gd-apps { display: flex; flex-direction: column; gap: 8px; }
.gd-apps-empty { color: #8a8a94; font-size: 13px; }
.gd-app { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 12px 14px; background: rgba(20,20,26,0.7); border: 1px solid rgba(201,164,92,0.15); border-radius: 6px; }
.gd-app-main { min-width: 0; }
.gd-app-name { color: var(--paper); font-size: 14px; }
.gd-app-meta { color: #8a8a94; font-size: 12px; }
.gd-app-msg { color: var(--gold); font-size: 12px; opacity: 0.85; margin-top: 2px; }
.gd-app-actions { display: flex; gap: 8px; flex-shrink: 0; }
.gd-ok { background: var(--gold); color: #14141a; border: none; }
.gd-no { background: transparent; color: var(--danger); border: 1px solid rgba(138,58,58,0.5); }

.btn-gold { background: var(--gold); color: #14141a; border: none; }
</style>
