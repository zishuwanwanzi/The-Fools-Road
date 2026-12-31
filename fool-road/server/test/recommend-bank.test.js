import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row } from './helpers/mock-client.js'
import { recommendPracticeQuestions } from '../src/services/recommend.js'
import { loadQuestionBank } from '../src/services/questionBank.js'

describe('推荐题目池：question_stats + 408 题库补足', () => {
  test('统计题为空时也能从题库返回足够的推荐题目', async () => {
    const c = mockClient()
    c.enqueue(row([]))
    const list = await recommendPracticeQuestions(c, { userId: 7, subject: '数据结构', limit: 10 })
    assert.equal(list.length, 10)
    assert.ok(list.every((x) => x.source === 'bank'))
    for (const it of list) {
      assert.equal(it.subject, '数据结构')
      assert.equal(it.options.length, 4)
      assert.ok(Number.isInteger(it.answer))
      assert.ok(it.question && it.explain)
    }
    // 同用户同学科返回稳定顺序
    const c2 = mockClient()
    c2.enqueue(row([]))
    const list2 = await recommendPracticeQuestions(c2, { userId: 7, subject: '数据结构', limit: 10 })
    assert.deepEqual(list2.map((x) => x.id), list.map((x) => x.id))
  })

  test('统计题优先，不足部分由题库补齐且不超出 limit', async () => {
    const c = mockClient()
    c.enqueue(row([
      { chapter_id: 'chapter2', quiz_key: 'q3', mode: 'learn' },
      { chapter_id: 'chapter1', quiz_key: 'q5', mode: 'learn' }
    ]))
    const list = await recommendPracticeQuestions(c, { userId: 1, subject: '数据结构', limit: 5 })
    assert.equal(list.length, 5)
    assert.equal(list[0].source, 'chapter')
    assert.equal(list[1].source, 'chapter')
    assert.equal(list[2].source, 'bank')
  })

  test('题库覆盖四门学科，且每科题量充足', async () => {
    const bank = await loadQuestionBank()
    assert.ok(bank.length >= 240)
    for (const sub of ['数据结构', '算法设计', '操作系统', '计算机组成原理']) {
      assert.ok(bank.filter((q) => q.subject === sub).length >= 50, `${sub} 题量不足`)
    }
  })

  test('学科在题库中不存在时原样返回统计题，不报错', async () => {
    const c = mockClient()
    c.enqueue(row([{ chapter_id: 'chapter1', quiz_key: 'q1', mode: 'learn' }]))
    const list = await recommendPracticeQuestions(c, { userId: 1, subject: '高等数学', limit: 5 })
    assert.equal(list.length, 1)
    assert.equal(list[0].source, 'chapter')
  })
})
