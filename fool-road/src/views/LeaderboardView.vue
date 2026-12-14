<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { fetchLeaderboard, fetchMyRank, careerNames } from '../data/leaderboard'
import { api, getCurrentUser } from '../api'

const router = useRouter()
const currentUser = getCurrentUser()

const tab = ref('overall') // overall / career / duel
const career = ref(careerNames[0])

const type = computed(() => (tab.value === 'career' ? 'career' : tab.value))
const list = ref([])
const myRank = ref(null)
const myEntry = ref(null)
const loading = ref(false)

// 赛季切换：null 表示当前实时榜，有值表示查看某历史赛季的结算快照
const seasons = ref([]) // 赛季列表，当前赛季放最前并标记 isCurrent
const currentSeasonId = ref(null)

// 是否为历史赛季快照榜（对决榜不参与赛季，始终走实时榜）
const isSeasonSnapshot = computed(() => tab.value !== 'duel' && currentSeasonId.value != null)

// 顶部展示的当前选中赛季名
const seasonLabel = computed(() => {
  if (isSeasonSnapshot.value) {
    const s = seasons.value.find((x) => x.id === currentSeasonId.value)
    return s ? s.name : ''
  }
  const cur = seasons.value.find((x) => x.isCurrent)
  return cur ? cur.name : '当前赛季'
})

// 下拉里的历史赛季（排除当前赛季，当前赛季由「当前赛季」选项承载）
const historicalSeasons = computed(() => seasons.value.filter((s) => !s.isCurrent))

// 拉取赛季列表：当前赛季放最前并标注 isCurrent；后端未启动/未登录则静默降级为实时榜
onMounted(async () => {
  try {
    const [{ season: current }, { list: all }] = await Promise.all([
      api.season.current(),
      api.season.list()
    ])
    const curId = current ? current.id : null
    seasons.value = (all || [])
      .map((s) => ({ id: s.id, name: s.name, isCurrent: s.id === curId }))
      .sort((a, b) => (b.isCurrent ? 1 : 0) - (a.isCurrent ? 1 : 0))
  } catch (e) {
    // 后端未启动 / 未登录：保持 seasons 为空，榜单继续走实时接口
    seasons.value = []
  }
})

// 历史赛季快照行 → 榜单行（快照无塔罗身份/头像，用占位符展示）
function decorateSeason(p, i) {
  return {
    id: p.id,
    nickname: p.nickname,
    avatar: '',
    career: p.profession || '—',
    sequence: p.sequence,
    score: Number(p.score) || 0,
    firstScore: Number(p.firstScore) || 0,
    rank: p.rank || i + 1
  }
}

async function load() {
  loading.value = true
  try {
    if (isSeasonSnapshot.value) {
      // 历史赛季：读结算快照，快照无「我的排名」接口
      const data = await api.season.leaderboard(
        currentSeasonId.value,
        tab.value === 'career' ? 'career' : 'overall',
        career.value
      )
      list.value = (data.list || []).map(decorateSeason)
      myRank.value = null
      myEntry.value = null
    } else {
      list.value = await fetchLeaderboard(type.value, career.value)
      const mine = await fetchMyRank(type.value, career.value)
      myRank.value = mine.rank
      myEntry.value = mine.entry
      // 新玩家（尚未通关、首答分低、可能排在前 100 之外）也固定显示在榜单末尾，
      // 保证刚开始玩的玩家同样能在排行榜上看到自己。
      if (mine.entry && !list.value.some((p) => p.id === mine.entry.id)) {
        list.value = [...list.value, { ...mine.entry, rank: mine.rank }]
      }
    }
  } catch (e) {
    // 历史赛季切换失败也静默回退为实时榜的空态，不报错
    list.value = []
    myRank.value = null
    myEntry.value = null
  } finally {
    loading.value = false
  }
}

watch([tab, career, currentSeasonId], load, { immediate: true })

const rankMark = ['Ⅰ', 'Ⅱ', 'Ⅲ']

// 由序列推导通关进度：序列 9 未晋升（未通关），序列 1 已全通
function progressText(seq) {
  if (seq == null) return ''
  if (seq >= 9) return '未通关'
  if (seq <= 1) return '已全通'
  return `第 ${9 - seq} 章`
}

const profile = ref(null)
function openProfile(p) { profile.value = p }

function fmtDuelTime(ms) {
  const total = Math.floor((Number(ms) || 0) / 1000)
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}
</script>

<template>
  <div class="page lb">
    <div class="fog-bg"></div>

    <header class="lb-head">
      <button class="back" @click="router.push('/sourceburg')">‹ 返回源堡</button>
      <h1 class="lb-title"><i>◉</i> 灰雾榜单 <i>◉</i></h1>
      <span class="lb-sub">第五纪 · 1350年 · 按首次作答总分排行</span>
    </header>

    <div class="lb-season">
      <span class="lb-season-label">赛季</span>
      <span class="lb-season-name">{{ seasonLabel }}</span>
      <select v-model="currentSeasonId" class="lb-season-select">
        <option :value="null">当前赛季</option>
        <option v-for="s in historicalSeasons" :key="s.id" :value="s.id">{{ s.name }}</option>
      </select>
    </div>

    <div class="lb-tabs">
      <button class="lb-tab" :class="{ active: tab === 'overall' }" @click="tab = 'overall'">积分总榜</button>
      <button class="lb-tab" :class="{ active: tab === 'career' }" @click="tab = 'career'">职业分榜</button>
      <button class="lb-tab" :class="{ active: tab === 'duel' }" @click="tab = 'duel'">巅峰对决</button>
    </div>

    <div v-if="tab === 'career'" class="lb-career">
      <span class="lb-career-label">途径选择</span>
      <div class="lb-career-pills">
        <button
          v-for="c in careerNames" :key="c"
          class="lb-pill" :class="{ active: career === c }"
          @click="career = c"
        >{{ c }}</button>
      </div>
    </div>

    <div class="lb-list">
      <button
        v-for="p in list" :key="p.id"
        class="lb-row" :class="[`rank-${p.rank}`, { me: currentUser && p.id === currentUser.id }]"
        @click="openProfile(p)"
      >
        <span class="lb-rank" :class="{ top: p.rank <= 3 }">{{ p.rank <= 3 ? rankMark[p.rank - 1] : p.rank }}</span>
        <span class="lb-avatar">
          <img v-if="p.avatar" :src="p.avatar" alt="" />
          <i v-else>◈</i>
        </span>
        <span class="lb-name">{{ p.nickname }}<em v-if="currentUser && p.id === currentUser.id"> · 你</em></span>
        <template v-if="tab === 'duel'">
          <span class="lb-career-name">{{ p.career }}</span>
          <span class="lb-progress">答对 {{ p.correct }} / {{ p.total }}</span>
          <span class="lb-score">{{ p.score }} <em>分</em><i class="lb-total">用时 {{ fmtDuelTime(p.elapsedMs) }}</i></span>
        </template>
        <template v-else>
          <span class="lb-career-name">{{ p.career }} · 序列{{ p.sequence }}</span>
          <span class="lb-progress" :class="{ fresh: p.sequence >= 9, done: p.sequence <= 1 }">{{ progressText(p.sequence) }}</span>
          <span class="lb-score">{{ p.firstScore }} <em>分</em><i class="lb-total">总 {{ p.score }}</i></span>
        </template>
      </button>
      <div v-if="!list.length" class="lb-empty">{{ tab === 'duel' ? '本期对决暂无成绩 · 前往源堡参加' : '此途径暂无上榜者 · 灰雾依旧平静' }}</div>
    </div>

    <footer v-if="!isSeasonSnapshot" class="lb-mine">
      <template v-if="myEntry">
        <span class="mine-mark">{{ myRank && myRank <= 3 ? rankMark[myRank - 1] : myRank }}</span>
        <span class="mine-name">我的排名 · {{ myEntry.nickname }}</span>
        <span v-if="tab === 'duel'" class="mine-meta">{{ myEntry.career }} · 答对 {{ myEntry.correct }}/{{ myEntry.total }} · 用时 {{ fmtDuelTime(myEntry.elapsedMs) }}</span>
        <span v-else class="mine-meta">{{ myEntry.career }} · 序列{{ myEntry.sequence }} · {{ progressText(myEntry.sequence) }}</span>
        <span class="mine-score">{{ myEntry.firstScore }} 分</span>
      </template>
      <template v-else>
        <span class="mine-name">暂无我的排名</span>
        <span class="mine-meta">（{{ tab === 'career' ? career : '当前榜单' }}）继续努力</span>
      </template>
    </footer>

    <!-- 公开档案弹窗 -->
    <transition name="fade">
      <div class="pf-mask" v-if="profile" @click.self="profile = null">
        <div class="pf-panel">
          <button class="pf-close" @click="profile = null">✕</button>
          <div class="pf-avatar">
            <img v-if="profile.avatar" :src="profile.avatar" alt="" />
            <i v-else>◈</i>
          </div>
          <h3 class="pf-name">{{ profile.nickname }}</h3>
          <div class="pf-rank">第 {{ profile.rank }} 名 · 首答 {{ profile.firstScore }} 分 · 总 {{ profile.score }} 分</div>
          <dl class="pf-grid">
            <div><dt>途径 / 序列</dt><dd>{{ profile.career }} · 序列{{ profile.sequence }}</dd></div>
            <div><dt>称号</dt><dd>灰雾行者</dd></div>
            <div><dt>加入塔罗会</dt><dd>第五纪 · 1350年</dd></div>
            <div><dt>状态</dt><dd>正在灰雾之上</dd></div>
          </dl>
          <p class="pf-note">完整档案与成就将在联网版中开放。</p>
        </div>
      </div>
    </transition>
  </div>
</template>

<style scoped>
.lb { display: flex; flex-direction: column; overflow: hidden; }
.lb-head {
  position: relative; z-index: 2; display: flex; flex-direction: column; align-items: center; gap: 2px;
  padding: 14px 16px 12px; border-bottom: 1px solid rgba(201,164,92,0.2);
  background: rgba(20,20,26,0.5);
}
.back {
  position: absolute; left: 14px; top: 50%; transform: translateY(-50%);
  font-size: 13px; color: var(--muted-light); letter-spacing: 1px;
  transition: color .18s ease, transform .18s ease;
}
.back:hover { color: var(--gold-bright); transform: translateY(-50%) translateX(-2px); }
.lb-title { font-size: 20px; color: var(--gold-bright); letter-spacing: 5px; }
.lb-title i { font-style: normal; color: var(--gold); font-size: 15px; }
.lb-sub { font-size: 11px; color: var(--muted); letter-spacing: 1px; }

.lb-season {
  position: relative; z-index: 2; display: flex; align-items: center; justify-content: center; gap: 10px;
  padding: 10px 16px 0; flex-wrap: wrap;
}
.lb-season-label { font-size: 12px; color: var(--muted); letter-spacing: 2px; }
.lb-season-name { font-size: 13px; color: var(--gold-bright); letter-spacing: 1px; }
.lb-season-select {
  padding: 5px 10px; font-size: 13px; letter-spacing: 1px; color: var(--paper);
  background: #232027; border: 1px solid rgba(201,164,92,.4); border-radius: 8px;
  cursor: pointer; transition: border-color .18s ease, box-shadow .18s ease;
}
.lb-season-select:hover, .lb-season-select:focus { border-color: var(--gold); box-shadow: 0 0 12px rgba(201,164,92,.2); outline: none; }
.lb-season-select option { background: #232027; color: var(--paper); }

.lb-tabs {
  position: relative; z-index: 2; display: flex; gap: 6px; padding: 10px 16px 0;
  justify-content: center;
}
.lb-tab {
  padding: 8px 20px; font-size: 14px; letter-spacing: 2px; color: var(--muted-light);
  border: 1px solid rgba(138,138,146,0.3); border-radius: 8px;
  transition: color .18s ease, border-color .18s ease, background .18s ease, box-shadow .18s ease;
}
.lb-tab:hover { color: var(--gold-bright); border-color: rgba(201,164,92,.5); }
.lb-tab.active {
  color: var(--gold-bright); border-color: var(--gold);
  background: rgba(201,164,92,0.12); box-shadow: 0 0 16px rgba(201,164,92,.2);
}

.lb-career { position: relative; z-index: 2; display: flex; align-items: center; gap: 12px; padding: 10px 16px 0; justify-content: center; flex-wrap: wrap; }
.lb-career-label { font-size: 12px; color: var(--muted); letter-spacing: 2px; }
.lb-career-pills { display: flex; gap: 6px; flex-wrap: wrap; }
.lb-pill {
  padding: 5px 12px; font-size: 12px; color: var(--muted-light); letter-spacing: 1px;
  border: 1px solid rgba(138,138,146,0.3); border-radius: 20px;
  transition: color .18s ease, border-color .18s ease, background .18s ease;
}
.lb-pill:hover { color: var(--gold-bright); }
.lb-pill.active { color: #1a160d; background: var(--gold); border-color: var(--gold); }

.lb-list {
  position: relative; z-index: 2; flex: 1; overflow-y: auto; padding: 12px 16px 90px;
  display: flex; flex-direction: column; gap: 6px; max-width: 760px; width: 100%; margin: 0 auto;
}
.lb-row {
  display: flex; align-items: center; gap: 12px; padding: 8px 14px;
  border: 1px solid rgba(138,138,146,0.18); border-radius: 10px;
  background: rgba(35,32,39,0.55); text-align: left;
  transition: transform .15s ease, border-color .18s ease, box-shadow .18s ease;
}
.lb-row:hover { transform: translateY(-2px); border-color: rgba(201,164,92,.5); box-shadow: 0 6px 16px rgba(0,0,0,.4); }
.lb-row.me { border-color: rgba(201,164,92,.55); background: rgba(201,164,92,.1); }

.lb-rank { width: 34px; text-align: center; font-size: 14px; color: var(--muted-light); font-family: ui-monospace, monospace; }
.lb-rank.top { font-size: 20px; }

.lb-avatar { width: 40px; height: 40px; border-radius: 6px; overflow: hidden; flex-shrink: 0; display: flex; align-items: center; justify-content: center; background: #1b1a20; border: 1px solid rgba(201,164,92,.4); color: var(--gold); }
.lb-avatar img { width: 100%; height: 100%; object-fit: cover; }

.lb-name { flex: 1; min-width: 0; font-size: 15px; color: var(--paper); letter-spacing: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.lb-name em { font-style: normal; font-size: 11px; color: var(--gold-bright); margin-left: 4px; }
.lb-career-name { flex-shrink: 0; font-size: 12px; color: var(--muted-light); }
.lb-progress {
  flex-shrink: 0; font-size: 11px; padding: 2px 8px; border-radius: 20px;
  color: var(--gold); border: 1px solid rgba(201,164,92,.4); letter-spacing: 1px;
}
.lb-progress.fresh { color: var(--muted-light); border-color: rgba(138,138,146,.35); }
.lb-progress.done { color: #ffe9b0; border-color: rgba(230,198,138,.7); }
.lb-score { flex-shrink: 0; font-size: 15px; color: var(--gold-bright); font-family: ui-monospace, monospace; text-align: right; }
.lb-score em { font-style: normal; font-size: 11px; color: var(--muted); }
.lb-total { font-style: normal; font-size: 10px; color: var(--muted); margin-left: 4px; white-space: nowrap; }

.lb-empty { text-align: center; padding: 40px; color: var(--muted); letter-spacing: 2px; font-size: 13px; }

/* 前三名特效 */
.rank-1 { border-color: rgba(230,198,138,0.9); background: linear-gradient(180deg, rgba(230,198,138,0.16), rgba(201,164,92,0.06)); box-shadow: 0 0 18px rgba(230,198,138,0.35), inset 0 0 16px rgba(230,198,138,0.08); animation: goldGlow 2.4s ease-in-out infinite; }
.rank-1 .lb-rank { color: #ffe9b0; text-shadow: 0 0 12px rgba(255,225,160,.9); }
.rank-1 .lb-score { color: #ffe9b0; }
.rank-2 { border-color: rgba(190,200,215,0.7); background: linear-gradient(180deg, rgba(190,200,215,0.12), rgba(190,200,215,0.04)); box-shadow: 0 0 14px rgba(190,200,215,0.22); }
.rank-2 .lb-rank { color: #dce4ee; text-shadow: 0 0 10px rgba(210,220,235,.8); }
.rank-3 { border-color: rgba(196,140,92,0.7); background: linear-gradient(180deg, rgba(196,140,92,0.12), rgba(196,140,92,0.04)); box-shadow: 0 0 14px rgba(196,140,92,0.2); }
.rank-3 .lb-rank { color: #eac4a2; text-shadow: 0 0 10px rgba(220,160,110,.8); }

@keyframes goldGlow {
  0%, 100% { box-shadow: 0 0 14px rgba(230,198,138,0.28), inset 0 0 14px rgba(230,198,138,0.06); }
  50% { box-shadow: 0 0 28px rgba(230,198,138,0.55), inset 0 0 22px rgba(230,198,138,0.12); }
}

/* 底部我的排名 */
.lb-mine {
  position: fixed; left: 50%; transform: translateX(-50%); bottom: 14px; z-index: 10;
  width: min(720px, calc(100% - 32px));
  display: flex; align-items: center; gap: 12px; padding: 12px 16px;
  border: 1px solid var(--gold); border-radius: 12px;
  background: linear-gradient(180deg, rgba(35,32,39,0.96), rgba(20,20,26,0.96));
  box-shadow: 0 8px 30px rgba(0,0,0,.6), 0 0 20px rgba(201,164,92,.2);
}
.mine-mark { font-size: 18px; color: var(--gold-bright); text-shadow: 0 0 10px rgba(201,164,92,.6); width: 26px; text-align: center; }
.mine-name { font-size: 14px; color: var(--gold-bright); letter-spacing: 1px; }
.mine-meta { flex: 1; font-size: 12px; color: var(--muted-light); }
.mine-score { font-size: 15px; color: var(--gold-bright); font-family: ui-monospace, monospace; }

/* 公开档案弹窗 */
.pf-mask { position: fixed; inset: 0; z-index: 80; background: rgba(10,10,14,0.82); display: flex; align-items: center; justify-content: center; padding: 20px; }
.pf-panel {
  position: relative; width: 100%; max-width: 400px; text-align: center;
  background: linear-gradient(180deg, #232027, #17161b); border: 1px solid var(--gold);
  border-radius: 16px; padding: 30px 24px 22px; box-shadow: 0 16px 48px rgba(0,0,0,.65), 0 0 36px rgba(201,164,92,.15);
}
.pf-close { position: absolute; top: 12px; right: 14px; font-size: 18px; color: var(--muted-light); transition: color .18s ease, transform .18s ease; }
.pf-close:hover { color: var(--gold-bright); transform: rotate(90deg); }
.pf-avatar { width: 72px; height: 72px; margin: 0 auto 12px; border-radius: 10px; overflow: hidden; border: 1px solid var(--gold); display: flex; align-items: center; justify-content: center; background: #1b1a20; color: var(--gold); font-size: 26px; box-shadow: 0 0 16px rgba(201,164,92,.3); }
.pf-avatar img { width: 100%; height: 100%; object-fit: cover; }
.pf-name { font-size: 20px; color: var(--gold-bright); letter-spacing: 3px; }
.pf-rank { font-size: 13px; color: var(--gold); margin: 6px 0 16px; letter-spacing: 1px; }
.pf-grid { display: grid; gap: 10px; text-align: left; margin-bottom: 14px; }
.pf-grid > div { display: flex; justify-content: space-between; gap: 10px; font-size: 13px; }
.pf-grid dt { color: var(--muted); flex-shrink: 0; }
.pf-grid dd { color: var(--paper); text-align: right; }
.pf-note { font-size: 11px; color: var(--muted); letter-spacing: 1px; }
</style>
