import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { scoreQuestions } from '../src/services/duel.js'

// 构造一期三题：两选择 + 一填空（填空支持多等价答案）
const QUESTIONS = [
  { id: 1, content: { type: 'choice', answer: 'A', score: 20 } },
  { id: 2, content: { type: 'choice', answer: 'A', score: 20 } },
  { id: 3, content: { type: 'fill', answer: '0.5|0.50', score: 20 } }
]

describe('巅峰对决服务端判分', () => {
  test('全对：三连击触发 1.2 倍率', () => {
    const r = scoreQuestions(QUESTIONS, [
      { questionId: 1, answer: 'A' },
      { questionId: 2, answer: 'A' },
      { questionId: 3, answer: '0.5' }
    ])
    // 20 + 20 + 24（第三题处于 3 连击）
    assert.equal(r.correct, 3)
    assert.equal(r.total, 3)
    assert.equal(r.score, 64)
  })

  test('前两题对、第三题错：不触发三连击', () => {
    const r = scoreQuestions(QUESTIONS, [
      { questionId: 1, answer: 'A' },
      { questionId: 2, answer: 'A' },
      { questionId: 3, answer: '9' }
    ])
    assert.equal(r.correct, 2)
    assert.equal(r.score, 40)
  })

  test('第一题错会打断连击，后续正确不再享受倍率', () => {
    const r = scoreQuestions(QUESTIONS, [
      { questionId: 1, answer: 'B' },
      { questionId: 2, answer: 'A' },
      { questionId: 3, answer: '0.5' }
    ])
    assert.equal(r.correct, 2)
    assert.equal(r.score, 40)
  })

  test('填空题支持 | 分隔的多个等价答案', () => {
    assert.equal(scoreQuestions(QUESTIONS, [{ questionId: 3, answer: '0.50' }]).correct, 1)
    assert.equal(scoreQuestions(QUESTIONS, [{ questionId: 3, answer: ' 0.5 ' }]).correct, 1)
    assert.equal(scoreQuestions(QUESTIONS, [{ questionId: 3, answer: '0.500' }]).correct, 0)
  })

  test('选项严格匹配：小写 a 等于 A（归一化），但 B 不等', () => {
    assert.equal(scoreQuestions(QUESTIONS, [{ questionId: 1, answer: 'a' }]).correct, 1)
    assert.equal(scoreQuestions(QUESTIONS, [{ questionId: 1, answer: 'B' }]).correct, 0)
  })

  test('缺答、空答、非法 questionId 一律判错且不报错', () => {
    const r = scoreQuestions(QUESTIONS, [])
    assert.equal(r.correct, 0)
    assert.equal(r.score, 0)
    assert.equal(r.total, 3)

    const bad = scoreQuestions(QUESTIONS, [{ questionId: 'x', answer: 'A' }, null, { answer: 'A' }])
    assert.equal(bad.correct, 0)
  })

  test('重复作答同一题以最后一次为准（Map 覆盖）', () => {
    const r = scoreQuestions(QUESTIONS, [
      { questionId: 1, answer: 'B' },
      { questionId: 1, answer: 'A' }
    ])
    assert.equal(r.correct, 1)
  })

  test('题目缺 score 字段时按 20 分兜底', () => {
    const r = scoreQuestions([{ id: 9, content: { type: 'choice', answer: 'A' } }], [{ questionId: 9, answer: 'A' }])
    assert.equal(r.score, 20)
  })
})
