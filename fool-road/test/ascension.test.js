import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  getAscensionSet, requiredMaterials, allMaterialNames, getDistractors, buildLoot, chapterArtifacts
} from '../src/data/ascension.js'
import { pathways } from '../src/data/compendium.js'

describe('晋升套装 getAscensionSet / requiredMaterials', () => {
  test('取到有效套装：魔药 + 主材料 + 辅助材料', () => {
    const set = getAscensionSet('占卜家', 8)
    assert.ok(set, '占卜家 8 应有套装')
    assert.equal(set.potion, '小丑魔药')
    assert.ok(set.main.length > 0)
    assert.ok(set.aux.length > 0)
  })

  test('所需材料 = 魔药 + 主材料 + 辅助材料，顺序固定', () => {
    const set = getAscensionSet('占卜家', 8)
    const req = requiredMaterials('占卜家', 8)
    assert.deepEqual(req, [set.potion, ...set.main, ...set.aux])
  })

  test('不存在的职业/序列返回 null / 空数组', () => {
    assert.equal(getAscensionSet('不存在', 8), null)
    assert.equal(getAscensionSet('占卜家', 99), null)
    assert.deepEqual(requiredMaterials('不存在', 8), [])
  })

  test('全部 8 职业 × 序列 8 均有套装', () => {
    for (const p of pathways) {
      assert.ok(getAscensionSet(p.career, 8), `${p.career} 序列 8 缺套装`)
    }
  })
})

describe('材料名池与干扰项', () => {
  test('allMaterialNames 返回去重后的非空列表', () => {
    const names = allMaterialNames()
    assert.ok(names.length > 0)
    assert.equal(new Set(names).size, names.length)
  })

  test('getDistractors 不含本次晋升所需材料', () => {
    const set = getAscensionSet('占卜家', 8)
    const required = new Set([set.potion, ...set.main, ...set.aux])
    const distractors = getDistractors('占卜家', 8, 4)
    assert.equal(distractors.length, 4)
    for (const d of distractors) {
      assert.ok(!required.has(d), `干扰项「${d}」与所需材料重复`)
    }
  })

  test('getDistractors 支持额外排除项', () => {
    const extra = '小丑魔药'
    const distractors = getDistractors('占卜家', 8, 10, [extra])
    assert.ok(!distractors.includes(extra))
  })
})

describe('章节掉落 buildLoot', () => {
  test('掉落包含魔药 + 全部主/辅材料 + 封印物，数量精确一致', () => {
    const set = getAscensionSet('占卜家', 8)
    const loot = buildLoot('占卜家', 8, 'chapter1')
    const potionCount = loot.filter((it) => it.type === 'potion').length
    const materialCount = loot.filter((it) => it.type === 'material').length
    const artifactCount = loot.filter((it) => it.type === 'artifact').length

    assert.equal(potionCount, 1)
    assert.equal(materialCount, set.main.length + set.aux.length)
    assert.equal(artifactCount, 1)
    assert.ok(loot.some((it) => it.name === set.potion), '掉落缺魔药')
  })

  test('八章各一件封印物，且 chapterArtifacts 键对齐 chapter1~7', () => {
    for (let i = 1; i <= 7; i++) {
      assert.ok(chapterArtifacts[`chapter${i}`], `chapter${i} 缺封印物`)
    }
  })
})
