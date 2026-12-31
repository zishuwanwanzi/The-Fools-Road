import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row } from './helpers/mock-client.js'
import { tokenize, textSimilarity, similarQuestions } from '../src/services/similar.js'

function wrongRow(over = {}) {
  return {
    chapter_id: 'chapter1',
    quiz_key: 'q1',
    mode: 'learn',
    subject: '数据结构',
    question: '二分查找要求数据满足什么条件？',
    options: [{ key: 'A', text: '无序' }, { key: 'B', text: '有序' }],
    answer: 'B',
    explain: '有序',
    type: 'choice',
    ...over
  }
}

describe('tokenize 中文二元切词', () => {
  test('连续汉字切二元组，英文数字按词', () => {
    const tokens = tokenize('二分查找 BFS2 有序')
    assert.ok(tokens.includes('二分'))
    assert.ok(tokens.includes('分查'))
    assert.ok(tokens.includes('查找'))
    assert.ok(tokens.includes('bfs2'))
    assert.ok(tokens.includes('有序'))
  })

  test('空串返回空数组', () => {
    assert.deepEqual(tokenize(''), [])
    assert.deepEqual(tokenize(null), [])
  })
})

describe('textSimilarity（JS 降级余弦）', () => {
  test('相似题得分高于无关题', () => {
    const base = tokenize('二分查找要求数据满足什么条件')
    const same = tokenize('二分查找要求数组有什么特点')
    const other = tokenize('进程调度与死锁产生的必要条件')
    assert.ok(textSimilarity(base, same) > textSimilarity(base, other))
  })

  test('空输入返回 0', () => {
    assert.equal(textSimilarity([], ['a']), 0)
    assert.equal(textSimilarity(['a'], []), 0)
  })
})

describe('similarQuestions 相似错题推荐', () => {
  function rowsForTest() {
    return [
      wrongRow({ quiz_key: 'q1', question: '二分查找要求数据满足什么条件？' }),
      wrongRow({ quiz_key: 'q2', question: '二分查找对有序数组的要求是什么？' }),
      wrongRow({ quiz_key: 'q3', question: '进程调度中死锁产生的必要条件有哪些？' })
    ]
  }

  test('调用注入的模型服务并映射回错题信息', async () => {
    const c = mockClient()
    c.enqueue(row(rowsForTest()))
    let captured = null
    const remote = async (items, targetId, topN) => {
      captured = { items, targetId, topN }
      return [{ id: 'chapter1||q2||learn', score: 0.8 }, { id: 'chapter1||q1||learn', score: 1 }, { id: 'chapter1||q3||learn', score: 0.1 }]
    }
    const list = await similarQuestions(c, {
      userId: 7, chapterId: 'chapter1', quizKey: 'q1', mode: 'learn', limit: 4, remote
    })
    assert.equal(captured.targetId, 'chapter1||q1||learn')
    assert.equal(captured.topN, 4)
    const wrongOnes = list.filter((x) => x.source === 'wrong')
    assert.deepEqual(wrongOnes.map((x) => x.quizKey), ['q2', 'q3'])
    assert.equal(wrongOnes[0].subject, '数据结构')
    assert.equal(wrongOnes[0].key, 'chapter1||q2||learn')
    assert.ok(wrongOnes[0].score > 0)
    // 错题本内相似题不足 limit 时，用 408 题库补足（可直接作答）
    assert.equal(list.length, 4)
    const bankOnes = list.filter((x) => x.source === 'bank')
    assert.ok(bankOnes.length >= 1)
    for (const b of bankOnes) {
      assert.ok(b.options.length === 4)
      assert.ok(b.answer && b.explain)
    }
    // 错题本体带完整可作答字段
    assert.deepEqual(wrongOnes[0].options.length, 2)
    assert.equal(wrongOnes[0].answer, 'B')
  })

  test('模型服务失败时降级 JS 余弦，仍返回相似度高的错题', async () => {
    const c = mockClient()
    c.enqueue(row(rowsForTest()))
    const remote = async () => { throw Object.assign(new Error('ml down'), { code: 'ML_SERVICE_UNAVAILABLE' }) }
    const list = await similarQuestions(c, {
      userId: 7, chapterId: 'chapter1', quizKey: 'q1', mode: 'learn', limit: 2, remote
    })
    assert.ok(list.length >= 1)
    assert.equal(list[0].quizKey, 'q2')
    assert.ok(list.every((x) => x.quizKey !== 'q1'))
  })

  test('目标题不存在返回空数组', async () => {
    const c2 = mockClient()
    c2.enqueue(row(rowsForTest()))
    assert.deepEqual(await similarQuestions(c2, { userId: 7, chapterId: 'chapter9', quizKey: 'q9', mode: 'learn', remote: async () => [] }), [])
  })

  test('错题本只有 1 条时从 408 题库补足相似题，且结果可直接作答', async () => {
    const c1 = mockClient()
    c1.enqueue(row([wrongRow()]))
    const list = await similarQuestions(c1, { userId: 7, chapterId: 'chapter1', quizKey: 'q1', mode: 'learn', limit: 4, remote: async () => [] })
    assert.ok(list.length >= 1, '应返回题库相似题')
    assert.ok(list.every((x) => x.source === 'bank'))
    for (const it of list) {
      assert.equal(it.options.length, 4)
      assert.ok(it.answer)
      assert.ok(it.explain)
      assert.ok(it.score > 0)
    }
  })

  test('includeBank=false 时只返回错题本内相似题', async () => {
    const c = mockClient()
    c.enqueue(row(rowsForTest()))
    const list = await similarQuestions(c, {
      userId: 7, chapterId: 'chapter1', quizKey: 'q1', mode: 'learn', limit: 4,
      remote: async () => [{ id: 'chapter1||q2||learn', score: 0.8 }],
      includeBank: false
    })
    assert.equal(list.length, 1)
    assert.equal(list[0].source, 'wrong')
  })
})
