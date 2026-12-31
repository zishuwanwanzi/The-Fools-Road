<script setup>
import { ref, computed, onMounted } from 'vue'
import { QUIZ_SOURCES, chapterMeta, allChapterIds, getQuestionStats, composePaper, getAiClusters } from '../../data/admin'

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

// 题目分值 → 组卷难度标度（简单 0.2 / 中档 0.5 / 难题及以上 0.85）
function paperDifficultyOf(score) {
  const s = Number(score) || 0
  if (s <= 10) return 0.2
  if (s <= 20) return 0.5
  return 0.85
}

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
          score: Number(quiz.score) || 0,
          paperDifficulty: paperDifficultyOf(quiz.score),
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

// ===== AI 智能组卷（遗传算法） =====
const paperTargetScore = ref(100)
const paperTargetDifficulty = ref(0.5)
const paperLoading = ref(false)
const paperMsg = ref('')
const paperResult = ref(null)
const paperSelected = ref([])

function paperPool() {
  return rows.value.filter((r) => r.question && r.score > 0)
}

async function runCompose() {
  if (paperLoading.value) return
  const pool = paperPool()
  if (pool.length < 2) { paperMsg.value = '题目池不足，无法组卷'; return }
  paperLoading.value = true
  paperMsg.value = ''
  paperResult.value = null
  paperSelected.value = []
  try {
    const res = await composePaper({
      scores: pool.map((r) => r.score),
      difficulties: pool.map((r) => r.paperDifficulty),
      targetScore: Number(paperTargetScore.value) || 100,
      targetDifficulty: Number(paperTargetDifficulty.value) || 0.5
    })
    paperResult.value = res
    paperSelected.value = (res.selected || []).map((i) => pool[i]).filter(Boolean)
    paperMsg.value = paperSelected.value.length
      ? `选出 ${paperSelected.value.length} 题 · 总分 ${res.totalScore} · 加权难度 ${res.weightedDifficulty}`
      : '未能组出符合目标的题集，请调整目标后重试'
  } catch (e) {
    paperMsg.value = (e && e.message) || 'AI 模型服务不可用'
  } finally {
    paperLoading.value = false
  }
}

// ===== AI 玩家分群（KMeans + PCA） =====
const clusterK = ref(3)
const clusterLoading = ref(false)
const clusterMsg = ref('')
const clusterData = ref(null)

async function runClusters() {
  if (clusterLoading.value) return
  clusterLoading.value = true
  clusterMsg.value = ''
  try {
    clusterData.value = await getAiClusters(Number(clusterK.value) || 3)
  } catch (e) {
    clusterMsg.value = (e && e.message) || 'AI 模型服务不可用'
  } finally {
    clusterLoading.value = false
  }
}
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

    <!-- AI 智能组卷（遗传算法） -->
    <div class="adm-card">
      <h3 class="adm-card-title">AI 智能组卷 · 遗传算法</h3>
      <p class="adm-hint" style="margin-bottom: 12px">
        从当前题目池中按目标总分与目标难度自动选出一套题（分值口径：简单 10 / 中档 20 / 难题及以上 50+）。
        优化由 Python 模型服务（遗传算法）完成。
      </p>
      <div class="adm-toolbar" style="margin-bottom: 10px">
        <label class="adm-label" style="margin: 0">目标总分</label>
        <input class="adm-input" style="width: 110px" type="number" v-model="paperTargetScore" />
        <label class="adm-label" style="margin: 0">目标难度(0~1)</label>
        <input class="adm-input" style="width: 110px" type="number" step="0.1" min="0" max="1" v-model="paperTargetDifficulty" />
        <button class="adm-btn primary" :disabled="paperLoading" @click="runCompose">{{ paperLoading ? '组卷中…' : '智能组卷' }}</button>
        <span v-if="paperMsg" class="adm-hint" style="margin: 0">{{ paperMsg }}</span>
      </div>
      <div v-if="paperSelected.length">
        <table class="adm-table">
          <thead><tr><th>章节</th><th>题号</th><th>模式</th><th>题干</th><th>学科</th><th>分值</th></tr></thead>
          <tbody>
            <tr v-for="(r, i) in paperSelected" :key="i">
              <td style="white-space: nowrap">{{ r.chapterTitle }}</td>
              <td class="num">{{ r.quizKey }}</td>
              <td><span class="adm-tag" :class="r.mode === 'learn' ? 'cyan' : 'gold'">{{ r.mode === 'learn' ? '学习' : '娱乐' }}</span></td>
              <td style="max-width: 420px">{{ r.question }}</td>
              <td>{{ r.subject }}</td>
              <td class="num">{{ r.score }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else-if="!paperMsg" class="adm-empty">设置目标后点击「智能组卷」生成题集</div>
    </div>

    <!-- AI 玩家分群（KMeans + PCA） -->
    <div class="adm-card">
      <h3 class="adm-card-title">AI 玩家分群 · KMeans + PCA</h3>
      <p class="adm-hint" style="margin-bottom: 12px">
        以积分、首答分、序列、掌握度事件数为特征，标准化后做 KMeans 聚类，并用 PCA 降到二维查看玩家分布。
      </p>
      <div class="adm-toolbar" style="margin-bottom: 10px">
        <label class="adm-label" style="margin: 0">分群数</label>
        <select class="adm-select" style="width: auto" v-model="clusterK">
          <option :value="2">2 群</option>
          <option :value="3">3 群</option>
          <option :value="4">4 群</option>
          <option :value="5">5 群</option>
        </select>
        <button class="adm-btn primary" :disabled="clusterLoading" @click="runClusters">{{ clusterLoading ? '分析中…' : 'AI 分群分析' }}</button>
        <span v-if="clusterMsg" class="adm-hint" style="margin: 0">{{ clusterMsg }}</span>
      </div>
      <div v-if="clusterData && clusterData.clusters.length">
        <p class="adm-hint" style="margin-bottom: 8px">
          共 {{ clusterData.k }} 个分群 ·
          PCA 方差解释率 {{ (clusterData.pca.explainedVarianceRatio || []).map((x) => Math.round(Number(x) * 100) + '%').join(' / ') }}
        </p>
        <table class="adm-table">
          <thead><tr><th>分群</th><th>人数</th><th>平均积分</th><th>成员（账号 · 积分 · 序列）</th></tr></thead>
          <tbody>
            <tr v-for="c in clusterData.clusters" :key="c.id">
              <td><span class="adm-tag cyan">群 {{ c.id + 1 }}</span></td>
              <td class="num">{{ c.size }}</td>
              <td class="num">{{ c.avgScore }}</td>
              <td>
                <span v-for="m in c.members" :key="m.userId" style="margin-right: 10px; white-space: nowrap">
                  {{ m.account || ('#' + m.userId) }}（{{ m.score }} · 序列{{ m.sequence }}）
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else-if="!clusterMsg" class="adm-empty">点击「AI 分群分析」查看玩家分层</div>
    </div>
  </div>
</template>
