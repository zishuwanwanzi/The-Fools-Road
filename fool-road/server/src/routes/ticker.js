import { Router } from 'express'
import { authUser } from '../middleware/auth.js'
import * as db from '../db.js'
import * as ticker from '../services/ticker.js'
import * as indicators from '../services/indicators.js'
import { httpError } from '../services/errors.js'

const router = Router()
router.use(authUser)

// 整数区间收敛：非法/缺省回退默认值，再夹在 [min, max]
function clampInt(v, def, min, max) {
  const n = Math.floor(Number(v))
  if (!Number.isFinite(n)) return def
  return Math.max(min, Math.min(max, n))
}

function parseItemId(p) {
  const id = String(p || '').trim()
  if (!id) throw httpError('缺少物品 ID', 'BAD_ITEM', 400)
  return id
}

// 全物品行情一览（按 24h 成交额排序）
router.get('/list', async (req, res, next) => {
  try {
    const limit = clampInt(req.query.limit, 50, 1, 200)
    const list = await ticker.listTickers(db, { limit })
    res.json({ ok: true, data: { list } })
  } catch (e) { next(e) }
})

// 单物品 ticker
router.get('/:itemId', async (req, res, next) => {
  try {
    const t = await ticker.getTicker(db, { itemId: parseItemId(req.params.itemId) })
    res.json({ ok: true, data: t })
  } catch (e) { next(e) }
})

// K 线：?period=1m|5m|1h|1d|1w&limit=
router.get('/:itemId/kline', async (req, res, next) => {
  try {
    const period = ticker.KLINE_PERIODS.includes(req.query.period) ? req.query.period : '1h'
    const limit = clampInt(req.query.limit, 100, 1, 1000)
    const list = await ticker.getKline(db, { itemId: parseItemId(req.params.itemId), period, limit })
    res.json({ ok: true, data: { list } })
  } catch (e) { next(e) }
})

// 技术指标：?indicator=ma|ema|macd|rsi|boll&period=&tf=1d&limit=
// period 为指标窗口（MACD 忽略，用 12/26/9），tf 为取价的 K 线周期，limit 为取的 K 线根数
const INDICATOR_PERIODS = { ma: 5, ema: 12, rsi: 14, boll: 20 }
const INDICATOR_FNS = {
  ma: indicators.ma,
  ema: indicators.ema,
  rsi: indicators.rsi,
  boll: indicators.bollinger,
  macd: indicators.macd
}

router.get('/:itemId/indicators', async (req, res, next) => {
  try {
    const name = String(req.query.indicator || '').toLowerCase()
    const fn = INDICATOR_FNS[name]
    if (!fn) throw httpError('不支持的指标', 'BAD_INDICATOR', 400)
    const tf = ticker.KLINE_PERIODS.includes(req.query.tf) ? req.query.tf : '1d'
    const period = clampInt(req.query.period, INDICATOR_PERIODS[name] || 0, 2, 250)
    // 取足够多的 K 线：指标窗口越长需要的收盘价越多（MACD 12/26/9 约需 34 根）
    const limit = clampInt(req.query.limit, Math.min(period + 100, 500), 2, 500)
    const list = await ticker.getKline(db, { itemId: parseItemId(req.params.itemId), period: tf, limit })
    const closes = list.map((k) => k.close)
    const data = name === 'macd' ? fn(closes) : fn(closes, period)
    res.json({ ok: true, data })
  } catch (e) { next(e) }
})

// 深度图：?depth=
router.get('/:itemId/depth', async (req, res, next) => {
  try {
    const depth = clampInt(req.query.depth, 10, 1, 500)
    const d = await ticker.getDepth(db, { itemId: parseItemId(req.params.itemId), depth })
    res.json({ ok: true, data: d })
  } catch (e) { next(e) }
})

export default router
