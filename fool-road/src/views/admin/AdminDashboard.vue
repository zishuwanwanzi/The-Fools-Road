<script setup>
import { ref, computed, onMounted } from 'vue'
import {
  getAccounts, getBans, banAccount, unbanAccount, resetPlayerPassword, getQuestionStats
} from '../../data/admin'

const accounts = ref([])
const bans = ref([])
const loading = ref(false)

const banMap = computed(() => {
  const m = {}
  for (const b of bans.value) m[b.account] = b
  return m
})

const serverStats = ref([])

async function load() {
  loading.value = true
  try {
    accounts.value = await getAccounts()
    bans.value = await getBans()
    serverStats.value = await getQuestionStats().catch(() => [])
  } catch (e) {
    accounts.value = []
    bans.value = []
    serverStats.value = []
  } finally {
    loading.value = false
  }
}
onMounted(load)

// 全服答题统计汇总（所有玩家）
const qStat = computed(() => {
  let attempts = 0, correct = 0
  for (const s of serverStats.value) {
    attempts += s.attempts || 0
    correct += s.correct || 0
  }
  return { attempts, correct, rate: attempts ? Math.round((correct / attempts) * 100) : 0 }
})

// 全服维度统计：聚焦「管理用户」，不再展示管理员自己的游戏进度
const stats = computed(() => {
  const named = accounts.value.filter((a) => a.nickname).length
  const careerChosen = accounts.value.filter((a) => a.profession).length
  const maxScore = accounts.value.reduce((m, a) => Math.max(m, a.score || 0), 0)
  return [
    { k: '注册用户数', v: accounts.value.length, d: '服务器注册账号' },
    { k: '已取名玩家', v: named, d: '已设置昵称' },
    { k: '已选途径', v: careerChosen, d: '已选择职业' },
    { k: '封禁账号', v: bans.value.length, d: '当前封禁数量' },
    { k: '全服正确率', v: `${qStat.value.rate}%`, d: `${qStat.value.correct}/${qStat.value.attempts} 题` },
    { k: '最高积分', v: maxScore, d: '玩家最高总积分' }
  ]
})

// 封禁
async function doBan(account) {
  const reason = window.prompt(`封禁账号「${account}」，请输入封禁原因：`, '违规操作')
  if (reason === null) return
  await banAccount(account, reason || '违规')
  bans.value = await getBans()
}
async function doUnban(account) {
  await unbanAccount(account)
  bans.value = await getBans()
}

// 重置密码
const resetTarget = ref('')
const resetPwd = ref('')
const resetMsg = ref('')
function openReset(account) { resetTarget.value = account; resetPwd.value = ''; resetMsg.value = '' }
async function doReset() {
  if (!/^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d!@#$%^&*]{6,}$/.test(resetPwd.value)) {
    resetMsg.value = '密码需 6 位以上，且同时包含字母与数字'
    return
  }
  try {
    await resetPlayerPassword(resetTarget.value, resetPwd.value)
    resetMsg.value = '密码已重置'
  } catch (e) {
    resetMsg.value = e.message || '重置失败'
  }
}

</script>

<template>
  <div>
    <!-- 统计总览 -->
    <div class="adm-grid">
      <div v-for="s in stats" :key="s.k" class="adm-stat">
        <div class="k">{{ s.k }}</div>
        <div class="v">{{ s.v }}</div>
        <div class="d">{{ s.d }}</div>
      </div>
    </div>

    <!-- 用户信息列表 -->
    <div class="adm-card" style="margin-top: 18px">
      <h3 class="adm-card-title">用户信息列表 <span class="sub">全部注册玩家档案</span></h3>
      <div v-if="accounts.length">
        <table class="adm-table">
          <thead>
            <tr>
              <th>账号</th>
              <th>昵称</th>
              <th>现代 / 塔罗身份</th>
              <th>职业 · 序列</th>
              <th>积分（首答 / 总）</th>
              <th>状态</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="a in accounts" :key="a.id">
              <td>{{ a.account }}</td>
              <td>
                {{ a.nickname || a.account }}
                <span v-if="!a.nickname" class="adm-sub">未取名</span>
              </td>
              <td>{{ a.modernIdentity || '—' }} / {{ a.tarotIdentity || '—' }}</td>
              <td>{{ a.profession || '未选' }} · 序列{{ a.sequence }}</td>
              <td class="num">{{ a.firstScore }} / {{ a.score }}</td>
              <td>
                <span v-if="banMap[a.account]" class="adm-tag red" :title="banMap[a.account].reason || ''">已封禁</span>
                <span v-else class="adm-tag green">正常</span>
              </td>
              <td>
                <button v-if="!banMap[a.account]" class="adm-btn sm danger" @click="doBan(a.account)">封禁</button>
                <button v-else class="adm-btn sm" @click="doUnban(a.account)">解封</button>
                <button class="adm-btn sm" style="margin-left: 6px" @click="openReset(a.account)">重置密码</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="adm-empty">暂无注册用户</div>
    </div>

    <!-- 重置密码弹窗 -->
    <div v-if="resetTarget" class="adm-modal-mask" @click.self="resetTarget = ''">
      <div class="adm-modal">
        <h3>重置密码 · {{ resetTarget }}</h3>
        <div class="adm-field">
          <label class="adm-label">新密码</label>
          <input class="adm-input" type="text" v-model="resetPwd" placeholder="6 位以上，字母 + 数字" />
        </div>
        <div v-if="resetMsg" class="adm-hint">{{ resetMsg }}</div>
        <div class="adm-modal-actions">
          <button class="adm-btn" @click="resetTarget = ''">取消</button>
          <button class="adm-btn primary" @click="doReset">确认重置</button>
        </div>
      </div>
    </div>
  </div>
</template>
