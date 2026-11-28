<script setup>
import { ref, onMounted } from 'vue'
import { getAnnouncements, saveAnnouncement, deleteAnnouncement } from '../../data/admin'

const list = ref([])

async function load() {
  try { list.value = await getAnnouncements() } catch { list.value = [] }
}
onMounted(load)

const editing = ref(null)
const form = ref({ id: '', title: '', content: '', pinned: false, status: 'draft', endAt: '' })

function openNew() {
  editing.value = { id: '' }
  form.value = { id: '', title: '', content: '', pinned: false, status: 'draft', endAt: '' }
}
function openEdit(a) {
  editing.value = { id: a.id }
  form.value = { id: a.id, title: a.title, content: a.content, pinned: !!a.pinned, status: a.status, endAt: a.endAt ? new Date(a.endAt).toISOString().slice(0, 16) : '' }
}
async function save() {
  if (!form.value.title.trim()) return
  const payload = { ...form.value, pinned: !!form.value.pinned, endAt: form.value.endAt ? new Date(form.value.endAt).getTime() : null }
  await saveAnnouncement(payload)
  editing.value = null
  await load()
}
async function remove(id) {
  if (!window.confirm('确认删除该公告？')) return
  await deleteAnnouncement(id)
  await load()
}
async function publish(a) {
  await saveAnnouncement({ ...a, status: a.status === 'published' ? 'offline' : 'published' })
  await load()
}

const statusText = { draft: '草稿', published: '已上线', offline: '已下线' }
const statusTag = { draft: 'gray', published: 'green', offline: 'gray' }
const fmt = (t) => (t ? new Date(t).toLocaleString('zh-CN') : '—')
</script>

<template>
  <div>
    <div class="adm-card">
      <div class="adm-toolbar">
        <span class="adm-card-title" style="margin: 0">公告管理</span>
        <div class="adm-grow"></div>
        <button class="adm-btn primary" @click="openNew">＋ 发布公告</button>
      </div>

      <div v-if="list.length">
        <table class="adm-table">
          <thead>
            <tr>
              <th>标题</th>
              <th>置顶</th>
              <th>状态</th>
              <th>上线 / 下线时间</th>
              <th>更新时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="a in list" :key="a.id">
              <td style="max-width: 280px">{{ a.title }}</td>
              <td>{{ a.pinned ? '置顶' : '—' }}</td>
              <td><span class="adm-tag" :class="statusTag[a.status]">{{ statusText[a.status] }}</span></td>
              <td class="num">{{ a.endAt ? fmt(a.endAt) : '长期有效' }}</td>
              <td class="num">{{ fmt(a.updatedAt) }}</td>
              <td style="white-space: nowrap">
                <button class="adm-btn sm" @click="openEdit(a)">编辑</button>
                <button class="adm-btn sm" style="margin-left: 6px" @click="publish(a)">{{ a.status === 'published' ? '下线' : '上线' }}</button>
                <button class="adm-btn sm danger" style="margin-left: 6px" @click="remove(a.id)">删除</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="adm-empty">暂无公告</div>
    </div>

    <!-- 编辑弹窗 -->
    <div v-if="editing" class="adm-modal-mask" @click.self="editing = null">
      <div class="adm-modal">
        <h3>{{ editing.id ? '编辑公告' : '发布公告' }}</h3>
        <div class="adm-field">
          <label class="adm-label">标题</label>
          <input class="adm-input" v-model="form.title" placeholder="公告标题" />
        </div>
        <div class="adm-field">
          <label class="adm-label">内容</label>
          <textarea class="adm-textarea" v-model="form.content" placeholder="公告正文"></textarea>
        </div>
        <div class="adm-field">
          <label class="adm-label">下线时间（可选）</label>
          <input class="adm-input" type="datetime-local" v-model="form.endAt" />
        </div>
        <label style="display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--adm-muted2); cursor: pointer">
          <input type="checkbox" v-model="form.pinned" /> 置顶公告
        </label>
        <div class="adm-modal-actions">
          <button class="adm-btn" @click="editing = null">取消</button>
          <button class="adm-btn primary" @click="save">保存</button>
        </div>
      </div>
    </div>
  </div>
</template>
