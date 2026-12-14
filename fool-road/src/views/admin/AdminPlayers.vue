<script setup>
import { ref, computed, onMounted } from 'vue'
import { getPlayers, getPlayerSave } from '../../data/admin'
import { chapters } from '../../data/chapters'
import { achievementList } from '../../data/achievements'
import { SUBJECTS } from '../../data/radar'

const players = ref([])
const loading = ref(false)
const detail = ref(null)      // 当前查看的玩家 { user, save }
const detailLoading = ref(false)

const chapterMeta = computed(() => {
  const m = {}
  for (const c of chapters) m[c.id] = c
  return m
})
const chapterTitle = (id) => chapterMeta.value[id] ? `${chapterMeta.value[id].no} ${chapterMeta.value[id].title}` : id

const achMap = computed(() => {
  const m = {}
  for (const a of achievementList) m[a.id] = a
  return m
})
const achName = (id) => (achMap.value[id] ? achMap.value[id].name : id)

const subjectName = (key) => {
  const s = SUBJECTS.find((x) => x.key === key)
  return s ? s.name : key
}

const modeText = (m) => (m === 'fun' ? '娱乐' : '学习')
const diffText = (d) => (d === 'hardcore' ? '硬核' : '休闲')
const endingText = (e) => ({ A: 'A · 继承', B: 'B · 守望', C: 'C · 隐线' }[e] || (e || '—'))

const fmtTime = (t) => {
  if (!t) return '—'
  const d = new Date(t)
  if (isNaN(d.getTime())) return '—'
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

async function load() {
  loading.value = true
  try {
    players.value = await getPlayers()
  } catch (e) {
    players.value = []
  } finally {
    loading.value = false
  }
}
onMounted(load)

async function openDetail(p) {
  detail.value = { user: p, save: null }
  detailLoading.value = true
  try {
    const r = await getPlayerSave(p.id)
    detail.value = r
  } catch (e) {
    detail.value = { user: p, save: null, error: e.message || '加载失败' }
  } finally {
    detailLoading.value = false
  }
}
function closeDetail() { detail.value = null }
</script>

<template>
  <div>
    <div class="adm-card">
      <h3 class="adm-card-title">玩家档案 <span class="sub">全部玩家的游戏进度、通关与游玩详情</span></h3>
      <div class="adm-toolbar">
        <span class="adm-sub">共 {{ players.length }} 名玩家</span>
        <button class="adm-btn sm" @click="load">刷新</button>
      </div>

      <div v-if="loading" class="adm-empty">加载中…</div>
      <div v-else-if="players.length">
        <table class="adm-table">
          <thead>
            <tr>
              <th>账号</th>
              <th>昵称</th>
              <th>职业 · 序列</th>
              <th>模式 / 难度</th>
              <th>积分（首答/总）</th>
              <th>金币</th>
              <th>章节（通关/接触）</th>
              <th>结局</th>
              <th>当前进度</th>
              <th>最后同步</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in players" :key="p.id">
              <td>{{ p.account }}</td>
              <td>{{ p.nickname || p.account }} <span v-if="!p.nickname" class="adm-sub">未取名</span></td>
              <td>{{ p.profession || '未选' }} · 序列{{ p.sequence }}</td>
              <td>{{ modeText(p.mode) }} / {{ diffText(p.difficulty) }}</td>
              <td class="num">{{ p.firstScore }} / {{ p.score }}</td>
              <td class="num">{{ p.coins || 0 }}</td>
              <td class="num">{{ p.chaptersCleared }} / {{ p.chaptersTouched }}</td>
              <td>{{ endingText(p.ending) }}</td>
              <td class="adm-sub">{{ p.saveProgress || '—' }}</td>
              <td class="adm-sub">{{ fmtTime(p.saveUpdatedAt) }}</td>
              <td><button class="adm-btn sm" @click="openDetail(p)">详情</button></td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="adm-empty">暂无玩家</div>
    </div>

    <!-- 详情弹窗 -->
    <div v-if="detail" class="adm-modal-mask" @click.self="closeDetail">
      <div class="adm-modal wide">
        <div class="detail-head">
          <h3>玩家详情 · {{ detail.user.nickname || detail.user.account }}</h3>
          <button class="adm-btn sm" @click="closeDetail">关闭</button>
        </div>

        <div v-if="detailLoading" class="adm-empty">加载存档…</div>
        <div v-else-if="detail.error" class="adm-hint">{{ detail.error }}</div>
        <div v-else-if="detail.save && detail.save.summary" class="detail-body">
          <h4>基本信息</h4>
            <table class="adm-table mini">
              <tbody>
                <tr><td>账号</td><td>{{ detail.user.account }}</td><td>昵称</td><td>{{ detail.user.nickname || '—' }}</td></tr>
                <tr><td>现代身份</td><td>{{ detail.user.modernIdentity || '—' }}</td><td>塔罗身份</td><td>{{ detail.user.tarotIdentity || '—' }}</td></tr>
                <tr><td>职业</td><td>{{ detail.user.profession || '—' }}</td><td>序列</td><td>{{ detail.save.summary.sequence }}</td></tr>
                <tr><td>模式 / 难度</td><td>{{ modeText(detail.user.mode) }} / {{ diffText(detail.user.difficulty) }}</td><td>结局</td><td>{{ endingText(detail.save.summary.ending) }}</td></tr>
                <tr><td>当前进度节点</td><td>{{ detail.save.summary.progress || '—' }}</td><td>最后同步</td><td>{{ fmtTime(detail.save.updatedAt) }}</td></tr>
                <tr><td>灵性</td><td>{{ detail.save.summary.spirituality }}/{{ detail.save.summary.spiritualityMax }}</td><td>失控值</td><td>{{ detail.save.summary.lossOfControl }}</td></tr>
                <tr><td>最高连击</td><td>{{ detail.save.summary.bestCombo }}</td><td>金币</td><td>{{ detail.save.summary.coins }}</td></tr>
                <tr><td>总积分（首答/总）</td><td>{{ detail.user.firstScore }} / {{ detail.user.score }}</td><td>零失误</td><td>{{ detail.save.summary.quizErrors === 0 && detail.save.summary.clearedCount > 0 ? '有零失误通关记录' : '—' }}</td></tr>
              </tbody>
            </table>

            <h4>章节进度（{{ detail.save.summary.clearedCount }}/8 通关）</h4>
            <table class="adm-table mini">
              <thead>
                <tr><th>章节</th><th>场景/行</th><th>剧情读完</th><th>通关</th><th>正确</th><th>错误</th><th>掌握度</th></tr>
              </thead>
              <tbody>
                <tr v-for="c in detail.save.summary.chapters" :key="c.id">
                  <td>{{ chapterTitle(c.id) }}</td>
                  <td class="num">{{ c.scene }} / {{ c.line }}</td>
                  <td>{{ c.storyCleared ? '✓' : '—' }}</td>
                  <td>{{ c.cleared ? '✓' : '—' }}</td>
                  <td class="num">{{ c.correct }}</td>
                  <td class="num">{{ c.wrong }}</td>
                  <td class="num">{{ c.mastery == null ? '—' : Math.round(c.mastery * 100) + '%' }}</td>
                </tr>
              </tbody>
            </table>

            <h4>学科熟练度（累计答对数）</h4>
            <div class="chip-row">
              <span v-for="s in SUBJECTS" :key="s.key" class="chip">
                {{ s.name }} <b>{{ detail.save.summary.subjectCorrect[s.key] || 0 }}</b>
              </span>
            </div>

            <h4>背包（{{ detail.save.summary.inventory.length }} 种）</h4>
            <div v-if="detail.save.summary.inventory.length">
              <table class="adm-table mini">
                <thead><tr><th>物品</th><th>数量</th><th>类型</th><th>稀有度</th><th>职业</th><th>序列</th></tr></thead>
                <tbody>
                  <tr v-for="it in detail.save.summary.inventory" :key="it.name">
                    <td>{{ it.name }}</td>
                    <td class="num">{{ it.qty }}</td>
                    <td>{{ it.type || '—' }}</td>
                    <td>{{ it.rarity || '—' }}</td>
                    <td>{{ it.career || '—' }}</td>
                    <td class="num">{{ it.seq === '' ? '—' : it.seq }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div v-else class="adm-sub">空</div>

            <h4>成就（{{ detail.save.summary.achievements.length }}）</h4>
            <div class="chip-row">
              <span v-if="detail.save.summary.achievements.length" v-for="id in detail.save.summary.achievements" :key="id" class="chip">{{ achName(id) }}</span>
              <span v-else class="adm-sub">未解锁</span>
            </div>

            <h4>错题本（{{ detail.save.summary.wrongBook.length }}）</h4>
            <div v-if="detail.save.summary.wrongBook.length">
              <table class="adm-table mini">
                <thead><tr><th>章节</th><th>题目</th><th>正确</th><th>作答</th><th>错误次数</th></tr></thead>
                <tbody>
                  <tr v-for="w in detail.save.summary.wrongBook" :key="w.key">
                    <td>{{ chapterTitle(w.chapterId) }}</td>
                    <td class="wb-q">{{ w.question }}</td>
                    <td>{{ w.answer }}</td>
                    <td>{{ w.myAnswer }}</td>
                    <td class="num">{{ w.wrongCount }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div v-else class="adm-sub">暂无错题</div>
          </div>
        <div v-else class="adm-empty">该玩家暂无云端存档（可能从未登录同步）</div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.adm-modal.wide { width: 960px; max-width: 94vw; }
.adm-table.mini { font-size: 12px; }
.adm-table.mini td { padding: 6px 9px; }
.detail-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
.detail-head h3 { margin: 0; color: var(--adm-cyan-bright); letter-spacing: 1px; }
.detail-body { max-height: 66vh; overflow-y: auto; padding-right: 4px; }
.detail-body h4 {
  margin: 18px 0 8px; font-size: 13px; letter-spacing: 2px;
  color: var(--adm-cyan); border-left: 3px solid var(--adm-cyan); padding-left: 8px;
}
.chip-row { display: flex; flex-wrap: wrap; gap: 8px; }
.chip {
  padding: 4px 10px; border-radius: 6px; font-size: 12px; color: var(--adm-text);
  background: var(--adm-cyan-dim); border: 1px solid rgba(79, 209, 197, 0.3);
}
.chip b { color: var(--adm-cyan-bright); }
.wb-q { max-width: 320px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
