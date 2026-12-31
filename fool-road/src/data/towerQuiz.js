// 爬塔抽题：从 408 题库中按 IRT 难度抽题，优先未出过的题；题库全部出完才重置轮换。
// 纯函数，随机源可注入，便于单元测试。
import { questionBank } from './questionBank'

function shuffleWithRng(list, rng) {
  const arr = list.slice()
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

// 抽下一题。
// 参数：askedIds 已出过的题目 id 数组；targetDifficulty IRT 推荐难度（-1/0/1，可为空）；
//       lastId 当前题 id（轮换重置时排除，避免刚出的题立刻重复）；
//       bank 题池（默认 408 题库）；rng 随机源（默认 Math.random）。
// 返回：{ question, askedIds, reset }，askedIds 为更新后的已出题集合。
export function pickTowerQuestion({
  askedIds = [],
  targetDifficulty = null,
  lastId = null,
  bank = questionBank,
  rng = Math.random
} = {}) {
  const asked = new Set(askedIds || [])
  let pool = bank.filter((q) => !asked.has(q.id))
  let reset = false

  if (!pool.length) {
    // 题库已全部出过：重置已出集合重新轮换，并排除当前题避免立刻重复
    reset = true
    asked.clear()
    if (lastId) asked.add(lastId)
    pool = bank.filter((q) => !asked.has(q.id))
    if (!pool.length) pool = bank.slice()
  }

  let candidates = pool
  if (targetDifficulty != null) {
    // 优先难度最接近的未出题；若同难度有多题则随机选一道
    let minGap = Infinity
    for (const q of pool) {
      const gap = Math.abs((Number(q.difficulty) || 0) - Number(targetDifficulty))
      if (gap < minGap) minGap = gap
    }
    const near = pool.filter((q) => Math.abs((Number(q.difficulty) || 0) - Number(targetDifficulty)) === minGap)
    if (near.length) candidates = near
  }

  const picked = shuffleWithRng(candidates, rng)[0]
  asked.add(picked.id)
  return { question: picked, askedIds: [...asked], reset }
}
