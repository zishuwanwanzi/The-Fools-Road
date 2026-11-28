<script setup>
import { ref, onMounted } from 'vue'
import { getAudits } from '../../data/admin'

const logs = ref([])
async function load() {
  try { logs.value = await getAudits() } catch { logs.value = [] }
}
onMounted(load)

const fmt = (t) => (t ? new Date(t).toLocaleString('zh-CN') : '—')
const detailText = (d) => (typeof d === 'string' ? d : JSON.stringify(d || {}))
</script>

<template>
  <div>
    <div class="adm-card">
      <div class="adm-toolbar">
        <span class="adm-card-title" style="margin: 0">审计日志</span>
        <div class="adm-grow"></div>
        <button class="adm-btn" @click="load">刷新</button>
      </div>

      <div v-if="logs.length">
        <table class="adm-table">
          <thead>
            <tr>
              <th>时间</th>
              <th>操作账号</th>
              <th>操作</th>
              <th>详情</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="l in logs" :key="l.id">
              <td class="num" style="white-space: nowrap">{{ fmt(l.createdAt) }}</td>
              <td style="white-space: nowrap">{{ l.adminId || '—' }}</td>
              <td style="white-space: nowrap"><span class="adm-tag cyan">{{ l.action }}</span></td>
              <td>{{ detailText(l.detail) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="adm-empty">暂无审计日志</div>
    </div>
  </div>
</template>
