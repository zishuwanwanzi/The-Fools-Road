import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row } from './helpers/mock-client.js'
import { recommendItems, rankFallback } from '../src/services/itemRecommend.js'

function shopRow(over = {}) {
  return {
    item_id: '占卜家:8:potion',
    name: '小丑魔药',
    category: 'potion',
    career: '占卜家',
    seq: 8,
    rarity: 'rare',
    price: 500,
    ...over
  }
}

describe('rankFallback 职业降级排序', () => {
  test('优先本职业下一晋升序列的魔药/材料，排除已拥有', () => {
    const items = [
      { itemId: '占卜家:8:potion', name: '小丑魔药', category: 'potion', career: '占卜家', seq: 8, price: 500 },
      { itemId: '占卜家:7:potion', name: '魔术师魔药', category: 'potion', career: '占卜家', seq: 7, price: 500 },
      { itemId: '通识者:8:potion', name: '考古学家魔药', category: 'potion', career: '通识者', seq: 8, price: 500 },
      { itemId: '占卜家:8:main:0', name: '成年霍纳奇斯灰山羊独角结晶1枚', category: 'material', career: '占卜家', seq: 8, price: 80 }
    ]
    const res = rankFallback(items, { profession: '占卜家', seq: 9, ownedIds: new Set(['占卜家:8:potion']), limit: 3 })
    assert.deepEqual(res.map((x) => x.itemId)[0], '占卜家:8:main:0')
    assert.ok(!res.some((x) => x.itemId === '占卜家:8:potion'))
  })

  test('空列表返回空数组', () => {
    assert.deepEqual(rankFallback([], { profession: '占卜家', seq: 9 }), [])
  })
})

describe('recommendItems 矩阵分解推荐', () => {
  test('组装购买矩阵并映射模型推荐结果', async () => {
    const c = mockClient()
    c.enqueue(row([
      shopRow({ item_id: '占卜家:8:potion', name: '小丑魔药', seq: 8 }),
      shopRow({ item_id: '占卜家:8:main:0', name: '主材料甲', category: 'material', seq: 8, price: 80 }),
      shopRow({ item_id: '通识者:8:potion', name: '考古学家魔药', career: '通识者', seq: 8 })
    ])) // shop
    c.enqueue(row([{ item_id: '占卜家:8:potion' }])) // owned
    c.enqueue(row([{ user_id: 7, item_id: '占卜家:8:potion', qty: 1 }])) // orders

    let captured = null
    const mf = async (args) => {
      captured = args
      return [{ index: 1, score: 4.9 }, { index: 2, score: 4.1 }]
    }
    const list = await recommendItems(c, { userId: 7, profession: '占卜家', seq: 9, limit: 2, mf })
    assert.equal(captured.targetUser, 0)
    assert.equal(captured.numUsers, 1)
    assert.equal(captured.numItems, 3)
    assert.deepEqual(captured.exclude, [0]) // 已拥有魔药被排除
    assert.deepEqual(captured.ratings, [[0, 0, 1]])
    assert.deepEqual(list.map((x) => x.itemId), ['占卜家:8:main:0', '通识者:8:potion'])
    assert.equal(list[0].source, 'ml')
    assert.ok(!list.some((x) => x.itemId === '占卜家:8:potion'))
  })

  test('模型服务失败时降级内容规则，并过滤模型返回的已拥有项', async () => {
    const c = mockClient()
    c.enqueue(row([
      shopRow({ item_id: '占卜家:8:potion', name: '小丑魔药', seq: 8 }),
      shopRow({ item_id: '占卜家:8:main:0', name: '主材料甲', category: 'material', seq: 8, price: 80 })
    ]))
    c.enqueue(row([{ item_id: '占卜家:8:potion' }]))
    c.enqueue(row([]))
    const failMf = async () => { throw Object.assign(new Error('ml down'), { code: 'ML_SERVICE_UNAVAILABLE' }) }
    const list = await recommendItems(c, { userId: 7, profession: '占卜家', seq: 9, limit: 2, mf: failMf })
    assert.equal(list.length, 1)
    assert.equal(list[0].itemId, '占卜家:8:main:0')
    assert.equal(list[0].source, 'fallback')
  })

  test('没有在售商品时直接返回空数组', async () => {
    const c = mockClient()
    c.enqueue(row([]))
    const list = await recommendItems(c, { userId: 7, profession: '占卜家', seq: 9, mf: async () => [] })
    assert.deepEqual(list, [])
  })
})
