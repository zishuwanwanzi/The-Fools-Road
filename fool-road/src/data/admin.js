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
export async function submitPost(account, content) { await api.public.submitPost(content) }
export async function reviewPost(id, status) { await api.admin.reviewPost(id, status) }
export async function getPublishedPosts() { return (await api.public.posts()).list }

// ========== 巅峰对决命题 ==========
export async function getDuelConfig() { return api.admin.duel() }
export async function saveDuelConfig(cfg) { await api.admin.saveDuel(cfg); return cfg }
export async function getPublishedDuelQuestions() { return (await api.public.duel()).questions }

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

// ========== 全服答题正确率统计 ==========
export async function getQuestionStats() { return (await api.admin.questionStats()).list }

// ========== 审计日志 ==========
export async function getAudits() { return (await api.admin.audit()).list }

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

export function getOverrides() { return loadOv() }

export function setQuestionOverride(chapterId, quizKey, mode, quiz) {
  const ov = loadOv()
  ov[chapterId] = ov[chapterId] || {}
  ov[chapterId][quizKey] = ov[chapterId][quizKey] || {}
  ov[chapterId][quizKey][mode] = quiz
  saveOv(ov)
  return ov
}

export function removeQuestionOverride(chapterId, quizKey, mode) {
  const ov = loadOv()
  if (ov[chapterId] && ov[chapterId][quizKey]) delete ov[chapterId][quizKey][mode]
  saveOv(ov)
  return ov
}

// 解析题目：优先返回管理员覆盖，否则返回原始题目
export function resolveQuiz(chapterId, quizKey, mode, sourceQuiz) {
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
