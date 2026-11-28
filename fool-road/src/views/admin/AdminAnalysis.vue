<script setup>
import { ref, computed, onMounted } from 'vue'
import { QUIZ_SOURCES, chapterMeta, allChapterIds, getQuestionStats } from '../../data/admin'

const filter = ref('all')
const serverStats = ref({}) // key `${chapterId}:${quizKey}:${mode}` -> { attempts, correct }

onMounted(async () => {
  try {
    const list = await getQuestionStats()
    const m = {}
    for (const s of list) m[`${s.chapterId}:${s.quizKey}:${s.mode}`] = s
    serverStats.value = m
  } catch (e) { /* 后端不可用时保持空表 */ }
})

const chapters = computed(() => allChapterIds().map((id) => ({ id, meta: chapterMeta(id) })))

const rows = computed(() => {
  const out = []
  for (const cid of allChapterIds()) {
    const meta = chapterMeta(cid)
    const source = QUIZ_SOURCES[cid]
    for (const qk in source) {
      const q = source[qk]
      for (const mode of ['learn', 'fun']) {
        const quiz = q[mode]
        if (!quiz) continue
        const st = serverStats.value[`${cid}:${qk}:${mode}`]
        const attempts = st ? st.attempts : 0
        const correct = st ? st.correct : 0
        out.push({
          chapterId: cid,
          chapterTitle: meta ? `${meta.no} ${meta.title}` : cid,
          quizKey: qk,
          mode,
          question: quiz.question || '',
          subject: quiz.subject || '',
          attempts,
          correct,
          rate: attempts ? Math.round((correct / attempts) * 100) : null
        })
      }
    }
  }
  return out
})

const filtered = computed(() => {
  if (filter.value === 'all') return rows.value
  return rows.value.filter((r) => r.chapterId === filter.value)
})

function rateClass(r) {
  if (r === null) return 'gray'
  if (r >= 80) return 'green'
  if (r >= 50) return 'gold'
  return 'red'
}
function rateText(r) { return r === null ? '未作答' : `${r}%` }
</script>

<template>
  <div>
    <div class="adm-card">
      <div class="adm-toolbar">
        <span class="adm-card-title" style="margin: 0">每题正确率</span>
        <div class="adm-grow"></div>
        <select class="adm-select" style="width: auto" v-model="filter">
          <option value="all">全部章节</option>
          <option v-for="c in chapters" :key="c.id" :value="c.id">{{ c.meta.no }} {{ c.meta.title }}</option>
        </select>
      </div>

      <div v-if="filtered.length">
        <table class="adm-table">
          <thead>
            <tr>
              <th>章节</th>
              <th>题号</th>
              <th>模式</th>
              <th>题干</th>
              <th>学科</th>
              <th>答题次数</th>
              <th>正确次数</th>
              <th>正确率</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(r, i) in filtered" :key="i">
              <td style="white-space: nowrap">{{ r.chapterTitle }}</td>
              <td class="num">{{ r.quizKey }}</td>
              <td><span class="adm-tag" :class="r.mode === 'learn' ? 'cyan' : 'gold'">{{ r.mode === 'learn' ? '学习' : '娱乐' }}</span></td>
              <td style="max-width: 420px">{{ r.question }}</td>
              <td>{{ r.subject }}</td>
              <td class="num">{{ r.attempts }}</td>
              <td class="num">{{ r.correct }}</td>
              <td class="num"><span class="adm-tag" :class="rateClass(r.rate)">{{ rateText(r.rate) }}</span></td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="adm-empty">暂无题目数据</div>
    </div>
  </div>
</template>
