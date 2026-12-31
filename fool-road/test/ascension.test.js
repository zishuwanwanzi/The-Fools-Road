import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  getAscensionSet, requiredMaterials, allMaterialNames, getDistractors, buildLoot, chapterArtifacts,
  buildMaterialCandidates, chapterCoinReward, missingForPurchase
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

describe('晋升材料候选池 buildMaterialCandidates', () => {
  test('背包为空时，本次晋升所需材料仍全部出现在候选中且标记未持有', () => {
    const required = requiredMaterials('占卜家', 8)
    const list = buildMaterialCandidates('占卜家', 8, [], getDistractors('占卜家', 8, 4, []))
    const names = list.map((it) => it.name)
    for (const name of required) {
      assert.ok(names.includes(name), `缺少所需材料选项：${name}`)
    }
    assert.ok(list.length >= required.length + 4, '干扰项数量不足')
    const requiredItems = list.filter((it) => it.required)
    assert.equal(requiredItems.length, required.length)
    assert.ok(requiredItems.every((it) => it.owned === false && it.qty === 0))
  })

  test('背包有材料时标记持有数量，所需材料不重复、干扰项不重复', () => {
    const set = getAscensionSet('占卜家', 8)
    const owned = [{ name: set.potion, qty: 2, role: 'potion' }, { name: '多余的旧材料', qty: 1, role: 'material' }]
    const list = buildMaterialCandidates('占卜家', 8, owned, ['干扰甲', '干扰乙'])
    const names = list.map((it) => it.name)
    assert.equal(new Set(names).size, names.length)
    const potion = list.find((it) => it.name === set.potion)
    assert.equal(potion.owned, true)
    assert.equal(potion.qty, 2)
    assert.ok(names.includes('多余的旧材料'))
    assert.ok(names.includes('干扰甲') && names.includes('干扰乙'))
  })

  test('未知职业/序列返回空数组', () => {
    assert.deepEqual(buildMaterialCandidates('不存在', 8, [], []), [])
  })
})

describe('一键打包缺料计算 missingForPurchase', () => {
  const reqs = [
    { itemId: '占卜家:8:potion', name: '小丑魔药', category: 'potion' },
    { itemId: '占卜家:8:main:0', name: '主材料甲', category: 'material' },
    { itemId: '占卜家:8:aux:0', name: '辅助材料乙', category: 'material' }
  ]

  test('背包为空时全部列为待购，数量各 1', () => {
    const missing = missingForPurchase(reqs, [])
    assert.equal(missing.length, 3)
    assert.deepEqual(missing.map((m) => m.itemId), reqs.map((r) => r.itemId))
    assert.ok(missing.every((m) => m.qty === 1))
  })

  test('已持有的 itemId 不再列入，未持有或数量为 0 仍需购买', () => {
    const missing = missingForPurchase(reqs, [
      { itemId: '占卜家:8:potion', quantity: 2 },
      { itemId: '占卜家:8:main:0', quantity: 0 }
    ])
    assert.deepEqual(missing.map((m) => m.itemId), ['占卜家:8:main:0', '占卜家:8:aux:0'])
  })

  test('兼容本地背包的 qty 字段并忽略空项', () => {
    const missing = missingForPurchase(reqs, [
      { itemId: '占卜家:8:potion', qty: 1 },
      null,
      { itemId: '占卜家:8:aux:0', qty: 1 }
    ])
    assert.deepEqual(missing.map((m) => m.itemId), ['占卜家:8:main:0'])
  })

  test('空配方返回空数组', () => {
    assert.deepEqual(missingForPurchase([], [{ itemId: 'x', quantity: 1 }]), [])
  })
})

describe('章节通关金币奖励 chapterCoinReward', () => {
  test('八章金币奖励与后端 CHAPTER_REWARDS 一致', () => {
    const expected = {
      chapter1: 200, chapter2: 300, chapter3: 400, chapter4: 600,
      chapter5: 800, chapter6: 1100, chapter7: 1500, chapter8: 2000
    }
    for (const [id, amt] of Object.entries(expected)) {
      assert.equal(chapterCoinReward(id), amt)
    }
    assert.equal(chapterCoinReward('chapter9'), 0)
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
