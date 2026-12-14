// 优惠券服务：可领列表、领取、我的券、折后价计算。
// 领取写操作只依赖传入 client（事务内执行，remaining-1 原子扣减防超领）；
// 只读查询与折后价计算 db 可注入（测试传 mock-client）。
//
// 券类型：
// - reduce：满减券，value = 减免金币数，满足 min_spend 门槛后直接减 value
// - discount：折扣券，value = 百分比整数（如 90 表示 9 折），按 total * value / 100 计

import { httpError } from './errors.js'

// 行 → 券对象（列表 / 我的券 / 领取结果统一复用）
function toCoupon(r) {
  return {
    id: Number(r.id),
    name: r.name,
    type: r.type,
    value: Number(r.value),
    minSpend: Number(r.min_spend),
    total: r.total == null ? null : Number(r.total),
    remaining: r.remaining == null ? null : Number(r.remaining),
    expireAt: r.expire_at || null,
    active: r.active
  }
}

// 可领取的券列表：有效、未下架、未领完、未过期
export async function listCoupons(db) {
  const r = await db.query(
    `SELECT id, name, type, value, min_spend, total, remaining, expire_at, active
     FROM coupons
     WHERE active = TRUE AND remaining > 0
       AND (expire_at IS NULL OR expire_at > now())
     ORDER BY id ASC`
  )
  return r.rows.map(toCoupon)
}

// 领取：先原子扣减限量（remaining > 0 且未过期才扣，防超领），再插入领取记录。
// 若已领取过（UNIQUE(user_id, coupon_id) 冲突）抛错，事务回滚即恢复 remaining。
export async function claimCoupon(client, { userId, couponId }) {
  const upd = await client.query(
    `UPDATE coupons SET remaining = remaining - 1
     WHERE id = $1 AND active = TRUE AND remaining > 0
       AND (expire_at IS NULL OR expire_at > now())
     RETURNING id, name, type, value, min_spend, total, remaining, expire_at, active`,
    [couponId]
  )
  if (upd.rowCount === 0) {
    // 未扣到：区分「不存在/下架/过期」与「领完」，给出准确提示
    const c = await client.query('SELECT remaining, active, expire_at FROM coupons WHERE id = $1', [couponId])
    if (c.rowCount === 0) throw httpError('优惠券不存在', 'COUPON_NOT_FOUND', 404)
    if (!c.rows[0].active) throw httpError('优惠券已下架', 'COUPON_NOT_AVAILABLE', 400)
    if (c.rows[0].expire_at && new Date(c.rows[0].expire_at) <= new Date()) throw httpError('优惠券已过期', 'COUPON_EXPIRED', 400)
    throw httpError('优惠券已领完', 'COUPON_SOLD_OUT', 400)
  }
  const coupon = upd.rows[0]
  const ins = await client.query(
    `INSERT INTO user_coupons (user_id, coupon_id) VALUES ($1, $2)
     ON CONFLICT (user_id, coupon_id) DO NOTHING RETURNING id`,
    [userId, couponId]
  )
  if (ins.rowCount === 0) throw httpError('已领取过该优惠券', 'COUPON_ALREADY_CLAIMED', 400)
  return toCoupon(coupon)
}

// 我的券：含已用/未用，按领取时间倒序
export async function myCoupons(db, { userId }) {
  const r = await db.query(
    `SELECT c.id, c.name, c.type, c.value, c.min_spend, c.expire_at, c.active,
            uc.used, uc.used_at, uc.claimed_at
     FROM user_coupons uc
     JOIN coupons c ON c.id = uc.coupon_id
     WHERE uc.user_id = $1
     ORDER BY uc.claimed_at DESC, uc.id DESC`,
    [userId]
  )
  return r.rows.map((x) => ({
    ...toCoupon(x),
    used: x.used,
    usedAt: x.used_at || null,
    claimedAt: x.claimed_at || null
  }))
}

// 折后价计算（只计算不落库、不标记 used）：校验归属、未用、未过期、未下架、满门槛。
// 返回 { total, discount, finalTotal }，discount 为减免金额，finalTotal = total - discount。
export async function applyCoupon(db, { userId, couponId, total }) {
  const amount = Math.floor(Number(total))
  if (!Number.isFinite(amount) || amount < 0) throw httpError('金额无效', 'BAD_AMOUNT', 400)

  const r = await db.query(
    `SELECT c.id, c.name, c.type, c.value, c.min_spend, c.expire_at, c.active, uc.used
     FROM user_coupons uc
     JOIN coupons c ON c.id = uc.coupon_id
     WHERE uc.user_id = $1 AND uc.coupon_id = $2`,
    [userId, couponId]
  )
  if (r.rowCount === 0) throw httpError('未领取该优惠券', 'COUPON_NOT_OWNED', 404)
  const c = r.rows[0]
  if (c.used) throw httpError('优惠券已使用', 'COUPON_USED', 400)
  if (!c.active) throw httpError('优惠券已下架', 'COUPON_NOT_AVAILABLE', 400)
  if (c.expire_at && new Date(c.expire_at) <= new Date()) throw httpError('优惠券已过期', 'COUPON_EXPIRED', 400)
  if (amount < Number(c.min_spend)) throw httpError(`未满足满 ${c.min_spend} 金币使用门槛`, 'COUPON_MIN_SPEND', 400)

  const value = Number(c.value)
  let discount
  if (c.type === 'reduce') {
    discount = Math.min(value, amount) // 满减券最多减到 0，不得倒贴
  } else if (c.type === 'discount') {
    discount = amount - Math.floor(amount * value / 100) // 折扣券：value=90 表示 9 折
  } else {
    throw httpError('优惠券类型无效', 'BAD_COUPON', 400)
  }
  return { total: amount, discount, finalTotal: amount - discount }
}
