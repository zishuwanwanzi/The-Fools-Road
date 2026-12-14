// 商店目录服务：电商化商品浏览（分类/职业/序列/稀有度筛选、搜索、排序、分页）+ 限时折扣。
// 与 shop.js（买/卖结算）解耦：这里只读商品目录，不动金币与库存。
// db 可注入：路由传真实连接池 pool，测试传 mock client（.query 返回 { rows, rowCount }）。

// 排序白名单：price_asc / price_desc / seq_desc / newest（默认 seq_desc）
const ORDER_BY = {
  price_asc: 's.price ASC, i.seq DESC',
  price_desc: 's.price DESC, i.seq DESC',
  seq_desc: 'i.seq DESC, s.price ASC',
  // shop_items 无 created_at 列，newest 用 item_id DESC 作稳定近似；若要真实“最新上架”需另加 created_at
  newest: 's.item_id DESC'
}

// 单品现价：折扣价非空且未过期 → 折扣价；否则原价
function effectivePrice(row) {
  const price = Number(row.price)
  const dp = row.discount_price
  const until = row.discount_until
  const isDiscounted = dp != null && until != null && new Date(until).getTime() > Date.now()
  return {
    price,
    currentPrice: isDiscounted ? Number(dp) : price,
    isDiscounted,
    discountUntil: until ? new Date(until).toISOString() : null
  }
}

function toCatalogItem(row) {
  const eff = effectivePrice(row)
  return {
    itemId: row.item_id,
    name: row.name,
    category: row.category,
    career: row.career,
    seq: row.seq,
    rarity: row.rarity,
    price: eff.price,
    currentPrice: eff.currentPrice,
    isDiscounted: eff.isDiscounted,
    discountUntil: eff.discountUntil,
    dailyLimit: row.daily_limit == null ? null : Number(row.daily_limit),
    remaining: row.daily_limit == null ? null : Math.max(0, Number(row.daily_limit) - Number(row.sold_today)),
    unlockSeq: row.unlock_seq == null ? null : Number(row.unlock_seq)
  }
}

const SELECT = `
  SELECT s.item_id, i.name, i.category, i.career, i.seq, i.rarity,
         s.price, s.discount_price, s.discount_until,
         s.daily_limit, s.sold_today, s.unlock_seq
    FROM shop_items s
    JOIN items i ON i.item_id = s.item_id`

// 增强版商品列表：按筛选/搜索/排序/分页返回，含折扣现价
export async function listShopItems(db, options = {}) {
  const clauses = []
  const params = []

  if (options.category) { params.push(options.category); clauses.push(`i.category = $${params.length}`) }
  if (options.career) { params.push(options.career); clauses.push(`i.career = $${params.length}`) }
  if (Number.isInteger(options.seq)) { params.push(options.seq); clauses.push(`i.seq = $${params.length}`) }
  if (options.rarity) { params.push(options.rarity); clauses.push(`i.rarity = $${params.length}`) }
  if (options.search) { params.push(options.search); clauses.push(`i.name ILIKE '%' || $${params.length} || '%'`) }

  const orderBy = ORDER_BY[options.sort] || ORDER_BY.seq_desc

  let sql = `${SELECT} WHERE s.active = TRUE`
  if (clauses.length) sql += ' AND ' + clauses.join(' AND ')
  sql += ` ORDER BY ${orderBy}`

  if (Number.isInteger(options.limit) && options.limit > 0) {
    params.push(options.limit)
    sql += ` LIMIT $${params.length}`
  }

  const r = await db.query(sql, params)
  return r.rows.map(toCatalogItem)
}

// 筛选枚举：分类/职业/稀有度的 DISTINCT 值，供前端筛选下拉
export async function listCategories(db) {
  const catR = await db.query(
    'SELECT DISTINCT category FROM items WHERE category IS NOT NULL ORDER BY category'
  )
  const careerR = await db.query(
    'SELECT DISTINCT career FROM items WHERE career IS NOT NULL ORDER BY career'
  )
  const rarityR = await db.query(
    'SELECT DISTINCT rarity FROM items WHERE rarity IS NOT NULL ORDER BY rarity'
  )
  return {
    categories: catR.rows.map((r) => r.category),
    careers: careerR.rows.map((r) => r.career),
    rarities: rarityR.rows.map((r) => r.rarity)
  }
}

// 当前生效的折扣商品（限时折扣/秒杀区）：折扣价非空且未过期，按到期时间升序
export async function getDiscounts(db, options = {}) {
  let sql = `${SELECT}
    WHERE s.active = TRUE
      AND s.discount_price IS NOT NULL
      AND s.discount_until > now()
    ORDER BY s.discount_until ASC`
  const params = []
  if (Number.isInteger(options.limit) && options.limit > 0) {
    params.push(options.limit)
    sql += ` LIMIT $${params.length}`
  }
  const r = await db.query(sql, params)
  return r.rows.map(toCatalogItem)
}
