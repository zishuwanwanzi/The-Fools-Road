<script setup>
import { ref, onMounted } from 'vue'
import { getRiskEvents, getRiskConfig, saveRiskConfig, getRiskSameIp } from '../../data/admin'

const cfg = ref({ minSequence: 9, dailyTradeLimit: 100, dailyAmountLimit: 100000, priceDeviation: 5, ledgerSpikeThreshold: 100000 })
const saved = ref(false)

const events = ref([])
const loading = ref(false)

const sameIp = ref([])
const ipUserId = ref('')
const ipMsg = ref('')

const KIND_LABEL = {
  sequence_gate: '序列门槛',
  daily_limit: '单日限额',
  price_anomaly: '价格异常',
  amount_spike: '金额暴涨',
  ip_collision: 'IP 关联'
}
const KIND_CLASS = {
  sequence_gate: 'cyan',
  daily_limit: 'gold',
  price_anomaly: 'red',
  amount_spike: 'gray',
  ip_collision: 'gray'
}

async function load() {
  loading.value = true
  try {
    const [c, ev] = await Promise.all([getRiskConfig(), getRiskEvents()])
    cfg.value = { ...cfg.value, ...c }
    events.value = ev
  } catch { /* 保留默认 */ }
  finally { loading.value = false }
}
onMounted(load)

async function save() {
  const merged = await saveRiskConfig({
    minSequence: Number(cfg.value.minSequence) || 9,
    dailyTradeLimit: Number(cfg.value.dailyTradeLimit) || 100,
    dailyAmountLimit: Number(cfg.value.dailyAmountLimit) || 100000,
    priceDeviation: Number(cfg.value.priceDeviation) || 5,
    ledgerSpikeThreshold: Number(cfg.value.ledgerSpikeThreshold) || 100000
  })
  cfg.value = { ...cfg.value, ...merged }
  saved.value = true
  setTimeout(() => { saved.value = false }, 1500)
}

async function querySameIp() {
  ipMsg.value = ''
  sameIp.value = []
  const id = Number(ipUserId.value)
  if (!Number.isInteger(id) || id <= 0) { ipMsg.value = '请输入有效的用户 id'; return }
  try {
    sameIp.value = await getRiskSameIp(id)
    if (!sameIp.value.length) ipMsg.value = '未发现与该用户同 IP 的其他账号'
  } catch (e) { ipMsg.value = e.message || '查询失败' }
}

const fmt = (t) => (t ? new Date(t).toLocaleString('zh-CN') : '—')
const detailText = (d) => (typeof d === 'string' ? d : JSON.stringify(d || {}))
</script>

<template>
  <div class="adm-grid" style="grid-template-columns: repeat(auto-fit, minmax(380px, 1fr))">
    <!-- 风控配置 -->
    <div class="adm-card">
      <h3 class="adm-card-title">交易所风控配置 · 热更新</h3>
      <p class="adm-hint" style="margin-bottom: 16px">保存后立即生效（30 秒内缓存刷新）。序列门槛数字越小要求越高，9 表示不设门槛。</p>
      <div class="adm-field">
        <label class="adm-label">进入交易所最低序列</label>
        <input class="adm-input" type="number" v-model="cfg.minSequence" />
      </div>
      <div class="adm-field">
        <label class="adm-label">单日成交次数上限</label>
        <input class="adm-input" type="number" v-model="cfg.dailyTradeLimit" />
      </div>
      <div class="adm-field">
        <label class="adm-label">单日成交金额上限（金币）</label>
        <input class="adm-input" type="number" v-model="cfg.dailyAmountLimit" />
      </div>
      <div class="adm-field">
        <label class="adm-label">价格偏离倍数（超均价 N 倍拦截）</label>
        <input class="adm-input" type="number" v-model="cfg.priceDeviation" />
      </div>
      <div class="adm-field">
        <label class="adm-label">单笔金额告警阈值（金币）</label>
        <input class="adm-input" type="number" v-model="cfg.ledgerSpikeThreshold" />
      </div>
      <div class="adm-toolbar" style="margin-top: 4px">
        <button class="adm-btn primary" @click="save">保存并生效</button>
        <span v-if="saved" class="adm-ok">已保存，即时生效</span>
      </div>
    </div>

    <!-- 同 IP 关联 -->
    <div class="adm-card">
      <h3 class="adm-card-title">同 IP 关联检测</h3>
      <p class="adm-hint" style="margin-bottom: 12px">输入用户 id，查与其最近登录 IP 相同的其他账号（排查小号）。</p>
      <div class="adm-toolbar" style="margin-bottom: 10px">
        <input class="adm-input" style="flex:1" v-model="ipUserId" placeholder="用户 id" />
        <button class="adm-btn primary" @click="querySameIp">查询</button>
      </div>
      <div v-if="ipMsg" class="adm-hint">{{ ipMsg }}</div>
      <div v-if="sameIp.length">
        <table class="adm-table">
          <thead><tr><th>id</th><th>账号</th><th>昵称</th><th>IP</th></tr></thead>
          <tbody>
            <tr v-for="u in sameIp" :key="u.id">
              <td class="num">{{ u.id }}</td>
              <td>{{ u.account }}</td>
              <td>{{ u.nickname || '—' }}</td>
              <td>{{ u.ip }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>

  <!-- 风控事件 -->
  <div class="adm-card">
    <div class="adm-toolbar">
      <span class="adm-card-title" style="margin: 0">风控事件</span>
      <div class="adm-grow"></div>
      <button class="adm-btn" @click="load">刷新</button>
    </div>
    <div v-if="events.length">
      <table class="adm-table">
        <thead><tr><th>时间</th><th>类型</th><th>账号</th><th>详情</th></tr></thead>
        <tbody>
          <tr v-for="e in events" :key="e.id">
            <td class="num" style="white-space: nowrap">{{ fmt(e.createdAt) }}</td>
            <td style="white-space: nowrap"><span class="adm-tag" :class="KIND_CLASS[e.kind] || 'cyan'">{{ KIND_LABEL[e.kind] || e.kind }}</span></td>
            <td style="white-space: nowrap">{{ e.account || e.userId || '—' }}</td>
            <td>{{ detailText(e.detail) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-else class="adm-empty">{{ loading ? '加载中…' : '暂无风控事件' }}</div>
  </div>
</template>
