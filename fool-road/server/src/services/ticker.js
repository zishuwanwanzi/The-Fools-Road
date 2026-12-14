// 行情服务：Ticker（24h 快照）、K 线、深度图。
// 全部用 SQL 聚合（date_trunc / GROUP BY / 窗口函数）完成，不把原始成交拉到 JS 里算。
// db 可注入：约定 db.query(text, params) 返回行数组（与 db.js 的 query 语义一致）。
//
// 数据口径：
// - market_trades.price 存的是「总价」（单价 × 数量），所以单位成交价 = price / GREATEST(quantity, 1)
// - market_listings.type：'listing' 为卖盘（asks）、'buy_order' 为买盘（bids）

// 涨跌幅保留两位小数
function round2(n) {
  return Math.round(n * 100) / 100
}

// 无成交的零值 ticker
function zeroTicker(itemId) {
  return {
    itemId,
    lastPrice: 0,
    change: 0,
    changePercent: 0,
    high: 0,
    low: 0,
    volume: 0,
    amount: 0,
    tradeCount: 0
  }
}

// 单物品 24h 行情：最新价、相对 24h 前的涨跌额/涨跌幅、最高最低、量额、笔数
export async function getTicker(db, { itemId }) {
  const rows = await db.query(
    `SELECT
       COALESCE(SUM(quantity), 0)::bigint               AS volume,
       COALESCE(SUM(price), 0)::bigint                  AS amount,
       COUNT(*)::int                                     AS "tradeCount",
       COALESCE(MAX(price / GREATEST(quantity, 1)), 0)  AS high,
       COALESCE(MIN(price / GREATEST(quantity, 1)), 0)  AS low,
       (SELECT price / GREATEST(quantity, 1)
        FROM market_trades
        WHERE item_id = $1
          AND created_at >= now() - interval '24 hours'
        ORDER BY created_at DESC, id DESC
        LIMIT 1) AS "lastPrice"
     FROM market_trades
     WHERE item_id = $1
       AND created_at >= now() - interval '24 hours'`,
    [itemId]
  )
  const r = rows[0] || {}
  const tradeCount = Number(r.tradeCount || 0)
  if (tradeCount === 0) return zeroTicker(itemId)

  const lastPrice = Number(r.lastPrice || 0)
  const high = Number(r.high || 0)
  const low = Number(r.low || 0)
  const volume = Number(r.volume || 0)
  const amount = Number(r.amount || 0)

  // prevClose：24h 前最近一笔成交价；无有效前收价时涨跌额/涨跌幅记 0
  const prev = await db.query(
    `SELECT price / GREATEST(quantity, 1) AS "prevClose"
     FROM market_trades
     WHERE item_id = $1
       AND created_at < now() - interval '24 hours'
     ORDER BY created_at DESC, id DESC
     LIMIT 1`,
    [itemId]
  )
  const prevClose = prev[0] ? Number(prev[0].prevClose) : 0
  const change = prevClose > 0 ? lastPrice - prevClose : 0
  const changePercent = prevClose > 0 ? round2((lastPrice - prevClose) / prevClose * 100) : 0

  return { itemId, lastPrice, change, changePercent, high, low, volume, amount, tradeCount }
}

// K 线多周期时间桶表达式（白名单，绝不拼接用户输入）。
// PostgreSQL 的 date_trunc 只接受固定精度（minute/hour/day/week），没有 5 分钟精度，
// 5 分钟用「小时截断 + 分钟数除 5 取整再乘 5 分钟」得到整点对齐的 5 分钟桶。
const KLINE_BUCKETS = {
  '1m': `date_trunc('minute', created_at)`,
  '5m': `date_trunc('hour', created_at) + (EXTRACT(minute FROM created_at)::int / 5) * interval '5 minutes'`,
  '1h': `date_trunc('hour', created_at)`,
  '1d': `date_trunc('day', created_at)`,
  '1w': `date_trunc('week', created_at)`
}

// 合法 K 线周期，供路由做入参白名单校验
export const KLINE_PERIODS = Object.keys(KLINE_BUCKETS)

// K 线：按 period（1m/5m/1h/1d/1w）聚合成交，每根 { time, open, high, low, close, volume }
// open=组内首笔价、close=组内末笔价（按 created_at,id 排序）、high/low=极值、volume=总量
export async function getKline(db, { itemId, period = '1h', limit = 100 }) {
  const bucket = KLINE_BUCKETS[period] || KLINE_BUCKETS['1h']
  const rows = await db.query(
    `SELECT ${bucket} AS time,
            (array_agg(price / GREATEST(quantity, 1) ORDER BY created_at ASC, id ASC))[1]  AS open,
            MAX(price / GREATEST(quantity, 1)) AS high,
            MIN(price / GREATEST(quantity, 1)) AS low,
            (array_agg(price / GREATEST(quantity, 1) ORDER BY created_at DESC, id DESC))[1] AS close,
            SUM(quantity)::bigint AS volume
     FROM market_trades
     WHERE item_id = $1
     GROUP BY ${bucket}
     ORDER BY time ASC
     LIMIT $2`,
    [itemId, limit]
  )
  return rows.map((r) => ({
    time: r.time,
    open: Number(r.open),
    high: Number(r.high),
    low: Number(r.low),
    close: Number(r.close),
    volume: Number(r.volume)
  }))
}

// 深度图：买盘（求购）价格降序 + 卖盘（挂单）价格升序，各含累计数量
export async function getDepth(db, { itemId, depth = 10 }) {
  const asks = await db.query(
    `SELECT price,
            SUM(quantity)::bigint AS quantity,
            SUM(SUM(quantity)) OVER (ORDER BY price ASC)::bigint AS cumulative
     FROM market_listings
     WHERE item_id = $1 AND type = 'listing' AND status = 'active'
       AND (expire_at IS NULL OR expire_at > now())
     GROUP BY price
     ORDER BY price ASC
     LIMIT $2`,
    [itemId, depth]
  )
  const bids = await db.query(
    `SELECT price,
            SUM(quantity)::bigint AS quantity,
            SUM(SUM(quantity)) OVER (ORDER BY price DESC)::bigint AS cumulative
     FROM market_listings
     WHERE item_id = $1 AND type = 'buy_order' AND status = 'active'
       AND (expire_at IS NULL OR expire_at > now())
     GROUP BY price
     ORDER BY price DESC
     LIMIT $2`,
    [itemId, depth]
  )
  const map = (rows) => rows.map((r) => ({
    price: Number(r.price),
    quantity: Number(r.quantity),
    cumulative: Number(r.cumulative)
  }))
  return { itemId, bids: map(bids), asks: map(asks) }
}

// 全物品 ticker 一览（供行情首页，按 24h 成交额降序）
export async function listTickers(db, { limit = 50 }) {
  const rows = await db.query(
    `WITH t24 AS (
       SELECT id, item_id, quantity, price,
              price / GREATEST(quantity, 1) AS unit,
              created_at
       FROM market_trades
       WHERE created_at >= now() - interval '24 hours'
     ),
     latest AS (
       SELECT DISTINCT ON (item_id) item_id, unit AS "lastPrice"
       FROM t24
       ORDER BY item_id, created_at DESC, id DESC
     ),
     prev AS (
       SELECT DISTINCT ON (item_id) item_id, price / GREATEST(quantity, 1) AS "prevClose"
       FROM market_trades
       WHERE created_at < now() - interval '24 hours'
       ORDER BY item_id, created_at DESC, id DESC
     ),
     agg AS (
       SELECT item_id,
              SUM(quantity)::bigint AS volume,
              SUM(price)::bigint    AS amount,
              COUNT(*)::int         AS "tradeCount",
              MAX(unit)::bigint     AS high,
              MIN(unit)::bigint     AS low
       FROM t24
       GROUP BY item_id
     )
     SELECT a.item_id AS "itemId",
            a.volume, a.amount, a."tradeCount", a.high, a.low,
            COALESCE(l."lastPrice", 0)::bigint AS "lastPrice",
            p."prevClose"::bigint              AS "prevClose"
     FROM agg a
     LEFT JOIN latest l USING (item_id)
     LEFT JOIN prev p USING (item_id)
     ORDER BY a.amount DESC, a."itemId" ASC
     LIMIT $1`,
    [limit]
  )

  return rows.map((r) => {
    const lastPrice = Number(r.lastPrice || 0)
    const prevClose = r.prevClose == null ? 0 : Number(r.prevClose)
    const change = prevClose > 0 ? lastPrice - prevClose : 0
    const changePercent = prevClose > 0 ? round2((lastPrice - prevClose) / prevClose * 100) : 0
    return {
      itemId: r.itemId,
      lastPrice,
      change,
      changePercent,
      high: Number(r.high || 0),
      low: Number(r.low || 0),
      volume: Number(r.volume || 0),
      amount: Number(r.amount || 0),
      tradeCount: Number(r.tradeCount || 0)
    }
  })
}
