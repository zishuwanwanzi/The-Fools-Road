<script setup>
import { ref, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useGame, progressRoute, syncProfileNow, syncWallet, pullSave } from '../store/game'
import { api, setUserToken, setCurrentUser, setAdminToken } from '../api'
import loginBg from '../assets/login-visual.png'

const ADMIN_ACCOUNT = 'zishuwanwanzi'

const router = useRouter()
const route = useRoute()
const game = useGame()

// 登录页主视觉背景（叠加暗色渐变，保证表单文字可读）
const loginBgStyle = {
  backgroundImage: `linear-gradient(rgba(8, 7, 12, 0.52), rgba(8, 7, 12, 0.78)), url(${loginBg})`,
}

const role = ref('player') // player / admin
const mode = ref(route.query.mode === 'register' ? 'register' : 'login') // login / register
const account = ref('')
const password = ref('')
const confirm = ref('')
const remember = ref(true)
const error = ref('')
const submitting = ref(false)
const adminInited = ref(false) // 管理员是否已设置初始密码
const adminPwd = ref('')
const adminConfirm = ref('')
const adminAccount = ref('')

const accountValid = computed(() => /^[A-Za-z0-9_@.\u4e00-\u9fa5-]{6,20}$/.test(account.value))
const pwdValid = computed(() => /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d!@#$%^&*]{6,}$/.test(password.value))

// 管理员密码：6 位以上，含字母与数字
const adminPwdValid = computed(() => /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d!@#$%^&*]{6,}$/.test(adminPwd.value))

// 切换身份：进入管理员侧时刷新「是否已初始化密码」状态
async function switchRole(r) {
  role.value = r
  error.value = ''
  if (r === 'admin') {
    try { adminInited.value = (await api.adminStatus()).initialized } catch { adminInited.value = false }
  }
}

function accountHint() {
  if (!account.value) return '账号：手机号 / 邮箱 / 自定义，6-20 位'
  return accountValid.value ? '账号格式正确' : '账号需 6-20 位（字母/数字/下划线）'
}

async function submit() {
  error.value = ''
  if (role.value === 'admin') { await adminSubmit(); return }
  if (submitting.value) return

  if (!account.value || !password.value) { error.value = '请输入账号和密码'; return }

  if (mode.value === 'register') {
    if (!accountValid.value) { error.value = '账号格式不正确（6-20 位）'; return }
    if (!pwdValid.value) { error.value = '密码需 6 位以上，且同时包含字母与数字'; return }
    if (password.value !== confirm.value) { error.value = '两次输入的密码不一致'; return }
  }

  submitting.value = true
  try {
    const r = mode.value === 'register'
      ? await api.register(account.value, password.value)
      : await api.login(account.value, password.value)
    setUserToken(r.token)
    setCurrentUser(r.user)
    // 恢复云端昵称：换设备/清缓存登录后，本地昵称与服务器保持一致，避免误判为「未建角色」
    if (r.user && r.user.nickname) game.nickname = r.user.nickname
    // 本地无进度（新设备/清缓存）时，从云端恢复整份存档
    if (!game.nickname && !Object.keys(game.chapterProgress || {}).length) {
      await pullSave()
    }
    enter()
    syncProfileNow()
    syncWallet()
  } catch (e) {
    error.value = e.message || '操作失败，请稍后重试'
  } finally {
    submitting.value = false
  }
}

function enter() {
  game.account = account.value
  if (remember.value) {
    localStorage.setItem('fool_road_remember_v1', account.value)
  }
  // 登录/注册后先展示玩家指导（首次必读）
  if (!game.guideSeen) {
    router.push('/guide')
    return
  }
  // 有昵称视为已建角色，续玩；否则进入昵称设置
  if (game.nickname) {
    const target = progressRoute[game.progress]
    router.push(target && target !== '/' ? target : '/nickname')
  } else {
    router.push('/nickname')
  }
}

// 管理员登录：首次初始化密码，之后校验登录，成功后进入管理后台
async function adminSubmit() {
  if (!adminAccount.value) { error.value = '请输入管理员账号'; return }
  if (adminAccount.value !== ADMIN_ACCOUNT) { error.value = '管理员账号错误'; return }
  if (submitting.value) return

  if (!adminInited.value) {
    if (!adminPwdValid.value) { error.value = '初始密码需 6 位以上，且同时包含字母与数字'; return }
    if (adminPwd.value !== adminConfirm.value) { error.value = '两次输入的密码不一致'; return }
    submitting.value = true
    try {
      const r = await api.adminSetup(adminPwd.value)
      setAdminToken(r.token)
      adminInited.value = true
      enterAdmin()
    } catch (e) { error.value = e.message || '初始化失败' } finally { submitting.value = false }
    return
  }

  if (!adminPwd.value) { error.value = '请输入密码'; return }
  submitting.value = true
  try {
    const r = await api.adminLogin(adminAccount.value, adminPwd.value)
    setAdminToken(r.token)
    enterAdmin()
  } catch (e) { error.value = e.message || '登录失败' } finally { submitting.value = false }
}

function enterAdmin() {
  adminAccount.value = ''
  adminPwd.value = ''
  adminConfirm.value = ''
  router.push('/admin')
}
</script>

<template>
  <div class="page">
    <div class="fog-bg" :style="loginBgStyle"></div>
    <div class="center-page">
      <div class="panel">
        <!-- 身份切换 -->
        <div class="role-tabs">
          <button class="role-tab" :class="{ active: role === 'player' }" @click="switchRole('player')">玩 家</button>
          <button class="role-tab" :class="{ active: role === 'admin' }" @click="switchRole('admin')">管理者</button>
        </div>

        <h2 class="panel-title">{{ role === 'admin' ? '管理者登录' : (mode === 'login' ? '登 录' : '注 册') }}</h2>
        <p class="panel-sub">{{ role === 'admin' ? '源堡核心 · 机械数据' : '灰雾之上 · 源堡之门' }}</p>

        <!-- 玩家表单 -->
        <template v-if="role === 'player'">
          <div class="field">
            <label class="field-label">账号</label>
            <input class="field-input" v-model="account" placeholder="手机号 / 邮箱 / 自定义账号" />
            <div class="field-hint" :class="accountValid ? 'ok' : ''">{{ accountHint() }}</div>
          </div>

          <div class="field">
            <label class="field-label">密码</label>
            <input class="field-input" type="password" v-model="password" placeholder="6 位以上，字母 + 数字" />
            <div class="field-hint" :class="pwdValid ? 'ok' : ''">密码需 6 位以上，同时包含字母与数字</div>
          </div>

          <div class="field" v-if="mode === 'register'">
            <label class="field-label">确认密码</label>
            <input class="field-input" type="password" v-model="confirm" placeholder="再次输入密码" />
          </div>

          <label class="remember" v-if="mode === 'login'">
            <input type="checkbox" v-model="remember" /> 记住我（7 天免登录）
          </label>

          <div class="field-hint error" v-if="error">{{ error }}</div>

          <button class="btn btn-primary btn-block" style="margin-top: 8px" :disabled="submitting" @click="submit">
            {{ submitting ? '处理中…' : (mode === 'login' ? '登 录' : '注册并进入') }}
          </button>

          <div class="switch-line">
            <template v-if="mode === 'login'">
              首次游玩？
              <a @click="mode = 'register'; error = ''">注册</a>
            </template>
            <template v-else>
              已有账号？
              <a @click="mode = 'login'; error = ''">返回登录</a>
            </template>
          </div>
        </template>

        <!-- 管理员表单 -->
        <template v-else>
          <div class="field">
            <label class="field-label">账号</label>
            <input class="field-input" v-model="adminAccount" placeholder="请输入管理员账号" autocomplete="username" />
          </div>

          <div class="field">
            <label class="field-label">{{ adminInited ? '密码' : '初始密码' }}</label>
            <input class="field-input" type="password" v-model="adminPwd"
              :placeholder="adminInited ? '输入管理员密码' : '设置初始密码（6 位以上）'" />
            <div class="field-hint" :class="adminPwdValid ? 'ok' : ''">密码需 6 位以上，同时包含字母与数字</div>
          </div>

          <div class="field" v-if="!adminInited">
            <label class="field-label">确认密码</label>
            <input class="field-input" type="password" v-model="adminConfirm" placeholder="再次输入密码" />
          </div>

          <div class="field-hint error" v-if="error">{{ error }}</div>

          <button class="btn btn-primary btn-block" style="margin-top: 8px" :disabled="submitting" @click="submit">
            {{ submitting ? '处理中…' : (adminInited ? '登 录' : '设置并进入') }}
          </button>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.fog-bg {
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
}
.role-tabs { display: flex; gap: 8px; margin-bottom: 18px; }
.role-tab {
  flex: 1; padding: 9px 0; border-radius: 9px; cursor: pointer;
  font-size: 14px; letter-spacing: 3px; color: var(--muted-light);
  border: 1px solid rgba(138, 138, 146, 0.3);
  background: rgba(35, 32, 39, 0.4);
  transition: color .18s ease, border-color .18s ease, background .18s ease, box-shadow .18s ease;
}
.role-tab:hover { color: var(--gold-bright); border-color: rgba(201,164,92,.5); }
.role-tab.active {
  color: var(--gold-bright); border-color: var(--gold);
  background: rgba(201,164,92,.14);
  box-shadow: 0 0 14px rgba(201,164,92,.22);
}
.field-input:disabled { opacity: 0.75; cursor: not-allowed; }
.remember { display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--muted-light); margin: 4px 0 10px; cursor: pointer; }
.remember input { accent-color: var(--gold); }
.switch-line { text-align: center; margin-top: 18px; font-size: 13px; color: var(--muted); }
.switch-line a { color: var(--gold); cursor: pointer; margin-left: 4px; }
.switch-line a:hover { color: var(--gold-bright); }
</style>
