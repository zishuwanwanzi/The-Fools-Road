import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { pathways, rarityOf, sealedArtifacts, isFilled } from '../src/data/compendium.js'

describe('《途径全典》途径数据完整性', () => {
  test('共 8 条职业途径（八职业）', () => {
    assert.equal(pathways.length, 8)
  })

  test('每条途径序列覆盖 9 → 0（共 10 阶）', () => {
    for (const p of pathways) {
      const seqs = p.sequences.map((s) => s.seq)
      // 序列号严格从 9 递减到 0
      assert.deepEqual(seqs, [9, 8, 7, 6, 5, 4, 3, 2, 1, 0], `${p.career} 序列缺失`)
    }
  })

  test('每条途径包含 career/pathway/subject 元信息', () => {
    for (const p of pathways) {
      assert.ok(p.career, '缺 career')
      assert.ok(p.pathway, '缺 pathway')
      assert.ok(p.subject, '缺 subject')
    }
  })

  test('每个序列都有魔药名、主材料、辅助材料、仪式字段', () => {
    for (const p of pathways) {
      for (const s of p.sequences) {
        assert.ok(s.potion, `${p.career}:${s.seq} 缺魔药名`)
        assert.ok(typeof s.main === 'string', `${p.career}:${s.seq} 主材料缺失`)
        assert.ok(typeof s.aux === 'string', `${p.career}:${s.seq} 辅材料缺失`)
        assert.ok('ritual' in s, `${p.career}:${s.seq} 缺仪式字段`)
      }
    }
  })

  test('职业名唯一', () => {
    const names = pathways.map((p) => p.career)
    assert.equal(new Set(names).size, names.length)
  })
})

describe('稀有度映射 rarityOf', () => {
  test('序列 7-9 为普通，4-6 为稀有，1-3 为史诗，0 为传说', () => {
    assert.equal(rarityOf(9).key, 'common')
    assert.equal(rarityOf(7).key, 'common')
    assert.equal(rarityOf(6).key, 'rare')
    assert.equal(rarityOf(4).key, 'rare')
    assert.equal(rarityOf(3).key, 'epic')
    assert.equal(rarityOf(1).key, 'epic')
    assert.equal(rarityOf(0).key, 'legend')
  })
})

describe('封印物总表与游戏补全标注', () => {
  test('sealedArtifacts 为数组且非空', () => {
    assert.ok(Array.isArray(sealedArtifacts))
    assert.ok(sealedArtifacts.length > 0)
  })

  test('isFilled 正确识别「游戏补全」标注', () => {
    assert.equal(isFilled('星象巨眼（游戏补全）'), true)
    assert.equal(isFilled('拉瓦章鱼血液10毫升'), false)
  })
})
