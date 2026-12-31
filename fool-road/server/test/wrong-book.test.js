import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row } from './helpers/mock-client.js'
import {
  MASTERED_AT,
  recordWrong,
  review,
  dueCards,
  markMastered,
  list
} from '../src/services/wrongBook.js'

const NOW = 1700000000000
const DAY = 24 * 60 * 60 * 1000

// 构造一条完整卡片行（snake_case，与 wrong_book 表一致）
function cardRow(over = {}) {
  return {
    id: 1,
    user_id: 1,
    chapter_id: 'ch1',
    quiz_key: 'ch1:q1',
    mode: 'learn',
    subject: '数据结构',
    question: '某道题的题干',
    wrong_count: 1,
    mastery: 0,
    mastered: false,
    ease: 2.5,
    interval_days: 0,
    repetitions: 0,
    due_at: new Date(NOW).toISOString(),
    created_at: new Date(NOW).toISOString(),
    ...over
  }
}

const args = {
  userId: 1,
  chapterId: 'ch1',
  quizKey: 'ch1:q1',
  mode: 'learn',
  subject: '数据结构',
  question: '某道题的题干'
}

describe('recordWrong（记录/累加错题）', () => {
  test('首次错建档：插入并返回初始状态', async () => {
    const c = mockClient()
    c.enqueue(row([cardRow()]))
    const r = await recordWrong(c, args)

    assert.match(c.calls[0].text, /INSERT INTO wrong_book/)
    assert.match(c.calls[0].text, /ON CONFLICT \(user_id, chapter_id, quiz_key, mode\)/)
    assert.deepEqual(c.calls[0].params, [1, 'ch1', 'ch1:q1', 'learn', '数据结构', '某道题的题干', '[]', 'null', '', 'choice'])

    assert.equal(r.wrongCount, 1)
    assert.equal(r.mastery, 0)
    assert.equal(r.mastered, false)
    assert.equal(r.ease, 2.5)
    assert.equal(r.interval, 0)
    assert.equal(r.repetitions, 0)
  })

  test('重复错累加 wrongCount 并重置间隔/熟练度', async () => {
    const c = mockClient()
    c.enqueue(row([cardRow({ wrong_count: 2, ease: 2.5, interval_days: 0, repetitions: 0, mastery: 0 })]))
    await recordWrong(c, args)

    const sql = c.calls[0].text
    assert.match(sql, /wrong_count = wrong_book\.wrong_count \+ 1/)
    assert.match(sql, /mastery = 0/)
    assert.match(sql, /mastered = FALSE/)
    assert.match(sql, /ease = 2\.5/)
    assert.match(sql, /interval_days = 0/)
    assert.match(sql, /repetitions = 0/)
    assert.match(sql, /due_at = now\(\)/)
  })
})

describe('review（复习）', () => {
  test('答对：SM-2 生效，间隔从 0→1、ease 上浮、mastery+1', async () => {
    const c = mockClient()
    c.enqueue(row([cardRow()])) // SELECT 当前卡片
    c.enqueue(row([cardRow({ interval_days: 1, repetitions: 1, ease: 2.6, mastery: 1, due_at: new Date(NOW + DAY).toISOString() })])) // UPDATE RETURNING

    const r = await review(c, { ...args, correct: true, now: NOW })

    // 先查当前卡片
    assert.match(c.calls[0].text, /FROM wrong_book WHERE user_id = \$1/)
    // UPDATE 参数：[userId, chapterId, quizKey, mode, ease, interval, repetitions, dueAt, mastery, mastered]
    const up = c.calls[1]
    assert.match(up.text, /UPDATE wrong_book/)
    assert.deepEqual(up.params.slice(0, 4), [1, 'ch1', 'ch1:q1', 'learn'])
    assert.equal(up.params[4], 2.6) // ease 上浮 0.1
    assert.equal(up.params[5], 1) // 首次答对 interval=1
    assert.equal(up.params[6], 1) // repetitions=1
    assert.equal(up.params[7], new Date(NOW + DAY).toISOString())
    assert.equal(up.params[8], 1) // mastery 0→1
    assert.equal(up.params[9], false) // 未满 3，未掌握

    assert.equal(r.interval, 1)
    assert.equal(r.repetitions, 1)
    assert.equal(r.ease, 2.6)
    assert.equal(r.mastery, 1)
    assert.equal(r.mastered, false)
  })

  test('答对满 2 次标记 mastered（订正完成）', async () => {
    const c = mockClient()
    // 当前 mastery=1，已连续答对一次（interval=6, repetitions=1）
    c.enqueue(row([cardRow({ mastery: 1, interval_days: 6, repetitions: 1, ease: 2.6 })]))
    c.enqueue(row([cardRow({ mastery: MASTERED_AT, mastered: true, interval_days: 6, repetitions: 2, ease: 2.7 })])) // UPDATE RETURNING

    const r = await review(c, { ...args, correct: true, now: NOW })

    const up = c.calls[1]
    assert.equal(MASTERED_AT, 2)
    assert.equal(up.params[8], MASTERED_AT)
    assert.equal(up.params[9], true)
    assert.equal(r.mastery, MASTERED_AT)
    assert.equal(r.mastered, true)
  })

  test('首次答对（mastery 0→1）还未订正完成', async () => {
    const c = mockClient()
    c.enqueue(row([cardRow({ mastery: 0 })]))
    c.enqueue(row([cardRow({ mastery: 1, mastered: false })]))
    const r = await review(c, { ...args, correct: true, now: NOW })
    assert.equal(r.mastery, 1)
    assert.equal(r.mastered, false)
  })

  test('答错：wrongCount+1、间隔重置、mastery 归零', async () => {
    const c = mockClient()
    c.enqueue(row([cardRow({ wrong_count: 1, mastery: 2, interval_days: 6, repetitions: 2, ease: 2.6 })])) // SELECT
    c.enqueue(row([cardRow({ wrong_count: 2, mastery: 0, interval_days: 0, repetitions: 0, ease: 2.5 })])) // UPDATE RETURNING

    const r = await review(c, { ...args, correct: false })

    const sql = c.calls[1].text
    assert.match(sql, /wrong_count = wrong_count \+ 1/)
    assert.match(sql, /mastery = 0/)
    assert.match(sql, /mastered = FALSE/)
    assert.match(sql, /ease = 2\.5/)
    assert.match(sql, /interval_days = 0/)
    assert.match(sql, /repetitions = 0/)
    assert.match(sql, /due_at = now\(\)/)

    assert.equal(r.wrongCount, 2)
    assert.equal(r.mastery, 0)
    assert.equal(r.mastered, false)
    assert.equal(r.interval, 0)
    assert.equal(r.repetitions, 0)
  })

  test('不存在的错题抛 WRONG_BOOK_NOT_FOUND', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })
    await assert.rejects(
      () => review(c, { ...args, correct: true }),
      (e) => e.code === 'WRONG_BOOK_NOT_FOUND'
    )
  })
})

describe('dueCards（到期复习）', () => {
  test('只返回到期且未掌握的错题，按到期时间升序', async () => {
    const c = mockClient()
    c.enqueue(row([
      cardRow({ id: 1, due_at: new Date(NOW - 1000).toISOString() }),
      cardRow({ id: 2, due_at: new Date(NOW - 2000).toISOString() })
    ]))

    const cards = await dueCards(c, { userId: 1, now: NOW })

    const sql = c.calls[0].text
    assert.match(sql, /mastered = FALSE/)
    assert.match(sql, /due_at <= \$2/)
    assert.match(sql, /ORDER BY due_at ASC/)
    assert.deepEqual(c.calls[0].params, [1, new Date(NOW).toISOString()])
    assert.equal(cards.length, 2)
    assert.equal(cards[0].id, 1)
    assert.equal(cards[0].mastered, false)
    assert.equal(cards[0].dueAt, new Date(NOW - 1000).getTime())
  })
})

describe('markMastered（手动掌握）', () => {
  test('标记掌握并把 mastery 拉满', async () => {
    const c = mockClient()
    c.enqueue(row([cardRow({ mastered: true, mastery: MASTERED_AT })]))
    const r = await markMastered(c, args)

    const sql = c.calls[0].text
    assert.match(sql, /mastered = TRUE/)
    assert.match(sql, new RegExp(`mastery = ${MASTERED_AT}`))
    assert.equal(r.mastered, true)
    assert.equal(r.mastery, MASTERED_AT)
  })

  test('不存在的错题抛 WRONG_BOOK_NOT_FOUND', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })
    await assert.rejects(
      () => markMastered(c, args),
      (e) => e.code === 'WRONG_BOOK_NOT_FOUND'
    )
  })
})

describe('list（错题列表）', () => {
  test('按学科筛选', async () => {
    const c = mockClient()
    c.enqueue(row([cardRow()]))
    const cards = await list(c, { userId: 1, subject: '数据结构' })

    assert.match(c.calls[0].text, /subject = \$2/)
    assert.deepEqual(c.calls[0].params, [1, '数据结构'])
    assert.equal(cards.length, 1)
  })

  test('不筛选时返回全部', async () => {
    const c = mockClient()
    c.enqueue(row([cardRow()]))
    const cards = await list(c, { userId: 1 })

    assert.match(c.calls[0].text, /WHERE user_id = \$1/)
    assert.doesNotMatch(c.calls[0].text, /subject = \$2/)
    assert.equal(cards.length, 1)
  })
})

describe('错题边界：到期与掌握', () => {
  test('dueCards 无到期卡：返回空数组', async () => {
    const c = mockClient()
    c.enqueue(row([]))
    const cards = await dueCards(c, { userId: 1, now: NOW })
    assert.deepEqual(cards, [])
  })

  test('dueCards 到期时间恰好等于 now 的卡被纳入', async () => {
    const c = mockClient()
    c.enqueue(row([cardRow({ due_at: new Date(NOW).toISOString() })]))
    const cards = await dueCards(c, { userId: 1, now: NOW })
    assert.equal(cards.length, 1)
    assert.equal(cards[0].dueAt, NOW)
    assert.deepEqual(c.calls[0].params, [1, new Date(NOW).toISOString()])
  })

  test('review 答对但 mastery 已达上限：不再增长', async () => {
    const c = mockClient()
    c.enqueue(row([cardRow({ mastery: MASTERED_AT, mastered: true, interval_days: 6, repetitions: 1, ease: 2.6 })]))
    c.enqueue(row([cardRow({ mastery: MASTERED_AT, mastered: true, interval_days: 6, repetitions: 2, ease: 2.7 })]))
    const r = await review(c, { ...args, correct: true, now: NOW })
    assert.equal(r.mastery, MASTERED_AT)
    assert.equal(c.calls[1].params[8], MASTERED_AT) // mastery 封顶
  })

  test('recordWrong 传入 options/answer 时序列化为 JSON', async () => {
    const c = mockClient()
    c.enqueue(row([cardRow()]))
    await recordWrong(c, { ...args, options: ['A', 'B'], answer: 'A' })
    assert.deepEqual(c.calls[0].params[6], '["A","B"]')
    assert.deepEqual(c.calls[0].params[7], '"A"')
  })

  test('list 无记录：返回空数组', async () => {
    const c = mockClient()
    c.enqueue(row([]))
    const cards = await list(c, { userId: 1 })
    assert.deepEqual(cards, [])
  })
})
