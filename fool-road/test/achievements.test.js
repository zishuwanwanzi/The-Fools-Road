import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { achievementList, abilityNames, abilityConfig } from '../src/data/achievements.js'

describe('成就定义', () => {
  test('成就 id 唯一', () => {
    const ids = achievementList.map((a) => a.id)
    assert.equal(new Set(ids).size, ids.length)
  })

  test('关键成就 id 存在', () => {
    const ids = new Set(achievementList.map((a) => a.id))
    for (const id of ['first', 'combo3', 'combo5', 'score500', 'flawless', 'clear1', 'allclear', 'endingA', 'endingB', 'endingC']) {
      assert.ok(ids.has(id), `缺成就 ${id}`)
    }
  })

  test('每个成就都有名称与描述', () => {
    for (const a of achievementList) {
      assert.ok(a.name && a.desc)
    }
  })
})

describe('职业能力配置', () => {
  test('三种通用能力均定义且带消耗', () => {
    assert.ok(abilityConfig.insight && abilityConfig.insight.cost > 0)
    assert.ok(abilityConfig.exclude && abilityConfig.exclude.cost > 0)
    assert.ok(abilityConfig.reveal && abilityConfig.reveal.cost > 0)
  })

  test('八职业均有能力命名映射', () => {
    assert.equal(Object.keys(abilityNames).length, 8)
    for (const names of Object.values(abilityNames)) {
      assert.ok(names.insight && names.exclude && names.reveal)
    }
  })
})
