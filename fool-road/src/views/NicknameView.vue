<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useGame, syncProfileNow } from '../store/game'

const router = useRouter()
const game = useGame()

const nickname = ref(game.nickname || '')
const error = ref('')
const submitting = ref(false)

const SENSITIVE = ['管理员', '官方', 'gm', 'admin', '外神', '愚者']

const lengthOk = computed(() => {
  const n = nickname.value.trim()
  const len = [...n].length
  return len >= 2 && len <= 12
})
const charsOk = computed(() => /^[\u4e00-\u9fa5A-Za-z0-9]+$/.test(nickname.value.trim()))

function check() {
  const n = nickname.value.trim()
  if (!lengthOk.value) { error.value = '昵称需 2-12 个字符'; return false }
  if (!charsOk.value) { error.value = '仅支持汉字 / 字母 / 数字'; return false }
  if (SENSITIVE.some(s => n.toLowerCase().includes(s.toLowerCase()))) { error.value = '昵称包含敏感词，请更换'; return false }
  error.value = ''
  return true
}

function confirm() {
  if (submitting.value) return
  if (!check()) return
  submitting.value = true
  game.nickname = nickname.value.trim()
  game.progress = 'modern'
  // 先让玩家进入游戏，昵称同步放到后台静默进行：成功则云端可见，
  // 失败也绝不阻塞玩家（昵称已存本地，后续登录/游戏过程会再次重试）
  router.push('/modern-identity')
  syncProfileNow()
}
</script>

<template>
  <div class="page">
    <div class="fog-bg"></div>
    <div class="center-page">
      <div class="panel">
        <h2 class="panel-title">为 自 己 取 名</h2>
        <p class="panel-sub">在灰雾之上，你将以此为名</p>

        <div class="field">
          <label class="field-label">昵称</label>
          <input class="field-input" v-model="nickname" maxlength="12" placeholder="输入你的名字" @keyup.enter="confirm" />
          <div class="field-hint" :class="[lengthOk && charsOk ? 'ok' : '', error ? 'error' : '']">
            {{ error || `${[...(nickname || '')].length}/12 字符` }}
          </div>
        </div>

        <div class="rules">
          <p>· 2-12 字符 · 汉字 / 字母 / 数字</p>
          <p>· 全服唯一 · 30 天内可改名一次</p>
        </div>

        <button class="btn btn-primary btn-block" style="margin-top: 20px" @click="confirm" :disabled="submitting || !lengthOk || !charsOk">
          {{ submitting ? '处理中…' : '确 认' }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.rules { margin-top: 6px; font-size: 12px; color: var(--muted); line-height: 2; letter-spacing: 1px; }
</style>
