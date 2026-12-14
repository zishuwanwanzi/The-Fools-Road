import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row } from './helpers/mock-client.js'
import {
  recordAttempt,
  getSubjectStats,
  recommendWeakSubjects,
  recommendQuestions
} from '../src/services/recommend.js'

// 8 门学科中文名（与 KNOWLEDGE_POINTS 顺序一致）
const SUBJECTS = ['算法设计', '数据结构', '操作系统', '计算机组成原理', '高等数学', '线性代数', '概率论', '数理统计']

function attemptRow(over = {}) {
  return {
    id: 1,
    chapter_id: 'chapter1',
    quiz_key: 'q1',
    mode: 'learn',
    subject: '数据结构',
    correct_count: 1,
    wrong_count: 0,
    ...over
  }
}

describe('recordAttempt（记录/累加答题）', () => {
  test('首次建档：UPSERT 写入正确/错误计数', async () => {
    const c = mockClient()
    c.enqueue(row([attemptRow()]))
    const r = await recordAttempt(c, {
      userId: 1, chapterId: 'chapter1', quizKey: 'q1', mode: 'learn', subject: '数据结构', correct: true
    })

    const sql = c.calls[0].text
    assert.match(sql, /INSERT INTO user_question_attempts/)
    assert.match(sql, /ON CONFLICT \(user_id, chapter_id, quiz_key, mode\)/)
    assert.match(sql, /correct_count = user_question_attempts\.correct_count \+ EXCLUDED\.correct_count/)
    assert.match(sql, /wrong_count = user_question_attempts\.wrong_count \+ EXCLUDED\.wrong_count/)
    assert.deepEqual(c.calls[0].params, [1, 'chapter1', 'q1', 'learn', '数据结构', 1, 0])

    assert.equal(r.chapterId, 'chapter1')
    assert.equal(r.quizKey, 'q1')
    assert.equal(r.correctCount, 1)
    assert.equal(r.wrongCount, 0)
  })

  test('答错：correct=false 计入 wrong_count', async () => {
    const c = mockClient()
    c.enqueue(row([attemptRow({ correct_count: 0, wrong_count: 1 })]))
    const r = await recordAttempt(c, {
      userId: 1, chapterId: 'chapter1', quizKey: 'q2', mode: 'learn', subject: '算法设计', correct: false
    })

    // 参数后三项：subject, correct 增量, wrong 增量
    assert.deepEqual(c.calls[0].params.slice(4), ['算法设计', 0, 1])
    assert.equal(r.correctCount, 0)
    assert.equal(r.wrongCount, 1)
  })
})

describe('getSubjectStats（学科正确率）', () => {
  test('正确率计算 + 未接触学科 rate=null', async () => {
    const c = mockClient()
    // 数据结构 2 对 1 错 → 2/3；算法设计 0 对 3 错 → 0；其余学科无记录
    c.enqueue(row([
      { subject: '数据结构', correct: '2', wrong: '1' },
      { subject: '算法设计', correct: '0', wrong: '3' }
    ]))

    const stats = await getSubjectStats(c, { userId: 1 })

    assert.equal(stats.length, 8) // 8 门学科各一条
    assert.deepEqual(stats.map((s) => s.subject), SUBJECTS)

    const ds = stats.find((s) => s.subject === '数据结构')
    assert.equal(ds.correct, 2)
    assert.equal(ds.wrong, 1)
    assert.equal(ds.rate, 2 / 3)

    const alg = stats.find((s) => s.subject === '算法设计')
    assert.equal(alg.correct, 0)
    assert.equal(alg.wrong, 3)
    assert.equal(alg.rate, 0)

    const untouched = stats.find((s) => s.subject === '操作系统')
    assert.deepEqual(untouched, { subject: '操作系统', correct: 0, wrong: 0, rate: null })
  })
})

describe('recommendWeakSubjects（薄弱优先 + 未接触纳入）', () => {
  test('未接触排最前，其次正确率升序，结果稳定', async () => {
    const c = mockClient()
    // 数据结构 2/3 ≈ 0.667；算法设计 0；概率论 1/2 = 0.5；其余 5 门未接触
    c.enqueue(row([
      { subject: '数据结构', correct: '2', wrong: '1' },
      { subject: '算法设计', correct: '0', wrong: '3' },
      { subject: '概率论', correct: '1', wrong: '1' }
    ]))

    const list = await recommendWeakSubjects(c, { userId: 1, limit: 8 })

    // 未接触的 5 门排最前（按学科固定顺序），有记录的按正确率升序
    assert.deepEqual(list.map((s) => s.subject), [
      '操作系统', '计算机组成原理', '高等数学', '线性代数', '数理统计',
      '算法设计', '概率论', '数据结构'
    ])
    assert.ok(list.slice(0, 5).every((s) => s.rate === null))
    assert.equal(list[5].rate, 0) // 算法设计
    assert.equal(list[6].rate, 0.5) // 概率论
    assert.equal(list[7].rate, 2 / 3) // 数据结构
    // 接口契约字段：name 与 subject 相同（学科中文名）
    assert.equal(list[0].name, list[0].subject)
  })

  test('limit 生效，只返回前 N 个', async () => {
    const c = mockClient()
    c.enqueue(row([{ subject: '数据结构', correct: '2', wrong: '1' }]))
    const list = await recommendWeakSubjects(c, { userId: 1, limit: 3 })
    assert.equal(list.length, 3)
    assert.ok(list.every((s) => s.rate === null)) // 前 3 个都是未接触学科
  })
})

describe('recommendQuestions（难且未做的题）', () => {
  test('选全服正确率低的题，排除玩家做过的，映射为定位三元组', async () => {
    const c = mockClient()
    c.enqueue(row([
      { chapter_id: 'chapter2', quiz_key: 'q3', mode: 'learn', subject: '数据结构' },
      { chapter_id: 'chapter1', quiz_key: 'q5', mode: 'learn', subject: '数据结构' }
    ]))

    const list = await recommendQuestions(c, { userId: 1, subject: '数据结构', limit: 5 })

    const sql = c.calls[0].text
    assert.match(sql, /FROM question_stats qs/)
    assert.match(sql, /qs\.subject = \$1/)
    assert.match(sql, /NOT EXISTS \(/)
    assert.match(sql, /FROM user_question_attempts ua/)
    assert.match(sql, /ORDER BY \(qs\.correct::float \/ NULLIF\(qs\.attempts, 0\)\) ASC NULLS LAST/)
    assert.match(sql, /LIMIT \$3/)
    assert.deepEqual(c.calls[0].params, ['数据结构', 1, 5])

    assert.equal(list.length, 2)
    assert.deepEqual(list[0], { chapterId: 'chapter2', quizKey: 'q3', mode: 'learn' })
    assert.deepEqual(list[1], { chapterId: 'chapter1', quizKey: 'q5', mode: 'learn' })
  })

  test('默认 limit 为 5', async () => {
    const c = mockClient()
    c.enqueue(row([]))
    await recommendQuestions(c, { userId: 1, subject: '数据结构' })
    assert.deepEqual(c.calls[0].params, ['数据结构', 1, 5])
  })
})
