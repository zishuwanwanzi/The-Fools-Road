<script setup>
import { ref, onMounted } from 'vue'
import { getMarketTrades, getMarketListings } from '../../data/admin'

const trades = ref([])
const listings = ref([])
const tab = ref('trades')

const TYPE_LABEL = { listing: '挂单', buy_order: '求购', barter: '易物', auction: '拍卖' }
const STATUS_LABEL = { active: '进行中', sold: '已成交', cancelled: '已撤单', expired: '已过期' }
const STATUS_CLASS = { active: 'cyan', sold: 'green', cancelled: 'gold', expired: 'red' }

async function load() {
  try {
    const [t, l] = await Promise.all([getMarketTrades(), getMarketListings()])
    trades.value = t
    listings.value = l
  } catch { trades.value = []; listings.value = [] }
}
onMounted(load)

const fmt = (t) => (t ? new Date(t).toLocaleString('zh-CN') : '—')
</script>

<template>
  <div>
    <div class="adm-card">
      <div class="adm-toolbar">
        <span class="adm-card-title" style="margin: 0">古灵阁交易监控</span>
        <div class="adm-grow"></div>
        <button class="adm-btn" :class="{ primary: tab === 'trades' }" @click="tab = 'trades'">成交记录</button>
        <button class="adm-btn" :class="{ primary: tab === 'listings' }" @click="tab = 'listings'">挂单列表</button>
        <button class="adm-btn" @click="load">刷新</button>
      </div>

      <!-- 成交记录 -->
      <div v-if="tab === 'trades'">
        <div v-if="trades.length">
          <table class="adm-table">
            <thead><tr><th>时间</th><th>物品</th><th>数量</th><th>成交额</th><th>手续费</th><th>买家</th><th>卖家</th></tr></thead>
            <tbody>
              <tr v-for="t in trades" :key="t.id">
                <td class="num" style="white-space: nowrap">{{ fmt(t.createdAt) }}</td>
                <td>{{ t.name }}</td>
                <td class="num">×{{ t.quantity }}</td>
                <td class="num">{{ t.price }}</td>
                <td class="num">{{ t.fee }}</td>
                <td style="white-space: nowrap">{{ t.buyer }}</td>
                <td style="white-space: nowrap">{{ t.seller }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-else class="adm-empty">暂无成交记录</div>
      </div>

      <!-- 挂单列表 -->
      <div v-else>
        <div v-if="listings.length">
          <table class="adm-table">
            <thead><tr><th>时间</th><th>类型</th><th>物品</th><th>数量</th><th>价格</th><th>状态</th><th>卖家</th></tr></thead>
            <tbody>
              <tr v-for="l in listings" :key="l.id">
                <td class="num" style="white-space: nowrap">{{ fmt(l.createdAt) }}</td>
                <td style="white-space: nowrap"><span class="adm-tag cyan">{{ TYPE_LABEL[l.type] || l.type }}</span></td>
                <td>{{ l.name }}<span v-if="l.wantItemName" class="adm-hint"> 换 {{ l.wantItemName }}</span></td>
                <td class="num">×{{ l.quantity }}</td>
                <td class="num">{{ l.type === 'barter' ? '—' : l.price }}</td>
                <td style="white-space: nowrap"><span class="adm-tag" :class="STATUS_CLASS[l.status] || 'cyan'">{{ STATUS_LABEL[l.status] || l.status }}</span></td>
                <td style="white-space: nowrap">{{ l.seller }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-else class="adm-empty">暂无挂单</div>
      </div>
    </div>
  </div>
</template>
