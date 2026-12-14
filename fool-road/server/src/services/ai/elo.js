// Elo 评分系统。
// 对应游戏机制：巅峰对决匹配——用 Elo 分衡量玩家实力，
// 胜者加分、负者减分：低分爆冷变化大、高分稳胜变化小。
// 纯逻辑实现，不依赖数据库，方便单元测试。

// A 对 B 的预期胜率（0~1）。
// 分差 400 对应约 10 倍胜率优势（标准 Elo 口径）。
export function expectedScore(ratingA, ratingB) {
  return 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400))
}

// 根据实际比分更新双方评分。
// scoreA 取 0（A 负）/ 0.5（平）/ 1（A 胜）；k 为敏感度系数，越大单局波动越大。
// 返回 { ratingA, ratingB }（四舍五入为整数）。
export function newRatings(ratingA, ratingB, scoreA, k) {
  const eA = expectedScore(ratingA, ratingB)
  const eB = 1 - eA
  const scoreB = 1 - scoreA
  const ratingANew = Math.round(ratingA + k * (scoreA - eA))
  const ratingBNew = Math.round(ratingB + k * (scoreB - eB))
  return { ratingA: ratingANew, ratingB: ratingBNew }
}

// 从玩家列表里选出 Elo 最接近目标分的一批，用于巅峰对决匹配。
// players 形如 [{ id, rating }]，返回按分差升序（越接近越靠前）的列表；
// limit 可选，缺省返回全部。
export function matchPlayers(players, targetRating, limit) {
  const sorted = [...players].sort((a, b) => {
    const da = Math.abs(a.rating - targetRating)
    const db = Math.abs(b.rating - targetRating)
    return da - db || a.rating - b.rating
  })
  return limit == null ? sorted : sorted.slice(0, limit)
}
