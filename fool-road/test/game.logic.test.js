import { test, describe, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import * as game from '../src/store/game.js'
import { getAscensionSet } from '../src/data/ascension.js'

// 核心玩法逻辑白盒测试：直接驱动 game.js 导出的纯逻辑函数。
// 每个用例前 resetGame() 回到 defaultState（sequence 9 / score 213 / firstScore 213 / 灵性 68 / 失控 12）。

beforeEach(() => {
  game.resetGame()
})

describe('连击倍率 comboMultiplier', () => {
  test('3 连 ×1.2，5 连 ×1.5，其余 ×1', () => {
    const s = game.useGame()
    s.combo = 0; assert.equal(game.comboMultiplier(), 1)
    s.combo = 2; assert.equal(game.comboMultiplier(), 1)
    s.combo = 3; assert.equal(game.comboMultiplier(), 1.2)
    s.combo = 5; assert.equal(game.comboMultiplier(), 1.5)
    s.combo = 9; assert.equal(game.comboMultiplier(), 1.5)
  })
})

describe('答错惩罚 wrongPenalty', () => {
  test('休闲 +3，硬核 +8', () => {
    const s = game.useGame()
    s.difficulty = 'casual'; assert.equal(game.wrongPenalty(), 3)
    s.difficulty = 'hardcore'; assert.equal(game.wrongPenalty(), 8)
  })
})

describe('答对 answerCorrect', () => {
  test('基础答对：连击 +1、积分 +基础分、首答分不变', () => {
    const s = game.useGame()
    const r = game.answerCorrect(20)
    assert.equal(r.gain, 20)
    assert.equal(r.multiplier, 1)
    assert.equal(r.combo, 1)
    assert.equal(s.combo, 1)
    assert.equal(s.bestCombo, 1)
    assert.equal(s.score, 233)      // 213 + 20
    assert.equal(s.firstScore, 213) // isFirst=false，不记首答分
  })

  test('首次答对：计入 firstScore', () => {
    const s = game.useGame()
    game.answerCorrect(20, true)
    assert.equal(s.score, 233)
    assert.equal(s.firstScore, 233)
  })

  test('3 连击触发 ×1.2 倍率', () => {
    const s = game.useGame()
    game.answerCorrect(20) // combo 1，gain 20
    game.answerCorrect(20) // combo 2，gain 20
    const r = game.answerCorrect(20) // combo 3，gain 24
    assert.equal(r.multiplier, 1.2)
    assert.equal(r.gain, 24)
    assert.equal(s.score, 213 + 20 + 20 + 24)
  })

  test('5 连击触发 ×1.5 倍率', () => {
    const s = game.useGame()
    for (let i = 0; i < 4; i++) game.answerCorrect(20) // combo 4
    const r = game.answerCorrect(20) // combo 5
    assert.equal(r.multiplier, 1.5)
    assert.equal(r.gain, 30) // round(20 * 1.5)
  })

  test('答对灵性 +6 且封顶于上限', () => {
    const s = game.useGame()
    s.spirituality = 98
    game.answerCorrect(20)
    assert.equal(s.spirituality, 100) // 封顶，而非 104
  })

  test('bestCombo 记录历史最高连击，答错不清零', () => {
    const s = game.useGame()
    game.answerCorrect(20)
    game.answerCorrect(20)
    game.answerWrong()
    assert.equal(s.bestCombo, 2)
    assert.equal(s.combo, 0)
  })
})

describe('答错 answerWrong', () => {
  test('连击清零、失控累加、本关错误计数 +1', () => {
    const s = game.useGame()
    s.combo = 4
    const r = game.answerWrong()
    assert.equal(r.penalty, 3)
    assert.equal(r.overloaded, false)
    assert.equal(s.combo, 0)
    assert.equal(s.lossOfControl, 15) // 12 + 3
    assert.equal(s.quizErrors, 1)
  })

  test('硬核惩罚 +8', () => {
    const s = game.useGame()
    s.difficulty = 'hardcore'
    game.answerWrong()
    assert.equal(s.lossOfControl, 20)
  })

  test('失控封顶 100 并触发失控', () => {
    const s = game.useGame()
    s.lossOfControl = 98
    const r = game.answerWrong()
    assert.equal(s.lossOfControl, 100)
    assert.equal(r.overloaded, true)
    assert.equal(game.isOverloaded(), true)
  })
})

describe('晋升材料校验 checkAscensionAgainst（纯函数）', () => {
  const set = getAscensionSet('占卜家', 8)
  const required = [set.potion, ...set.main, ...set.aux]
  const fullInv = () => { const m = {}; required.forEach((n) => (m[n] = 1)); return m }

  test('材料齐全且库存充足 → pass', () => {
    const r = game.checkAscensionAgainst(fullInv(), '占卜家', 8, required)
    assert.equal(r.pass, true)
    assert.equal(r.missing.length, 0)
    assert.equal(r.wrong.length, 0)
    assert.equal(r.insufficient.length, 0)
  })

  test('少交材料 → missing 记录缺失项', () => {
    const submitted = required.slice(1) // 少交魔药
    const r = game.checkAscensionAgainst(fullInv(), '占卜家', 8, submitted)
    assert.equal(r.pass, false)
    assert.deepEqual(r.missing, [required[0]])
  })

  test('提交了多余/错误材料 → wrong 记录', () => {
    const r = game.checkAscensionAgainst(fullInv(), '占卜家', 8, [...required, '不存在的材料'])
    assert.equal(r.pass, false)
    assert.deepEqual(r.wrong, ['不存在的材料'])
  })

  test('库存不足 → insufficient 记录', () => {
    const inv = fullInv()
    inv[required[0]] = 0
    const r = game.checkAscensionAgainst(inv, '占卜家', 8, required)
    assert.equal(r.pass, false)
    assert.deepEqual(r.insufficient, [required[0]])
  })

  test('未知职业/序列 → reason=no_set', () => {
    const r = game.checkAscensionAgainst({}, '不存在', 8, [])
    assert.equal(r.pass, false)
    assert.equal(r.reason, 'no_set')
  })
})

describe('掌握度与晋升门槛', () => {
  test('无答题记录掌握度视为 1', () => {
    assert.equal(game.chapterMastery('chapter1'), 1)
  })

  test('掌握度 = 正确 / (正确 + 错误)', () => {
    const s = game.useGame()
    s.chapterStats = { chapter1: { correct: 6, wrong: 4 } }
    assert.equal(game.chapterMastery('chapter1'), 0.6)
  })

  test('canAscend：需剧情已读完 + 掌握度 ≥ 0.8', () => {
    const s = game.useGame()
    assert.equal(game.canAscend('chapter1'), false)
    s.chapterProgress = { chapter1: { storyCleared: true, cleared: false } }
    s.chapterStats = { chapter1: { correct: 8, wrong: 2 } } // 0.8
    assert.equal(game.canAscend('chapter1'), true)
  })
})

describe('晋升 completeAscension', () => {
  test('首次晋升：+100 通关 +500 晋升、序列提升、灵性回满', () => {
    const s = game.useGame()
    game.completeAscension('chapter1', 8)
    assert.equal(s.score, 213 + 100 + 500)
    assert.equal(s.firstScore, 213 + 100 + 500)
    assert.equal(s.sequence, 8)
    assert.equal(s.spirituality, 100)
    assert.equal(s.chapterProgress.chapter1.cleared, true)
    assert.equal(s.chapterProgress.chapter1.storyCleared, true)
    assert.equal(s.ascensionDone.chapter1, true)
  })
})

describe('隐藏结局前置 allPriorCleared', () => {
  test('前七章全部通关才为 true', () => {
    const s = game.useGame()
    assert.equal(game.allPriorCleared(), false)
    s.chapterProgress = {}
    for (let i = 1; i <= 7; i++) s.chapterProgress[`chapter${i}`] = { cleared: true }
    assert.equal(game.allPriorCleared(), true)
  })
})

describe('职业能力 useAbility', () => {
  test('消耗灵性并计数', () => {
    const s = game.useGame()
    const r = game.useAbility('insight')
    assert.equal(r.ok, true)
    assert.equal(r.cost, 10)
    assert.equal(s.spirituality, 58)
    assert.equal(s.abilityUses, 1)
  })

  test('本命学科消耗 −30%（向下取整）', () => {
    const s = game.useGame()
    const r = game.useAbility('insight', true)
    assert.equal(r.cost, 7) // round(10 * 0.7)
    assert.equal(s.spirituality, 68 - 7)
  })

  test('硬核模式每关限 2 次能力', () => {
    const s = game.useGame()
    s.difficulty = 'hardcore'
    s.abilityUses = 2
    const r = game.useAbility('insight')
    assert.equal(r.ok, false)
  })

  test('硬核模式禁用「透析真相」', () => {
    const s = game.useGame()
    s.difficulty = 'hardcore'
    s.abilityUses = 0
    const r = game.useAbility('reveal')
    assert.equal(r.ok, false)
  })

  test('灵性不足时透支：每 1 点失控 +3', () => {
    const s = game.useGame()
    s.spirituality = 5
    const r = game.useAbility('exclude') // cost 15，透支 10
    assert.equal(r.overdraft, 10)
    assert.equal(s.spirituality, 0)
    assert.equal(s.lossOfControl, 12 + 30)
  })
})

describe('首答判定与每题统计', () => {
  test('recordQuestionStat 记录次数/正确数，isFirstAttempt 同步更新', () => {
    const s = game.useGame()
    assert.equal(game.isFirstAttempt('chapter1', 'q1', 'learn'), true)
    game.recordQuestionStat('chapter1', 'q1', 'learn', { subject: '算法', question: '1+1' }, true)
    assert.equal(game.isFirstAttempt('chapter1', 'q1', 'learn'), false)
    const st = s.questionStats['chapter1:q1:learn']
    assert.equal(st.attempts, 1)
    assert.equal(st.correct, 1)
    assert.equal(st.subject, '算法')
  })
})

describe('爬塔进度 markTowerCleared', () => {
  test('通关更高层：towerHighest 只增不减', () => {
    const s = game.useGame()
    s.towerHighest = 0
    game.markTowerCleared(1)
    assert.equal(s.towerHighest, 1)
    game.markTowerCleared(3)
    assert.equal(s.towerHighest, 3)
    // 重复通关低层不倒退
    game.markTowerCleared(2)
    assert.equal(s.towerHighest, 3)
  })

  test('非法楼层不改变进度', () => {
    const s = game.useGame()
    s.towerHighest = 0
    game.markTowerCleared(0)
    game.markTowerCleared(-1)
    assert.equal(s.towerHighest, 0)
  })

  test('resetGame 后回到默认 0', () => {
    const s = game.useGame()
    s.towerHighest = 8
    game.resetGame()
    assert.equal(s.towerHighest, 0)
  })
})

describe('封印室错题订正（门槛 2 次）', () => {
  test('连续答对 2 次即订正完成（mastered=true），且错题记录保留', () => {
    const s = game.useGame()
    assert.equal(game.MASTERY_THRESHOLD, 2)
    game.recordWrong({ subject: '数据结构', question: '二分查找的前提是？', answer: 'B', options: [] })
    const key = s.wrongBook[0].key
    game.reviewWrong(key, true)
    assert.equal(s.wrongBook[0].mastery, 1)
    assert.equal(s.wrongBook[0].mastered, false)
    game.reviewWrong(key, true)
    assert.equal(s.wrongBook[0].mastery, 2)
    assert.equal(s.wrongBook[0].mastered, true)
    // 订正完成后记录仍在错题本中（可回顾「曾经错过」）
    assert.equal(s.wrongBook.length, 1)
    assert.equal(s.wrongBook[0].wrongCount, 1)
    assert.equal(s.wrongBook[0].question, '二分查找的前提是？')
  })

  test('订正完成后再答错：重新进入待订正并累加错误次数', () => {
    const s = game.useGame()
    game.recordWrong({ subject: '操作系统', question: '死锁的四个条件？', answer: 'A' })
    const key = s.wrongBook[0].key
    game.reviewWrong(key, true)
    game.reviewWrong(key, true)
    assert.equal(s.wrongBook[0].mastered, true)
    game.reviewWrong(key, false)
    assert.equal(s.wrongBook[0].mastered, false)
    assert.equal(s.wrongBook[0].mastery, 0)
    assert.equal(s.wrongBook[0].wrongCount, 2)
  })
})
