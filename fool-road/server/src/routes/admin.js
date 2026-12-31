import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { query, queryOne, withTransaction } from '../db.js'
import { authAdmin } from '../middleware/auth.js'
import { sameIpAccounts, getRiskConfig, clearRiskCache } from '../services/risk.js'
import * as duelSvc from '../services/duel.js'
import { creditLocked, SYSTEM_ACCOUNTS } from '../services/wallet.js'
import { getRequestStats, dbTotals } from '../middleware/logger.js'
import { composePaper } from '../services/paper.js'
import { aiPlayerClusters } from '../services/analysisAi.js'

const router = Router()
router.use(authAdmin)

const PWD_RE = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d!@#$%^&*]{6,}$/

// 章节顺序（与前端 data/chapters.js 对齐），用于把 JSONB 存档解析成结构化视图
const CHAPTER_ORDER = ['chapter1', 'chapter2', 'chapter3', 'chapter4', 'chapter5', 'chapter6', 'chapter7', 'chapter8']
const SUBJECT_KEYS = ['algorithm', 'dataStructure', 'os', 'computerOrg', 'advMath', 'linearAlgebra', 'probability', 'statistics']

async function audit(admin, action, detail) {
  try {
    await query(
      'INSERT INTO audit_logs (admin_id, action, detail) VALUES ($1, $2, $3)',
      [admin.account, action, detail || {}]
    )
  } catch (e) { /* 审计失败不阻断主流程 */ }
}

// 前端传毫秒时间戳或 ISO 字符串，统一转 Date
function toTs(v) {
  if (!v) return null
  const n = Number(v)
  return Number.isNaN(n) ? new Date(v) : new Date(n)
}

// 把整份游戏存档（saves.data JSONB）解析成管理者可直接阅读的结构化视图。
// 字段结构与前端 store/game.js 的 defaultState 一一对应，切勿臆造字段。
function summarizeSave(data) {
  const d = data || {}
  const cp = d.chapterProgress || {}
  const cs = d.chapterStats || {}
  const items = (d.inventory && d.inventory.items) || {}

  const chapters = CHAPTER_ORDER.map((id) => {
    const p = cp[id] || {}
    const st = cs[id] || {}
    const total = (st.correct || 0) + (st.wrong || 0)
    return {
      id,
      scene: typeof p.scene === 'number' ? p.scene : 0,
      line: typeof p.line === 'number' ? p.line : 0,
      storyCleared: !!p.storyCleared,
      cleared: !!p.cleared,
      correct: st.correct || 0,
      wrong: st.wrong || 0,
      mastery: total ? Number(((st.correct || 0) / total).toFixed(3)) : null
    }
  })

  const inventory = Object.entries(items).map(([name, it]) => ({
    name,
    qty: (it && typeof it.qty === 'number') ? it.qty : 1,
    type: it && it.type ? it.type : '',
    rarity: it && it.rarity ? it.rarity : '',
    career: it && it.career ? it.career : '',
    seq: it && it.seq != null ? it.seq : ''
  }))

  const subjectCorrect = {}
  for (const k of SUBJECT_KEYS) subjectCorrect[k] = (d.subjectCorrect && d.subjectCorrect[k]) || 0

  return {
    progress: d.progress || '',
    sequence: d.sequence != null ? d.sequence : null,
    spirituality: d.spirituality != null ? d.spirituality : null,
    spiritualityMax: d.spiritualityMax != null ? d.spiritualityMax : null,
    lossOfControl: d.lossOfControl != null ? d.lossOfControl : null,
    coins: d.coins != null ? d.coins : 0,
    ending: d.ending || null,
    combo: d.combo != null ? d.combo : 0,
    bestCombo: d.bestCombo != null ? d.bestCombo : 0,
    quizErrors: d.quizErrors != null ? d.quizErrors : 0,
    remakeUsed: !!d.remakeUsed,
    guideSeen: !!d.guideSeen,
    prologueCleared: !!d.prologueCleared,
    chapters,
    clearedCount: chapters.filter((c) => c.cleared).length,
    storyClearedCount: chapters.filter((c) => c.storyCleared).length,
    achievements: Array.isArray(d.achievements) ? d.achievements : [],
    wrongBook: Array.isArray(d.wrongBook) ? d.wrongBook : [],
    ascensionDone: d.ascensionDone || {},
    lootGranted: d.lootGranted || {},
    newspaperRead: Array.isArray(d.newspaperRead) ? d.newspaperRead : [],
    subjectCorrect,
    inventory
  }
}

// ---------- 公告 ----------
router.get('/announcements', async (req, res, next) => {
  try {
    const list = await query(
      'SELECT id, title, content, status, pinned, end_at AS "endAt", created_at AS "createdAt", updated_at AS "updatedAt" FROM announcements ORDER BY pinned DESC, created_at DESC'
    )
    res.json({ list })
  } catch (e) { next(e) }
})

router.post('/announcements', async (req, res, next) => {
  try {
    const { id, title, content, status, pinned, endAt } = req.body || {}
    if (!title || !title.trim()) return res.status(400).json({ error: '标题不能为空' })
    const t = title.trim(), s = status || 'draft', p = !!pinned, e = toTs(endAt)
    if (id) {
      const r = await queryOne('UPDATE announcements SET title=$1, content=$2, status=$3, pinned=$4, end_at=$5, updated_at=now() WHERE id=$6 RETURNING id', [t, content || '', s, p, e, id])
      if (!r) return res.status(404).json({ error: '公告不存在' })
    } else {
      await query('INSERT INTO announcements (title, content, status, pinned, end_at) VALUES ($1,$2,$3,$4,$5)', [t, content || '', s, p, e])
    }
    await audit(req.admin, '公告', { id, title: t, status: s })
    res.json({ ok: true })
  } catch (e) { next(e) }
})

router.delete('/announcements/:id', async (req, res, next) => {
  try {
    await query('DELETE FROM announcements WHERE id=$1', [req.params.id])
    await audit(req.admin, '公告', { id: req.params.id, action: 'delete' })
    res.json({ ok: true })
  } catch (e) { next(e) }
})

// ---------- 社区帖子审核 ----------
router.get('/posts', async (req, res, next) => {
  try {
    const list = await query(
      'SELECT id, account, nickname, content, status, review_remark AS "reviewRemark", reviewed_at AS "reviewedAt", created_at AS "createdAt" FROM posts ORDER BY created_at DESC LIMIT 200'
    )
    res.json({ list })
  } catch (e) { next(e) }
})

router.post('/posts/:id/review', async (req, res, next) => {
  try {
    const { status, remark } = req.body || {}
    if (!['published', 'rejected', 'deleted'].includes(status)) return res.status(400).json({ error: '无效状态' })
    await query('UPDATE posts SET status=$1, review_remark=$2, reviewed_at=now() WHERE id=$3', [status, remark || null, req.params.id])
    // 通知发帖人审核结果
    if (status === 'published' || status === 'rejected') {
      const post = await queryOne('SELECT user_id FROM posts WHERE id=$1', [req.params.id])
      if (post && post.user_id) {
        await query('INSERT INTO notifications (user_id, kind, post_id, content) VALUES ($1,$2,$3,$4)',
          [post.user_id, 'reviewed', req.params.id, status === 'published' ? '你的帖子已通过审核' : '你的帖子未通过审核'])
      }
    }
    await audit(req.admin, '社区审核', { id: req.params.id, status })
    res.json({ ok: true })
  } catch (e) { next(e) }
})

// 回复审核
router.get('/replies', async (req, res, next) => {
  try {
    const list = await query(
      `SELECT r.id, r.post_id AS "postId", r.account, r.nickname, r.content, r.status,
              r.review_remark AS "reviewRemark", r.created_at AS "createdAt"
       FROM post_replies r ORDER BY r.created_at DESC LIMIT 200`
    )
    res.json({ list })
  } catch (e) { next(e) }
})

router.post('/replies/:id/review', async (req, res, next) => {
  try {
    const { status, remark } = req.body || {}
    if (!['published', 'rejected', 'deleted'].includes(status)) return res.status(400).json({ error: '无效状态' })
    await query('UPDATE post_replies SET status=$1, review_remark=$2, reviewed_at=now() WHERE id=$3', [status, remark || null, req.params.id])
    await audit(req.admin, '回复审核', { id: req.params.id, status })
    res.json({ ok: true })
  } catch (e) { next(e) }
})

// ---------- 巅峰对决命题 ----------
router.get('/duel', async (req, res, next) => {
  try {
    const conf = await queryOne('SELECT * FROM duel_configs ORDER BY id DESC LIMIT 1')
    if (!conf) return res.json({ status: 'draft', endAt: null, questions: [] })
    const qs = await query('SELECT content FROM duel_questions WHERE config_id=$1 ORDER BY sort_order', [conf.id])
    res.json({ status: conf.status, endAt: conf.end_at ? conf.end_at.getTime() : null, questions: qs.map((q) => q.content) })
  } catch (e) { next(e) }
})

router.put('/duel', async (req, res, next) => {
  try {
    const cfg = req.body || {}
    const status = cfg.status || 'draft'
    const endAt = toTs(cfg.endAt)
    const questions = Array.isArray(cfg.questions) ? cfg.questions : []
    let conf = await queryOne('SELECT id FROM duel_configs ORDER BY id DESC LIMIT 1')
    if (conf) {
      await query('UPDATE duel_configs SET status=$1, end_at=$2, updated_at=now() WHERE id=$3', [status, endAt, conf.id])
    } else {
      conf = await queryOne('INSERT INTO duel_configs (status, end_at) VALUES ($1,$2) RETURNING id', [status, endAt])
    }
    await query('DELETE FROM duel_questions WHERE config_id=$1', [conf.id])
    for (let i = 0; i < questions.length; i++) {
      await query('INSERT INTO duel_questions (config_id, sort_order, content) VALUES ($1,$2,$3)', [conf.id, i, questions[i]])
    }
    await audit(req.admin, '巅峰对决', { status, count: questions.length })
    res.json({ ok: true })
  } catch (e) { next(e) }
})

// 对决成绩：按当前最新一期（或指定 configId）列出全部作答记录
router.get('/duel/results', async (req, res, next) => {
  try {
    let configId = Number(req.query.configId)
    if (!Number.isInteger(configId) || configId <= 0) {
      const conf = await queryOne('SELECT id FROM duel_configs ORDER BY id DESC LIMIT 1')
      if (!conf) return res.json({ list: [], configId: null })
      configId = Number(conf.id)
    }
    const list = await duelSvc.listResults(configId)
    res.json({ list, configId })
  } catch (e) { next(e) }
})

// ---------- 数值配置 ----------
router.get('/tuning', async (req, res, next) => {
  try {
    const row = await queryOne("SELECT value FROM admin_config WHERE key='tuning'")
    res.json(row ? row.value : {})
  } catch (e) { next(e) }
})

router.put('/tuning', async (req, res, next) => {
  try {
    const value = req.body || {}
    await query("INSERT INTO admin_config (key, value, updated_at) VALUES ('tuning', $1, now()) ON CONFLICT (key) DO UPDATE SET value=$1, updated_at=now()", [value])
    await audit(req.admin, '数值配置', value)
    res.json({ ok: true, value })
  } catch (e) { next(e) }
})

// ---------- 用户封禁 ----------
router.get('/bans', async (req, res, next) => {
  try {
    const bans = await query('SELECT account, ban_reason AS reason, updated_at AS "updatedAt" FROM users WHERE banned = TRUE ORDER BY updated_at DESC')
    res.json({ bans })
  } catch (e) { next(e) }
})

router.post('/bans', async (req, res, next) => {
  try {
    const { account, reason } = req.body || {}
    if (!account) return res.status(400).json({ error: '账号不能为空' })
    const r = await queryOne('UPDATE users SET banned=TRUE, ban_reason=$1, updated_at=now() WHERE account=$2 RETURNING id', [reason || '违规', account])
    if (!r) return res.status(404).json({ error: '账号不存在' })
    await audit(req.admin, '用户封禁', { account, reason: reason || '违规' })
    res.json({ ok: true })
  } catch (e) { next(e) }
})

router.delete('/bans/:account', async (req, res, next) => {
  try {
    await query('UPDATE users SET banned=FALSE, ban_reason=NULL, updated_at=now() WHERE account=$1', [req.params.account])
    await audit(req.admin, '用户解封', { account: req.params.account })
    res.json({ ok: true })
  } catch (e) { next(e) }
})

// ---------- 题库覆盖 ----------
router.get('/overrides', async (req, res, next) => {
  try {
    const rows = await query('SELECT chapter_id AS "chapterId", quiz_key AS "quizKey", mode, payload FROM quiz_overrides')
    const ov = {}
    for (const r of rows) {
      ov[r.chapterId] = ov[r.chapterId] || {}
      ov[r.chapterId][r.quizKey] = ov[r.chapterId][r.quizKey] || {}
      ov[r.chapterId][r.quizKey][r.mode || ''] = r.payload
    }
    res.json({ overrides: ov })
  } catch (e) { next(e) }
})

router.put('/overrides', async (req, res, next) => {
  try {
    const { chapterId, quizKey, mode, quiz } = req.body || {}
    if (!chapterId || !quizKey) return res.status(400).json({ error: '缺少 chapterId / quizKey' })
    const m = mode || ''
    await query(
      'INSERT INTO quiz_overrides (chapter_id, quiz_key, mode, payload, updated_at) VALUES ($1,$2,$3,$4,now()) ON CONFLICT (chapter_id, quiz_key, mode) DO UPDATE SET payload=$4, updated_at=now()',
      [chapterId, quizKey, m, quiz]
    )
    await audit(req.admin, '题库管理', { chapterId, quizKey, mode: m })
    res.json({ ok: true })
  } catch (e) { next(e) }
})

router.delete('/overrides/:chapterId/:quizKey/:mode', async (req, res, next) => {
  try {
    await query('DELETE FROM quiz_overrides WHERE chapter_id=$1 AND quiz_key=$2 AND mode=$3', [req.params.chapterId, req.params.quizKey, req.params.mode || ''])
    await audit(req.admin, '题库管理', { chapterId: req.params.chapterId, quizKey: req.params.quizKey, action: 'restore' })
    res.json({ ok: true })
  } catch (e) { next(e) }
})

// ---------- 正确率统计 ----------
router.get('/question-stats', async (req, res, next) => {
  try {
    const list = await query(
      'SELECT chapter_id AS "chapterId", quiz_key AS "quizKey", mode, subject, question, attempts, correct FROM question_stats ORDER BY chapter_id, quiz_key'
    )
    res.json({ list })
  } catch (e) { next(e) }
})

// ---------- 注册用户列表 / 重置密码 ----------
router.get('/accounts', async (req, res, next) => {
  try {
    const list = await query(
      `SELECT id, account, nickname,
              modern_identity AS "modernIdentity",
              tarot_identity AS "tarotIdentity",
              profession, mode, difficulty, sequence,
              score, first_score AS "firstScore",
              banned, ban_reason AS "banReason",
              last_login_at AS "lastLoginAt",
              created_at AS "createdAt"
       FROM users ORDER BY created_at DESC LIMIT 500`
    )
    res.json({ list })
  } catch (e) { next(e) }
})

// ---------- 玩家档案：全量游戏进度（管理者查看玩家具体游戏信息） ----------

// 玩家列表：账号 + 个人资料 + 云端存档摘要（当前进度节点 / 结局 / 章节接触与通关数）
router.get('/players', async (req, res, next) => {
  try {
    const list = await query(
      `SELECT u.id, u.account, u.nickname,
              u.modern_identity AS "modernIdentity",
              u.tarot_identity AS "tarotIdentity",
              u.profession, u.mode, u.difficulty, u.sequence,
              u.score, u.first_score AS "firstScore", u.coins::int AS coins,
              u.banned, u.ban_reason AS "banReason",
              u.last_login_at AS "lastLoginAt",
              u.created_at AS "createdAt",
              s.progress AS "saveProgress",
              s.updated_at AS "saveUpdatedAt",
              COALESCE(s.data->>'ending', '') AS ending,
              COALESCE((SELECT count(*) FROM jsonb_object_keys(COALESCE(s.data->'chapterProgress', '{}'::jsonb))), 0)::int AS "chaptersTouched",
              COALESCE((SELECT count(*) FROM jsonb_object_keys(COALESCE(s.data->'chapterProgress', '{}'::jsonb)) k
                        WHERE COALESCE(s.data->'chapterProgress'->k->>'cleared', 'false') = 'true'), 0)::int AS "chaptersCleared",
              COALESCE(t.highest_floor, 0)::int AS "towerHighest",
              COALESCE(t.total_clears, 0)::int AS "towerClears"
       FROM users u
       LEFT JOIN saves s ON s.user_id = u.id
       LEFT JOIN tower_progress t ON t.user_id = u.id
       ORDER BY u.created_at DESC LIMIT 500`
    )
    res.json({ list })
  } catch (e) { next(e) }
})

// 单玩家完整存档：user 资料 + 结构化摘要（章节/掌握度/背包/成就/错题本/学科）+ 原始 data
router.get('/players/:id/save', async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    if (!Number.isInteger(id)) return res.status(400).json({ error: '无效的玩家 id' })
    const user = await queryOne(
      `SELECT id, account, nickname,
              modern_identity AS "modernIdentity",
              tarot_identity AS "tarotIdentity",
              profession, mode, difficulty, sequence,
              score, first_score AS "firstScore", coins::int AS coins,
              banned, ban_reason AS "banReason",
              last_login_at AS "lastLoginAt",
              created_at AS "createdAt"
       FROM users WHERE id = $1`, [id]
    )
    if (!user) return res.status(404).json({ error: '玩家不存在' })
    const s = await queryOne(
      'SELECT progress, data, updated_at AS "updatedAt" FROM saves WHERE user_id = $1', [id]
    )
    const t = await queryOne(
      'SELECT highest_floor AS "highestFloor", total_clears AS "totalClears", updated_at AS "updatedAt" FROM tower_progress WHERE user_id = $1', [id]
    )
    const tower = t ? { highestFloor: Number(t.highestFloor), totalClears: Number(t.totalClears), updatedAt: t.updatedAt } : null
    const save = s ? { progress: s.progress, updatedAt: s.updatedAt, summary: summarizeSave(s.data), raw: s.data } : null
    res.json({ user, save, tower })
  } catch (e) { next(e) }
})

router.post('/reset-password', async (req, res, next) => {
  try {
    const { account, password } = req.body || {}
    if (!password || !PWD_RE.test(password)) return res.status(400).json({ error: '密码需 6 位以上，且同时包含字母与数字' })
    const hash = await bcrypt.hash(password, 10)
    const r = await queryOne('UPDATE users SET password_hash=$1, updated_at=now() WHERE account=$2 RETURNING id', [hash, account])
    if (!r) return res.status(404).json({ error: '账号不存在' })
    await audit(req.admin, '重置密码', { account })
    res.json({ ok: true })
  } catch (e) { next(e) }
})

// 为单个玩家发放金币（事务 + 复式记账，faucet 产出）
router.post('/players/:id/coins', async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    if (!Number.isInteger(id)) return res.status(400).json({ error: '无效的玩家 id' })
    const amount = Math.floor(Number((req.body || {}).amount))
    if (!Number.isFinite(amount) || amount <= 0) return res.status(400).json({ error: '金额必须为正整数' })
    if (amount > 1_000_000) return res.status(400).json({ error: '单次发放不能超过 100 万' })

    const balance = await withTransaction(async (client) => {
      const txn = await client.query(
        "INSERT INTO txns (type, status) VALUES ('admin_grant', 'done') RETURNING id"
      )
      return creditLocked(client, id, txn.rows[0].id, amount, 'admin_grant', SYSTEM_ACCOUNTS.faucet, null)
    })
    await audit(req.admin, '发放金币', { userId: id, amount })
    res.json({ ok: true, data: { balance } })
  } catch (e) {
    if (e && e.code === 'USER_NOT_FOUND') return res.status(404).json({ error: '玩家不存在' })
    next(e)
  }
})

// 下发失控值（一次性）：玩家端下次读取 /auth/me 时应用并回执清空，
// 不做持久字段覆盖，避免与玩家本地的云存档上传互相打架
router.post('/players/:id/control', async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    if (!Number.isInteger(id)) return res.status(400).json({ error: '无效的玩家 id' })
    const value = Math.floor(Number((req.body || {}).value))
    if (!Number.isFinite(value) || value < 0 || value > 100) {
      return res.status(400).json({ error: '失控值需在 0–100 之间' })
    }
    const r = await queryOne(
      'UPDATE users SET control_override = $2, updated_at = now() WHERE id = $1 RETURNING id',
      [id, value]
    )
    if (!r) return res.status(404).json({ error: '玩家不存在' })
    await audit(req.admin, '下发失控值', { userId: id, value })
    res.json({ ok: true })
  } catch (e) { next(e) }
})

// ---------- 审计日志 ----------
router.get('/audit', async (req, res, next) => {
  try {
    const list = await query('SELECT id, admin_id AS "adminId", action, detail, created_at AS "createdAt" FROM audit_logs ORDER BY created_at DESC LIMIT 500')
    res.json({ list })
  } catch (e) { next(e) }
})

// ---------- 运行统计 ----------
router.get('/stats', async (req, res, next) => {
  try {
    const totals = await dbTotals()
    const requests = getRequestStats()
    res.json({ totals, requests })
  } catch (e) { next(e) }
})

// ---------- 风控事件 ----------
router.get('/risk-events', async (req, res, next) => {
  try {
    const list = await query(
      `SELECT r.id, r.user_id AS "userId", COALESCE(u.account, '') AS account, r.kind, r.detail, r.created_at AS "createdAt"
       FROM risk_events r LEFT JOIN users u ON u.id = r.user_id
       ORDER BY r.created_at DESC LIMIT 500`
    )
    res.json({ list })
  } catch (e) { next(e) }
})

router.get('/risk/same-ip', async (req, res, next) => {
  try {
    const userId = Number(req.query.userId)
    if (!Number.isInteger(userId)) return res.status(400).json({ error: '缺少 userId' })
    const list = await sameIpAccounts(userId)
    res.json({ list })
  } catch (e) { next(e) }
})

// 风控配置读写
router.get('/risk/config', async (req, res, next) => {
  try {
    const cfg = await getRiskConfig()
    res.json({ config: cfg })
  } catch (e) { next(e) }
})

router.put('/risk/config', async (req, res, next) => {
  try {
    const b = req.body || {}
    const keys = ['minSequence', 'dailyTradeLimit', 'dailyAmountLimit', 'priceDeviation', 'ledgerSpikeThreshold']
    const next = {}
    for (const k of keys) {
      const v = Number(b[k])
      if (b[k] !== undefined && Number.isFinite(v)) next[k] = Math.floor(v)
    }
    if (!Object.keys(next).length) return res.status(400).json({ error: '无有效配置项' })
    await query(
      `INSERT INTO admin_config (key, value) VALUES ('market_risk', $1)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [JSON.stringify(next)]
    )
    clearRiskCache()
    await audit(req.admin, '更新风控配置', next)
    res.json({ config: await getRiskConfig() })
  } catch (e) { next(e) }
})

// 交易监控：成交记录
router.get('/market/trades', async (req, res, next) => {
  try {
    const list = await query(
      `SELECT t.id, t.item_id AS "itemId", i.name, t.quantity, t.price, t.fee, t.created_at AS "createdAt",
              COALESCE(b.account, '') AS buyer, COALESCE(s.account, '') AS seller
       FROM market_trades t
       JOIN items i ON i.item_id = t.item_id
       LEFT JOIN users b ON b.id = t.buyer_id
       LEFT JOIN users s ON s.id = t.seller_id
       ORDER BY t.created_at DESC LIMIT 200`
    )
    res.json({ list })
  } catch (e) { next(e) }
})

// 交易监控：挂单列表（含各状态）
router.get('/market/listings', async (req, res, next) => {
  try {
    const list = await query(
      `SELECT l.id, l.type, l.item_id AS "itemId", i.name, l.quantity, l.price, l.status,
              l.want_item_id AS "wantItemId", wi.name AS "wantItemName",
              l.expire_at AS "expireAt", l.created_at AS "createdAt", COALESCE(u.account, '') AS seller
       FROM market_listings l
       JOIN items i ON i.item_id = l.item_id
       LEFT JOIN items wi ON wi.item_id = l.want_item_id
       LEFT JOIN users u ON u.id = l.seller_id
       ORDER BY l.created_at DESC LIMIT 200`
    )
    res.json({ list })
  } catch (e) { next(e) }
})

// ---------- AI 智能组卷（遗传算法） ----------
// body: { scores[], difficulties[], targetScore, targetDifficulty, ... }
router.post('/paper/compose', async (req, res, next) => {
  try {
    const data = await composePaper(req.body || {})
    res.json({ ok: true, data })
  } catch (e) { next(e) }
})

// ---------- AI 玩家分群 / 学情分析（KMeans + PCA） ----------
router.get('/analysis/ai-clusters', async (req, res, next) => {
  try {
    const k = Number(req.query.k) > 0 ? Number(req.query.k) : 3
    const data = await aiPlayerClusters(undefined, { k })
    res.json({ ok: true, data })
  } catch (e) { next(e) }
})

export default router
