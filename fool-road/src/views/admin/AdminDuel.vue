<script setup>
import { ref, onMounted } from 'vue'
import { getDuelConfig, saveDuelConfig, getDuelResults } from '../../data/admin'

const cfg = ref({ questions: [], status: 'draft', endAt: null })

// 成绩记录（服务端判分，按最新一期）
const results = ref([])
async function loadResults() {
  try {
    const r = await getDuelResults()
    results.value = r.list || []
  } catch { results.value = [] }
}

onMounted(async () => {
  try { cfg.value = await getDuelConfig() } catch { /* 保留默认空配置 */ }
  await loadResults()
})

const editing = ref(null)
const form = ref({ type: 'choice', question: '', subject: '', optionsText: '', answer: '', explain: '', score: 20 })

function openNew() {
  editing.value = { index: -1 }
  form.value = { type: 'choice', question: '', subject: '', optionsText: 'A|选项一\nB|选项二', answer: 'A', explain: '', score: 20 }
}
function openEdit(q, i) {
  editing.value = { index: i }
  form.value = {
    type: q.type === 'fill' ? 'fill' : 'choice',
    question: q.question || '',
    subject: q.subject || '',
    optionsText: (q.options || []).map((o) => `${o.key}|${o.text}`).join('\n'),
    answer: q.answer || '',
    explain: q.explain || '',
    score: q.score || 20
  }
}
async function saveQuestion() {
  if (!form.value.question.trim() || !form.value.answer.trim()) return
  let q
  if (form.value.type === 'fill') {
    // 填空题：无选项，answer 为文本，支持 | 分隔多个等价答案
    q = {
      type: 'fill',
      question: form.value.question,
      subject: form.value.subject,
      answer: form.value.answer,
      explain: form.value.explain,
      score: Number(form.value.score) || 20
    }
  } else {
    const options = form.value.optionsText.split('\n').map((ln) => {
      const idx = ln.indexOf('|')
      const key = idx >= 0 ? ln.slice(0, idx).trim() : ln.trim()
      const text = idx >= 0 ? ln.slice(idx + 1).trim() : ''
      return { key, text }
    }).filter((o) => o.key)
    if (!options.length) return
    q = {
      type: 'choice',
      question: form.value.question,
      subject: form.value.subject,
      options,
      answer: form.value.answer,
      explain: form.value.explain,
      score: Number(form.value.score) || 20
    }
  }
  if (editing.value.index >= 0) cfg.value.questions[editing.value.index] = q
  else cfg.value.questions.push(q)
  await saveDuelConfig(cfg.value)
  editing.value = null
}
async function removeQuestion(i) {
  cfg.value.questions.splice(i, 1)
  await saveDuelConfig(cfg.value)
}
async function togglePublish() {
  cfg.value.status = cfg.value.status === 'published' ? 'draft' : 'published'
  if (cfg.value.status === 'published') cfg.value.publishedAt = Date.now()
  await saveDuelConfig(cfg.value)
}
async function setEndAt(e) {
  cfg.value.endAt = e.target.value ? new Date(e.target.value).getTime() : null
  await saveDuelConfig(cfg.value)
}

const fmt = (t) => (t ? new Date(t).toLocaleString('zh-CN') : '长期有效')
const fmtTime = (ms) => {
  const t = Math.floor((Number(ms) || 0) / 1000)
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}
</script>

<template>
  <div>
    <div class="adm-card">
      <div class="adm-toolbar">
        <span class="adm-card-title" style="margin: 0">巅峰对决命题</span>
        <div class="adm-grow"></div>
        <span class="adm-tag" :class="cfg.status === 'published' ? 'green' : 'gray'">{{ cfg.status === 'published' ? '已发布' : '草稿' }}</span>
        <button class="adm-btn" :class="{ primary: cfg.status !== 'published' }" @click="togglePublish">{{ cfg.status === 'published' ? '下 线' : '发 布' }}</button>
      </div>

      <p class="adm-hint">命题发布后，玩家「巅峰对决」将优先使用管理员命题题库；未发布则使用八章娱乐模式默认题库。发布前请先完善题目。</p>

      <div class="adm-toolbar">
        <label class="adm-label" style="margin: 0">对决下线时间：</label>
        <input class="adm-input" style="width: auto" type="datetime-local" :value="cfg.endAt ? new Date(cfg.endAt).toISOString().slice(0, 16) : ''" @change="setEndAt" />
        <span class="adm-hint" v-if="cfg.endAt">当前至 {{ fmt(cfg.endAt) }}</span>
      </div>

      <div class="adm-toolbar">
        <button class="adm-btn primary" @click="openNew">＋ 添加题目</button>
        <span class="adm-hint">共 {{ cfg.questions.length }} 题</span>
      </div>

      <div v-if="cfg.questions.length">
        <table class="adm-table">
          <thead>
            <tr>
              <th>#</th>
              <th>题型</th>
              <th>题干</th>
              <th>学科</th>
              <th>答案</th>
              <th>分值</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(q, i) in cfg.questions" :key="i">
              <td class="num">{{ i + 1 }}</td>
              <td><span class="adm-tag" :class="q.type === 'fill' ? 'green' : 'gray'">{{ q.type === 'fill' ? '填空' : '选择' }}</span></td>
              <td style="max-width: 420px">{{ q.question }}</td>
              <td>{{ q.subject }}</td>
              <td class="num">{{ q.answer }}</td>
              <td class="num">{{ q.score }}</td>
              <td style="white-space: nowrap">
                <button class="adm-btn sm" @click="openEdit(q, i)">编辑</button>
                <button class="adm-btn sm danger" style="margin-left: 6px" @click="removeQuestion(i)">删除</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="adm-empty">暂无命题题目，点击「添加题目」开始命题</div>
    </div>

    <!-- 成绩记录 -->
    <div class="adm-card">
      <div class="adm-toolbar">
        <span class="adm-card-title" style="margin: 0">作答成绩</span>
        <div class="adm-grow"></div>
        <span class="adm-hint">共 {{ results.length }} 条（同一玩家多次作答全部保留，榜单取其最好一次）</span>
        <button class="adm-btn" @click="loadResults">刷新</button>
      </div>
      <div v-if="results.length">
        <table class="adm-table">
          <thead>
            <tr><th>时间</th><th>玩家</th><th>得分</th><th>答对</th><th>用时</th></tr>
          </thead>
          <tbody>
            <tr v-for="r in results" :key="r.id">
              <td class="num" style="white-space: nowrap">{{ fmt(r.createdAt) }}</td>
              <td style="white-space: nowrap">{{ r.nickname || r.account || r.userId }}</td>
              <td class="num">{{ r.score }}</td>
              <td class="num">{{ r.correct }} / {{ r.total }}</td>
              <td class="num">{{ fmtTime(r.elapsedMs) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="adm-empty">暂无作答成绩</div>
    </div>

    <!-- 题目编辑弹窗 -->
    <div v-if="editing" class="adm-modal-mask" @click.self="editing = null">
      <div class="adm-modal">
        <h3>{{ editing.index >= 0 ? '编辑题目' : '添加题目' }}</h3>
        <div class="adm-field">
          <label class="adm-label">题型</label>
          <div class="adm-toolbar" style="gap: 8px">
            <button class="adm-btn sm" :class="{ primary: form.type === 'choice' }" @click="form.type = 'choice'">选择题</button>
            <button class="adm-btn sm" :class="{ primary: form.type === 'fill' }" @click="form.type = 'fill'">填空题</button>
          </div>
        </div>
        <div class="adm-field">
          <label class="adm-label">题干</label>
          <textarea class="adm-textarea" v-model="form.question"></textarea>
        </div>
        <div class="adm-field">
          <label class="adm-label">学科</label>
          <input class="adm-input" v-model="form.subject" />
        </div>
        <div class="adm-field" v-if="form.type === 'choice'">
          <label class="adm-label">选项（每行一个，格式：key|选项文本）</label>
          <textarea class="adm-textarea" v-model="form.optionsText"></textarea>
        </div>
        <div class="adm-field">
          <label class="adm-label">{{ form.type === 'choice' ? '正确答案 key' : '正确答案（多个等价答案用 | 分隔）' }}</label>
          <input class="adm-input" v-model="form.answer" :placeholder="form.type === 'choice' ? '如 A' : '如 命运'" />
        </div>
        <div class="adm-field">
          <label class="adm-label">分值</label>
          <input class="adm-input" type="number" v-model="form.score" />
        </div>
        <div class="adm-field">
          <label class="adm-label">解析</label>
          <textarea class="adm-textarea" v-model="form.explain"></textarea>
        </div>
        <div class="adm-modal-actions">
          <button class="adm-btn" @click="editing = null">取消</button>
          <button class="adm-btn primary" @click="saveQuestion">保存</button>
        </div>
      </div>
    </div>
  </div>
</template>
