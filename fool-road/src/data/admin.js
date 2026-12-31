// 管理者模式 · 数据层（后端 API 版）
// 鉴权、公告、社区、巅峰对决、数值配置、封禁、审计、账号均走后端数据库；
// 题库覆盖（resolveQuiz / getOverrides / setQuestionOverride / removeQuestionOverride）暂保留本地 localStorage。

import { chapters } from './chapters'
import { chapter1Quizzes } from './chapter1'
import { chapter2Quizzes } from './chapter2'
import { chapter3Quizzes } from './chapter3'
import { chapter4Quizzes } from './chapter4'
import { chapter5Quizzes } from './chapter5'
import { chapter6Quizzes } from './chapter6'
import { chapter7Quizzes } from './chapter7'
import { chapter8Quizzes } from './chapter8'
import { api, setAdminToken, hasAdminToken } from '../api'

export const ADMIN_ACCOUNT = 'zishuwanwanzi'

// ========== 管理员鉴权 ==========
export function isAdminLoggedIn() { return hasAdminToken() }
export function adminLogout() { setAdminToken(null) }
export async function adminChangePassword(oldPwd, newPwd) {
  await api.adminChangePassword(oldPwd, newPwd)
  return { ok: true }
}

// ========== 公告 ==========
export async function getAnnouncements() { return (await api.admin.announcements()).list }
export async function saveAnnouncement(a) { await api.admin.saveAnnouncement(a) }
export async function deleteAnnouncement(id) { await api.admin.deleteAnnouncement(id) }
export async function getActiveAnnouncements() { return (await api.public.announcements()).list }

// ========== 社区帖子 ==========
export async function getPosts() { return (await api.admin.posts()).list }
export async function submitPost(account, content, board, tags) { await api.public.submitPost(content, board, tags) }
export async function reviewPost(id, status) { await api.admin.reviewPost(id, status) }
export async function getPublishedPosts(board) { return (await api.public.posts(board)) }
export async function getPostReplies(postId) { return (await api.public.postReplies(postId)).list }
export async function submitReply(postId, content, parentId) { await api.public.submitReply(postId, content, parentId) }
export async function likePost(postId) { return api.public.likePost(postId) }
export async function getNotifications() { return (await api.public.notifications()).list }
export async function markNotificationsRead() { await api.public.markNotificationsRead() }
export async function getReplies() { return (await api.admin.replies()).list }
export async function reviewReply(id, status) { await api.admin.reviewReply(id, status) }

// ========== 巅峰对决命题 ==========
export async function getDuelConfig() { return api.admin.duel() }
export async function saveDuelConfig(cfg) { await api.admin.saveDuel(cfg); return cfg }
export async function getPublishedDuelQuestions() { return (await api.public.duel()).questions }
// 当期对决（含 configId 与题目 id，用于服务端判分）
export async function getDuelSession() { return api.public.duel() }
export async function submitDuelAnswers(configId, answers, elapsedMs) {
  return api.public.duelSubmit(configId, answers, elapsedMs)
}
export async function getDuelResults(configId) { return api.admin.duelResults(configId) }

// ========== 数值配置 ==========
export const DEFAULT_TUNING = {
  spiritualityMax: 100,   // 灵性上限
  lossOfControlMax: 100,  // 失控上限
  scoreMultiplier: 1,     // 全局积分倍率
  comboCap: 1000          // 连击展示上限
}
export async function getTuningConfig() { return { ...DEFAULT_TUNING, ...(await api.public.tuning()) } }
export async function saveTuningConfig(cfg) { await api.admin.saveTuning(cfg); return { ...DEFAULT_TUNING, ...cfg } }

// ========== 用户封禁 ==========
export async function getBans() { return (await api.admin.bans()).bans }
export async function banAccount(account, reason) { await api.admin.ban(account, reason) }
export async function unbanAccount(account) { await api.admin.unban(account) }
export async function getBanInfo(account) {
  const bans = await getBans()
  return bans.find((b) => b.account === account) || null
}

// ========== 账号 ==========
export async function resetPlayerPassword(account, newPwd) {
  await api.admin.resetPassword(account, newPwd)
  return { ok: true }
}
export async function getAccounts() { return (await api.admin.accounts()).list }

// ========== 玩家档案（游戏进度/通关详情） ==========
export async function getPlayers() { return (await api.admin.players()).list }
export async function getPlayerSave(id) { return api.admin.playerSave(id) }
// 管理端操作：为单个玩家发放金币 / 一次性下发失控值
export async function grantPlayerCoins(id, amount) { return (await api.admin.grantCoins(id, amount)).data }
export async function setPlayerControl(id, value) { await api.admin.setControlOverride(id, value) }

// ========== 全服答题正确率统计 ==========
export async function getQuestionStats() { return (await api.admin.questionStats()).list }

// ========== 审计日志 ==========
export async function getAudits() { return (await api.admin.audit()).list }

// ========== 古灵阁风控 ==========
export async function getRiskEvents() { return (await api.admin.riskEvents()).list }
export async function getRiskConfig() { return (await api.admin.riskConfig()).config }
export async function saveRiskConfig(cfg) { return (await api.admin.saveRiskConfig(cfg)).config }
export async function getRiskSameIp(userId) { return (await api.admin.riskSameIp(userId)).list }

// ========== AI 异常检测（隔离森林 / LOF，走后端 + Python 模型服务） ==========
export async function getAiAnomalies(method) { return (await api.risk.aiAnomalies(method)).list }
export async function runAiRiskScan(method) { return api.risk.aiScan(method) }

// ========== AI 智能组卷 / 玩家分群（管理端，走后端 + Python 模型服务） ==========
export async function composePaper(payload) { return (await api.admin.composePaper(payload)).data }
export async function getAiClusters(k) { return (await api.admin.aiClusters(k)).data }

// ========== 古灵阁交易监控 ==========
export async function getMarketTrades() { return (await api.admin.marketTrades()).list }
export async function getMarketListings() { return (await api.admin.marketListings()).list }

// ========== 题库聚合 + 覆盖层（暂保留本地） ==========
export const QUIZ_SOURCES = {
  chapter1: chapter1Quizzes,
  chapter2: chapter2Quizzes,
  chapter3: chapter3Quizzes,
  chapter4: chapter4Quizzes,
  chapter5: chapter5Quizzes,
  chapter6: chapter6Quizzes,
  chapter7: chapter7Quizzes,
  chapter8: chapter8Quizzes
}

const OVERRIDE_KEY = 'fool_road_admin_override_v1'

function loadOv() { try { return JSON.parse(localStorage.getItem(OVERRIDE_KEY)) || {} } catch { return {} } }
function saveOv(ov) { localStorage.setItem(OVERRIDE_KEY, JSON.stringify(ov)) }

// 服务端覆盖缓存：玩家端优先读这里，保证管理员改题对玩家生效
let remoteOverrides = {}

// 启动时预加载服务端覆盖
export async function loadRemoteOverrides() {
  try {
    const r = await api.public.quizOverrides()
    remoteOverrides = r.overrides || {}
  } catch { /* 网络失败降级到本地 */ }
  return remoteOverrides
}

export function getOverrides() { return loadOv() }

export async function setQuestionOverride(chapterId, quizKey, mode, quiz) {
  const ov = loadOv()
  ov[chapterId] = ov[chapterId] || {}
  ov[chapterId][quizKey] = ov[chapterId][quizKey] || {}
  ov[chapterId][quizKey][mode] = quiz
  saveOv(ov)
  // 同步写入服务端，使覆盖对全体玩家生效
  await api.admin.setOverride(chapterId, quizKey, mode, quiz)
  await loadRemoteOverrides()
  return ov
}

export async function removeQuestionOverride(chapterId, quizKey, mode) {
  const ov = loadOv()
  if (ov[chapterId] && ov[chapterId][quizKey]) delete ov[chapterId][quizKey][mode]
  saveOv(ov)
  await api.admin.removeOverride(chapterId, quizKey, mode)
  await loadRemoteOverrides()
  return ov
}

// 解析题目：优先服务端覆盖（管理员改题）→ 本地覆盖 → 原始题目
export function resolveQuiz(chapterId, quizKey, mode, sourceQuiz) {
  const m = mode || 'learn'
  const fromRemote = remoteOverrides[chapterId] && remoteOverrides[chapterId][quizKey] && remoteOverrides[chapterId][quizKey][m]
  if (fromRemote) return fromRemote
  const ov = loadOv()
  const q = ov[chapterId] && ov[chapterId][quizKey] && ov[chapterId][quizKey][mode]
  return q || sourceQuiz
}

export function chapterMeta(chapterId) {
  return chapters.find((c) => c.id === chapterId) || null
}

export function allChapterIds() {
  return chapters.filter((c) => c.id && QUIZ_SOURCES[c.id]).map((c) => c.id)
}
