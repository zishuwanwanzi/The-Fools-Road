import { reactive, watch } from 'vue'
import { achievementList, abilityConfig } from '../data/achievements'
import { buildLoot, getAscensionSet } from '../data/ascension'
import { ritualById, RITUALS } from '../data/ritual'
import { api, hasUserToken, reportTaskEvent } from '../api'

const STORAGE_KEY = 'fool_road_save_v1'

const defaultState = {
  account: '',
  password: '',
  nickname: '',
  modernIdentity: '',
  tarotIdentity: '',
  mode: 'learn',       // learn / fun
  difficulty: 'casual', // casual / hardcore
  profession: '',
  progress: 'opening',  // opening / login / nickname / modern / tarot / mode / profession / prologue / sourceburg / prologue_end
  guideSeen: false,     // 是否已阅读玩家指导
  prologueCleared: false,
  // 章节进度：{ chapter1: { scene, line, cleared, storyCleared } }
  // scene/line 为续玩位置；storyCleared 为剧情已读完（待晋升）；cleared 为晋升完成（真正通关、解锁下一章）
  chapterProgress: {},
  // 仪式室：各章晋升完成标记（第一~七章晋升仪式完成后置 true）
  ascensionDone: {},
  // 各章剧情答题统计（用于晋升坛掌握度门槛）
  chapterStats: {},
  // 每题答题统计（管理者模式「每题正确率」）：{ 'chapter1:q1:learn': { attempts, correct, subject, question, mode, chapterId, quizKey } }
  questionStats: {},
  // 重塑坛（塔罗身份重塑）本纪是否已使用（赛季限 1 次）
  remakeUsed: false,
  // 源堡 HUD 数值（v0.1 初始值）
  sequence: 9,
  spirituality: 68,
  spiritualityMax: 100,
  lossOfControl: 12,
  score: 213,
  firstScore: 213,      // 第一次作答总分（排行榜第一排序依据，只记每题首次答对，防重复刷题）
  coins: 0,             // 古灵阁金币（钱包余额，由服务端返回后同步展示）
  equipBonuses: {       // 装备词条加成（由服务端装备系统同步，作用于游戏数值）
    spirit_max: 0, spirit_regen: 0, control_resist: 0, score_bonus: 0, combo_bonus: 0
  },
  ending: null,         // 第八章结局：'A' | 'B' | 'C'（隐藏结局 C 需前七章全通）
  newspaperRead: [],    // 灰雾周报已读期号（用于源堡「灰雾深渊」入口未读红点）
  // 核心玩法系统
  combo: 0,             // 当前连击
  bestCombo: 0,         // 历史最高连击
  towerHighest: 0,      // 无尽试炼（爬塔）最高已通关层；通关第 N 层后解锁第 N+1 层
  towerAskedIds: [],    // 爬塔已出过的 408 题库题目 id（跨楼层/跨会话去重，题库出完自动重置）
  achievements: [],     // 已解锁成就 id
  quizErrors: 0,        // 本关答错次数（用于「零失误通关」判定）
  wrongBook: [],        // 封印室错题本（封印物档案）
  starHints: {},        // 占星室已解锁的求助：{ 'chapter1:q1': { hint:true, reveal:false } }
  subjectCorrect: {     // 分学科累计答对题数（能力雷达图答题熟练度）
    algorithm: 0, dataStructure: 0, os: 0, computerOrg: 0,
    advMath: 0, linearAlgebra: 0, probability: 0, statistics: 0
  },
  abilityUses: 0,       // 本关能力使用次数（硬核模式限额）
  // 背包与晋升材料
  inventory: { items: {} },  // { [物品名]: { ...item, qty } }
  lootGranted: {},           // 各章掉落是否已发放 { chapter1: true }
  toasts: []            // 全局提示队列
}

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      const merged = { ...defaultState, ...parsed }
      // 老存档无 firstScore：以当前积分兜底（假定历史得分均为首次作答所得）
      if (parsed.firstScore === undefined && typeof parsed.score === 'number') {
        merged.firstScore = parsed.score
      }
      // 老存档无爬塔已出题集合：补空数组，避免读取 undefined
      if (!Array.isArray(merged.towerAskedIds)) merged.towerAskedIds = []
      return merged
    }
  } catch (e) {
    /* ignore */
  }
  return { ...defaultState }
}

const state = reactive(load())

// 先建立持久化监听，再补发掉落，确保旧存档补发的物品与 lootGranted 标记能正确写回
watch(
  state,
  (val) => {
    try {
      // toasts 是瞬时提示，不写入存档
      const { toasts, ...persist } = JSON.parse(JSON.stringify(val))
      localStorage.setItem(STORAGE_KEY, JSON.stringify(persist))
    } catch (e) {
      /* ignore */
    }
  },
  { deep: true }
)

// 云同步：登录后把关键进度字段（昵称/职业/序列/积分等）上报到后端，供排行榜 / 管理后台展示
// 昵称单独上报、进度字段单独上报，两者互不影响：
// 即使进度字段因后端异常失败，昵称（管理后台「用户信息」核心字段）也已尽量成功写入
export async function syncProfileNow() {
  if (!hasUserToken()) return false
  if (state.nickname) {
    try { await api.updateProfile({ nickname: state.nickname }) }
    catch (e) { console.warn('[syncProfile] 昵称上报失败：', e && e.message) }
  }
  const patch = { sequence: state.sequence, score: state.score, firstScore: state.firstScore }
  if (state.profession) patch.profession = state.profession
  if (state.tarotIdentity) patch.tarotIdentity = state.tarotIdentity
  if (state.modernIdentity) patch.modernIdentity = state.modernIdentity
  try {
    await api.updateProfile(patch)
    return true
  } catch (e) {
    console.warn('[syncProfile] 进度同步失败：', e && e.message, patch)
    return false
  }
}

// 同步古灵阁钱包余额（服务端唯一真相源）：登录/注册后调用，确保开户礼 2000 金币等即时显示
export async function syncWallet() {
  if (!hasUserToken()) return false
  try {
    const r = await api.gulingge.wallet()
    const d = r && r.data
    if (d && d.coins != null) state.coins = Number(d.coins)
    return true
  } catch (e) {
    console.warn('[syncWallet] 钱包同步失败：', e && e.message)
    return false
  }
}

let cloudSyncTimer = null
watch(
  () => [state.nickname, state.profession, state.sequence, state.score, state.firstScore, state.tarotIdentity, state.modernIdentity],
  () => {
    if (!hasUserToken()) return
    clearTimeout(cloudSyncTimer)
    cloudSyncTimer = setTimeout(syncProfileNow, 1000)
  }
)

// ========== 云存档 ==========
// 上传整份游戏状态（剔除 toasts）。节流 3 秒，避免频繁写库。
export async function syncSaveNow() {
  if (!hasUserToken()) return false
  try {
    const snapshot = JSON.parse(JSON.stringify(state))
    delete snapshot.toasts
    await api.saveSave(snapshot, state.progress)
    return true
  } catch (e) {
    console.warn('[syncSave] 云存档上传失败：', e && e.message)
    return false
  }
}

let saveSyncTimer = null
watch(
  () => JSON.stringify(state),
  () => {
    if (!hasUserToken()) return
    clearTimeout(saveSyncTimer)
    saveSyncTimer = setTimeout(syncSaveNow, 3000)
  }
)

// 从云端拉取并覆盖本地（换设备恢复）。返回是否发生了恢复。
export async function pullSave() {
  try {
    const r = await api.getSave()
    if (r && r.save && r.save.data) {
      const merged = { ...defaultState, ...r.save.data }
      Object.assign(state, merged)
      return true
    }
  } catch (e) {
    console.warn('[pullSave] 云存档拉取失败：', e && e.message)
  }
  return false
}

// 向后兼容：补发「已读完剧情、待晋升」章节的晋升套装（旧存档无掉落记录）
syncLoot()

// ========== 装备词条加成 ==========
// 词条加成读取（无装备时为 0，不影响既有逻辑）
function equipBonus(key) {
  return state.equipBonuses[key] || 0
}

// 同步装备词条加成：从服务端拉取已装备封印物的词条，汇总到 equipBonuses
export async function refreshEquipBonuses() {
  if (!hasUserToken()) {
    state.equipBonuses = { ...defaultState.equipBonuses }
    return
  }
  try {
    const r = await api.equipment.list()
    const list = (r && r.data && r.data.list) || []
    const bonus = { ...defaultState.equipBonuses }
    for (const art of list) {
      if (!art.equipped) continue
      for (const aff of art.affixes || []) {
        if (bonus[aff.key] !== undefined) bonus[aff.key] += aff.value
      }
    }
    state.equipBonuses = bonus
  } catch {
    /* 后端未启动或未登录时忽略，保持原加成 */
  }
}

// progress 节点对应的路由
export const progressRoute = {
  opening: '/',
  login: '/login',
  nickname: '/nickname',
  modern: '/modern-identity',
  tarot: '/tarot',
  'player-card': '/player-card',
  mode: '/mode',
  profession: '/profession',
  prologue: '/prologue',
  sourceburg: '/sourceburg',
  prologue_end: '/prologue-end',
  chapter1: '/chapter1',
  chapter2: '/chapter2',
  chapter3: '/chapter3',
  chapter4: '/chapter4',
  chapter5: '/chapter5',
  chapter6: '/chapter6',
  chapter7: '/chapter7',
  chapter8: '/chapter8'
}

export function useGame() {
  return state
}

export function resetGame() {
  // 深拷贝，避免 chapterProgress 等嵌套对象污染 defaultState
  Object.assign(state, JSON.parse(JSON.stringify(defaultState)))
}

// 保存章节内部进度（未通关时用于续玩）
export function saveChapterProgress(id, scene, line) {
  const cp = state.chapterProgress[id] || { scene: 0, line: 0, cleared: false }
  if (!cp.cleared) {
    cp.scene = scene
    cp.line = line
  }
  state.chapterProgress[id] = cp
}

// 标记章节通关并晋升序列
export function markChapterCleared(id, seqTo) {
  const cp = state.chapterProgress[id] || { scene: 0, line: 0, cleared: false }
  if (!cp.cleared) {
    state.score += 100 // 首次通关奖励：完成关卡 +100
    state.firstScore += 100
    if (seqTo != null) { state.score += 500; state.firstScore += 500 } // 晋升奖励：序列提升 +500
    unlockAchievement('clear1')
    if (state.quizErrors === 0) unlockAchievement('flawless')
    if (id === 'chapter8' && allPriorCleared()) unlockAchievement('allclear')
  }
  cp.cleared = true
  state.chapterProgress[id] = cp
  if (seqTo != null) state.sequence = seqTo
  // 本关统计清零，供下一关统计
  state.quizErrors = 0
  state.abilityUses = 0
}

// 标记章节剧情完成（第一~七章：不再在剧情内晋升，仅记录「待晋升」状态）
// 首次读完剧情时发放该章晋升套装 + 封印物
export function markChapterStoryCleared(id) {
  const cp = state.chapterProgress[id] || { scene: 0, line: 0, cleared: false }
  const firstTime = !cp.storyCleared
  cp.storyCleared = true
  state.chapterProgress[id] = cp
  if (firstTime) grantChapterLoot(id)
}

// 重打章节（掌握度不足时回炉复习剧情答题）：只把内部进度归零，保留「待晋升/已通关」状态
export function resetChapterProgress(id) {
  const cp = state.chapterProgress[id]
  if (cp) {
    cp.scene = 0
    cp.line = 0
  }
}

// ========== 物品分发与晋升材料校验 ==========

// 补发「已读完剧情、待晋升」章节的金币奖励（旧存档无发放记录时向后兼容）
function syncLoot() {
  if (!state.profession) return
  for (const r of RITUALS) {
    const cp = state.chapterProgress[r.id]
    if (cp && cp.storyCleared && !cp.cleared && !state.lootGranted[r.id]) {
      state.lootGranted[r.id] = true
      grantChapterLoot(r.id)
    }
  }
}

// 章节 → 封印物映射（第一~七章各掉落一件，与服务端 equipment.js 一致）
const CHAPTER_ARTIFACT = {
  chapter1: 'pen', chapter2: 'doll', chapter3: 'trident', chapter4: 'painting',
  chapter5: 'crown', chapter6: 'earth', chapter7: 'relic'
}

// 关卡通关发放：金币（古灵阁经济闭环）+ 对应封印物（可强化装备）。
// 金币/封印物均由服务端发放、天然幂等；前端仅记录发放标记并同步余额。
export function grantChapterLoot(chapterId) {
  if (state.lootGranted[chapterId]) return
  state.lootGranted[chapterId] = true
  if (!hasUserToken()) {
    pushToast('未登录，通关金币奖励暂未发放', 'error')
    return
  }
  api.gulingge.chapterReward(chapterId)
    .then((r) => {
      const d = r && r.data
      if (d && !d.alreadyGranted) {
        state.coins = d.balance
        pushToast(`古灵阁入账 ${d.amount} 金币`, 'loot')
      }
    })
    .catch(() => {
      pushToast('金币发放失败，可稍后在古灵阁查看', 'error')
    })

  const artId = CHAPTER_ARTIFACT[chapterId]
  if (artId) {
    api.equipment.obtain(artId)
      .then((r) => {
        const d = r && r.data
        if (d && !d.alreadyOwned) pushToast('获得封印物，可在源堡强化', 'loot')
      })
      .catch(() => {})
  }
}

// 物品入库（按名称聚合数量）
export function addItems(list) {
  for (const it of list) {
    const cur = state.inventory.items[it.name]
    if (cur) {
      cur.qty = (cur.qty || 0) + (it.qty || 1)
    } else {
      state.inventory.items[it.name] = { ...it, qty: it.qty || 1 }
    }
  }
}

// 所需材料同名计数（如主/辅材料重名时需按实际份数校验，避免只持有 1 份就放行）
function countRequired(required) {
  const need = {}
  for (const name of required) need[name] = (need[name] || 0) + 1
  return need
}

// 晋升材料校验：提交的物名集合 vs 所需材料清单
export function checkAscension(career, seq, submittedNames) {
  const set = getAscensionSet(career, seq)
  if (!set) return { pass: false, reason: 'no_set', required: [], missing: [], wrong: [], insufficient: [], missingPotion: false, missingMain: false, missingAux: false }
  const required = [set.potion, ...set.main, ...set.aux]
  const need = countRequired(required)
  const submitted = new Set(submittedNames || [])
  const missing = required.filter((name) => !submitted.has(name))
  const wrong = [...submitted].filter((name) => !(name in need))
  const insufficient = Object.keys(need).filter((name) => !(state.inventory.items[name] && state.inventory.items[name].qty >= need[name]))
  const missingPotion = !submitted.has(set.potion)
  const missingMain = set.main.some((m) => !submitted.has(m))
  const missingAux = set.aux.some((m) => !submitted.has(m))
  const pass = missing.length === 0 && wrong.length === 0 && insufficient.length === 0
  return { pass, set, required, missing, wrong, insufficient, missingPotion, missingMain, missingAux }
}

// 与 checkAscension 同逻辑，但库存来自外部映射（古灵阁服务端背包）而非本地存档
export function checkAscensionAgainst(invMap, career, seq, submittedNames) {
  const set = getAscensionSet(career, seq)
  if (!set) return { pass: false, reason: 'no_set', required: [], missing: [], wrong: [], insufficient: [], missingPotion: false, missingMain: false, missingAux: false }
  const required = [set.potion, ...set.main, ...set.aux]
  const need = countRequired(required)
  const submitted = new Set(submittedNames || [])
  const missing = required.filter((name) => !submitted.has(name))
  const wrong = [...submitted].filter((name) => !(name in need))
  const insufficient = Object.keys(need).filter((name) => (invMap[name] || 0) < need[name])
  const missingPotion = !submitted.has(set.potion)
  const missingMain = set.main.some((m) => !submitted.has(m))
  const missingAux = set.aux.some((m) => !submitted.has(m))
  const pass = missing.length === 0 && wrong.length === 0 && insufficient.length === 0
  return { pass, set, required, missing, wrong, insufficient, missingPotion, missingMain, missingAux }
}

// 晋升成功后扣除已提交材料
export function consumeItems(names) {
  for (const name of names || []) {
    const it = state.inventory.items[name]
    if (!it) continue
    it.qty = (it.qty || 0) - 1
    if (it.qty <= 0) delete state.inventory.items[name]
  }
}

// 背包物品总数（源堡红点）
export function inventoryCount() {
  return Object.values(state.inventory.items).reduce((n, it) => n + (it.qty || 0), 0)
}

// 章节掌握度：本章剧情答题正确率；无答题记录视为 1（尚未暴露短板）
export function chapterMastery(id) {
  const st = state.chapterStats[id]
  if (!st || st.correct + st.wrong === 0) return 1
  return st.correct / (st.correct + st.wrong)
}

// 是否满足晋升条件：剧情已读完 + 掌握度达标
export function canAscend(id, threshold = 0.8) {
  return !!state.chapterProgress[id]?.storyCleared && chapterMastery(id) >= threshold
}

// 晋升仪式成功：序列晋升、积分 +500、灵性回满、标记通关（解锁下一章）
export function completeAscension(id, seqTo) {
  const cp = state.chapterProgress[id] || { scene: 0, line: 0, cleared: false }
  const firstClear = !cp.cleared
  if (firstClear) {
    state.score += 100 // 首次通关奖励
    state.firstScore += 100
    reportScoreEvent('chapter_clear', 100, { chapterId: id })
    unlockAchievement('clear1')
    if (state.quizErrors === 0) unlockAchievement('flawless')
  }
  state.score += 500 // 晋升奖励
  state.firstScore += 500
  reportScoreEvent('ascension', 500, { chapterId: id })
  cp.cleared = true
  cp.storyCleared = true
  state.chapterProgress[id] = cp
  if (seqTo != null) state.sequence = seqTo
  state.spirituality = state.spiritualityMax // 晋升后灵性回满
  state.ascensionDone[id] = true
  state.quizErrors = 0
  state.abilityUses = 0
  reportTaskEvent('clear_chapter', id)
  if (seqTo != null) reportTaskEvent('ascend', String(seqTo))
}

// 晋升仪式失败：失控值 +15（可反复重试）
export function failAscension() {
  state.lossOfControl = Math.min(100, state.lossOfControl + 15)
}

// 转职坛：保留 50% 序列进度、灵性清零、失控保留、切换职业
export function doTransfer(targetCareer) {
  const promoted = 9 - state.sequence // 已晋升次数
  const keep = Math.ceil(promoted / 2)
  state.sequence = 9 - keep
  state.spirituality = 0
  state.profession = targetCareer

  // 转职后职业变了：背包里的晋升魔药/材料都是旧职业掉落的，已不匹配新职业晋升需求，
  // 必须清空并按新职业重新发放「已读完剧情、待晋升」章节的晋升套装；
  // 封印物（artifact）与职业无关，保留。
  for (const name of Object.keys(state.inventory.items)) {
    const it = state.inventory.items[name]
    if (it.type === 'potion' || it.type === 'material') delete state.inventory.items[name]
  }
  for (const r of RITUALS) {
    const cp = state.chapterProgress[r.id]
    if (cp && cp.storyCleared && !cp.cleared) {
      addItems(buildLoot(targetCareer, r.to, r.id))
      state.lootGranted[r.id] = true
    }
  }
  return state.sequence
}

// 重塑坛：重塑塔罗身份（本纪限 1 次）
export function doRemake(tarotName) {
  if (state.remakeUsed) return { ok: false, reason: '重塑仪式本纪仅可举行一次' }
  state.tarotIdentity = tarotName
  state.remakeUsed = true
  return { ok: true }
}

// 读取章节续玩进度
export function getChapterProgress(id) {
  return state.chapterProgress[id] || null
}

// 前七章是否全部通关（第八章隐藏结局 C 的前置条件：集齐全部历史回响与知识）
export function allPriorCleared() {
  const prior = ['chapter1', 'chapter2', 'chapter3', 'chapter4', 'chapter5', 'chapter6', 'chapter7']
  return prior.every((id) => state.chapterProgress[id]?.cleared)
}

// 无尽试炼（爬塔）：记录某层通关。本地只增不减，并上报后端（服务端唯一真相源）。
// 后端返回首次通关发放的金币（重刷为 0），这里同步金币余额。
// 返回 Promise<{ highestFloor, rewardCoins }>，供战斗页展示本次到账金币。
export async function markTowerCleared(floor) {
  const f = Math.floor(Number(floor))
  if (!Number.isFinite(f) || f <= 0) return { highestFloor: state.towerHighest, rewardCoins: 0 }
  if (f > state.towerHighest) state.towerHighest = f
  if (!hasUserToken()) return { highestFloor: state.towerHighest, rewardCoins: 0 }
  try {
    const r = await api.tower.clear(f)
    const d = r && r.data
    if (d && d.highestFloor > state.towerHighest) state.towerHighest = d.highestFloor
    if (d && d.rewardCoins > 0) {
      state.coins = d.balance != null ? d.balance : state.coins
      return { highestFloor: state.towerHighest, rewardCoins: d.rewardCoins }
    }
  } catch (e) { /* 后端未启动/失败时静默，本地进度仍保留 */ }
  return { highestFloor: state.towerHighest, rewardCoins: 0 }
}

// ========== 灰雾周报 · 已读标记 ==========
export function markNewspaperRead(id) {
  if (!state.newspaperRead.includes(id)) state.newspaperRead.push(id)
}

// ========== 核心玩法系统：连击 / 积分 / 失控 / 职业能力 ==========

// 全局提示（成就、失控等），由 App.vue 统一渲染
export function pushToast(text, kind = 'info') {
  const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
  state.toasts.push({ id, text, kind })
  setTimeout(() => {
    state.toasts = state.toasts.filter((t) => t.id !== id)
  }, 2800)
}

export function unlockAchievement(id) {
  if (state.achievements.includes(id)) return false
  const a = achievementList.find((x) => x.id === id)
  if (!a) return false
  state.achievements.push(id)
  pushToast(`成就解锁 · ${a.name}`, 'achieve')
  // 上报后端云同步（火后即忘，失败不阻断）
  if (hasUserToken()) api.achievement.unlock(id).catch(() => {})
  return true
}

// 连击倍率：3 连击 ×1.2，5 连击 ×1.5，装备「眷顾」词条额外加成
export function comboMultiplier() {
  let m = 1
  if (state.combo >= 5) m = 1.5
  else if (state.combo >= 3) m = 1.2
  return m + equipBonus('combo_bonus') / 100
}

// 答错惩罚：休闲 +3，硬核 +8
export function wrongPenalty() {
  return state.difficulty === 'hardcore' ? 8 : 3
}

// 记录当前章节的剧情答题统计（用于晋升坛掌握度门槛）
function recordChapterStat(ok) {
  const id = state.progress
  if (!id || !id.startsWith('chapter')) return
  const st = state.chapterStats[id] || { correct: 0, wrong: 0 }
  if (ok) st.correct += 1
  else st.wrong += 1
  state.chapterStats[id] = st
}

// 每题答题统计：管理者模式「每题正确率」数据来源
export function recordQuestionStat(chapterId, quizKey, mode, quiz, ok) {
  if (!chapterId || !chapterId.startsWith('chapter') || !quizKey) return
  const key = `${chapterId}:${quizKey}:${mode}`
  const st = state.questionStats[key] || {
    attempts: 0, correct: 0,
    chapterId, quizKey, mode,
    subject: '', question: ''
  }
  st.attempts += 1
  if (ok) st.correct += 1
  if (quiz) {
    st.subject = quiz.subject || st.subject
    st.question = quiz.question || st.question
  }
  state.questionStats[key] = st

  // 上报全服正确率（管理员「学习分析」数据来源，失败不影响游戏）
  if (hasUserToken()) {
    api.reportQuestionStat({
      chapterId, quizKey, mode,
      subject: st.subject,
      question: st.question,
      ok: !!ok
    }).catch(() => {})
  }
}

// 该题是否首次作答（用于「第一次作答总分」排行，防重复刷题）
export function isFirstAttempt(chapterId, quizKey, mode) {
  if (!chapterId || !chapterId.startsWith('chapter') || !quizKey) return false
  return !state.questionStats[`${chapterId}:${quizKey}:${mode}`]
}

// 答对：连击 +1，积分按倍率结算，灵性回暖
// isFirst：该题是否首次作答——首次答对的得分才计入 firstScore
export function answerCorrect(base, isFirst = false) {
  state.combo += 1
  if (state.combo > state.bestCombo) state.bestCombo = state.combo
  const mult = comboMultiplier()
  const gain = Math.round(base * mult * (1 + equipBonus('score_bonus') / 100))
  state.score += gain
  if (isFirst) state.firstScore += gain
  state.spirituality = Math.min(state.spiritualityMax + equipBonus('spirit_max'), state.spirituality + 6 + equipBonus('spirit_regen'))
  if (state.combo >= 3) unlockAchievement('combo3')
  if (state.combo >= 5) unlockAchievement('combo5')
  if (state.score >= 500) unlockAchievement('score500')
  unlockAchievement('first')
  recordChapterStat(true)
  reportScoreEvent('quiz', gain, { chapterId: state.progress })
  reportTaskEvent('answer_correct')
  if (state.combo === 3 || state.combo === 5) reportTaskEvent('combo', String(state.combo))
  return { gain, multiplier: mult, combo: state.combo }
}

// 积分流水上报（客户端分值，服务端落审计流水；失败不阻断游戏）
export function reportScoreEvent(eventType, points, meta) {
  if (!hasUserToken()) return
  api.reportScoreEvent({ eventType, points, ...(meta || {}) }).catch(() => {})
}

// 答错：连击清零，失控累积（满 100 触发失控事件）
export function answerWrong() {
  state.combo = 0
  const penalty = wrongPenalty()
  state.lossOfControl = Math.min(100, state.lossOfControl + Math.max(0, penalty - equipBonus('control_resist')))
  state.quizErrors += 1
  recordChapterStat(false)
  return { penalty, overloaded: state.lossOfControl >= 100 }
}

export function isOverloaded() {
  return state.lossOfControl >= 100
}

// 冷静：失控事件后回落，不清进度、不惩罚，只提醒复习
export function calmDown() {
  state.lossOfControl = 40
}

// 动用职业能力：消耗灵性；不足则透支（每透支 1 点，失控 +3）
// isNative：本命学科场景，消耗 −30%
export function useAbility(type, isNative = false) {
  if (state.difficulty === 'hardcore' && state.abilityUses >= 2) {
    return { ok: false, reason: '硬核模式每关仅可动用 2 次能力' }
  }
  if (type === 'reveal' && state.difficulty === 'hardcore') {
    return { ok: false, reason: '硬核模式不可直接透析真相' }
  }
  const cfg = abilityConfig[type]
  if (!cfg) return { ok: false, reason: '未知能力' }
  state.abilityUses += 1
  const cost = isNative ? Math.round(cfg.cost * 0.7) : cfg.cost
  if (state.spirituality >= cost) {
    state.spirituality -= cost
    return { ok: true, cost, overdraft: 0 }
  }
  const lack = cost - state.spirituality
  state.spirituality = 0
  state.lossOfControl = Math.min(100, state.lossOfControl + lack * 3)
  return { ok: true, cost, overdraft: lack }
}

// ========== 封印室 · 错题本（封印物档案） ==========

// 连续答对达到该次数即视为「订正完成」，移出待复习队列（但仍保留在已订正记录中可见）
// 与后端 wrong_book 的 MASTERED_AT（2）保持一致，避免前后端口径不一致
export const MASTERY_THRESHOLD = 2

// 记录错题：首次答错建档，重复答错累加错误次数、掌握度归零
export function recordWrong(payload) {
  const key = `${payload.subject || '未分类'}||${payload.question}`
  const found = state.wrongBook.find((w) => w.key === key)
  if (found) {
    found.wrongCount += 1
    found.mastery = 0
    found.mastered = false
    found.myAnswer = payload.myAnswer
    // 补录章节归属（旧版本错题无 chapterId）
    if (payload.chapterId && !found.chapterId) found.chapterId = payload.chapterId
  } else {
    state.wrongBook.unshift({
      key,
      subject: payload.subject || '未分类',
      question: payload.question,
      options: payload.options || [],
      answer: payload.answer,
      myAnswer: payload.myAnswer,
      explain: payload.explain || '',
      type: payload.type || 'choice',
      chapterId: payload.chapterId || '',
      wrongCount: 1,
      mastery: 0,
      mastered: false
    })
  }
}

// 复习重做：答对 mastery+1（达阈值标记掌握），答错 wrongCount+1、掌握度归零
export function reviewWrong(key, correct) {
  const w = state.wrongBook.find((x) => x.key === key)
  if (!w) return
  if (correct) {
    w.mastery += 1
    if (w.mastery >= MASTERY_THRESHOLD) w.mastered = true
    // 复习答对 → 提升对应章节掌握度（晋升坛的 80% 门槛依赖 chapterStats）
    if (w.chapterId && w.chapterId.startsWith('chapter')) {
      const st = state.chapterStats[w.chapterId] || { correct: 0, wrong: 0 }
      st.correct += 1
      state.chapterStats[w.chapterId] = st
    }
  } else {
    w.wrongCount += 1
    w.mastery = 0
    w.mastered = false
  }
}

// 手动标记已掌握（用于不便交互重做的填空 / 排序题）
export function markMastered(key) {
  const w = state.wrongBook.find((x) => x.key === key)
  if (w) {
    w.mastery = MASTERY_THRESHOLD
    w.mastered = true
    // 手动标记掌握 → 同步提升对应章节掌握度
    if (w.chapterId && w.chapterId.startsWith('chapter')) {
      const st = state.chapterStats[w.chapterId] || { correct: 0, wrong: 0 }
      st.correct += 1
      state.chapterStats[w.chapterId] = st
    }
  }
}

// ========== 占星室 · 星象求助（隐者 · 嘉德丽雅） ==========

// 分学科答对计数（能力雷达图 · 答题熟练度）
export function recordSubjectCorrect(key) {
  if (key && key in state.subjectCorrect) {
    state.subjectCorrect[key] += 1
  }
}

// 观星求助：消耗灵性；不足则透支（每透支 1 点，失控 +3）
export function consultStars(cost) {
  if (state.spirituality >= cost) {
    state.spirituality -= cost
    return { ok: true, cost, overdraft: 0 }
  }
  const lack = cost - state.spirituality
  state.spirituality = 0
  state.lossOfControl = Math.min(100, state.lossOfControl + lack * 3)
  return { ok: true, cost, overdraft: lack }
}

// 解锁某道题的求助结果：kind 为 'hint'（星象提示）或 'reveal'（窥见命运）
export function unlockStarHint(chapterId, quizKey, kind) {
  const k = `${chapterId}:${quizKey}`
  const cur = state.starHints[k] || { hint: false, reveal: false }
  cur[kind] = true
  state.starHints[k] = cur
}

export function getStarHint(chapterId, quizKey) {
  return state.starHints[`${chapterId}:${quizKey}`] || { hint: false, reveal: false }
}
