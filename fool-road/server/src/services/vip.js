// 会员/消费等级服务：按累计消费推导等级，等级决定折扣率。
// 累计消费只增不减：以 coin_ledger 中用户账户的负 delta（支出）求和得到，
// 无需在 users 上维护冗余字段（如后续加 users.total_spend，见交付 SQL 的 ALTER 语句）。
//
// 叠加规则：会员折扣与优惠券叠加时「先券后会员折」——
// finalTotal = floor(applyCoupon(...).finalTotal * vipDiscount(level))。

// 消费阈值：0 普通 / 1 青铜 / 2 白银 / 3 黄金
export const VIP_THRESHOLDS = [0, 5000, 20000, 50000]

export const VIP_NAMES = ['普通', '青铜', '白银', '黄金']

// 等级折扣率：普通不打折，青铜 0.98，白银 0.95，黄金 0.9
export const VIP_DISCOUNTS = [1.0, 0.98, 0.95, 0.9]

// 由累计消费算等级：达到更高阈值则取更高等级
export function levelForSpend(total) {
  const t = Math.max(0, Number(total) || 0)
  let level = 0
  for (let i = 1; i < VIP_THRESHOLDS.length; i++) {
    if (t >= VIP_THRESHOLDS[i]) level = i
  }
  return level
}

// 等级折扣率（越界收敛到合法区间）
export function vipDiscount(level) {
  const lv = Math.max(0, Math.min(VIP_DISCOUNTS.length - 1, Math.floor(Number(level)) || 0))
  return VIP_DISCOUNTS[lv]
}

// 查询累计消费并推导等级；db 可注入，测试传 mock-client
export async function getVipLevel(db, { userId }) {
  const r = await db.query(
    `SELECT COALESCE(SUM(-delta), 0) AS total_spend
     FROM coin_ledger
     WHERE account = $1 AND delta < 0`,
    [`user:${userId}`]
  )
  const totalSpend = Number(r.rows[0].total_spend)
  const level = levelForSpend(totalSpend)
  return {
    totalSpend,
    level,
    name: VIP_NAMES[level],
    discount: vipDiscount(level)
  }
}
