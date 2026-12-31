import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { RITUALS, ritualById, getRitualQuiz } from '../src/data/ritual.js'

describe('仪式室晋升配置', () => {
  test('共七场晋升仪式（第一~七章），序列 9→2 逐级晋升', () => {
    assert.equal(RITUALS.length, 7)
    for (let i = 0; i < RITUALS.length; i++) {
      const r = RITUALS[i]
      assert.equal(r.from, 9 - i, `${r.id} 起点序列错误`)
      assert.equal(r.to, 8 - i, `${r.id} 终点序列错误`)
    }
  })

  test('每场仪式具备主持人、章节编号与晋升考核题号', () => {
    for (const r of RITUALS) {
      assert.ok(r.id && r.no && r.title && r.host && r.hostTitle && r.quizKey)
    }
  })

  test('ritualById 精确查找', () => {
    assert.equal(ritualById('chapter1').host, '邓恩队长')
    assert.equal(ritualById('chapter7').to, 2)
    assert.equal(ritualById('chapter8'), undefined)
  })

  test('每场仪式的 learn / fun 题目都有步骤，且答案键存在于选项中', () => {
    for (const r of RITUALS) {
      for (const mode of ['learn', 'fun']) {
        const q = getRitualQuiz(r.id, mode)
        assert.ok(q, `${r.id} ${mode} 题目缺失`)
        assert.ok(Array.isArray(q.steps) && q.steps.length > 0, `${r.id} ${mode} 缺少 steps`)
        for (const step of q.steps) {
          assert.ok(Array.isArray(step.options) && step.options.length >= 2, `${r.id} ${mode} 选项不足`)
          const keys = step.options.map((o) => o.key)
          const answers = Array.isArray(step.answer) ? step.answer : [step.answer]
          for (const a of answers) {
            assert.ok(keys.includes(a), `${r.id} ${mode} 答案键 ${a} 不在选项中`)
          }
          for (const opt of step.options) {
            assert.ok(opt.text, `${r.id} ${mode} 存在空选项文案`)
          }
        }
      }
    }
  })
})
