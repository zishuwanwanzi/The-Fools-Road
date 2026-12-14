import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { professions } from '../src/data/professions.js'

describe('职业数据', () => {
  test('共 8 个职业', () => {
    assert.equal(professions.length, 8)
  })

  test('职业名唯一', () => {
    const names = professions.map((p) => p.name)
    assert.equal(new Set(names).size, names.length)
  })

  test('每个职业具备完整能力描述（低/中/高）', () => {
    for (const p of professions) {
      assert.ok(p.name && p.pathway && p.seq0 && p.subject && p.action && p.strategy)
      assert.ok(p.abilities.low && p.abilities.mid && p.abilities.high, `${p.name} 能力描述不完整`)
    }
  })

  test('职业名与途径全典的八条途径一一对应', () => {
    // 职业名集合应与 compendium 途径 career 一致（由藏书室全表生成）
    const names = professions.map((p) => p.name).sort()
    assert.deepEqual(names, ['仲裁人', '占卜家', '学徒', '怪物', '观众', '窥秘人', '阅读者', '通识者'].sort())
  })
})
