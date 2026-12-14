// 间隔重复记忆算法（SM-2 + 莱特纳盒）。
// 对应游戏机制：错题本「封印室」——答错的题目按记忆曲线安排复习，
// 答对逐步拉长间隔、答错回到短期复习，避免遗忘并巩固薄弱点。
// 纯逻辑实现，不依赖数据库，方便单元测试。

const DAY_MS = 24 * 60 * 60 * 1000

// 莱特纳盒最大盒数（越靠后复习间隔越长）
const MAX_BOX = 7

// SM-2 ease 因子上下限（起始值 2.5，上限 3.0 允许随高分继续上浮）
const MIN_EASE = 1.3
const MAX_EASE = 3.0

// SM-2 复习：根据评分 quality 更新卡片状态。
// 卡片状态 { interval, repetitions, ease, dueAt }；quality 0~5，<3 视为答错。
// 答对间隔递增、答错重置，ease 随评分上下浮动，并计算下次复习时间 dueAt。
// now 为当前时间戳（毫秒），默认 Date.now()，测试可注入固定值保持纯函数。
export function sm2Review(card, quality, now = Date.now()) {
  const q = Math.max(0, Math.min(5, Math.round(quality)))
  let { interval, repetitions, ease } = card

  if (q < 3) {
    // 答错：间隔重置为 1 天、重复次数清零、ease 下调
    interval = 1
    repetitions = 0
    ease = Math.max(MIN_EASE, ease - 0.2)
  } else {
    // 答对：按重复次数推进间隔
    if (repetitions === 0) interval = 1
    else if (repetitions === 1) interval = 6
    else interval = Math.round(interval * ease)

    repetitions += 1

    // SM-2 ease 公式：评分越高 ease 升得越多（quality 3 会下降）
    ease = ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))
    ease = Math.min(MAX_EASE, Math.max(MIN_EASE, ease))
  }

  return { interval, repetitions, ease, dueAt: now + interval * DAY_MS }
}

// 莱特纳盒复习：答对升盒、答错降回 1 盒。
// 卡片状态 { box, dueAt }；box 越大复习间隔越长（间隔 = box 天）。
export function leitnerBoxReview(card, correct, now = Date.now()) {
  const box = correct ? Math.min(MAX_BOX, (card.box || 1) + 1) : 1
  return { box, dueAt: now + box * DAY_MS }
}

// 筛选到期需复习的卡片（dueAt <= now），并按到期时间升序排列。
export function dueCards(cards, now = Date.now()) {
  return cards
    .filter((c) => c.dueAt <= now)
    .sort((a, b) => a.dueAt - b.dueAt)
}
