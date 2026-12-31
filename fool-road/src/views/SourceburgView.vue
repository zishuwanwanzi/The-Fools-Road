<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useGame, resetGame } from '../store/game'
import { api, getCurrentUser, setUserToken, setCurrentUser, hasUserToken } from '../api'
import { professions } from '../data/professions'
import { tarotList } from '../data/tarot'
import { chapters } from '../data/chapters'
import { newspapers, isNewspaperUnlocked } from '../data/newspaper'
import { getActiveAnnouncements } from '../data/admin'
import AbilityRadar from '../components/AbilityRadar.vue'
import hallImg from '../assets/源堡大厅纯背景-v2.png'

const router = useRouter()
const game = useGame()

const toast = ref('')
let toastTimer = null

function showToast(msg) {
  toast.value = msg
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => (toast.value = ''), 1600)
}

function locked(name) { showToast(`「${name}」尚未开启 · 敬请期待`) }

// 声音开关（本地持久化，供后续 BGM / 音效读取）
const soundOn = ref(localStorage.getItem('fool_road_sound') !== 'off')
function toggleSound() {
  soundOn.value = !soundOn.value
  localStorage.setItem('fool_road_sound', soundOn.value ? 'on' : 'off')
  showToast(soundOn.value ? '声音已开启' : '声音已静音')
}

// 秘典图鉴
function goCodex() { router.push('/library/codex') }

// 账号登出 / 切换账号
const user = getCurrentUser()
const logoutConfirm = ref(false)
function openLogout() { logoutConfirm.value = true }
function cancelLogout() { logoutConfirm.value = false }
function doLogout() {
  setUserToken(null)
  setCurrentUser(null)
  router.push('/login')
}

// 放弃此生 · 重新开始
const resetConfirm = ref(false)

function openReset() { resetConfirm.value = true }
function cancelReset() { resetConfirm.value = false }
function doReset() {
  resetGame()
  router.push('/login?mode=register')
}

// 能力雷达图面板
const showRadar = ref(false)
function openRadar() { showRadar.value = true }

// 当前职业 / 塔罗 / 头像
const prof = computed(() => professions.find(p => p.name === game.profession) || professions[0])
const tarot = computed(() => tarotList.find(t => t.name === game.tarotIdentity) || tarotList[0])

// 塔罗牌大图预览
const showTarot = ref(false)
function openTarot() { showTarot.value = true }
function closeTarot() { showTarot.value = false }

// 当前应进行的章节：首个「已开发且未通关」的章节
const current = computed(() => chapters.find(c => c.route && !(game.chapterProgress[c.id]?.cleared)) || null)

// 冒险是否已全部通关（八章）
const allCleared = computed(() => chapters.every(c => !c.route || game.chapterProgress[c.id]?.cleared))

// 灰雾周报：是否有已解锁但未读的报纸（源堡「灰雾深渊」入口红点）
const hasUnreadNewspaper = computed(() =>
  newspapers.some((p) => isNewspaperUnlocked(p, game) && !game.newspaperRead.includes(p.id))
)

function goPeakDuel() { router.push('/peak-duel') }

// 公告：已上线且未过期的公告（管理者发布）
const announcements = ref([])
const showAnnounce = ref(false)
async function loadAnnounce() {
  try { announcements.value = await getActiveAnnouncements() } catch { announcements.value = [] }
}
async function openAnnounce() {
  await loadAnnounce()
  showAnnounce.value = true
}
onMounted(loadAnnounce)

// ===== AI 洞察（登录即可见的主界面 AI 能力展示）=====
const aiMastery = ref([])
const aiAbility = ref({})
const aiWeak = ref([])
const aiLoaded = ref(false)
const AI_SUBJECT_LABEL = {
  algorithm: '算法设计', dataStructure: '数据结构', os: '操作系统', computerOrg: '组成原理',
  advMath: '高等数学', linearAlgebra: '线性代数', probability: '概率论', statistics: '数理统计'
}
const aiMasteryView = computed(() => (aiMastery.value || []).map((m) => ({
  key: m.kpId || m.name,
  name: m.name || AI_SUBJECT_LABEL[m.kpId] || m.kpId,
  pct: Math.round((Number(m.mastery) || 0) * 100)
})))
const aiWeakNames = computed(() => (aiWeak.value || []).map((w) => w.name || w.subject || '未知学科'))
const aiAbilityList = computed(() => Object.keys(aiAbility.value || {}).map((k) => ({
  key: k, name: AI_SUBJECT_LABEL[k] || k, theta: Number(aiAbility.value[k]) || 0
})).sort((a, b) => b.theta - a.theta))

async function loadAiInsight() {
  if (!hasUserToken()) return
  const [m, a, w] = await Promise.allSettled([
    api.ai.mastery(),
    api.adaptive.ability(),
    api.recommend.weak()
  ])
  if (m.status === 'fulfilled') aiMastery.value = (m.value && m.value.data && m.value.data.mastery) || []
  if (a.status === 'fulfilled') aiAbility.value = (a.value && a.value.data && a.value.data.ability) || {}
  if (w.status === 'fulfilled') aiWeak.value = (w.value && w.value.data && w.value.data.list) || []
  aiLoaded.value = true
}
onMounted(loadAiInsight)

// 管理端一次性下发的失控值：进入源堡时应用并回执清空
async function applyControlOverride() {
  if (!hasUserToken()) return
  try {
    const r = await api.me()
    const v = r && r.user ? r.user.controlOverride : null
    if (v == null) return
    game.lossOfControl = Math.max(0, Math.min(100, Number(v)))
    await api.ackControlOverride()
    showToast(`灰雾之上的意志将你的失控值调整为 ${game.lossOfControl}`)
  } catch { /* 忽略，不影响主界面 */ }
}
onMounted(applyControlOverride)

// 存档种子：基于昵称稳定生成
function seedFrom(nick) {
  let h = 0
  for (const c of nick || '旅人') h = (h * 31 + c.charCodeAt(0)) >>> 0
  return h.toString(36).slice(0, 5).padEnd(5, '0')
}

// 源堡四门（世界观核心入口，留在中栏图片下方）
const doors = [
  { name: '占星室', sub: '隐者 · 嘉德丽雅', icon: '✧', route: '/astrology' },
  { name: '藏书室', sub: '女祭司 · 塞西莉亚', icon: '❖', route: '/library' },
  { name: '封印室', sub: '月亮 · 埃姆林', icon: '◈', route: '/seal-room' },
  { name: '仪式室', sub: '教皇 · 战车', icon: '✦', route: '/ritual-room' }
]

// 左栏（成长向）：任务/装备/试炼/卡池 + 记录向入口
const leftDoors = [
  { name: '任务簿', sub: '主线 · 支线 · 奖赏', icon: '▤', route: '/tasks' },
  { name: '封印物', sub: '强化 · 词条 · 加成', icon: '◆', route: '/equipment' },
  { name: '无尽试炼', sub: '爬塔 · 答题战斗', icon: '⚔', route: '/tower' },
  { name: '命运卡池', sub: '抽取 · 收集 · 塔罗', icon: '✦', route: '/gacha' }
]

const bars = [
  { name: '历史之镜', sub: '历史回响', icon: '☾', route: '/history-mirror' },
  { name: '灰雾深渊', sub: '灰雾 · 周报', icon: '≋', route: '/newspaper' },
  { name: '灰雾阶梯', sub: '章节 · 冒险', icon: '◂', route: '/chapter-select' }
]

// 右栏（同行向）：社交与协作入口
const rightDoors = [
  { name: '好友', sub: '结伴 · 申请 · 同行', icon: '◈', route: '/friends' },
  { name: '组队刷题', sub: '组队 · 闯关 · 协作', icon: '☰', route: '/team' },
  { name: '公会', sub: '结社 · 贡献 · 排行', icon: '◈', route: '/guild' }
]

function onBar(b) {
  if (b.route) router.push(b.route)
  else locked(b.name)
}

function onDoor(d) {
  if (d.route) router.push(d.route)
  else locked(d.name)
}
</script>

<template>
  <div class="page sb">
    <div class="fog-bg"></div>

    <!-- 顶部横条 -->
    <header class="topbar">
      <div class="topbar-left">
        <span class="sigil">◉</span>
        <div class="topbar-titles">
          <div class="topbar-title">源堡 · 灰雾之上</div>
          <div class="topbar-sub">第五纪 · 1350年</div>
        </div>
      </div>
      <div class="topbar-right">
        <button class="ctl sound" :class="{ off: !soundOn }" @click="toggleSound" :title="soundOn ? '声音：开' : '声音：关'">{{ soundOn ? '🔊' : '🔇' }}</button>
        <button class="ctl codex" @click="goCodex" title="打开秘典图鉴">📖 秘典</button>
        <button class="ctl reset" @click="openReset">↺ 重开此生</button>
        <button class="ctl announce" @click="openAnnounce">
          公告<i v-if="announcements.length" class="ctl-dot"></i>
        </button>
        <button class="ctl account" @click="openLogout" title="登出 / 切换账号">{{ user?.nickname || user?.account || '旅人' }} ⌄</button>
        <div class="avatar" @click="openTarot" title="查看我的塔罗牌">
          <img v-if="tarot.img" :src="tarot.img" alt="塔罗牌" />
          <span v-else>{{ tarot.roman }}</span>
        </div>
      </div>
    </header>

    <!-- 三栏主体 -->
    <div class="main-grid">
      <!-- 左栏：玩家档案 -->
      <aside class="col left">
        <h3 class="col-title">玩家档案</h3>
        <dl class="archive">
          <div class="a-row"><dt>昵称</dt><dd>{{ game.nickname || '旅人' }}</dd></div>
          <div class="a-row"><dt>塔罗身份</dt><dd class="a-tarot">
            <span class="a-mini" @click.stop="openTarot" title="查看我的塔罗牌"><img v-if="tarot.img" :src="tarot.img" alt="" /><i v-else>{{ tarot.roman }}</i></span>
            {{ tarot.name }} <em>{{ tarot.en }}</em>
          </dd></div>
          <div class="a-row"><dt>途径 / 序列</dt><dd>{{ prof.pathway }}途径 · 序列{{ game.sequence }}「{{ prof.seq0 }}」</dd></div>
          <div class="a-row"><dt>本命学科</dt><dd>{{ prof.subject }}</dd></div>
          <div class="a-row"><dt>加入塔罗会</dt><dd>第五纪 · 1350年</dd></div>
          <div class="a-row"><dt>封印物</dt><dd>星之杖</dd></div>
          <div class="a-row"><dt>灵性生物</dt><dd>灰雾之眼</dd></div>
          <div class="a-row"><dt>罕见度</dt><dd>1 / 899亿</dd></div>
          <div class="a-row"><dt>存档种子</dt><dd class="mono">{{ seedFrom(game.nickname) }}</dd></div>
        </dl>
        <button class="radar-btn" @click="openRadar">✦ 能力雷达图</button>

        <h3 class="col-title">成长</h3>
        <div class="side-doors">
          <button v-for="d in leftDoors" :key="d.name" class="side-door paper" @click="onDoor(d)">
            <span class="side-icon">{{ d.icon }}</span>
            <span class="side-main"><b>{{ d.name }}</b><em>{{ d.sub }}</em></span>
          </button>
        </div>

        <h3 class="col-title">回响</h3>
        <div class="side-doors">
          <button v-for="b in bars" :key="b.name" class="side-door paper" @click="onBar(b)">
            <span class="side-icon spirit">{{ b.icon }}</span>
            <span class="side-main"><b>{{ b.name }}</b><em>{{ b.sub }}</em></span>
            <i v-if="b.name === '灰雾深渊' && hasUnreadNewspaper" class="bar-dot"></i>
          </button>
        </div>
      </aside>

      <!-- 中栏：概念图 + 功能按键 -->
      <section class="col center">
        <button class="continue-banner" :class="{ 'banner-blink': !allCleared }" @click="router.push('/chapter-select')">
          <span class="cb-mark">▶</span>
          <span class="cb-main">{{ current ? `继续冒险 · ${current.no} ${current.title}` : '冒险已全部通关' }}</span>
          <span class="cb-sub">点击进入章节 · 灰雾阶梯</span>
        </button>
        <div class="concept">
          <img class="concept-img" :src="hallImg" alt="源堡大厅功能布局" />
        </div>

        <div class="function-area">
          <div class="doors">
            <button v-for="d in doors" :key="d.name" class="door" @click="onDoor(d)">
              <span class="door-icon">{{ d.icon }}</span>
              <span class="door-name">{{ d.name }}</span>
              <span class="door-sub">{{ d.sub }}</span>
            </button>
            <button class="door door-gulingge" @click="router.push('/gulingge')">
              <span class="door-icon">◈</span>
              <span class="door-name">古灵阁</span>
              <span class="door-sub">金币 · 柜台 · 交易厅</span>
            </button>
            <button v-if="allCleared" class="door door-peak" @click="goPeakDuel">
              <span class="door-icon">⚔</span>
              <span class="door-name">巅峰对决</span>
              <span class="door-sub">填空选择 · 不限时 · 独自作答</span>
            </button>
          </div>
        </div>
      </section>

      <!-- 右栏：玩家状态 + 同行入口 -->
      <aside class="col right">
        <h3 class="col-title">目前状态</h3>
        <div class="status">
          <div class="s-row"><span>此刻</span><b>源堡 · 灰雾之上</b></div>
          <div class="s-row"><span>心思</span><b>平静</b></div>

          <div class="meter">
            <div class="meter-head"><span>灵性值</span><b class="blue">{{ game.spirituality }} / {{ game.spiritualityMax }}</b></div>
            <div class="meter-bar"><div class="fill blue" :style="{ width: (game.spirituality / game.spiritualityMax * 100) + '%' }"></div></div>
          </div>
          <div class="meter">
            <div class="meter-head"><span>失控值</span><b class="red">{{ game.lossOfControl }} / 100</b></div>
            <div class="meter-bar"><div class="fill red" :style="{ width: game.lossOfControl + '%' }"></div></div>
          </div>

          <div class="stats">
            <span>积分 <b>{{ game.score }}</b></span>
            <span>连击 <b>×{{ game.combo }}</b></span>
            <span>成就 <b>{{ game.achievements.length }}</b></span>
          </div>
        </div>

        <!-- AI 洞察：玩家主界面直接可见的 AI 能力与掌握度 -->
        <div v-if="aiLoaded" class="ai-insight">
          <h3 class="col-title">AI 洞察 · 愚者智识</h3>
          <template v-if="aiMasteryView.length">
            <div class="ai-mastery">
              <div v-for="m in aiMasteryView" :key="m.key" class="ai-m-row">
                <span class="ai-m-name">{{ m.name }}</span>
                <span class="ai-m-bar"><i :style="{ width: m.pct + '%' }"></i></span>
                <span class="ai-m-pct">{{ m.pct }}%</span>
              </div>
            </div>
          </template>
          <p v-else class="ai-tip">答题后，AI 将预测你在八门学科上的掌握度。</p>
          <div v-if="aiWeakNames.length" class="ai-weak">薄弱补强：{{ aiWeakNames.join('、') }}</div>
          <div v-if="aiAbilityList.length" class="ai-ability">
            能力估计：<span v-for="it in aiAbilityList.slice(0, 3)" :key="it.key">{{ it.name }} {{ it.theta.toFixed(2) }} </span>
          </div>
          <button class="ai-lab-btn" @click="router.push('/ml-lab')">进入 AI 实验室 · 看算法现场运行 →</button>
        </div>

        <h3 class="col-title">同行</h3>
        <div class="side-doors">
          <button v-for="d in rightDoors" :key="d.name" class="side-door" @click="onDoor(d)">
            <span class="side-icon">{{ d.icon }}</span>
            <span class="side-main"><b>{{ d.name }}</b><em>{{ d.sub }}</em></span>
          </button>
        </div>
      </aside>
    </div>

    <!-- 底部导航 -->
    <nav class="bottom-nav">
      <button class="nav-btn" @click="router.push('/map')">地图</button>
      <button class="nav-btn" @click="router.push('/inventory')">背包</button>
      <button class="nav-home">◉</button>
      <button class="nav-btn" @click="router.push('/community')">社区</button>
      <button class="nav-btn" @click="router.push('/leaderboard')">排行</button>
    </nav>

    <!-- 放弃此生确认弹窗 -->
    <transition name="fade">
      <div class="reset-mask" v-if="resetConfirm" @click.self="cancelReset">
        <div class="reset-panel">
          <div class="reset-mark">↺</div>
          <h3 class="reset-title">放弃此生 · 重新开始</h3>
          <p class="reset-text">你的昵称、塔罗身份、途径与全部进度将被清空，无法恢复。<br />确定要放弃当前角色，回到注册页面重新开始吗？</p>
          <div class="reset-actions">
            <button class="btn btn-ghost" @click="cancelReset">再 想 想</button>
            <button class="btn btn-danger" @click="doReset">放 弃 此 生</button>
          </div>
        </div>
      </div>
    </transition>

    <!-- 账号登出确认弹窗 -->
    <transition name="fade">
      <div class="logout-mask" v-if="logoutConfirm" @click.self="cancelLogout">
        <div class="logout-panel">
          <div class="logout-mark">⌄</div>
          <h3 class="logout-title">登出 · 切换账号</h3>
          <p class="logout-text">登出后本地进度不会丢失，可随时用其他账号重新登录。<br />确定要退出当前账号「{{ user?.nickname || user?.account || '旅人' }}」吗？</p>
          <div class="logout-actions">
            <button class="btn btn-ghost" @click="cancelLogout">留 在 此 身</button>
            <button class="btn btn-primary" @click="doLogout">确 定 登 出</button>
          </div>
        </div>
      </div>
    </transition>

    <!-- 塔罗牌大图预览 -->
    <transition name="fade">
      <div class="tarot-mask" v-if="showTarot" @click.self="closeTarot">
        <div class="tarot-card">
          <button class="tarot-close" @click="closeTarot">✕</button>
          <img v-if="tarot.img" :src="tarot.img" class="tarot-img" :alt="tarot.name" />
          <div class="tarot-info">
            <div class="tarot-title">{{ tarot.name }}<em>{{ tarot.roman }} · {{ tarot.en }}</em></div>
            <div class="tarot-symbol">{{ tarot.symbol }}</div>
            <div class="tarot-keywords">{{ tarot.keywords }}</div>
            <p class="tarot-desc">{{ tarot.desc }}</p>
          </div>
        </div>
      </div>
    </transition>

    <!-- 公告弹窗 -->
    <transition name="fade">
      <div class="announce-mask" v-if="showAnnounce" @click.self="showAnnounce = false">
        <div class="announce-panel">
          <button class="announce-close" @click="showAnnounce = false">✕</button>
          <div class="announce-head">
            <span class="announce-mark">✦</span>
            <h3>源堡公告</h3>
          </div>
          <div v-if="announcements.length" class="announce-list">
            <div v-for="a in announcements" :key="a.id" class="announce-item" :class="{ pinned: a.pinned }">
              <div class="announce-title">
                <span v-if="a.pinned" class="announce-pin">置顶</span>
                {{ a.title }}
              </div>
              <p v-if="a.content" class="announce-body">{{ a.content }}</p>
            </div>
          </div>
          <div v-else class="announce-empty">暂无公告 · 灰雾依旧平静</div>
        </div>
      </div>
    </transition>

    <transition name="fade">
      <div class="toast" v-if="toast">{{ toast }}</div>
    </transition>

    <!-- 能力雷达图面板 -->
    <AbilityRadar :show="showRadar" @close="showRadar = false" />
  </div>
</template>

<style scoped>
.sb { display: flex; flex-direction: column; }

/* 顶部横条 */
.topbar {
  position: relative; z-index: 2; display: flex; align-items: center; justify-content: space-between;
  gap: 12px; padding: 12px 16px calc(12px + env(safe-area-inset-top)); flex-wrap: wrap;
  border-bottom: 1px solid rgba(201,164,92,0.2);
  background: rgba(20,20,26,0.5);
}
.topbar-left { display: flex; align-items: center; gap: 10px; }
.sigil { font-size: 26px; color: var(--gold); text-shadow: 0 0 16px rgba(201,164,92,0.7); }
.topbar-title { font-size: 17px; color: var(--gold-bright); letter-spacing: 2px; }
.topbar-sub { font-size: 11px; color: var(--muted); letter-spacing: 1px; }
.topbar-right { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.ctl { padding: 6px 10px; font-size: 13px; color: var(--muted-light); border: 1px solid rgba(138,138,146,0.3); border-radius: 7px; transition: transform .18s ease, box-shadow .18s ease, border-color .18s ease, color .18s ease; }
.ctl:hover { transform: translateY(-2px); box-shadow: 0 6px 14px rgba(0,0,0,.35); border-color: rgba(201,164,92,.5); color: var(--gold-bright); }
.ctl.sound { font-size: 14px; padding: 6px 9px; }
.ctl.sound.off { color: var(--muted); border-color: rgba(138,138,146,0.2); }
.ctl.codex { color: var(--gold-bright); border-color: rgba(201,164,92,0.45); letter-spacing: 1px; }
.ctl.account { color: var(--paper); border-color: rgba(201,164,92,0.5); letter-spacing: 1px; max-width: 130px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.avatar {
  width: 50px; height: 50px; border-radius: 6px; overflow: hidden; cursor: pointer;
  border: 1px solid var(--gold); display: flex; align-items: center; justify-content: center;
  background: #1b1a20; color: var(--gold); font-size: 18px;
  box-shadow: 0 0 12px rgba(201,164,92,0.25);
  transition: transform .18s ease, box-shadow .18s ease;
}
.avatar:hover { transform: translateY(-2px); box-shadow: 0 6px 16px rgba(201,164,92,.35); }
.avatar img { width: 100%; height: 100%; object-fit: cover; }

/* 三栏 */
.main-grid {
  position: relative; z-index: 2; flex: 1; min-height: 0;
  display: grid; grid-template-columns: 20% 60% 20%; gap: 12px; padding: 12px;
}
.col { min-height: 0; display: flex; flex-direction: column; overflow-y: auto; padding: 14px; border-radius: 12px; }
.col-title { font-size: 16px; color: var(--gold); letter-spacing: 3px; margin-bottom: 12px; border-bottom: 1px dashed rgba(201,164,92,0.3); padding-bottom: 8px; }

/* 左栏：古籍纸色背景 */
.col.left { background: var(--paper); transition: transform .22s ease, box-shadow .22s ease; }
.col.left:hover { transform: translateY(-4px); box-shadow: 0 12px 28px rgba(0,0,0,.35); }
.col.left .col-title { color: #7a6a3a; border-color: rgba(122,106,58,0.3); }
.archive { display: flex; flex-direction: column; gap: 0; }
.a-row { display: flex; gap: 10px; padding: 9px 0; border-bottom: 1px dashed rgba(122,106,58,0.25); font-size: 14px; align-items: flex-start; }
.a-row dt { flex-shrink: 0; width: 86px; color: #8a7a4a; }
.a-row dd { color: #2b2b2b; line-height: 1.5; }
.a-row dd em { font-style: normal; color: #7a6a3a; font-size: 13px; }
.a-tarot { display: flex; align-items: center; gap: 6px; }
.a-mini { width: 38px; height: 56px; border-radius: 4px; overflow: hidden; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; background: #d8cfa8; color: #7a6a3a; font-style: normal; flex-shrink: 0; border: 1px solid #c9a45c; box-shadow: 0 2px 6px rgba(0,0,0,0.25), 0 0 8px rgba(201,164,92,0.25); transition: transform .18s ease, box-shadow .18s ease; }
.a-mini:hover { transform: translateY(-3px); box-shadow: 0 8px 18px rgba(201,164,92,.45), 0 0 16px rgba(201,164,92,.35); }
.a-mini img { width: 100%; height: 100%; object-fit: cover; }
.mono { font-family: ui-monospace, monospace; }

/* 能力雷达图入口（暗金描边，独立于档案字段） */
.radar-btn {
  display: block; width: 100%; margin-top: 12px;
  padding: 10px 14px; border-radius: 9px; cursor: pointer;
  font-size: 14px; letter-spacing: 3px; color: #7a6a3a;
  border: 1px solid rgba(201, 164, 92, 0.7);
  background: rgba(201, 164, 92, 0.12);
  transition: transform .18s ease, box-shadow .18s ease, background .18s ease, color .18s ease;
}
.radar-btn:hover {
  transform: translateY(-2px);
  background: rgba(201, 164, 92, 0.22);
  color: #5a4a22;
  box-shadow: 0 8px 18px rgba(0,0,0,.25), 0 0 14px rgba(201,164,92,.3);
}

/* 中栏 */
.col.center { padding: 0; overflow: visible; display: flex; flex-direction: column; }
.concept {
  border: 1px solid rgba(201,164,92,0.4); border-radius: 12px; overflow: hidden;
  background: #14141a; flex: 1; min-height: 0;
  transition: transform .22s ease, box-shadow .22s ease;
}
.concept:hover { transform: translateY(-3px); box-shadow: 0 12px 30px rgba(0,0,0,.55); }
.concept-img { width: 100%; height: 100%; object-fit: cover; display: block; }

.continue-banner {
  flex-shrink: 0; margin-bottom: 6px; display: flex; align-items: center; gap: 12px;
  width: 100%; padding: 11px 16px; border-radius: 12px; text-align: left;
  background: linear-gradient(180deg, rgba(201,164,92,0.22), rgba(201,164,92,0.1));
  border: 1px solid rgba(201,164,92,0.65); cursor: pointer;
  box-shadow: 0 6px 24px rgba(0,0,0,.4), inset 0 0 20px rgba(201,164,92,.06);
  transition: transform .18s ease, box-shadow .18s ease, border-color .18s ease;
}
.continue-banner:hover { transform: translateY(-3px); border-color: var(--gold); box-shadow: 0 10px 28px rgba(0,0,0,.5), 0 0 24px rgba(201,164,92,.35); }
.cb-mark { font-size: 18px; color: var(--gold); text-shadow: 0 0 12px rgba(201,164,92,.7); }
.cb-main { flex: 1; font-size: 15px; letter-spacing: 2px; color: var(--gold-bright); }
.cb-sub { font-size: 10px; color: var(--muted-light); letter-spacing: 1px; }

/* 未解锁巅峰对决时，「继续冒险」入口轻微金色呼吸闪烁 */
.continue-banner.banner-blink { animation: blinkGold 2.6s ease-in-out infinite; }

/* 巅峰对决：占用封印室（doors）区域，紫色主题与其余金色入口区分 */
.door-peak { grid-column: span 2; border-color: rgba(154,123,208,0.55); background: linear-gradient(180deg, rgba(74,54,108,0.5), rgba(44,34,66,0.5)); animation: blinkPurple 2.6s ease-in-out infinite; }
.door-peak:hover { border-color: rgba(178,140,255,0.85); box-shadow: 0 8px 22px rgba(0,0,0,.5), 0 0 22px rgba(154,123,208,.4); }

@keyframes blinkGold {
  0%, 100% { box-shadow: 0 6px 24px rgba(0,0,0,.4), 0 0 6px rgba(201,164,92,.2); }
  50% { box-shadow: 0 6px 24px rgba(0,0,0,.4), 0 0 22px rgba(201,164,92,.55); }
}
@keyframes blinkPurple {
  0%, 100% { box-shadow: 0 6px 20px rgba(0,0,0,.4), 0 0 6px rgba(154,123,208,.25); }
  50% { box-shadow: 0 6px 20px rgba(0,0,0,.4), 0 0 24px rgba(154,123,208,.65); }
}
.door-peak .door-icon { color: #b78cff; text-shadow: 0 0 12px rgba(154,123,208,.7); }
.door-peak .door-name { color: #d9c2ff; }
.door-peak .door-sub { color: #a892d0; }
/* 古灵阁入口：与巅峰对决同样横跨两列，暗金主题 */
.door-gulingge { grid-column: span 2; border-color: rgba(201,164,92,.55); background: linear-gradient(180deg, rgba(201,164,92,.28), rgba(90,70,40,.28)); }
.door-gulingge:hover { border-color: rgba(201,164,92,.85); box-shadow: 0 8px 22px rgba(0,0,0,.5), 0 0 22px rgba(201,164,92,.4); }
.door-gulingge .door-name { color: var(--gold-bright); }

.function-area { margin-top: 6px; flex-shrink: 0; }
.doors { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; }
.door {
  display: flex; flex-direction: column; align-items: center; gap: 0; padding: 5px 6px;
  border: 1px solid rgba(201,164,92,0.3); border-radius: 9px;
  background: linear-gradient(180deg, rgba(35,32,39,0.9), rgba(27,26,32,0.9));
  transition: transform .18s ease, box-shadow .18s ease, border-color .18s ease;
}
.door:hover { transform: translateY(-3px); box-shadow: 0 8px 18px rgba(0,0,0,.45); border-color: rgba(201,164,92,.65); }
.door-icon { font-size: 14px; color: var(--gold); }
.door-name { font-size: 12px; color: var(--gold-bright); letter-spacing: 2px; margin-top: 2px; }
.door-sub { font-size: 10px; color: var(--muted); }
.bar-dot {
  position: absolute; top: 6px; right: 8px;
  width: 8px; height: 8px; border-radius: 50%;
  background: #d04848;
  box-shadow: 0 0 8px rgba(208, 72, 72, 0.9);
  animation: dotBlink 1.6s ease-in-out infinite;
}
@keyframes dotBlink { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }

/* 左右栏的功能入口：单列横排小按钮，把中栏空间还给概念图 */
.side-doors { display: flex; flex-direction: column; gap: 6px; margin-bottom: 8px; }
.side-door {
  position: relative; display: flex; align-items: center; gap: 10px; padding: 8px 10px;
  border: 1px solid rgba(201,164,92,0.3); border-radius: 9px; text-align: left;
  background: linear-gradient(180deg, rgba(35,32,39,0.9), rgba(27,26,32,0.9));
  transition: transform .18s ease, box-shadow .18s ease, border-color .18s ease;
}
.side-door:hover { transform: translateY(-2px); box-shadow: 0 8px 18px rgba(0,0,0,.45); border-color: rgba(201,164,92,.65); }
.side-icon { font-size: 15px; color: var(--gold); flex-shrink: 0; width: 20px; text-align: center; }
.side-icon.spirit { color: var(--spirit); }
.side-main { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.side-main b { font-size: 13px; color: var(--gold-bright); letter-spacing: 1px; font-weight: 500; }
.side-main em { font-style: normal; font-size: 10px; color: var(--muted); letter-spacing: 0; }
/* 左栏纸色背景上的按钮：棕金描边、米白底，与档案风格一致 */
.side-door.paper { background: rgba(201,164,92,0.1); border-color: rgba(122,106,58,0.4); }
.side-door.paper:hover { background: rgba(201,164,92,0.2); border-color: rgba(122,106,58,0.7); box-shadow: 0 6px 14px rgba(0,0,0,.2); }
.side-door.paper .side-main b { color: #5a4a22; }
.side-door.paper .side-main em { color: #8a7a4a; }
.side-door.paper .bar-dot { top: 10px; }

/* 右栏 */
.col.right { background: rgba(35,32,39,0.5); border: 1px solid var(--line); transition: transform .22s ease, box-shadow .22s ease, border-color .22s ease; }
.col.right:hover { transform: translateY(-4px); box-shadow: 0 12px 28px rgba(0,0,0,.5); border-color: rgba(201,164,92,.4); }
.status { display: flex; flex-direction: column; gap: 8px; margin-bottom: 8px; }
.s-row { display: flex; justify-content: space-between; font-size: 14px; color: var(--muted-light); }
.s-row b { color: var(--paper); font-weight: 500; }
.meter-head { display: flex; justify-content: space-between; font-size: 14px; color: var(--muted-light); margin-bottom: 4px; }
.meter-head .blue { color: #7fa4c4; }
.meter-head .red { color: var(--danger); }
.meter-bar { height: 8px; border-radius: 5px; background: rgba(0,0,0,0.5); overflow: hidden; }
.fill { height: 100%; border-radius: 5px; transition: width 0.3s; }
.fill.blue { background: linear-gradient(90deg, #5a7a9a, #7fa4c4); }
.fill.red { background: linear-gradient(90deg, #8a3a3a, #b06060); }
.stats { display: flex; gap: 8px; font-size: 14px; color: var(--muted-light); }
.stats b { color: var(--gold-bright); }

/* 底部导航 */
.bottom-nav {
  position: relative; z-index: 2; display: flex; align-items: center; justify-content: center; gap: 6px;
  padding: 10px 12px calc(14px + env(safe-area-inset-bottom));
  border-top: 1px solid rgba(201,164,92,0.2); background: rgba(20,20,26,0.5); flex-wrap: wrap;
}
.nav-btn { padding: 8px 16px; font-size: 13px; color: var(--muted); letter-spacing: 2px; transition: transform .18s ease, color .18s ease; }
.nav-btn:hover { transform: translateY(-3px); color: var(--gold-bright); }
.nav-home {
  width: 40px; height: 40px; border-radius: 50%; font-size: 18px; color: #1a160d;
  background: var(--gold); box-shadow: 0 0 16px rgba(201,164,92,0.6); margin: 0 6px;
  transition: transform .18s ease, box-shadow .18s ease;
}
.nav-home:hover { transform: translateY(-3px); box-shadow: 0 0 28px rgba(201,164,92,.9); }

/* 塔罗牌大图预览 */
.tarot-mask { position: fixed; inset: 0; z-index: 90; background: rgba(10,10,14,0.85); display: flex; align-items: center; justify-content: center; padding: 20px; }
.tarot-card {
  position: relative; display: flex; gap: 26px; align-items: center;
  max-width: 720px; width: 100%; padding: 26px;
  background: linear-gradient(180deg, #232027, #17161b);
  border: 1px solid var(--gold); border-radius: 16px;
  box-shadow: 0 24px 60px rgba(0,0,0,.7), 0 0 40px rgba(201,164,92,.15);
}
.tarot-close { position: absolute; top: 12px; right: 14px; font-size: 18px; color: var(--muted-light); transition: color .18s ease, transform .18s ease; }
.tarot-close:hover { color: var(--gold-bright); transform: rotate(90deg); }
.tarot-img { width: 220px; height: 320px; object-fit: cover; border-radius: 10px; border: 1px solid var(--gold); box-shadow: 0 8px 24px rgba(0,0,0,.5); flex-shrink: 0; }
.tarot-info { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
.tarot-title { font-size: 20px; color: var(--gold-bright); letter-spacing: 2px; }
.tarot-title em { font-style: normal; font-size: 13px; color: var(--muted); margin-left: 8px; }
.tarot-symbol { font-size: 14px; color: var(--gold); letter-spacing: 2px; }
.tarot-keywords { font-size: 12px; color: var(--muted-light); line-height: 1.8; }
.tarot-desc { font-size: 14px; line-height: 2; color: var(--paper); }

.toast {
  position: fixed; top: 18%; left: 50%; transform: translateX(-50%); z-index: 60;
  padding: 12px 22px; background: rgba(20,20,26,0.92); border: 1px solid var(--gold);
  border-radius: 10px; color: var(--gold-bright); font-size: 14px; letter-spacing: 2px;
  box-shadow: 0 8px 30px rgba(0,0,0,0.5);
}

/* 重置（放弃此生） */
.ctl.reset { color: #d07a7a; border-color: rgba(208,122,122,0.45); letter-spacing: 1px; }
.ctl.reset:hover { color: #e8a0a0; border-color: rgba(208,122,122,0.8); box-shadow: 0 6px 14px rgba(0,0,0,.35), 0 0 16px rgba(208,122,122,.25); }

.reset-mask { position: fixed; inset: 0; z-index: 80; background: rgba(10,10,14,0.8); display: flex; align-items: center; justify-content: center; padding: 20px; }
.reset-panel { width: 100%; max-width: 420px; background: linear-gradient(180deg, #232027, #1b1a20); border: 1px solid rgba(208,122,122,0.6); border-radius: 14px; padding: 28px 24px 22px; text-align: center; box-shadow: 0 16px 40px rgba(0,0,0,.6); }
.reset-mark { font-size: 26px; color: #d07a7a; margin-bottom: 12px; text-shadow: 0 0 16px rgba(208,122,122,.5); }
.reset-title { font-size: 20px; color: var(--paper); letter-spacing: 3px; }
.reset-text { font-size: 13px; color: var(--muted-light); line-height: 1.8; margin: 14px 0 20px; }
.reset-actions { display: flex; gap: 12px; }
.reset-actions .btn { flex: 1; }
.btn-danger { background: linear-gradient(180deg, #b85a5a, #8f3f3f); color: #ffe9e9; border-color: #d07a7a; font-weight: 600; }
.btn-danger:hover { background: linear-gradient(180deg, #d06a6a, #a84a4a); color: #fff; box-shadow: 0 0 18px rgba(208,122,122,.35); }

/* 账号登出弹窗 */
.logout-mask { position: fixed; inset: 0; z-index: 82; background: rgba(10,10,14,0.8); display: flex; align-items: center; justify-content: center; padding: 20px; }
.logout-panel { width: 100%; max-width: 420px; background: linear-gradient(180deg, #232027, #1b1a20); border: 1px solid var(--gold); border-radius: 14px; padding: 28px 24px 22px; text-align: center; box-shadow: 0 16px 40px rgba(0,0,0,.6), 0 0 30px rgba(201,164,92,.12); }
.logout-mark { font-size: 26px; color: var(--gold); margin-bottom: 12px; text-shadow: 0 0 16px rgba(201,164,92,.5); }
.logout-title { font-size: 20px; color: var(--paper); letter-spacing: 3px; }
.logout-text { font-size: 13px; color: var(--muted-light); line-height: 1.8; margin: 14px 0 20px; }
.logout-actions { display: flex; gap: 12px; }
.logout-actions .btn { flex: 1; }

/* 公告入口按钮 */
.ctl.announce { position: relative; color: var(--gold-bright); border-color: rgba(201,164,92,0.45); letter-spacing: 1px; }
.ctl.announce:hover { border-color: var(--gold); box-shadow: 0 6px 14px rgba(0,0,0,.35), 0 0 16px rgba(201,164,92,.28); }
.ctl-dot {
  position: absolute; top: -3px; right: -3px; width: 9px; height: 9px; border-radius: 50%;
  background: #d04848; box-shadow: 0 0 8px rgba(208,72,72,.9); animation: dotBlink 1.6s ease-in-out infinite;
}

/* 公告弹窗 */
.announce-mask { position: fixed; inset: 0; z-index: 85; background: rgba(10,10,14,0.82); display: flex; align-items: center; justify-content: center; padding: 20px; }
.announce-panel {
  position: relative; width: 100%; max-width: 520px; max-height: 80vh; overflow-y: auto;
  background: linear-gradient(180deg, #232027, #1b1a20); border: 1px solid var(--gold);
  border-radius: 14px; padding: 26px 24px; box-shadow: 0 16px 48px rgba(0,0,0,.65), 0 0 36px rgba(201,164,92,.15);
}
.announce-close { position: absolute; top: 14px; right: 16px; font-size: 18px; color: var(--muted-light); transition: color .18s ease, transform .18s ease; }
.announce-close:hover { color: var(--gold-bright); transform: rotate(90deg); }
.announce-head { display: flex; align-items: center; justify-content: center; gap: 8px; margin-bottom: 18px; }
.announce-mark { font-size: 18px; color: var(--gold); text-shadow: 0 0 14px rgba(201,164,92,.7); }
.announce-head h3 { font-size: 20px; letter-spacing: 6px; color: var(--gold-bright); }
.announce-list { display: flex; flex-direction: column; gap: 12px; }
.announce-item { padding: 14px 16px; border-radius: 10px; background: rgba(201,164,92,.07); border: 1px solid rgba(201,164,92,.28); }
.announce-item.pinned { border-color: rgba(201,164,92,.6); background: rgba(201,164,92,.14); }
.announce-title { font-size: 15px; color: var(--gold-bright); letter-spacing: 1px; display: flex; align-items: center; gap: 8px; }
.announce-pin { flex-shrink: 0; padding: 1px 8px; border-radius: 4px; font-size: 11px; color: #1a160d; background: var(--gold); letter-spacing: 1px; }
.announce-body { margin-top: 8px; font-size: 13px; line-height: 1.9; color: var(--paper-2); white-space: pre-wrap; }
.announce-empty { padding: 26px; text-align: center; font-size: 13px; color: var(--muted); letter-spacing: 2px; }

/* 响应式：窄屏纵向堆叠 */
@media (max-width: 900px) {
  .main-grid { grid-template-columns: 1fr; overflow-y: auto; }
  .col { overflow: visible; }
  .concept { flex: none; aspect-ratio: 16 / 9; }
  .topbar { justify-content: center; }
  .tarot-card { flex-direction: column; text-align: center; }
  .tarot-img { width: 160px; height: 232px; }
}

/* AI 洞察（主界面常驻） */
.ai-insight { margin-bottom: 12px; }
.ai-mastery { display: flex; flex-direction: column; gap: 4px; margin-bottom: 8px; }
.ai-m-row { display: flex; align-items: center; gap: 6px; font-size: 11px; color: var(--muted-light); }
.ai-m-name { width: 62px; flex-shrink: 0; }
.ai-m-bar { flex: 1; height: 5px; border-radius: 3px; background: rgba(138,138,146,.22); overflow: hidden; }
.ai-m-bar i { display: block; height: 100%; background: var(--gold); }
.ai-m-pct { width: 34px; text-align: right; color: var(--gold-bright); }
.ai-tip { font-size: 11px; color: var(--muted); margin: 0 0 6px; line-height: 1.5; }
.ai-weak { font-size: 11px; color: var(--muted-light); line-height: 1.6; margin-bottom: 4px; }
.ai-ability { font-size: 11px; color: var(--muted); line-height: 1.6; margin-bottom: 8px; }
.ai-ability span { margin-right: 6px; color: var(--muted-light); }
.ai-lab-btn { width: 100%; padding: 8px 10px; font-size: 12px; letter-spacing: 1px; color: var(--gold-bright); border: 1px solid var(--gold-dim); border-radius: 8px; background: rgba(201,164,92,.08); cursor: pointer; transition: background .18s ease; }
.ai-lab-btn:hover { background: rgba(201,164,92,.18); }
</style>
