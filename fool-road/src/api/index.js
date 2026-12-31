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
async function request(path, { method = 'GET', body, admin = false, idempotencyKey } = {}) {
  const headers = { 'Content-Type': 'application/json' }
  const token = getToken(admin)
  if (token) headers.Authorization = `Bearer ${token}`
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey
  let res
  try {
    res = await fetch(BASE + path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    })
  } catch {
    // 连不上：本地开发多是后端没启动（/api 由 Vite 代理到 :3000）
    const err = new Error('无法连接到后端服务，请确认后端已启动')
    err.status = 0
    throw err
  }
  let data = null
  try { data = await res.json() } catch { /* 代理报错页等非 JSON 响应 */ }
  if (!res.ok) {
    // 后端未启动时代理返回 5xx 且无 JSON 体，直接说清原因，避免只显示「请求失败」
    const offline = !data && (res.status >= 500 || res.status === 404)
    const err = new Error(
      (data && data.error) ||
        (offline ? '后端服务未响应，请确认后端已启动（/api 代理到 :3000）' : `请求失败（${res.status}）`)
    )
    err.status = res.status
    throw err
  }
  return data
}

// 任务事件上报（火后即忘，失败不阻断游戏）
export function reportTaskEvent(event, param, count = 1) {
  if (!hasUserToken()) return
  request('/tasks/event', { method: 'POST', body: { event, param, count } }).catch(() => {})
}

export const api = {
  // ---- 玩家 ----
  register: (account, password) => request('/auth/register', { method: 'POST', body: { account, password } }),
  login: (account, password) => request('/auth/login', { method: 'POST', body: { account, password } }),
  me: () => request('/auth/me'),
  ackControlOverride: () => request('/auth/control-override/ack', { method: 'POST' }),
  updateProfile: (patch) => request('/auth/profile', { method: 'PUT', body: patch }),
  getSave: () => request('/auth/save'),
  saveSave: (data, progress) => request('/auth/save', { method: 'PUT', body: { data, progress } }),
  reportQuestionStat: (payload) => request('/auth/question-stat', { method: 'POST', body: payload }),
  reportScoreEvent: (payload) => request('/auth/score-event', { method: 'POST', body: payload }),
  uploadAvatar: (data) => request('/auth/avatar', { method: 'POST', body: { data } }),

  // ---- 管理员鉴权 ----
  adminStatus: () => request('/admin-auth/status'),
  adminSetup: (password) => request('/admin-auth/setup', { method: 'POST', body: { password } }),
  adminLogin: (account, password) => request('/admin-auth/login', { method: 'POST', body: { account, password } }),
  adminChangePassword: (oldPassword, newPassword) => request('/admin-auth/change-password', { method: 'POST', body: { oldPassword, newPassword }, admin: true }),

  // ---- 排行榜 ----
  leaderboard: (type, career) => request(`/leaderboard?type=${type}&career=${encodeURIComponent(career || '')}`),
  myRank: (type, career) => request(`/leaderboard/me?type=${type}&career=${encodeURIComponent(career || '')}`),

  // ---- AI 知识追踪（DKT 掌握度，走后端 + Python 模型服务）----
  ai: {
    knowledgePoints: () => request('/ai/knowledge-points'),
    mastery: () => request('/ai/mastery'),
    recordMastery: (kpId, correct) => request('/ai/mastery/record', { method: 'POST', body: { kpId, correct } })
  },

  // ---- 错题本（封印室，间隔重复调度，走后端）----
  wrongBook: {
    list: (subject) => request(`/wrong-book${subject ? `?subject=${encodeURIComponent(subject)}` : ''}`),
    due: () => request('/wrong-book/due'),
    record: (chapterId, quizKey, mode, subject, question, options, answer, explain, type) => request('/wrong-book/record', { method: 'POST', body: { chapterId, quizKey, mode, subject, question, options, answer, explain, type } }),
    review: (chapterId, quizKey, mode, correct) => request('/wrong-book/review', { method: 'POST', body: { chapterId, quizKey, mode, correct } }),
    markMastered: (chapterId, quizKey, mode) => request('/wrong-book/mastered', { method: 'POST', body: { chapterId, quizKey, mode } })
  },

  // ---- 巅峰对决（Elo 匹配，走后端）----
  duel: {
    rating: () => request('/duel/rating'),
    match: () => request('/duel/match'),
    report: (winnerId, loserId, draw) => request('/duel/report', { method: 'POST', body: { winnerId, loserId, draw } })
  },

  // ---- 实时对决（SSE 推送，走后端）----
  duelLive: {
    match: (name) => request('/duel-live/match', { method: 'POST', body: { name } }),
    answer: (roomId, answer) => request('/duel-live/answer', { method: 'POST', body: { roomId, answer } }),
    cancel: (roomId) => request('/duel-live/cancel', { method: 'POST', body: { roomId } })
  },

  // ---- 自适应出题（IRT 能力估计，走后端）----
  adaptive: {
    ability: () => request('/adaptive/ability'),
    answer: (subject, difficulty, correct) => request('/adaptive/answer', { method: 'POST', body: { subject, difficulty, correct } }),
    next: (subject, difficulties) => request(`/adaptive/next?subject=${encodeURIComponent(subject)}&difficulties=${encodeURIComponent((difficulties || []).join(','))}`)
  },

  // ---- 题目推荐（薄弱学科 + 推荐题，走后端）----
  recommend: {
    weak: () => request('/recommend/weak'),
    questions: (subject, limit) => request(`/recommend/questions?subject=${encodeURIComponent(subject || '')}${limit ? `&limit=${encodeURIComponent(limit)}` : ''}`),
    similar: (params) => request(`/recommend/similar?${new URLSearchParams(params || {}).toString()}`)
  },

  // ---- 学习路径规划（知识图谱拓扑排序，走后端）----
  learningPath: {
    mine: () => request('/learning-path'),
    graph: () => request('/learning-path/graph')
  },

  // ---- 反作弊风险（管理员，走后端）----
  risk: {
    anomalies: () => request('/admin/risk/anomalies', { admin: true }),
    rapid: () => request('/admin/risk/rapid', { admin: true }),
    scan: () => request('/admin/risk/scan', { method: 'POST', admin: true }),
    aiAnomalies: (method) => request(`/admin/risk/ai?method=${encodeURIComponent(method || 'isolation')}`, { admin: true }),
    aiScan: (method) => request('/admin/risk/ai-scan', { method: 'POST', body: { method: method || 'isolation' }, admin: true })
  },

  // ---- 交易系统：订单簿 / 行情 / 我的交易（走后端）----
  orderBook: {
    orderbook: (itemId, depth) => request(`/market/orderbook?itemId=${encodeURIComponent(itemId)}&depth=${depth || 5}`),
    buy: (listingId, quantity, idempotencyKey) => request('/market/buy', { method: 'POST', body: { listingId, quantity }, idempotencyKey }),
    marketBuy: (itemId, quantity, idempotencyKey) => request('/market/market-buy', { method: 'POST', body: { itemId, quantity }, idempotencyKey }),
    marketSell: (itemId, quantity, idempotencyKey) => request('/market/market-sell', { method: 'POST', body: { itemId, quantity }, idempotencyKey }),
    limitSell: (itemId, quantity, price, idempotencyKey) => request('/market/limit-sell', { method: 'POST', body: { itemId, quantity, price }, idempotencyKey }),
    limitBuy: (itemId, quantity, price, idempotencyKey) => request('/market/limit-buy', { method: 'POST', body: { itemId, quantity, price }, idempotencyKey })
  },

  // ---- 优惠券 / 秒杀 / 会员（电商深化，走后端）----
  shopExt: {
    coupons: () => request('/shop-ext/coupons'),
    claimCoupon: (couponId, idempotencyKey) => request('/shop-ext/coupons/claim', { method: 'POST', body: { couponId }, idempotencyKey }),
    myCoupons: () => request('/shop-ext/coupons/my'),
    flashSales: () => request('/shop-ext/flash-sales'),
    flashBuy: (flashId, quantity, idempotencyKey) => request('/shop-ext/flash-sales/buy', { method: 'POST', body: { flashId, quantity }, idempotencyKey }),
    vip: () => request('/shop-ext/vip')
  },

  // ---- 交易评价（电商深化，走后端）----
  review: {
    create: (tradeId, rating, comment) => request('/review', { method: 'POST', body: { tradeId, rating, comment } }),
    item: (itemId) => request(`/review/item/${encodeURIComponent(itemId)}`),
    seller: (sellerId) => request(`/review/seller/${sellerId}`)
  },

  // ---- 技术指标（行情深化，走后端）----
  indicator: {
    get: (itemId, indicator, period, tf) => request(`/ticker/${encodeURIComponent(itemId)}/indicators?indicator=${indicator}&period=${period || ''}&tf=${tf || '1d'}`)
  },

  // ---- 止损单 + 做空（股票高级机制，走后端）----
  riskOrder: {
    stop: (itemId, quantity, stopPrice, idempotencyKey) => request('/risk-order/stop', { method: 'POST', body: { itemId, quantity, stopPrice }, idempotencyKey }),
    stopCancel: (stopOrderId) => request('/risk-order/stop/cancel', { method: 'POST', body: { stopOrderId } }),
    stops: () => request('/risk-order/stop'),
    shortOpen: (itemId, quantity, idempotencyKey) => request('/risk-order/short/open', { method: 'POST', body: { itemId, quantity }, idempotencyKey }),
    shortClose: (positionId, idempotencyKey) => request('/risk-order/short/close', { method: 'POST', body: { positionId }, idempotencyKey }),
    shorts: () => request('/risk-order/short')
  },
  ticker: {
    list: () => request('/ticker/list'),
    item: (itemId) => request(`/ticker/${encodeURIComponent(itemId)}`),
    kline: (itemId, period, limit) => request(`/ticker/${encodeURIComponent(itemId)}/kline?period=${period || '1h'}&limit=${limit || 100}`),
    depth: (itemId, depth) => request(`/ticker/${encodeURIComponent(itemId)}/depth?depth=${depth || 10}`)
  },
  portfolio: {
    listings: (type, status) => request(`/portfolio/listings?${type ? `type=${type}&` : ''}${status ? `status=${status}` : ''}`),
    trades: (limit) => request(`/portfolio/trades?limit=${limit || 50}`),
    escrow: () => request('/portfolio/escrow'),
    unread: () => request('/portfolio/notifications/unread')
  },

  // ---- 购物车 + 订单（电商，走后端）----
  cart: {
    list: () => request('/cart'),
    summary: () => request('/cart/summary'),
    add: (itemId, quantity) => request('/cart/add', { method: 'POST', body: { itemId, quantity } }),
    remove: (itemId) => request('/cart/remove', { method: 'POST', body: { itemId } }),
    update: (itemId, quantity) => request('/cart/update', { method: 'POST', body: { itemId, quantity } }),
    createOrder: (idempotencyKey) => request('/orders/create', { method: 'POST', idempotencyKey }),
    payOrder: (id, idempotencyKey) => request(`/orders/${id}/pay`, { method: 'POST', idempotencyKey }),
    cancelOrder: (id) => request(`/orders/${id}/cancel`, { method: 'POST' }),
    orders: (status) => request(`/orders${status ? `?status=${status}` : ''}`),
    orderDetail: (id) => request(`/orders/${id}`)
  },

  // ---- 商品浏览（分类/筛选/折扣，走后端）----
  shopCatalog: {
    items: (params) => request(`/shop/items?${new URLSearchParams(params || {}).toString()}`),
    categories: () => request('/shop/categories'),
    discounts: () => request('/shop/discounts')
  },

  // ---- 收藏自选（走后端）----
  watchlist: {
    list: () => request('/watchlist'),
    add: (itemId) => request('/watchlist', { method: 'POST', body: { itemId } }),
    remove: (itemId) => request(`/watchlist/${encodeURIComponent(itemId)}`, { method: 'DELETE' }),
    status: (itemId) => request(`/watchlist/${encodeURIComponent(itemId)}/status`)
  },

  // ---- 找回密码（验证码，走后端）----
  passwordReset: {
    forgot: (account) => request('/auth/forgot', { method: 'POST', body: { account } }),
    reset: (account, code, newPassword) => request('/auth/reset', { method: 'POST', body: { account, code, newPassword } })
  },

  // ---- 公会系统（走后端）----
  guild: {
    create: (name, motto) => request('/guild/create', { method: 'POST', body: { name, motto } }),
    my: () => request('/guild/my'),
    apply: (guildId, message) => request('/guild/apply', { method: 'POST', body: { guildId, message } }),
    applications: () => request('/guild/applications'),
    approve: (applicationId, approve) => request(`/guild/applications/${applicationId}/approve`, { method: 'POST', body: { approve } }),
    leave: () => request('/guild/leave', { method: 'POST' }),
    transfer: (targetUserId) => request('/guild/transfer', { method: 'POST', body: { targetUserId } }),
    disband: () => request('/guild/disband', { method: 'POST' }),
    announcement: (content) => request('/guild/announcement', { method: 'POST', body: { content } }),
    rank: () => request('/guild/rank'),
    contribute: (amount) => request('/guild/contribute', { method: 'POST', body: { amount } }),
    progress: () => request('/guild/progress'),
    claimStage: () => request('/guild/claim-stage', { method: 'POST' })
  },

  // ---- 赛季系统（走后端，create/end 为管理员）----
  season: {
    current: () => request('/season/current'),
    list: () => request('/season/list'),
    leaderboard: (seasonId, type, career) => request(`/season/${seasonId}/leaderboard?type=${type || 'overall'}&career=${encodeURIComponent(career || '')}`),
    create: (name) => request('/admin/season', { method: 'POST', body: { name }, admin: true }),
    end: (seasonId) => request('/admin/season/end', { method: 'POST', body: { seasonId }, admin: true })
  },

  // ---- 成就系统（走后端）----
  achievement: {
    list: () => request('/achievement'),
    unlock: (achievementId) => request('/achievement/unlock', { method: 'POST', body: { achievementId } })
  },

  // ---- 通用图片上传（走后端，base64 dataURL）----
  upload: (data, prefix) => request('/upload', { method: 'POST', body: { data, prefix } }),

  // ---- 管理员看板分析 ----
  analytics: {
    overview: () => request('/admin/analytics/overview', { admin: true }),
    dau: (days) => request(`/admin/analytics/dau?days=${days || 30}`, { admin: true }),
    registrations: (days) => request(`/admin/analytics/registrations?days=${days || 30}`, { admin: true }),
    retention: (days) => request(`/admin/analytics/retention?days=${days || 7}`, { admin: true }),
    funnel: () => request('/admin/analytics/funnel', { admin: true }),
    tradeTrend: (days) => request(`/admin/analytics/trade-trend?days=${days || 30}`, { admin: true }),
    questionTrend: (days) => request(`/admin/analytics/question-trend?days=${days || 30}`, { admin: true })
  },

  // ---- 古灵阁经济系统（金币/商店/背包/金库，全部走后端）----
  gulingge: {
    wallet: () => request('/gulingge/wallet'),
    inventory: () => request('/gulingge/inventory'),
    shopItems: () => request('/gulingge/shop/items'),
    shopBuy: (itemId, quantity, idempotencyKey) => {
      const p = request('/gulingge/shop/buy', { method: 'POST', body: { itemId, quantity }, idempotencyKey })
      p.then(() => reportTaskEvent('shop_buy')).catch(() => {})
      return p
    },
    shopSell: (itemId, quantity, idempotencyKey) => request('/gulingge/shop/sell', { method: 'POST', body: { itemId, quantity }, idempotencyKey }),
    bankDeposit: (amount) => request('/gulingge/bank/deposit', { method: 'POST', body: { amount } }),
    bankWithdraw: (amount) => request('/gulingge/bank/withdraw', { method: 'POST', body: { amount } }),
    bankLedger: (before, limit) => request(`/gulingge/bank/ledger?${before ? `before=${before}&` : ''}limit=${limit || 20}`),
    chapterReward: (chapterId) => request('/gulingge/reward/chapter', { method: 'POST', body: { chapterId } }),
    ascensionRequirements: (career, seq) => request(`/gulingge/ascension/requirements?career=${encodeURIComponent(career)}&seq=${seq}`),
    ascensionConsume: (career, seq) => request('/gulingge/ascension/consume', { method: 'POST', body: { career, seq } }),
    ascensionVip: () => request('/gulingge/ascension/vip'),
    purchaseAscensionVip: (idempotencyKey) => request('/gulingge/ascension/vip/purchase', { method: 'POST', idempotencyKey }),
    ascensionVipUpgrade: (career, seq, idempotencyKey) => request('/gulingge/ascension/vip/upgrade', { method: 'POST', body: { career, seq }, idempotencyKey }),
    recommendItems: (limit) => request(`/gulingge/recommend/items${limit ? `?limit=${encodeURIComponent(limit)}` : ''}`),
    marketListings: (type = 'listing') => request(`/gulingge/market/listings?type=${type}`),
    marketList: (itemId, quantity, price, idempotencyKey) => request('/gulingge/market/list', { method: 'POST', body: { itemId, quantity, price }, idempotencyKey }),
    marketBuy: (listingId, idempotencyKey) => request('/gulingge/market/buy', { method: 'POST', body: { listingId }, idempotencyKey }),
    marketCancel: (listingId) => request('/gulingge/market/cancel', { method: 'POST', body: { listingId } }),
    buyOrder: (itemId, quantity, price, idempotencyKey) => request('/gulingge/market/buy-order', { method: 'POST', body: { itemId, quantity, price }, idempotencyKey }),
    buyOrderFill: (listingId, idempotencyKey) => request('/gulingge/market/buy-order/fill', { method: 'POST', body: { listingId }, idempotencyKey }),
    buyOrderCancel: (listingId) => request('/gulingge/market/buy-order/cancel', { method: 'POST', body: { listingId } }),
    barter: (itemId, wantItemId, quantity, idempotencyKey) => request('/gulingge/market/barter', { method: 'POST', body: { itemId, wantItemId, quantity }, idempotencyKey }),
    barterAccept: (listingId, idempotencyKey) => request('/gulingge/market/barter/accept', { method: 'POST', body: { listingId }, idempotencyKey }),
    barterCancel: (listingId) => request('/gulingge/market/barter/cancel', { method: 'POST', body: { listingId } }),
    auction: (itemId, quantity, startPrice, endHours, idempotencyKey) => request('/gulingge/market/auction', { method: 'POST', body: { itemId, quantity, startPrice, endHours }, idempotencyKey }),
    auctionBid: (listingId, price, idempotencyKey) => request('/gulingge/market/auction/bid', { method: 'POST', body: { listingId, price }, idempotencyKey }),
    auctionCancel: (listingId) => request('/gulingge/market/auction/cancel', { method: 'POST', body: { listingId } }),
    marketPrices: (itemId) => request(`/gulingge/market/prices/${encodeURIComponent(itemId)}`)
  },

  // ---- 任务系统 ----
  tasks: {
    list: () => request('/tasks'),
    claim: (taskId) => request(`/tasks/${encodeURIComponent(taskId)}/claim`, { method: 'POST' })
  },

  // ---- 装备强化 ----
  equipment: {
    list: () => request('/equipment'),
    obtain: (artifactId) => request('/equipment/obtain', { method: 'POST', body: { artifactId } }),
    enhance: (instanceId) => request(`/equipment/${instanceId}/enhance`, { method: 'POST' }),
    equip: (instanceId, equipped) => request(`/equipment/${instanceId}/equip`, { method: 'POST', body: { equipped } })
  },

  // ---- 抽卡 ----
  gacha: {
    info: () => request('/gacha/info'),
    history: () => request('/gacha/history'),
    collection: () => request('/gacha/collection'),
    pull: () => request('/gacha/pull', { method: 'POST' }),
    pull10: () => request('/gacha/pull10', { method: 'POST' })
  },

  // ---- 无尽试炼（爬塔，进度走后端）----
  tower: {
    progress: () => request('/tower/progress'),
    clear: (floor) => request('/tower/clear', { method: 'POST', body: { floor } })
  },

  // ---- 好友 ----
  friend: {
    search: (q) => request(`/friend/search?q=${encodeURIComponent(q)}`),
    list: () => request('/friend'),
    requests: () => request('/friend/requests'),
    send: (toUserId) => request('/friend/request', { method: 'POST', body: { toUserId } }),
    accept: (requestId) => request('/friend/accept', { method: 'POST', body: { requestId } }),
    reject: (requestId) => request('/friend/reject', { method: 'POST', body: { requestId } }),
    remove: (friendId) => request(`/friend/${friendId}`, { method: 'DELETE' })
  },

  // ---- 队伍 ----
  team: {
    my: () => request('/team/my'),
    list: (q) => request(`/team/list${q ? `?q=${encodeURIComponent(q)}` : ''}`),
    create: (name) => request('/team/create', { method: 'POST', body: { name } }),
    join: (teamId) => request('/team/join', { method: 'POST', body: { teamId } }),
    leave: (teamId) => request('/team/leave', { method: 'POST', body: { teamId } }),
    disband: (teamId) => request('/team/disband', { method: 'POST', body: { teamId } }),
    startSession: (teamId, target) => request('/team/session/start', { method: 'POST', body: { teamId, target } }),
    answer: (teamId, sessionId, correct) => request('/team/session/answer', { method: 'POST', body: { teamId, sessionId, correct } }),
    currentSession: (teamId) => request(`/team/session?teamId=${teamId}`)
  },

  // ---- 玩家端公开 ----
  public: {
    announcements: () => request('/announcements'),
    posts: (board) => request('/posts' + (board ? '?board=' + encodeURIComponent(board) : '')),
    submitPost: (content, board, tags) => request('/posts', { method: 'POST', body: { content, board, tags } }),
    postReplies: (postId) => request(`/posts/${postId}/replies`),
    submitReply: (postId, content, parentId) => request(`/posts/${postId}/replies`, { method: 'POST', body: { content, parentId } }),
    likePost: (postId) => request(`/posts/${postId}/like`, { method: 'POST' }),
    notifications: () => request('/notifications'),
    markNotificationsRead: () => request('/notifications/read', { method: 'POST' }),
    duel: () => request('/duel'),
    duelSubmit: (configId, answers, elapsedMs) => request('/duel/submit', { method: 'POST', body: { configId, answers, elapsedMs } }),
    quizOverrides: () => request('/quiz/overrides'),
    tuning: () => request('/tuning')
  },

  // ---- 管理者模块（需管理员 token）----
  admin: {
    announcements: () => request('/admin/announcements', { admin: true }),
    saveAnnouncement: (a) => request('/admin/announcements', { method: 'POST', body: a, admin: true }),
    deleteAnnouncement: (id) => request(`/admin/announcements/${id}`, { method: 'DELETE', admin: true }),
    posts: () => request('/admin/posts', { admin: true }),
    reviewPost: (id, status, remark) => request(`/admin/posts/${id}/review`, { method: 'POST', body: { status, remark }, admin: true }),
    replies: () => request('/admin/replies', { admin: true }),
    reviewReply: (id, status, remark) => request(`/admin/replies/${id}/review`, { method: 'POST', body: { status, remark }, admin: true }),
    duel: () => request('/admin/duel', { admin: true }),
    saveDuel: (cfg) => request('/admin/duel', { method: 'PUT', body: cfg, admin: true }),
    duelResults: (configId) => request(configId ? `/admin/duel/results?configId=${configId}` : '/admin/duel/results', { admin: true }),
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
    players: () => request('/admin/players', { admin: true }),
    playerSave: (id) => request(`/admin/players/${id}/save`, { admin: true }),
    resetPassword: (account, password) => request('/admin/reset-password', { method: 'POST', body: { account, password }, admin: true }),
    grantCoins: (id, amount) => request(`/admin/players/${id}/coins`, { method: 'POST', body: { amount }, admin: true }),
    setControlOverride: (id, value) => request(`/admin/players/${id}/control`, { method: 'POST', body: { value }, admin: true }),
    audit: () => request('/admin/audit', { admin: true }),
    stats: () => request('/admin/stats', { admin: true }),
    riskEvents: () => request('/admin/risk-events', { admin: true }),
    composePaper: (payload) => request('/admin/paper/compose', { method: 'POST', body: payload, admin: true }),
    aiClusters: (k) => request(`/admin/analysis/ai-clusters${k ? `?k=${encodeURIComponent(k)}` : ''}`, { admin: true }),
    riskSameIp: (userId) => request(`/admin/risk/same-ip?userId=${userId}`, { admin: true }),
    riskConfig: () => request('/admin/risk/config', { admin: true }),
    saveRiskConfig: (cfg) => request('/admin/risk/config', { method: 'PUT', body: cfg, admin: true }),
    marketTrades: () => request('/admin/market/trades', { admin: true }),
    marketListings: () => request('/admin/market/listings', { admin: true }),
    socialFriends: () => request('/admin/social/friends', { admin: true }),
    socialTeams: () => request('/admin/social/teams', { admin: true }),
    socialSessions: () => request('/admin/social/sessions', { admin: true }),
    removeFriendship: (id) => request(`/admin/social/friendship/${id}`, { method: 'DELETE', admin: true }),
    disbandTeam: (id) => request(`/admin/social/team/${id}`, { method: 'DELETE', admin: true })
  }
}
