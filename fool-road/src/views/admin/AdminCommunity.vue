<script setup>
import { ref, computed, onMounted } from 'vue'
import { getPosts, reviewPost } from '../../data/admin'

const posts = ref([])
const filter = ref('pending')

const statusText = { pending: '待审核', published: '已发布', rejected: '已驳回', deleted: '已删除' }
const statusTag = { pending: 'gold', published: 'green', rejected: 'red', deleted: 'gray' }

const filtered = computed(() => {
  const list = filter.value === 'all' ? posts.value : posts.value.filter((p) => p.status === filter.value)
  return list
})

async function load() {
  try { posts.value = await getPosts() } catch { posts.value = [] }
}
onMounted(load)

async function review(id, status) {
  await reviewPost(id, status)
  await load()
}

const fmt = (t) => (t ? new Date(t).toLocaleString('zh-CN') : '—')
</script>

<template>
  <div>
    <div class="adm-card">
      <div class="adm-toolbar">
        <span class="adm-card-title" style="margin: 0">社区帖子审核</span>
        <div class="adm-grow"></div>
        <select class="adm-select" style="width: auto" v-model="filter">
          <option value="pending">待审核</option>
          <option value="published">已发布</option>
          <option value="rejected">已驳回</option>
          <option value="deleted">已删除</option>
          <option value="all">全部</option>
        </select>
      </div>

      <div v-if="filtered.length">
        <table class="adm-table">
          <thead>
            <tr>
              <th>发布者</th>
              <th>内容</th>
              <th>状态</th>
              <th>发布时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in filtered" :key="p.id">
              <td style="white-space: nowrap">{{ p.account }}</td>
              <td style="max-width: 420px">{{ p.content }}</td>
              <td><span class="adm-tag" :class="statusTag[p.status]">{{ statusText[p.status] }}</span></td>
              <td class="num">{{ fmt(p.createdAt) }}</td>
              <td style="white-space: nowrap">
                <template v-if="p.status === 'pending'">
                  <button class="adm-btn sm primary" @click="review(p.id, 'published')">通过并发布</button>
                  <button class="adm-btn sm danger" style="margin-left: 6px" @click="review(p.id, 'rejected')">驳回</button>
                </template>
                <button v-if="p.status === 'published'" class="adm-btn sm danger" @click="review(p.id, 'deleted')">下架删除</button>
                <button v-if="p.status === 'rejected'" class="adm-btn sm primary" @click="review(p.id, 'published')">改为通过</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="adm-empty">{{ filter === 'pending' ? '暂无待审核帖子' : '暂无帖子' }}</div>
    </div>
  </div>
</template>
