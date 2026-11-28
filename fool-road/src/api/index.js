// API 客户端：统一封装 fetch、token 与当前用户信息
// 生产环境通过 Nginx 把 /api 反向代理到后端（同源，无跨域）
const BASE = '/api'

const USER_TOKEN_KEY = 'fool_road_user_token_v1'
const ADMIN_TOKEN_KEY = 'fool_road_admin_token_v1'
const USER_KEY = 'fool_road_user_v1'

// ---- 当前登录用户 ----
export function getCurrentUser() {
  try { return JSON.parse(localStorage.getItem(USER_KEY)) || null } catch { return null }
}
export function setCurrentUser(u) {
  if (u) localStorage.setItem(USER_KEY, JSON.stringify(u))
  else localStorage.removeItem(USER_KEY)
}

// ---- token ----
function getToken(admin) { return localStorage.getItem(admin ? ADMIN_TOKEN_KEY : USER_TOKEN_KEY) || '' }
function setToken(admin, t) {
  const k = admin ? ADMIN_TOKEN_KEY : USER_TOKEN_KEY
  if (t) localStorage.setItem(k, t); else localStorage.removeItem(k)
}
export function setUserToken(t) { setToken(false, t) }
export function setAdminToken(t) { setToken(true, t) }
export function hasAdminToken() { return !!getToken(true) }
export function hasUserToken() { return !!getToken(false) }

// ---- 统一请求 ----
async function request(path, { method = 'GET', body, admin = false } = {}) {
  const headers = { 'Content-Type': 'application/json' }
  const token = getToken(admin)
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(BASE + path, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  })
  let data = null
  try { data = await res.json() } catch { /* ignore */ }
  if (!res.ok) {
    const err = new Error((data && data.error) || `请求失败（${res.status}）`)
    err.status = res.status
    throw err
  }
  return data
}

export const api = {
  // ---- 玩家 ----
  register: (account, password) => request('/auth/register', { method: 'POST', body: { account, password } }),
  login: (account, password) => request('/auth/login', { method: 'POST', body: { account, password } }),
  me: () => request('/auth/me'),
  updateProfile: (patch) => request('/auth/profile', { method: 'PUT', body: patch }),
  reportQuestionStat: (payload) => request('/auth/question-stat', { method: 'POST', body: payload }),

  // ---- 管理员鉴权 ----
  adminStatus: () => request('/admin-auth/status'),
  adminSetup: (password) => request('/admin-auth/setup', { method: 'POST', body: { password } }),
  adminLogin: (account, password) => request('/admin-auth/login', { method: 'POST', body: { account, password } }),
  adminChangePassword: (oldPassword, newPassword) => request('/admin-auth/change-password', { method: 'POST', body: { oldPassword, newPassword }, admin: true }),

  // ---- 排行榜 ----
  leaderboard: (type, career) => request(`/leaderboard?type=${type}&career=${encodeURIComponent(career || '')}`),
  myRank: (type, career) => request(`/leaderboard/me?type=${type}&career=${encodeURIComponent(career || '')}`),

  // ---- 玩家端公开 ----
  public: {
    announcements: () => request('/announcements'),
    posts: () => request('/posts'),
    submitPost: (content) => request('/posts', { method: 'POST', body: { content } }),
    duel: () => request('/duel'),
    tuning: () => request('/tuning')
  },

  // ---- 管理者模块（需管理员 token）----
  admin: {
    announcements: () => request('/admin/announcements', { admin: true }),
    saveAnnouncement: (a) => request('/admin/announcements', { method: 'POST', body: a, admin: true }),
    deleteAnnouncement: (id) => request(`/admin/announcements/${id}`, { method: 'DELETE', admin: true }),
    posts: () => request('/admin/posts', { admin: true }),
    reviewPost: (id, status, remark) => request(`/admin/posts/${id}/review`, { method: 'POST', body: { status, remark }, admin: true }),
    duel: () => request('/admin/duel', { admin: true }),
    saveDuel: (cfg) => request('/admin/duel', { method: 'PUT', body: cfg, admin: true }),
    tuning: () => request('/admin/tuning', { admin: true }),
    saveTuning: (cfg) => request('/admin/tuning', { method: 'PUT', body: cfg, admin: true }),
    bans: () => request('/admin/bans', { admin: true }),
    ban: (account, reason) => request('/admin/bans', { method: 'POST', body: { account, reason }, admin: true }),
    unban: (account) => request(`/admin/bans/${encodeURIComponent(account)}`, { method: 'DELETE', admin: true }),
    overrides: () => request('/admin/overrides', { admin: true }),
    setOverride: (chapterId, quizKey, mode, quiz) => request('/admin/overrides', { method: 'PUT', body: { chapterId, quizKey, mode, quiz }, admin: true }),
    removeOverride: (chapterId, quizKey, mode) => request(`/admin/overrides/${chapterId}/${quizKey}/${encodeURIComponent(mode || '')}`, { method: 'DELETE', admin: true }),
    questionStats: () => request('/admin/question-stats', { admin: true }),
    accounts: () => request('/admin/accounts', { admin: true }),
    resetPassword: (account, password) => request('/admin/reset-password', { method: 'POST', body: { account, password }, admin: true }),
    audit: () => request('/admin/audit', { admin: true })
  }
}
