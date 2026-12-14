import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { tokenize, buildTfIdf } from '../src/data/ml/text.js'
import { cosineSimilarity, cosineDistance } from '../src/data/ml/similarity.js'
import { QuestionRecommender } from '../src/data/ml/recommend.js'

describe('中文分词 tokenize', () => {
  test('中文字符取 unigram + bigram', () => {
    const tokens = tokenize('二叉树')
    for (const t of ['二', '叉', '树', '二叉', '叉树']) assert.ok(tokens.includes(t), `缺 token: ${t}`)
  })

  test('ASCII 词整词保留，标点与空格跳过', () => {
    const tokens = tokenize('时间复杂度 O(n log n)')
    assert.ok(tokens.includes('o'))
    assert.ok(tokens.includes('n'))
    assert.ok(tokens.includes('log'))
  })
})

describe('TF-IDF 与余弦相似度', () => {
  test('相同文档相似度为 1', () => {
    const { vectors } = buildTfIdf(['二叉树遍历', '二叉树遍历'])
    assert.ok(Math.abs(cosineSimilarity(vectors[0], vectors[1]) - 1) < 1e-9)
  })

  test('完全不相关文档相似度为 0', () => {
    const { vectors } = buildTfIdf(['二叉树', '操作系统'])
    assert.equal(cosineSimilarity(vectors[0], vectors[1]), 0)
  })

  test('余弦距离 = 1 - 相似度', () => {
    const { vectors } = buildTfIdf(['二叉树', '二叉树'])
    assert.equal(cosineDistance(vectors[0], vectors[1]), 0)
  })
})

describe('相似题推荐器', () => {
  const questions = [
    { id: 1, text: '二叉树的先序遍历顺序是什么', subject: '数据结构' },
    { id: 2, text: '二叉树的中序遍历如何实现', subject: '数据结构' },
    { id: 3, text: '快速排序的时间复杂度是多少', subject: '算法' },
    { id: 4, text: '操作系统进程调度的常见算法有哪些', subject: '操作系统' },
    { id: 5, text: '二叉搜索树的插入操作', subject: '数据结构' }
  ]

  test('同类题目排在最前，且排除自身', () => {
    const rec = new QuestionRecommender(questions)
    const top = rec.recommend(1, 3)
    assert.equal(top[0].id, 2, '最相似应是另一道二叉树题')
    assert.ok(top[0].score > 0)
    assert.ok(top.every((q) => q.id !== 1), '不应包含自身')
  })

  test('推荐结果按相似度降序', () => {
    const rec = new QuestionRecommender(questions)
    const top = rec.recommend(1, 4)
    for (let i = 1; i < top.length; i++) {
      assert.ok(top[i - 1].score >= top[i].score, '相似度应降序')
    }
  })

  test('按自由文本推荐（先序应命中先序题）', () => {
    const rec = new QuestionRecommender(questions)
    const top = rec.recommendByText('先序遍历 数据结构', 2)
    assert.equal(top[0].id, 1)
  })

  test('不存在的题目 id 返回空数组', () => {
    const rec = new QuestionRecommender(questions)
    assert.deepEqual(rec.recommend(999, 3), [])
  })
})
