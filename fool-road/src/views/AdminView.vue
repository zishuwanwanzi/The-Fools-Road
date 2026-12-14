<script setup>
import { ref, shallowRef, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { isAdminLoggedIn, adminLogout, adminChangePassword, ADMIN_ACCOUNT } from '../data/admin'
import '../styles/admin.css'
import AdminDashboard from './admin/AdminDashboard.vue'
import AdminAnalysis from './admin/AdminAnalysis.vue'
import AdminQuestions from './admin/AdminQuestions.vue'
import AdminCommunity from './admin/AdminCommunity.vue'
import AdminAnnounce from './admin/AdminAnnounce.vue'
import AdminDuel from './admin/AdminDuel.vue'
import AdminSettings from './admin/AdminSettings.vue'
import AdminAudit from './admin/AdminAudit.vue'
import AdminRisk from './admin/AdminRisk.vue'
import AdminMarket from './admin/AdminMarket.vue'
import AdminPlayers from './admin/AdminPlayers.vue'

const router = useRouter()
const active = ref('dashboard')
const activeComp = shallowRef(AdminDashboard)

const modules = [
  { key: 'dashboard', label: '数据总览', icon: '▦', comp: AdminDashboard },
  { key: 'players', label: '玩家档案', icon: '◎', comp: AdminPlayers },
  { key: 'analysis', label: '学习分析', icon: '◈', comp: AdminAnalysis },
  { key: 'questions', label: '题库管理', icon: '✎', comp: AdminQuestions },
  { key: 'community', label: '社区审核', icon: '◉', comp: AdminCommunity },
  { key: 'announce', label: '公告发布', icon: '▤', comp: AdminAnnounce },
  { key: 'duel', label: '巅峰对决', icon: '⚔', comp: AdminDuel },
  { key: 'market', label: '交易监控', icon: '◈', comp: AdminMarket },
  { key: 'risk', label: '风控中心', icon: '⛨', comp: AdminRisk },
  { key: 'settings', label: '数值配置', icon: '⚙', comp: AdminSettings },
  { key: 'audit', label: '审计日志', icon: '☰', comp: AdminAudit }
]

function switchModule(key) {
  active.value = key
  const m = modules.find((x) => x.key === key)
  if (m) activeComp.value = m.comp
}

function logout() {
  adminLogout()
  router.push('/login')
}

// 修改密码弹窗
const showPwd = ref(false)
const oldPwd = ref('')
const newPwd = ref('')
const newPwd2 = ref('')
const pwdMsg = ref('')
const pwdMsgOk = ref(false)

async function submitChangePwd() {
  pwdMsg.value = ''
  pwdMsgOk.value = false
  if (!/^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d!@#$%^&*]{6,}$/.test(newPwd.value)) {
    pwdMsg.value = '新密码需 6 位以上，且同时包含字母与数字'
    return
  }
  if (newPwd.value !== newPwd2.value) { pwdMsg.value = '两次输入的新密码不一致'; return }
  try {
    await adminChangePassword(oldPwd.value, newPwd.value)
  } catch (e) {
    pwdMsg.value = e.message || '修改失败'
    return
  }
  pwdMsgOk.value = true
  pwdMsg.value = '密码已更新'
  oldPwd.value = ''; newPwd.value = ''; newPwd2.value = ''
  setTimeout(() => { showPwd.value = false; pwdMsg.value = ''; pwdMsgOk.value = false }, 900)
}

onMounted(() => {
  if (!isAdminLoggedIn()) {
    router.replace('/login')
  }
})
</script>

<template>
  <div class="admin-root adm-shell">
    <!-- 侧边导航 -->
    <aside class="adm-side">
      <div class="adm-brand">
        <h1>源堡核心</h1>
        <p>管理者模式 · 机械数据</p>
      </div>
      <button v-for="m in modules" :key="m.key" class="adm-nav-btn" :class="{ active: active === m.key }" @click="switchModule(m.key)">
        <span class="ic">{{ m.icon }}</span>{{ m.label }}
      </button>
    </aside>

    <!-- 主区 -->
    <div class="adm-body">
      <header class="adm-top">
        <div class="adm-top-title">{{ modules.find((m) => m.key === active)?.label }}</div>
        <div class="adm-top-right">
          <span class="adm-account">管理员 · {{ ADMIN_ACCOUNT }}</span>
          <button class="adm-btn sm" @click="showPwd = true; pwdMsg = ''; pwdMsgOk = false">修改密码</button>
          <button class="adm-btn sm danger" @click="logout">退出登录</button>
        </div>
      </header>

      <main class="adm-main">
        <component :is="activeComp" />
      </main>
    </div>

    <!-- 修改密码弹窗 -->
    <div v-if="showPwd" class="adm-modal-mask" @click.self="showPwd = false">
      <div class="adm-modal">
        <h3>修改管理员密码</h3>
        <div class="adm-field">
          <label class="adm-label">旧密码</label>
          <input class="adm-input" type="password" v-model="oldPwd" placeholder="输入当前密码" />
        </div>
        <div class="adm-field">
          <label class="adm-label">新密码</label>
          <input class="adm-input" type="password" v-model="newPwd" placeholder="6 位以上，字母 + 数字" />
        </div>
        <div class="adm-field">
          <label class="adm-label">确认新密码</label>
          <input class="adm-input" type="password" v-model="newPwd2" placeholder="再次输入新密码" />
        </div>
        <div v-if="pwdMsg" :class="pwdMsgOk ? 'adm-ok' : 'adm-error'">{{ pwdMsg }}</div>
        <div class="adm-modal-actions">
          <button class="adm-btn" @click="showPwd = false">取消</button>
          <button class="adm-btn primary" @click="submitChangePwd">确认修改</button>
        </div>
      </div>
    </div>
  </div>
</template>
