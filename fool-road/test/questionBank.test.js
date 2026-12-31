import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { questionBank } from '../src/data/questionBank.js'
import { pickTowerQuestion } from '../src/data/towerQuiz.js'

describe('408 选择题题库数据完整性', () => {
  test('题库规模足够大（不少于 240 题）且四门学科均有充足题目', () => {
    assert.ok(questionBank.length >= 240, `题库仅 ${questionBank.length} 题`)
    const bySub = {}
    for (const q of questionBank) bySub[q.subject] = (bySub[q.subject] || 0) + 1
    for (const sub of ['数据结构', '算法设计', '操作系统', '计算机组成原理']) {
      assert.ok((bySub[sub] || 0) >= 50, `${sub} 题目不足：${bySub[sub] || 0}`)
    }
  })

  test('题目 id 与题干均唯一', () => {
    const ids = new Set()
    const texts = new Set()
    for (const q of questionBank) {
      assert.ok(!ids.has(q.id), `重复 id：${q.id}`)
      ids.add(q.id)
      assert.ok(!texts.has(q.question), `重复题干：${q.question}`)
      texts.add(q.question)
    }
  })

  test('每题结构合法：四选一、答案下标合法、有解析、难度分布合理', () => {
    const diffCount = { '-1': 0, 0: 0, 1: 0 }
    const ansCount = [0, 0, 0, 0]
    for (const q of questionBank) {
      assert.ok(Array.isArray(q.options) && q.options.length === 4, `${q.id} 选项不是 4 个`)
      assert.equal(new Set(q.options).size, 4, `${q.id} 选项重复`)
      assert.ok(q.options.every((o) => typeof o === 'string' && o.trim().length > 0), `${q.id} 有空选项`)
      assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4, `${q.id} 答案下标非法`)
      assert.ok(q.explain && q.explain.trim().length > 0, `${q.id} 缺少解析`)
      assert.ok([-1, 0, 1].includes(q.difficulty), `${q.id} 难度非法`)
      diffCount[q.difficulty] += 1
      ansCount[q.answer] += 1
    }
    for (const d of [-1, 0, 1]) assert.ok(diffCount[d] >= 30, `难度 ${d} 题目偏少：${diffCount[d]}`)
    // 正确答案分布不能过度集中到某个固定选项（避免“永远选 A”）
    for (const n of ansCount) assert.ok(n >= questionBank.length * 0.15, `答案分布不均：${ansCount}`)
  })

  test('每题学科 key 与八学科约定一致', () => {
    const allowed = new Set(['algorithm', 'dataStructure', 'os', 'computerOrg'])
    for (const q of questionBank) {
      assert.ok(allowed.has(q.subjectKey), `${q.id} subjectKey 非法：${q.subjectKey}`)
    }
  })
})

describe('爬塔抽题 pickTowerQuestion', () => {
  test('连续抽题在题库耗尽前不重复', () => {
    const askedIds = []
    const seen = new Set()
    for (let i = 0; i < questionBank.length; i++) {
      const r = pickTowerQuestion({ askedIds, targetDifficulty: null })
      assert.equal(r.reset, false, `题库未耗尽却在第 ${i} 次重置`)
      assert.ok(!seen.has(r.question.id), `第 ${i} 次出现重复题：${r.question.id}`)
      seen.add(r.question.id)
      askedIds.length = 0
      askedIds.push(...r.askedIds)
    }
    assert.equal(seen.size, questionBank.length)
  })

  test('优先出难度最接近 IRT 推荐值且未出过的题', () => {
    const askedIds = []
    for (let i = 0; i < 20; i++) {
      const r = pickTowerQuestion({ askedIds, targetDifficulty: 1, rng: () => 0 })
      assert.equal(r.question.difficulty, 1, '题库有难档题时应优先匹配难档')
      askedIds.length = 0
      askedIds.push(...r.askedIds)
    }
  })

  test('题库耗尽后重置轮换，并排除当前题避免立刻重复', () => {
    const allIds = questionBank.map((q) => q.id)
    const last = questionBank[0]
    const r = pickTowerQuestion({ askedIds: allIds, targetDifficulty: null, lastId: last.id, rng: () => 0 })
    assert.equal(r.reset, true)
    assert.notEqual(r.question.id, last.id)
    assert.deepEqual(r.askedIds, [last.id, r.question.id])
  })
})
