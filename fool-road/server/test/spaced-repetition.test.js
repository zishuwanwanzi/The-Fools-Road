import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { sm2Review, leitnerBoxReview, dueCards } from '../src/services/ai/spacedRepetition.js'

const NOW = 1700000000000
const DAY = 24 * 60 * 60 * 1000

describe('sm2Review（间隔重复）', () => {
  test('首次答对：interval=1、repetitions=1、ease 上升、dueAt 顺延 1 天', () => {
    const card = { interval: 0, repetitions: 0, ease: 2.5, dueAt: 0 }
    const r = sm2Review(card, 5, NOW)
    assert.equal(r.interval, 1)
    assert.equal(r.repetitions, 1)
    assert.ok(r.ease > 2.5)
    assert.equal(r.dueAt, NOW + 1 * DAY)
  })

  test('连续答对间隔递增：1 → 6 → round(6*ease)', () => {
    const start = { interval: 0, repetitions: 0, ease: 2.5, dueAt: 0 }
    const r1 = sm2Review(start, 5, NOW)
    const r2 = sm2Review(r1, 5, NOW)
    const r3 = sm2Review(r2, 5, NOW)
    assert.equal(r1.interval, 1)
    assert.equal(r2.interval, 6)
    // ease 依次涨到 2.7，第三次 interval = round(6 * 2.7) = 16
    assert.equal(r3.interval, 16)
    assert.equal(r3.repetitions, 3)
    assert.ok(r3.interval > r2.interval)
  })

  test('答错重置：间隔回 1、重复次数清零、ease 下调 0.2', () => {
    const card = { interval: 16, repetitions: 3, ease: 2.6, dueAt: 0 }
    const r = sm2Review(card, 0, NOW)
    assert.equal(r.interval, 1)
    assert.equal(r.repetitions, 0)
    assert.equal(r.ease, 2.4)
    assert.equal(r.dueAt, NOW + 1 * DAY)
  })

  test('quality < 3 一律视为答错', () => {
    const card = { interval: 6, repetitions: 2, ease: 2.5, dueAt: 0 }
    assert.equal(sm2Review(card, 2, NOW).repetitions, 0)
    assert.equal(sm2Review(card, 3, NOW).repetitions, 3) // 3 视为答对
  })

  test('ease 有下限 1.3，连续答错不会击穿', () => {
    let card = { interval: 1, repetitions: 0, ease: 1.5, dueAt: 0 }
    card = sm2Review(card, 0, NOW) // 1.3
    card = sm2Review(card, 0, NOW) // 再减 0.2，被 1.3 兜底
    assert.equal(card.ease, 1.3)
  })

  test('不修改原卡片（纯函数）', () => {
    const card = { interval: 6, repetitions: 2, ease: 2.5, dueAt: 0 }
    sm2Review(card, 5, NOW)
    assert.deepEqual(card, { interval: 6, repetitions: 2, ease: 2.5, dueAt: 0 })
  })
})

describe('leitnerBoxReview（莱特纳盒）', () => {
  test('答对升盒、间隔随盒数增长', () => {
    const r = leitnerBoxReview({ box: 1, dueAt: 0 }, true, NOW)
    assert.equal(r.box, 2)
    assert.equal(r.dueAt, NOW + 2 * DAY)
  })

  test('答错降回 1 盒', () => {
    const r = leitnerBoxReview({ box: 5, dueAt: 0 }, false, NOW)
    assert.equal(r.box, 1)
    assert.equal(r.dueAt, NOW + 1 * DAY)
  })

  test('升盒不超过 7 盒上限', () => {
    const r = leitnerBoxReview({ box: 7, dueAt: 0 }, true, NOW)
    assert.equal(r.box, 7)
  })
})

describe('dueCards（到期筛选）', () => {
  test('只返回到期卡片，并按到期时间升序', () => {
    const cards = [
      { id: 1, dueAt: NOW + 1000 },
      { id: 2, dueAt: NOW - 2000 },
      { id: 3, dueAt: NOW },
      { id: 4, dueAt: NOW - 1000 }
    ]
    const due = dueCards(cards, NOW)
    assert.deepEqual(due.map((c) => c.id), [2, 4, 3])
  })

  test('无到期卡片时返回空数组', () => {
    assert.deepEqual(dueCards([{ id: 1, dueAt: NOW + 1 }], NOW), [])
  })
})
