<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import {
  useGame, completeAscension, failAscension, doTransfer, doRemake, chapterMastery, pushToast, checkAscensionAgainst, resetChapterProgress, syncWallet
} from '../store/game'
import { api, hasUserToken } from '../api'
import { getAscensionSet, getDistractors, buildMaterialCandidates, missingForPurchase } from '../data/ascension'
import { RITUALS, getRitualQuiz } from '../data/ritual'
import { professions } from '../data/professions'
import { tarotList } from '../data/tarot'
import ascendImg from '../assets/ritual/ascend.png'
import transferImg from '../assets/ritual/transfer.png'
import remakeImg from '../assets/ritual/remake.png'

const router = useRouter()
const game = useGame()
const THRESHOLD = 0.8
const tab = ref('ascend')

const altarImgs = { ascend: ascendImg, transfer: transferImg, remake: remakeImg }

const SOURCE_PAIRS = [
  { source: '源堡', pair: ['占卜家', '学徒'] },
  { source: '混沌海', pair: ['观众', '阅读者'] },
  { source: '知识荒野', pair: ['窥秘人', '通识者'] }
]

const pendingRitual = computed(() => RITUALS.find((r) => game.chapterProgress[r.id]?.storyCleared && !game.chapterProgress[r.id]?.cleared))
const allAscended = computed(() => RITUALS.every((r) => game.chapterProgress[r.id]?.cleared))
const nextStoryChapter = computed(() => RITUALS.find((r) => !game.chapterProgress[r.id]?.storyCleared))
const mastery = computed(() => (pendingRitual.value ? chapterMastery(pendingRitual.value.id) : 1))
const masteryPercent = computed(() => Math.round(mastery.value * 100))
const ready = computed(() => !!pendingRitual.value && mastery.value >= THRESHOLD)

const mode = ref('')
const quiz = ref(null)
// 本次仪式所属章节：晋升完成后 pendingRitual 会随 cleared 变化，需缓存展示信息
const activeRitual = ref(null)
const stepIndex = ref(0)
const picked = ref('')
const stepResult = ref(null)
const finished = ref(false)
const success = ref(false)
const failCount = ref(0)
// 全屏仪式演出：'' | 'ascend' | 'backlash'
const fx = ref('')

// ===== 晋升材料提交校验 =====
const submitting = ref(false)     // 是否处于材料提交阶段
const finalizing = ref(false)     // 晋升仪式结算中（防重复提交 + 结算 loading）
const loadingInv = ref(false)     // 正在读取古灵阁背包材料
const submitMode = ref('')        // 玩家选择的目标模式（learn / fun）
const selected = ref([])          // 已勾选的候选材料名
const checkResult = ref(null)     // 最近一次校验结果
const pendingRequired = ref([])   // 校验通过后锁定、待晋升成功时扣除的材料清单
const distractors = ref([])       // 本次提交的干扰材料名（非晋升所需）

// 本次晋升目标套装（魔药 + 主辅材料）
const targetSet = computed(() => (pendingRitual.value ? getAscensionSet(game.profession, pendingRitual.value.to) : null))
// 古灵阁服务端背包（材料真实来源）；离线时降级到本地背包
const serverInv = ref([])
async function loadServerInv() {
  if (!hasUserToken()) return
  try {
    const r = await api.gulingge.inventory()
    serverInv.value = r.data.list || []
  } catch {
    // 离线降级：本地背包；同时提示，避免玩家误以为材料丢失
    pushToast('读取古灵阁背包失败，请检查网络后重试', 'error')
  }
}
// 服务端物品 itemId（职业:序列:potion / main:i / aux:i）→ 材料角色
function roleOf(i) {
  if (i.category === 'potion' || i.type === 'potion') return 'potion'
  const id = i.itemId || ''
  if (id.includes(':main:')) return 'main'
  if (id.includes(':aux:')) return 'aux'
  return i.role || 'material'
}

// 背包中可提交的物品（魔药 + 材料，封印物不参与晋升）
const invSubmitItems = computed(() => {
  if (serverInv.value.length || hasUserToken()) {
    return serverInv.value
      .filter((i) => i.category === 'potion' || i.category === 'material')
      .map((i) => ({ name: i.name, type: i.category, role: roleOf(i), qty: i.quantity }))
  }
  return Object.values(game.inventory.items).filter((i) => i.type === 'potion' || i.type === 'material')
})

// 材料校验用的库存映射：登录走古灵阁服务端背包，未登录降级本地背包
// 同名不同 itemId 的材料按名称累加数量，避免 Object.fromEntries 相互覆盖
const invMap = computed(() => {
  const map = {}
  const list = hasUserToken()
    ? serverInv.value.map((i) => ({ name: i.name, qty: i.quantity }))
    : invSubmitItems.value.map((i) => ({ name: i.name, qty: i.qty }))
  for (const it of list) map[it.name] = (map[it.name] || 0) + Number(it.qty || 0)
  return map
})

const roleIcon = { potion: '⚗', main: '◆', aux: '◇' }

// 候选材料池：本次晋升所需材料（必出，即使尚未持有）+ 背包已有材料 + 4 个干扰项
// 不能只显示已持有材料，否则没买材料时所需项根本不在选项里，玩家永远无法通过校验
const candidateItems = computed(() => {
  if (!pendingRitual.value) return []
  return buildMaterialCandidates(game.profession, pendingRitual.value.to, invSubmitItems.value, distractors.value)
    .map((it) => ({ ...it, icon: roleIcon[it.role] || '◇' }))
})

// 校验失败提示（只说到类别层面，保留解谜感）
const failHints = computed(() => {
  const r = checkResult.value
  if (!r || r.pass) return []
  const hints = []
  if (r.missingPotion) hints.push('缺少魔药')
  if (r.missingMain) hints.push('缺少主材料')
  if (r.missingAux) hints.push('缺少辅助材料')
  if (r.wrong.length) hints.push('提交了与本次晋升无关的材料')
  if (r.insufficient.length) hints.push('部分材料数量不足')
  if (!hints.length) hints.push('材料不全')
  return hints
})

// 进入材料提交阶段（先校验材料，再进入仪式）
async function start(m) {
  if (!ready.value) return
  submitMode.value = m
  submitting.value = true
  selected.value = []
  checkResult.value = null
  loadingInv.value = true
  await loadServerInv()
  loadingInv.value = false
  distractors.value = pendingRitual.value ? getDistractors(game.profession, pendingRitual.value.to, 4, invSubmitItems.value.map((it) => it.name)) : []
}

// 校验通过后进入真正的晋升仪式题目
function beginQuiz(m) {
  mode.value = m
  quiz.value = getRitualQuiz(pendingRitual.value.id, m)
  activeRitual.value = pendingRitual.value
  stepIndex.value = 0; picked.value = ''; stepResult.value = null; finished.value = false; success.value = false; fx.value = ''
}

function toggleSelect(name) {
  const i = selected.value.indexOf(name)
  if (i >= 0) selected.value.splice(i, 1)
  else selected.value.push(name)
}

const checking = ref(false)
async function submitMaterials() {
  if (!pendingRitual.value || checking.value) return
  checking.value = true
  try {
    // 以服务端背包为准：每次校验前刷新，避免玩家刚在古灵阁购齐却读到旧库存
    if (hasUserToken()) await loadServerInv()
    const res = checkAscensionAgainst(invMap.value, game.profession, pendingRitual.value.to, selected.value)
    checkResult.value = res
    if (res.pass) {
      pendingRequired.value = res.required // 校验通过，晋升成功时统一扣除
      submitting.value = false
      beginQuiz(submitMode.value)
    }
  } finally {
    checking.value = false
  }
}

// 未持有/数量不足的材料：引导去古灵阁柜台购买
const needBuy = computed(() => !!checkResult.value && !checkResult.value.pass && checkResult.value.insufficient.length > 0)

// ===== 一键打包所需材料前往古灵阁 =====
const packing = ref(false)
function newKey(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}
async function packAndGo() {
  if (!pendingRitual.value || packing.value) return
  if (!hasUserToken()) {
    pushToast('请先登录后再使用一键打包', 'error')
    return
  }
  packing.value = true
  try {
    await loadServerInv()
    const r = await api.gulingge.ascensionRequirements(game.profession, pendingRitual.value.to)
    const requirements = (r && r.data && r.data.list) || []
    if (!requirements.length) {
      pushToast('未找到本次晋升的配方，请确认职业与序列', 'error')
      return
    }
    const missing = missingForPurchase(requirements, serverInv.value)
    if (!missing.length) {
      pushToast('本次晋升所需材料已齐备，无需购买', 'info')
      return
    }
    // 与购物车现有数量对齐，避免重复点击把同件材料叠加多份
    const cartRes = await api.cart.list()
    const inCart = new Map(((cartRes && cartRes.data && cartRes.data.list) || []).map((c) => [c.itemId, Number(c.quantity) || 0]))
    let addedKinds = 0
    for (const it of missing) {
      const have = inCart.get(it.itemId) || 0
      if (have < it.qty) {
        await api.cart.add(it.itemId, it.qty - have)
        addedKinds += 1
      }
    }
    pushToast(addedKinds ? `已将 ${missing.length} 种晋升材料打包加入购物车` : '所需材料已在购物车中', 'loot')
    router.push({
      path: '/gulingge',
      query: { tab: 'cart', pack: 'ascension', career: game.profession, seq: String(pendingRitual.value.to) }
    })
  } catch (e) {
    pushToast((e && e.message) || '一键打包失败，请稍后重试', 'error')
  } finally {
    packing.value = false
  }
}

// ===== 晋升仪式VIP服务：开通后材料齐全可一键晋升 =====
const vip = ref({ key: 'ascension_vip', name: '晋升仪式VIP服务', price: 888, owned: false })
const buyingVip = ref(false)
const vipAscending = ref(false)
const usedVip = ref(false)

async function loadVip() {
  if (!hasUserToken()) return
  try {
    const r = await api.gulingge.ascensionVip()
    if (r && r.data) vip.value = { ...vip.value, ...r.data }
  } catch { /* 离线/接口不可用：保持未开通，不阻断普通晋升流程 */ }
}

async function buyVip() {
  if (buyingVip.value || vip.value.owned) return
  if (!hasUserToken()) {
    pushToast('请先登录后再购买晋升仪式VIP服务', 'error')
    return
  }
  buyingVip.value = true
  try {
    const r = await api.gulingge.purchaseAscensionVip(newKey('asc-vip'))
    const d = (r && r.data) || {}
    vip.value = { ...vip.value, owned: true }
    await syncWallet()
    pushToast(d.alreadyOwned ? '已开通晋升仪式VIP服务' : `已开通晋升仪式VIP服务 · 花费 ${d.price} 金币`, 'achieve')
  } catch (e) {
    pushToast((e && e.message) || '购买VIP服务失败', 'error')
  } finally {
    buyingVip.value = false
  }
}

// 本次晋升所需材料是否已在古灵阁背包中集齐（VIP一键晋升的前置条件）
const vipMaterialsReady = computed(() => {
  if (!pendingRitual.value) return false
  const set = getAscensionSet(game.profession, pendingRitual.value.to)
  if (!set) return false
  const required = [set.potion, ...set.main, ...set.aux]
  return checkAscensionAgainst(invMap.value, game.profession, pendingRitual.value.to, required).pass
})

// VIP一键晋升：服务端校验VIP权益并扣除全部配方材料，成功后直接完成晋升（免答仪式题）
async function vipInstantAscend() {
  if (!pendingRitual.value || vipAscending.value) return
  if (!vip.value.owned) {
    pushToast('请先购买晋升仪式VIP服务', 'error')
    return
  }
  if (!hasUserToken()) {
    pushToast('请先登录后再使用VIP一键晋升', 'error')
    return
  }
  if (!vipMaterialsReady.value) {
    pushToast('晋升材料尚未集齐，请先购齐材料', 'error')
    return
  }
  const ritual = pendingRitual.value
  vipAscending.value = true
  try {
    await api.gulingge.ascensionVipUpgrade(game.profession, ritual.to, newKey('asc-up'))
    activeRitual.value = ritual
    submitting.value = false
    selected.value = []
    checkResult.value = null
    mode.value = 'vip'
    usedVip.value = true
    completeAscension(ritual.id, ritual.to)
    finished.value = true
    success.value = true
    fx.value = 'ascend'
    setTimeout(() => { if (fx.value === 'ascend') fx.value = '' }, 2600)
  } catch (e) {
    pushToast((e && e.message) || '一键晋升失败，请确认材料齐全', 'error')
    await loadServerInv()
  } finally {
    vipAscending.value = false
  }
}

function backToIntro() {
  submitting.value = false
  selected.value = []
  checkResult.value = null
  distractors.value = []
}

// 掌握度不足时：重打本章剧情（从头复习答题，提升掌握度）
function replayChapter() {
  if (!pendingRitual.value) return
  resetChapterProgress(pendingRitual.value.id)
  router.push('/' + pendingRitual.value.id)
}
function pick(key) {
  if (stepResult.value) return
  picked.value = key
  const s = quiz.value.steps[stepIndex.value]
  stepResult.value = { correct: key === s.answer, answer: s.answer, explain: s.explain }
}
function next() {
  if (!stepResult.value) return
  if (!stepResult.value.correct) {
    failAscension(); failCount.value += 1; finished.value = true; success.value = false
    fx.value = 'backlash'
    setTimeout(() => { if (fx.value === 'backlash') fx.value = '' }, 2200)
    return
  }
  stepIndex.value += 1; picked.value = ''; stepResult.value = null
  if (stepIndex.value >= quiz.value.steps.length) {
    finishAscension()
  }
}

// 晋升成功：扣除材料（服务端权威）+ 完成晋升
async function finishAscension() {
  if (finalizing.value) return
  finalizing.value = true
  try {
    if (hasUserToken()) {
      await api.gulingge.ascensionConsume(game.profession, activeRitual.value.to)
    }
    completeAscension(activeRitual.value.id, activeRitual.value.to)
    finished.value = true; success.value = true
    fx.value = 'ascend'
    setTimeout(() => { if (fx.value === 'ascend') fx.value = '' }, 2600)
  } catch (e) {
    pushToast('材料扣除失败：' + ((e && e.message) || '请确认已在古灵阁购齐材料'), 'error')
    // 材料不足/库存变化：退回材料提交阶段并刷新背包，补齐后可重新走仪式
    mode.value = ''
    quiz.value = null
    stepIndex.value = 0
    picked.value = ''
    stepResult.value = null
    finished.value = false
    success.value = false
    await start(submitMode.value)
  } finally {
    finalizing.value = false
  }
}
function reset() {
  mode.value = ''; quiz.value = null; activeRitual.value = null; stepIndex.value = 0; picked.value = ''
  stepResult.value = null; finished.value = false; success.value = false; fx.value = ''
  submitting.value = false; finalizing.value = false; loadingInv.value = false; submitMode.value = ''; selected.value = []; checkResult.value = null; pendingRequired.value = []; distractors.value = []
  usedVip.value = false
}

const transferTarget = ref('')
const transferConfirm = ref(false)
function transferState(name) {
  if (name === game.profession) return 'current'
  for (const g of SOURCE_PAIRS) if (g.pair.includes(game.profession) && g.pair.includes(name)) return 'adjacent'
  return 'cross'
}
function adjacentSource(name) {
  for (const g of SOURCE_PAIRS) if (g.pair.includes(game.profession) && g.pair.includes(name)) return g.source
  return ''
}
function chooseTransfer(name) {
  if (transferState(name) !== 'adjacent') return
  transferTarget.value = name; transferConfirm.value = true
}
function confirmTransfer() {
  doTransfer(transferTarget.value)
  pushToast(`转职成功 · 你成为了「${transferTarget.value}」`, 'achieve')
  transferConfirm.value = false; transferTarget.value = ''
}

const remakeTarget = ref('')
const remakeConfirm = ref(false)
function chooseRemake(name) {
  if (game.remakeUsed) return
  remakeTarget.value = name; remakeConfirm.value = true
}
function confirmRemake() {
  const res = doRemake(remakeTarget.value)
  if (res.ok) pushToast(`塔罗身份已重塑为「${remakeTarget.value}」`, 'achieve')
  remakeConfirm.value = false; remakeTarget.value = ''
}

const currentProf = computed(() => professions.find((p) => p.name === game.profession) || professions[0])
const currentTarot = computed(() => tarotList.find((t) => t.name === game.tarotIdentity))

// ===== 愚者洞察 · 八门学科掌握度（后端 DKT 洞察，仅作晋升参考，不参与晋升判定） =====
const subjectMastery = ref([])
const masteryLoaded = ref(false)
onMounted(async () => {
  if (!hasUserToken()) return
  // 进入仪式室即同步服务端背包、钱包与VIP状态，供「一键打包」与「VIP一键晋升」使用
  loadServerInv()
  loadVip()
  syncWallet()
  try {
    const r = await api.ai.mastery()
    subjectMastery.value = r.data.mastery || []
    masteryLoaded.value = true
  } catch { /* 未登录 / 后端不可用：静默，不打扰晋升 */ }
})
// 掌握度转百分比（0.5 起步，避免空进度条失真）
function subjectPercent(m) {
  const v = Number(m) || 0.5
  return Math.round(Math.max(0.5, Math.min(1, v)) * 100)
}
function subjectStrong(s) {
  return (Number(s.mastery) || 0) >= THRESHOLD
}
</script>

<template>
  <div class="ritual-page">
    <header class="ritual-head">
      <button class="back" @click="router.push('/sourceburg')">← 返回源堡</button>
      <h2>源堡 · 仪式室</h2>
      <p class="host">教皇 · 埃德加 主持 ｜ 源质之镜前，三座祭坛静候</p>
    </header>

    <div class="mirror">
      <div class="mirror-ring">
        <span class="mirror-label">当前序列</span>
        <span class="mirror-seq">序列 {{ game.sequence }}</span>
      </div>
      <div class="mirror-meta">
        <span>灵性 {{ game.spirituality }} / {{ game.spiritualityMax }}</span>
        <span>失控值 {{ game.lossOfControl }}</span>
        <span>积分 {{ game.score }}</span>
      </div>
    </div>

    <!-- 愚者洞察 · 八门学科掌握度（AI 知识追踪，登录即显示，常驻仪式室） -->
    <div v-if="masteryLoaded" class="subject-insight subject-insight-top">
      <div class="insight-title">
        <h4>愚者洞察 · 八门学科（AI 知识追踪）</h4>
        <p>灰雾低语，为你指明尚未纯熟的途径</p>
      </div>
      <div class="subject-grid">
        <div v-for="s in subjectMastery" :key="s.kpId" class="subject-item" :class="{ strong: subjectStrong(s) }">
          <div class="subject-head">
            <span class="subject-name">{{ s.name }}</span>
            <span class="subject-pct">{{ subjectPercent(s.mastery) }}%</span>
          </div>
          <div class="subject-bar"><i :style="{ width: subjectPercent(s.mastery) + '%' }"></i></div>
        </div>
      </div>
    </div>

    <nav class="altars">
      <button class="altar" :class="{ active: tab === 'ascend' }" @click="tab = 'ascend'">晋升坛</button>
      <button class="altar" :class="{ active: tab === 'transfer' }" @click="tab = 'transfer'">转职坛</button>
      <button class="altar" :class="{ active: tab === 'remake' }" @click="tab = 'remake'">重塑坛</button>
    </nav>

    <!-- 晋升坛 -->
    <section v-if="tab === 'ascend'" class="altar-panel">
      <figure class="altar-banner">
        <img :src="altarImgs.ascend" alt="晋升坛" />
        <figcaption>晋升坛 · 教皇 埃德加主持</figcaption>
      </figure>
      <div v-if="allAscended" class="ritual-empty">
        <div class="empty-mark">✦</div>
        <p>第一~七章晋升仪式已全部完成。</p>
        <p class="sub">终章「愚者」的晋升与结局，仍在第八章剧情之内等你。</p>
      </div>
      <div v-else-if="!pendingRitual" class="ritual-empty">
        <div class="empty-mark">◌</div>
        <p>晋升坛尚未点亮。</p>
        <p class="sub">请先完成{{ nextStoryChapter ? nextStoryChapter.no : '当前' }}剧情，抵达结尾的「前往仪式室」引导。</p>
      </div>

      <template v-else>
        <!-- 材料提交校验 -->
        <div v-if="submitting" class="submit-panel">
          <div class="submit-head">
            <span class="intro-no">{{ pendingRitual.no }}</span>
            <div>
              <h3>晋升序列 {{ pendingRitual.to }} · {{ targetSet ? targetSet.name : '' }}</h3>
              <p class="intro-seq">序列 {{ pendingRitual.from }} → 序列 {{ pendingRitual.to }}</p>
            </div>
          </div>

          <!-- 提示仅给序列名称，不透露材料清单 -->
          <p class="submit-hint">材料之名已隐于灰雾。请前往藏书室「途径全典」查阅本次晋升所需，并在古灵阁柜台购齐材料后，再回到此处勾选提交。</p>

          <!-- VIP 一键晋升 -->
          <div v-if="vip.owned" class="vip-bar">
            <span>✦ 晋升仪式VIP服务已开通{{ vipMaterialsReady ? '，材料已齐全，可一键晋升' : '，材料尚未齐全' }}</span>
            <button class="btn-gold" :disabled="vipAscending || !vipMaterialsReady" @click="vipInstantAscend">
              {{ vipAscending ? '晋升中…' : (vipMaterialsReady ? '一键晋升' : '材料未齐') }}
            </button>
          </div>

          <!-- 候选材料：本次所需材料（必出）+ 背包已有材料 + 干扰项 -->
          <div class="pick-list">
            <p class="pick-title">勾选本次晋升所需（可多选，选项含干扰项）</p>
            <div v-if="loadingInv" class="pick-empty">灰雾翻涌，正在读取背包中的材料……</div>
            <div v-else-if="candidateItems.length" class="pick-grid">
              <button v-for="it in candidateItems" :key="it.name" class="pick-item"
                :class="{ on: selected.includes(it.name) }" @click="toggleSelect(it.name)">
                <span class="pick-icon">{{ it.icon }}</span>
                <span class="pick-name">{{ it.name }}</span>
                <span v-if="it.owned" class="pick-qty">×{{ it.qty }}</span>
                <span v-else class="pick-lack">未持有</span>
              </button>
            </div>
            <div v-else class="pick-empty">未能读取本次晋升的配方，请确认职业与序列后重试。</div>
          </div>

          <!-- 校验失败提示 -->
          <div v-if="checkResult && !checkResult.pass" class="check-fail">
            <p v-for="h in failHints" :key="h">· {{ h }}</p>
            <p v-if="needBuy" class="cf-sub">标为「未持有」的材料需前往古灵阁柜台购买，购齐后再回来勾选提交。</p>
            <p v-else class="cf-sub">材料不全或有误，可前往藏书室查阅晋升资料后重试。</p>
            <button v-if="needBuy" class="btn-gold" :disabled="packing" @click="packAndGo">{{ packing ? '打包中…' : '一键打包前往古灵阁购买' }}</button>
          </div>

          <div class="submit-actions">
            <button class="btn-gold" :disabled="!selected.length || checking" @click="submitMaterials">{{ checking ? '校验中…' : '提交校验' }}</button>
            <button class="btn-ghost" :disabled="packing" @click="packAndGo">{{ packing ? '打包中…' : '一键打包所需材料前往古灵阁' }}</button>
            <button class="btn-ghost" @click="router.push('/library/compendium')">前往藏书室查资料</button>
            <button class="btn-ghost" @click="backToIntro">返回</button>
          </div>
        </div>

        <div v-else-if="!mode" class="ascend-intro">
          <div class="intro-head">
            <span class="intro-no">{{ pendingRitual.no }}</span>
            <div>
              <h3>{{ pendingRitual.title }} · 晋升仪式</h3>
              <p class="intro-seq">序列 {{ pendingRitual.from }} → 序列 {{ pendingRitual.to }}</p>
            </div>
          </div>
          <p class="intro-host">主持人：{{ pendingRitual.host }}（{{ pendingRitual.hostTitle }}）</p>

          <div class="mastery" :class="{ fail: !ready }">
            <div class="mastery-bar"><i :style="{ width: masteryPercent + '%' }"></i></div>
            <span>本章掌握度 {{ masteryPercent }}%</span>
            <em>{{ ready ? '（已达标）' : '（需 ≥ ' + Math.round(THRESHOLD * 100) + '%）' }}</em>
          </div>

          <div v-if="!ready" class="mastery-warn">
            <p>掌握度不足，建议前往封印室（错题本）复习本章知识点，或重打本章剧情提升掌握度。</p>
            <button class="btn-ghost" @click="replayChapter">重打本章复习</button>
          </div>

          <!-- 晋升仪式VIP服务：购买入口 + 材料齐全后一键晋升 -->
          <div class="vip-box" :class="{ owned: vip.owned }">
            <div class="vip-info">
              <b>✦ {{ vip.name }}</b>
              <span v-if="vip.owned">已开通 · 材料齐全后可一键完成晋升（仍消耗材料）</span>
              <span v-else>开通后，材料齐全即可一键完成晋升（免答仪式题，仍消耗材料）</span>
            </div>
            <div v-if="!vip.owned" class="vip-buy">
              <span class="vip-price">{{ vip.price }} 金币</span>
              <button class="btn-gold" :disabled="buyingVip" @click="buyVip">{{ buyingVip ? '开通中…' : '购买VIP服务' }}</button>
            </div>
            <div v-else class="vip-buy">
              <button class="btn-gold" :disabled="vipAscending || !vipMaterialsReady" @click="vipInstantAscend">
                {{ vipAscending ? '晋升中…' : (vipMaterialsReady ? '一键晋升' : '材料未齐') }}
              </button>
            </div>
          </div>
          <p v-if="vip.owned && !vipMaterialsReady" class="vip-tip">晋升材料尚未集齐，可进入下方仪式步骤查看缺少哪些材料，或使用一键打包前往古灵阁购买。</p>

          <div class="mode-choose">
            <button class="mode-btn" :disabled="!ready" @click="start('learn')"><b>学习模式</b><span>晋升综合题 · 多步推导</span></button>
            <button class="mode-btn" :disabled="!ready" @click="start('fun')"><b>娱乐模式</b><span>仪式步骤 · 按序解谜</span></button>
          </div>
        </div>

        <div v-else-if="finalizing" class="ritual-empty">
          <div class="empty-mark">✦</div>
          <p>灰雾翻涌，正在举行晋升仪式……</p>
        </div>

        <div v-else-if="!finished" class="quiz">
          <div class="quiz-head"><span>{{ mode === 'learn' ? '晋升综合题' : '仪式步骤' }}</span><span>第 {{ stepIndex + 1 }} / {{ quiz.steps.length }} 步</span></div>
          <p class="quiz-question">{{ quiz.steps[stepIndex].question }}</p>
          <div class="quiz-options">
            <button v-for="opt in quiz.steps[stepIndex].options" :key="opt.key" class="quiz-opt"
              :class="{ correct: stepResult && opt.key === stepResult.answer, wrong: stepResult && picked === opt.key && opt.key !== stepResult.answer, picked: picked === opt.key }"
              :disabled="!!stepResult" @click="pick(opt.key)">
              <span class="opt-key">{{ opt.key }}</span><span class="opt-text">{{ opt.text }}</span>
            </button>
          </div>
          <div v-if="stepResult" class="quiz-feedback" :class="{ ok: stepResult.correct, no: !stepResult.correct }">
            <p>{{ stepResult.explain }}</p>
            <button class="btn-gold" @click="next">{{ stepResult.correct ? (stepIndex + 1 >= quiz.steps.length ? '完成仪式' : '下一步') : '接受反噬' }}</button>
          </div>
        </div>

        <div v-else class="ritual-result" :class="success ? 'ok' : 'no'">
          <template v-if="success">
            <div class="result-mark">✦</div>
            <h3>晋升仪式完成</h3>
            <p>你已晋升至 <b>序列 {{ game.sequence }}</b>，灵性回满，积分 +500。</p>
            <p v-if="usedVip" class="sub">晋升仪式VIP服务已代为完成仪式，材料已扣除。</p>
            <p class="sub">{{ activeRitual ? activeRitual.no : '' }}已解锁下一章，可前往章节地图继续旅程。</p>
            <button class="btn-gold" @click="router.push('/chapter-select')">前往章节地图</button>
            <button class="btn-ghost" @click="reset">留在此地</button>
          </template>
          <template v-else>
            <div class="result-mark">✕</div>
            <h3>魔药反噬</h3>
            <p>灰雾暴涨，你的失控值 <b>+15</b>（当前 {{ game.lossOfControl }}）。序列未变，进度未清。</p>
            <p v-if="failCount >= 3" class="sub">灰雾已浸染灵体，建议前往封印室复习后再试。</p>
            <button class="btn-gold" @click="reset">重新举行仪式</button>
          </template>
        </div>
      </template>
    </section>

    <!-- 转职坛 -->
    <section v-else-if="tab === 'transfer'" class="altar-panel">
      <figure class="altar-banner">
        <img :src="altarImgs.transfer" alt="转职坛" />
        <figcaption>转职坛 · 战车 罗兰主持</figcaption>
      </figure>
      <div class="panel-title"><h3>转职坛</h3><p>战车 · 罗兰 主持 ｜ 仅同源质途径可相邻转职</p></div>
      <div class="current-line">当前职业：<b>{{ game.profession }}</b>（{{ currentProf.pathway }} · {{ currentProf.subject }}）</div>
      <p class="tip">相邻转职保留 50% 序列进度、灵性清零、失控值保留；跨界转职需稀有道具，序列归零。</p>
      <div class="prof-grid">
        <button v-for="p in professions" :key="p.name" class="prof-card" :class="transferState(p.name)" :disabled="transferState(p.name) !== 'adjacent'" @click="chooseTransfer(p.name)">
          <b>{{ p.name }}</b><span>{{ p.subject }}</span>
          <em v-if="transferState(p.name) === 'current'">当前</em>
          <em v-else-if="transferState(p.name) === 'adjacent'">相邻 · {{ adjacentSource(p.name) }}</em>
          <em v-else>跨界 · 需道具</em>
        </button>
      </div>
    </section>

    <!-- 重塑坛 -->
    <section v-else class="altar-panel">
      <figure class="altar-banner">
        <img :src="altarImgs.remake" alt="重塑坛" />
        <figcaption>重塑坛 · 愚者亲自主持</figcaption>
      </figure>
      <div class="panel-title"><h3>重塑坛</h3><p>重塑塔罗身份 ｜ 本纪仅可举行一次</p></div>
      <div class="current-line">当前塔罗身份：<b>{{ currentTarot ? currentTarot.name : '—' }}</b><span v-if="currentTarot">（{{ currentTarot.symbol }}）</span></div>
      <p class="tip" :class="{ used: game.remakeUsed }">{{ game.remakeUsed ? '重塑仪式本纪已举行，无法再次重塑。' : '重塑后塔罗牌形象与角色六维偏向同步更新，请谨慎抉择。' }}</p>
      <div class="tarot-grid" :class="{ locked: game.remakeUsed }">
        <button v-for="t in tarotList" :key="t.name" class="tarot-card" :class="{ current: t.name === game.tarotIdentity }" :disabled="game.remakeUsed" @click="chooseRemake(t.name)">
          <img :src="t.img" :alt="t.name" /><span>{{ t.roman }} · {{ t.name }}</span>
        </button>
      </div>
    </section>

    <transition name="fade">
      <div v-if="transferConfirm" class="confirm-mask" @click.self="transferConfirm = false">
        <div class="confirm-box danger">
          <h3>确认转职？</h3>
          <p>转职为「{{ transferTarget }}」的代价：</p>
          <ul>
            <li>保留 50% 序列进度（当前序列 {{ game.sequence }}）</li>
            <li>灵性清零</li>
            <li>失控值保留（{{ game.lossOfControl }}）</li>
            <li>原途径能力永久失去</li>
          </ul>
          <p class="warn">⚠ 此操作不可逆</p>
          <div class="confirm-actions"><button class="btn-danger" @click="confirmTransfer">确认转职</button><button class="btn-ghost" @click="transferConfirm = false">再想想</button></div>
        </div>
      </div>
    </transition>

    <transition name="fade">
      <div v-if="remakeConfirm" class="confirm-mask" @click.self="remakeConfirm = false">
        <div class="confirm-box">
          <h3>确认重塑塔罗身份？</h3>
          <p>重塑为「{{ remakeTarget }}」后，塔罗牌形象与角色六维偏向将同步更新，本纪仅此一次。</p>
          <div class="confirm-actions"><button class="btn-gold" @click="confirmRemake">确认重塑</button><button class="btn-ghost" @click="remakeConfirm = false">再想想</button></div>
        </div>
      </div>
    </transition>

    <!-- 全屏晋升 / 反噬演出 -->
    <transition name="fx">
      <div v-if="fx" class="ritual-fx" :class="fx">
        <div class="fx-particles">
          <i v-for="n in 18" :key="n" :style="{ left: ((n * 53) % 100) + '%', animationDelay: (n * 0.13) + 's', animationDuration: (1.3 + (n % 5) * 0.35) + 's' }"></i>
        </div>
        <template v-if="fx === 'ascend'">
          <img class="fx-altar" :src="altarImgs.ascend" alt="" />
          <div class="fx-title">晋 升 成 功</div>
          <div class="fx-seq"><span>序列 {{ activeRitual ? activeRitual.from : '—' }}</span><em>→</em><b>序列 {{ activeRitual ? activeRitual.to : '—' }}</b></div>
          <div class="fx-sub">灵性回满 · 积分 +500 · {{ activeRitual ? activeRitual.no : '' }}已解锁</div>
        </template>
        <template v-else>
          <div class="fx-title backlash">魔 药 反 噬</div>
          <div class="fx-seq"><b>+15</b><em>失控</em></div>
          <div class="fx-sub">灰雾暴涨 · 序列未变 · 可重新举行仪式</div>
        </template>
      </div>
    </transition>
  </div>
</template>

<style scoped>
.ritual-page { height: 100vh; overflow-y: auto; -webkit-overflow-scrolling: touch; padding: 22px clamp(14px,4vw,40px) 60px; background: radial-gradient(ellipse at 50% 0%, rgba(120,90,200,.12), transparent 55%), linear-gradient(180deg,#19171d,#100f14); color: var(--paper); }
.ritual-head { text-align: center; position: relative; margin-bottom: 18px; }
.back { position: absolute; left: 0; top: 4px; color: var(--muted-light); font-size: 13px; }
.back:hover { color: var(--gold-bright); }
.ritual-head h2 { font-size: 24px; letter-spacing: 6px; color: var(--gold-bright); margin: 0; }
.ritual-head .host { font-size: 12px; color: var(--muted); letter-spacing: 2px; margin-top: 6px; }
.mirror { display: flex; align-items: center; justify-content: center; gap: 22px; margin: 0 auto 18px; padding: 16px 24px; width: min(520px,100%); border: 1px solid var(--gold-dim); border-radius: 14px; background: radial-gradient(circle, rgba(120,90,200,.16), rgba(120,90,200,.03) 70%); }
.mirror-ring { display: flex; flex-direction: column; align-items: center; justify-content: center; width: 96px; height: 96px; border-radius: 50%; border: 2px solid var(--gold-dim); flex-shrink: 0; box-shadow: 0 0 22px rgba(201,164,92,.25); }
.mirror-label { font-size: 11px; color: var(--muted); letter-spacing: 2px; }
.mirror-seq { font-size: 18px; color: var(--gold-bright); margin-top: 3px; }
.mirror-meta { display: flex; flex-direction: column; gap: 6px; font-size: 12px; color: var(--muted-light); }
.altars { display: flex; gap: 8px; justify-content: center; margin-bottom: 18px; }
.altar { padding: 9px 22px; font-size: 14px; letter-spacing: 3px; color: var(--muted-light); border: 1px solid rgba(138,138,146,.35); border-radius: 22px; transition: color .18s ease, border-color .18s ease, background .18s ease; }
.altar:hover { color: var(--gold-bright); border-color: var(--gold); }
.altar.active { color: var(--gold-bright); border-color: var(--gold); background: rgba(201,164,92,.14); }
.altar-panel { width: min(880px,100%); margin: 0 auto; padding: 22px 24px; border-radius: 16px; background: rgba(26,24,32,.6); border: 1px solid rgba(138,138,146,.25); }
.altar-banner { margin: 0 0 18px; border-radius: 12px; overflow: hidden; border: 1px solid var(--gold-dim); background: radial-gradient(circle at 50% 40%, rgba(120,90,200,.16), rgba(16,15,20,.6)); box-shadow: 0 8px 24px rgba(0,0,0,.4), 0 0 18px rgba(120,90,200,.12); }
.altar-banner img { display: block; width: 100%; height: auto; max-height: 420px; object-fit: contain; filter: saturate(1.05) brightness(.97); }
.altar-banner figcaption { padding: 10px 14px 12px; font-size: 12px; letter-spacing: 3px; color: #f4e6c0; text-align: center; background: rgba(16,15,20,.72); }
.ritual-empty { text-align: center; padding: 40px 20px; }
.empty-mark { font-size: 34px; color: var(--gold); margin-bottom: 10px; }
.ritual-empty p { font-size: 15px; color: var(--muted-light); margin: 6px 0; }
.ritual-empty .sub { font-size: 12px; color: var(--muted); }
.ascend-intro { text-align: center; }
.intro-head { display: flex; align-items: center; justify-content: center; gap: 14px; margin-bottom: 8px; }
.intro-no { font-size: 15px; color: var(--gold); letter-spacing: 2px; padding: 6px 12px; border: 1px solid var(--gold-dim); border-radius: 8px; }
.intro-head h3 { font-size: 18px; letter-spacing: 2px; color: var(--paper); margin: 0 0 3px; }
.intro-seq { font-size: 13px; color: var(--gold-bright); margin: 0; }
.intro-host { font-size: 12px; color: var(--muted); margin: 4px 0 16px; }
.mastery { display: flex; align-items: center; justify-content: center; gap: 10px; font-size: 13px; color: var(--muted-light); margin-bottom: 8px; }
.mastery-bar { width: 180px; height: 8px; border-radius: 4px; background: rgba(138,138,146,.25); overflow: hidden; }
.mastery-bar i { display: block; height: 100%; background: var(--gold); transition: width .3s ease; }
.mastery.fail .mastery-bar i { background: #c96; }
.mastery em { font-style: normal; font-size: 11px; }
.mastery.fail em { color: #d08d8d; }
.mastery-warn { font-size: 12px; color: #d08d8d; margin: 0 0 14px; }
.mastery-warn p { margin: 0 0 8px; }
.mode-choose { display: flex; gap: 12px; justify-content: center; margin-top: 14px; }
.mode-btn { display: flex; flex-direction: column; gap: 4px; align-items: center; padding: 16px 26px; border-radius: 12px; cursor: pointer; border: 1px solid var(--gold-dim); background: rgba(201,164,92,.08); transition: transform .18s ease, background .18s ease, box-shadow .18s ease; }
.mode-btn b { font-size: 15px; letter-spacing: 2px; color: var(--gold-bright); }
.mode-btn span { font-size: 11px; color: var(--muted); }
.mode-btn:hover:not(:disabled) { transform: translateY(-2px); background: rgba(201,164,92,.18); }
.mode-btn:disabled { opacity: .4; cursor: not-allowed; }
.quiz { text-align: center; }
.quiz-head { display: flex; justify-content: space-between; font-size: 12px; color: var(--muted); margin-bottom: 12px; }
.quiz-question { font-size: 16px; line-height: 1.7; color: var(--paper); margin: 0 0 18px; }
.quiz-options { display: flex; flex-direction: column; gap: 10px; max-width: 520px; margin: 0 auto; }
.quiz-opt { display: flex; align-items: center; gap: 12px; text-align: left; padding: 12px 16px; border-radius: 10px; cursor: pointer; border: 1px solid rgba(138,138,146,.3); background: rgba(138,138,146,.05); transition: border-color .15s ease, background .15s ease; }
.quiz-opt:hover:not(:disabled) { border-color: var(--gold); }
.quiz-opt.picked { border-color: var(--gold); }
.quiz-opt.correct { border-color: #6aa06a; background: rgba(106,160,106,.15); }
.quiz-opt.wrong { border-color: #c05656; background: rgba(192,86,86,.15); }
.opt-key { color: var(--gold); font-size: 14px; flex-shrink: 0; }
.opt-text { color: var(--paper); font-size: 14px; line-height: 1.5; }
.quiz-feedback { margin-top: 16px; }
.quiz-feedback.ok p { color: #9ccc9c; }
.quiz-feedback.no p { color: #e09090; }
.quiz-feedback p { font-size: 13px; line-height: 1.6; margin: 0 0 12px; }
.ritual-result { text-align: center; padding: 20px 0; }
.result-mark { font-size: 42px; margin-bottom: 10px; }
.ritual-result.ok .result-mark { color: var(--gold); }
.ritual-result.no .result-mark { color: #c05656; }
.ritual-result h3 { font-size: 20px; letter-spacing: 3px; margin: 0 0 10px; }
.ritual-result p { font-size: 14px; color: var(--muted-light); line-height: 1.7; margin: 6px 0; }
.ritual-result p b { color: var(--gold-bright); }
.ritual-result .sub { font-size: 12px; color: var(--muted); }
.panel-title { text-align: center; margin-bottom: 12px; }
.panel-title h3 { font-size: 18px; letter-spacing: 4px; color: var(--gold-bright); margin: 0 0 4px; }
.panel-title p { font-size: 12px; color: var(--muted); }
.current-line { text-align: center; font-size: 14px; color: var(--muted-light); margin-bottom: 10px; }
.current-line b { color: var(--gold-bright); }
.tip { text-align: center; font-size: 12px; color: var(--muted); margin: 0 0 16px; }
.tip.used { color: #d08d8d; }
.prof-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; }
.prof-card { display: flex; flex-direction: column; gap: 3px; align-items: center; padding: 14px 10px; border-radius: 10px; border: 1px solid rgba(138,138,146,.3); background: rgba(138,138,146,.05); cursor: pointer; transition: border-color .15s ease, background .15s ease; }
.prof-card b { color: var(--paper); font-size: 15px; }
.prof-card span { font-size: 11px; color: var(--muted); }
.prof-card em { font-style: normal; font-size: 10px; color: var(--muted); }
.prof-card.current { border-color: var(--gold); background: rgba(201,164,92,.1); }
.prof-card.adjacent { border-color: var(--gold-dim); }
.prof-card.adjacent:hover { background: rgba(201,164,92,.18); }
.prof-card.cross { opacity: .45; cursor: not-allowed; }
.tarot-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(90px, 1fr)); gap: 10px; }
.tarot-grid.locked { opacity: .5; pointer-events: none; }
.tarot-card { display: flex; flex-direction: column; align-items: center; gap: 5px; padding: 8px; border-radius: 10px; border: 1px solid rgba(138,138,146,.25); background: rgba(138,138,146,.04); cursor: pointer; transition: border-color .15s ease; }
.tarot-card img { width: 100%; aspect-ratio: 3/5; object-fit: cover; border-radius: 6px; }
.tarot-card span { font-size: 10px; color: var(--muted-light); }
.tarot-card.current { border-color: var(--gold); }
.tarot-card:hover:not(:disabled) { border-color: var(--gold); }
.btn-gold { padding: 10px 26px; border-radius: 20px; cursor: pointer; font-size: 14px; letter-spacing: 2px; color: #1a1a1a; background: var(--gold); border: none; margin: 6px; transition: filter .18s ease; }
.btn-gold:hover { filter: brightness(1.1); }
.btn-ghost { padding: 9px 20px; border-radius: 18px; cursor: pointer; font-size: 13px; color: var(--muted-light); background: transparent; border: 1px solid rgba(138,138,146,.4); margin: 6px; }

/* 材料提交校验 */
.submit-panel { text-align: center; }
.submit-head { display: flex; align-items: center; justify-content: center; gap: 14px; margin-bottom: 14px; }
.submit-head h3 { font-size: 18px; letter-spacing: 2px; color: var(--gold-bright); margin: 0 0 3px; }
.submit-hint { max-width: 560px; margin: 0 auto 16px; font-size: 12px; color: var(--muted); letter-spacing: 1px; line-height: 1.7; }
.target-list { text-align: left; max-width: 560px; margin: 0 auto 16px; padding: 14px 16px; border: 1px solid rgba(201,164,92,.3); border-radius: 12px; background: rgba(201,164,92,.05); }
.tl-group { display: flex; gap: 12px; padding: 7px 0; border-bottom: 1px dashed rgba(201,164,92,.18); }
.tl-group:last-child { border-bottom: none; }
.tl-label { flex-shrink: 0; width: 64px; font-size: 12px; color: var(--gold); letter-spacing: 2px; }
.tl-name { font-size: 13px; color: var(--paper); line-height: 1.7; }
.pick-list { margin-bottom: 14px; }
.pick-title { font-size: 12px; color: var(--muted); letter-spacing: 2px; margin: 0 0 10px; }
.pick-grid { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; max-width: 640px; margin: 0 auto; }
.pick-item { display: flex; align-items: center; gap: 8px; padding: 9px 14px; border-radius: 20px; border: 1px solid rgba(138,138,146,.35); background: rgba(138,138,146,.05); cursor: pointer; transition: border-color .15s ease, background .15s ease; }
.pick-item:hover { border-color: var(--gold); }
.pick-item.on { border-color: var(--gold); background: rgba(201,164,92,.18); box-shadow: 0 0 10px rgba(201,164,92,.25); }
.pick-icon { color: var(--gold); font-size: 13px; }
.pick-name { font-size: 13px; color: var(--paper); }
.pick-qty { font-size: 11px; color: var(--gold-bright); }
.pick-lack { font-size: 10px; color: #b98a8a; padding: 1px 6px; border: 1px solid rgba(185,138,138,.45); border-radius: 9px; }
.pick-empty { font-size: 12px; color: var(--muted); padding: 12px; }
.check-fail { max-width: 560px; margin: 0 auto 14px; padding: 12px 16px; border: 1px solid rgba(192,86,86,.5); border-radius: 10px; background: rgba(192,86,86,.1); }
.check-fail p { font-size: 13px; color: #e09090; margin: 4px 0; }
.check-fail .cf-sub { font-size: 12px; color: var(--muted-light); margin-top: 8px; }
.submit-actions { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; }
.vip-box { display: flex; align-items: center; justify-content: center; gap: 16px; flex-wrap: wrap; max-width: 640px; margin: 14px auto 0; padding: 12px 16px; border: 1px solid rgba(201,164,92,.4); border-radius: 12px; background: linear-gradient(180deg, rgba(201,164,92,.12), rgba(201,164,92,.04)); text-align: left; }
.vip-box.owned { border-color: var(--gold); box-shadow: 0 0 14px rgba(201,164,92,.18); }
.vip-info { flex: 1; min-width: 220px; display: flex; flex-direction: column; gap: 4px; }
.vip-info b { font-size: 14px; letter-spacing: 2px; color: var(--gold-bright); }
.vip-info span { font-size: 11px; color: var(--muted-light); line-height: 1.5; }
.vip-buy { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
.vip-price { font-size: 13px; color: var(--gold-bright); letter-spacing: 1px; }
.vip-tip { max-width: 640px; margin: 8px auto 0; font-size: 11px; color: var(--muted); text-align: center; line-height: 1.6; }
.vip-bar { display: flex; align-items: center; justify-content: center; gap: 14px; flex-wrap: wrap; max-width: 640px; margin: 0 auto 14px; padding: 10px 14px; border: 1px solid rgba(201,164,92,.45); border-radius: 10px; background: rgba(201,164,92,.1); font-size: 12px; color: var(--gold-bright); }
.vip-bar .btn-gold { margin: 0; }
.btn-gold:disabled { opacity: .4; cursor: not-allowed; filter: none; }
.btn-danger { padding: 10px 26px; border-radius: 20px; cursor: pointer; font-size: 14px; letter-spacing: 2px; color: #fff; background: #b03a3a; border: none; margin: 6px; }
.confirm-mask { position: fixed; inset: 0; z-index: 96; background: rgba(10,10,14,.8); display: flex; align-items: center; justify-content: center; padding: 20px; }
.confirm-box { width: min(400px,100%); padding: 24px; border-radius: 14px; background: #1e1c22; border: 1px solid var(--gold-dim); text-align: center; }
.confirm-box.danger { border-color: #a04545; }
.confirm-box h3 { font-size: 18px; letter-spacing: 2px; color: var(--gold-bright); margin: 0 0 12px; }
.confirm-box.danger h3 { color: #d08d8d; }
.confirm-box p { font-size: 13px; color: var(--muted-light); margin: 8px 0; line-height: 1.6; }
.confirm-box ul { text-align: left; font-size: 13px; color: var(--muted-light); line-height: 1.9; margin: 8px 0; padding-left: 20px; }
.confirm-box .warn { color: #d08d8d; font-weight: 600; }
.confirm-actions { margin-top: 14px; }

/* 全屏晋升 / 反噬演出 */
.ritual-fx { position: fixed; inset: 0; z-index: 120; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; overflow: hidden; padding: 30px; text-align: center; }
.ritual-fx.ascend { background: radial-gradient(circle at 50% 40%, rgba(201,164,92,.34), rgba(20,16,24,.97) 68%); }
.ritual-fx.backlash { background: radial-gradient(circle at 50% 50%, rgba(120,40,60,.4), rgba(16,14,20,.98) 70%); animation: fxShake .5s ease-in-out; }
.fx-altar { width: min(320px, 72vw); height: auto; max-height: 240px; object-fit: contain; border-radius: 12px; border: 1px solid var(--gold); box-shadow: 0 0 40px rgba(201,164,92,.6); animation: fxGlow 1.6s ease-in-out infinite; }
.fx-title { font-size: 42px; letter-spacing: 10px; color: var(--gold-bright); text-shadow: 0 0 24px rgba(201,164,92,.9); animation: fxPop .6s cubic-bezier(.2,1.4,.4,1) both; }
.fx-title.backlash { color: #e06868; text-shadow: 0 0 24px rgba(192,86,86,.9); }
.fx-seq { display: flex; align-items: center; gap: 16px; font-size: 24px; }
.fx-seq span { color: var(--muted); text-decoration: line-through; opacity: .7; }
.fx-seq b { color: var(--gold-bright); font-size: 34px; text-shadow: 0 0 18px rgba(201,164,92,.8); }
.ritual-fx.backlash .fx-seq b { color: #e06868; text-shadow: 0 0 18px rgba(192,86,86,.8); }
.fx-seq em { font-style: normal; color: var(--muted); }
.fx-sub { font-size: 14px; color: var(--muted-light); letter-spacing: 2px; }
.fx-particles i { position: absolute; bottom: -12px; width: 6px; height: 6px; border-radius: 50%; background: var(--gold); box-shadow: 0 0 10px rgba(201,164,92,.9); opacity: 0; animation-name: fxRise; animation-timing-function: ease-out; animation-iteration-count: infinite; }
.ritual-fx.backlash .fx-particles i { background: #7a6a8a; box-shadow: 0 0 10px rgba(120,90,200,.7); }

@keyframes fxPop { from { opacity: 0; transform: scale(.6); } to { opacity: 1; transform: scale(1); } }
@keyframes fxGlow { 0%,100% { box-shadow: 0 0 30px rgba(201,164,92,.5); } 50% { box-shadow: 0 0 70px rgba(201,164,92,.95); } }
@keyframes fxRise { 0% { transform: translateY(0); opacity: 0; } 15% { opacity: 1; } 100% { transform: translateY(-110vh); opacity: 0; } }
@keyframes fxShake { 0%,100% { transform: translate(0); } 20% { transform: translate(-10px,4px); } 40% { transform: translate(10px,-4px); } 60% { transform: translate(-6px,2px); } 80% { transform: translate(6px,-2px); } }

.fx-enter-active { transition: opacity .35s ease; }
.fx-leave-active { transition: opacity .5s ease; }
.fx-enter-from, .fx-leave-to { opacity: 0; }

/* 愚者洞察 · 八门学科掌握度（仅作晋升参考，不参与判定） */
.subject-insight-top { margin: 0 auto 16px; }
.subject-insight { max-width: 640px; margin: 16px auto 0; padding: 16px 18px; text-align: left; border: 1px solid rgba(90,122,154,.35); border-radius: 12px; background: radial-gradient(circle at 50% 0%, rgba(90,122,154,.12), transparent 60%), rgba(20,19,26,.5); }
.insight-title { text-align: center; margin-bottom: 14px; }
.insight-title h4 { margin: 0 0 4px; font-size: 15px; letter-spacing: 3px; color: var(--spirit); }
.insight-title p { margin: 0; font-size: 11px; color: var(--muted); letter-spacing: 1px; }
.subject-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 12px 16px; }
.subject-item { padding: 8px 10px; border-radius: 8px; border: 1px solid rgba(138,138,146,.18); background: rgba(138,138,146,.04); }
.subject-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 6px; }
.subject-name { font-size: 12px; color: var(--muted-light); letter-spacing: 1px; }
.subject-pct { font-size: 11px; color: var(--muted); }
.subject-bar { height: 6px; border-radius: 3px; background: rgba(138,138,146,.2); overflow: hidden; }
.subject-bar i { display: block; height: 100%; background: #c96; transition: width .3s ease; }
.subject-item.strong .subject-bar i { background: var(--gold); }
.subject-item.strong .subject-pct { color: var(--gold-bright); }
.subject-item.strong .subject-name { color: var(--paper); }
</style>
