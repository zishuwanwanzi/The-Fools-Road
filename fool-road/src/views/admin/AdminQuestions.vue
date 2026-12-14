<script setup>
import { ref, computed } from 'vue'
import {
  QUIZ_SOURCES, chapterMeta, allChapterIds, getOverrides, setQuestionOverride, removeQuestionOverride
} from '../../data/admin'

const overrides = ref(getOverrides())
const filter = ref('all')

const chapters = computed(() => allChapterIds().map((id) => ({ id, meta: chapterMeta(id) })))

const list = computed(() => {
  const out = []
  for (const cid of allChapterIds()) {
    const meta = chapterMeta(cid)
    const source = QUIZ_SOURCES[cid]
    for (const qk in source) {
      const q = source[qk]
      for (const mode of ['learn', 'fun']) {
        const quiz = q[mode]
        if (!quiz) continue
        const ov = overrides.value[cid] && overrides.value[cid][qk] && overrides.value[cid][qk][mode]
        out.push({
          chapterId: cid,
          chapterTitle: meta ? `${meta.no} ${meta.title}` : cid,
          quizKey: qk, mode, type: quiz.type,
          quiz: ov || quiz, overridden: !!ov
        })
      }
    }
  }
  return out
})

const filtered = computed(() => filter.value === 'all' ? list.value : list.value.filter((r) => r.chapterId === filter.value))

// 编辑
const editing = ref(null)
const form = ref({ question: '', subject: '', answer: '', explain: '', score: 0, optionsText: '' })

function openEdit(row) {
  editing.value = row
  form.value = {
    question: row.quiz.question || '',
    subject: row.quiz.subject || '',
    answer: row.type === 'multi' ? '' : String(row.quiz.answer ?? ''),
    explain: row.quiz.explain || '',
    score: row.quiz.score || 0,
    optionsText: (row.quiz.options || []).map((o) => `${o.key}|${o.text}`).join('\n')
  }
}

async function saveEdit() {
  if (!editing.value) return
  const base = editing.value.quiz
  const updated = { ...base, question: form.value.question, subject: form.value.subject, explain: form.value.explain }
  if (editing.value.type !== 'multi') {
    updated.answer = form.value.answer
    updated.score = Number(form.value.score) || 0
    if (editing.value.type === 'choice' && form.value.optionsText.trim()) {
      updated.options = form.value.optionsText.split('\n').map((ln) => {
        const idx = ln.indexOf('|')
        const key = idx >= 0 ? ln.slice(0, idx).trim() : ln.trim()
        const text = idx >= 0 ? ln.slice(idx + 1).trim() : ''
        return { key, text }
      }).filter((o) => o.key)
    }
  }
  await setQuestionOverride(editing.value.chapterId, editing.value.quizKey, editing.value.mode, updated)
  overrides.value = getOverrides()
  editing.value = null
}

async function restore(row) {
  await removeQuestionOverride(row.chapterId, row.quizKey, row.mode)
  overrides.value = getOverrides()
}
</script>

<template>
  <div>
    <div class="adm-card">
      <div class="adm-toolbar">
        <span class="adm-card-title" style="margin: 0">题库管理</span>
        <div class="adm-grow"></div>
        <select class="adm-select" style="width: auto" v-model="filter">
          <option value="all">全部章节</option>
          <option v-for="c in chapters" :key="c.id" :value="c.id">{{ c.meta.no }} {{ c.meta.title }}</option>
        </select>
      </div>
      <p class="adm-hint" style="margin-bottom: 12px">编辑题目后存入本地覆盖层，玩家端即时生效；「恢复默认」撤销覆盖。</p>

      <div v-if="filtered.length">
        <table class="adm-table">
          <thead>
            <tr>
              <th>章节</th>
              <th>题号</th>
              <th>模式</th>
              <th>类型</th>
              <th>题干</th>
              <th>状态</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(r, i) in filtered" :key="i">
              <td style="white-space: nowrap">{{ r.chapterTitle }}</td>
              <td class="num">{{ r.quizKey }}</td>
              <td><span class="adm-tag" :class="r.mode === 'learn' ? 'cyan' : 'gold'">{{ r.mode === 'learn' ? '学习' : '娱乐' }}</span></td>
              <td class="num">{{ r.type }}</td>
              <td style="max-width: 420px">{{ r.quiz.question }}</td>
              <td><span v-if="r.overridden" class="adm-tag gold">已覆盖</span><span v-else class="adm-tag gray">默认</span></td>
              <td style="white-space: nowrap">
                <button class="adm-btn sm" @click="openEdit(r)">编辑</button>
                <button v-if="r.overridden" class="adm-btn sm" style="margin-left: 6px" @click="restore(r)">恢复默认</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="adm-empty">暂无题目</div>
    </div>

    <!-- 编辑弹窗 -->
    <div v-if="editing" class="adm-modal-mask" @click.self="editing = null">
      <div class="adm-modal">
        <h3>编辑题目 · {{ editing.chapterTitle }} / {{ editing.quizKey }} / {{ editing.mode === 'learn' ? '学习' : '娱乐' }}</h3>
        <div class="adm-field">
          <label class="adm-label">题干</label>
          <textarea class="adm-textarea" v-model="form.question"></textarea>
        </div>
        <div class="adm-field">
          <label class="adm-label">学科</label>
          <input class="adm-input" v-model="form.subject" />
        </div>

        <template v-if="editing.type !== 'multi'">
          <div class="adm-field">
            <label class="adm-label">答案</label>
            <input class="adm-input" v-model="form.answer" :placeholder="editing.type === 'choice' ? '选项 key，如 A' : '标准答案文本'" />
          </div>
          <div class="adm-field">
            <label class="adm-label">分值</label>
            <input class="adm-input" type="number" v-model="form.score" />
          </div>
          <div class="adm-field" v-if="editing.type === 'choice'">
            <label class="adm-label">选项（每行一个，格式：key|选项文本）</label>
            <textarea class="adm-textarea" v-model="form.optionsText" placeholder="A|选项内容&#10;B|选项内容"></textarea>
          </div>
        </template>
        <div v-else class="adm-hint">多步骤题仅支持编辑题干与学科。</div>

        <div class="adm-field">
          <label class="adm-label">解析</label>
          <textarea class="adm-textarea" v-model="form.explain"></textarea>
        </div>

        <div class="adm-modal-actions">
          <button class="adm-btn" @click="editing = null">取消</button>
          <button class="adm-btn primary" @click="saveEdit">保存</button>
        </div>
      </div>
    </div>
  </div>
</template>
