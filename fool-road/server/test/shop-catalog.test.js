import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row } from './helpers/mock-client.js'
import { listShopItems, listCategories, getDiscounts } from '../src/services/shopCatalog.js'

// 商品目录浏览是只读查询，白盒断言拼出的 SQL 与参数 + 折扣现价计算。

function catalogRow(over = {}) {
  return {
    item_id: '占卜家:8:potion',
    name: '小丑魔药',
    category: 'potion',
    career: '占卜家',
    seq: 8,
    rarity: 'rare',
    price: '500',
    discount_price: null,
    discount_until: null,
    daily_limit: 5,
    sold_today: 1,
    unlock_seq: 9,
    ...over
  }
}

describe('商品目录 listShopItems', () => {
  test('分类/职业/序列/稀有度/搜索筛选拼 SQL 正确且参数化', async () => {
    const c = mockClient()
    c.enqueue(row([catalogRow()]))

    await listShopItems(c, {
      category: 'material',
      career: '通识者',
      seq: 7,
      rarity: 'epic',
      search: '灵界',
      sort: 'price_asc',
      limit: 10
    })

    assert.equal(c.calls.length, 1)
    const { text, params } = c.calls[0]
    assert.ok(text.includes('i.category = $1'))
    assert.ok(text.includes('i.career = $2'))
    assert.ok(text.includes('i.seq = $3'))
    assert.ok(text.includes('i.rarity = $4'))
    assert.ok(text.includes("i.name ILIKE '%' || $5 || '%'"))
    assert.ok(text.includes('ORDER BY s.price ASC'))
    assert.ok(text.includes('LIMIT $6'))
    assert.deepEqual(params, ['material', '通识者', 7, 'epic', '灵界', 10])
    // 搜索值走参数，不拼进 SQL
    assert.ok(!text.includes('灵界'))
  })

  test('排序：price_desc / seq_desc / newest，缺省默认 seq_desc', async () => {
    for (const [sort, frag] of [
      ['price_desc', 'ORDER BY s.price DESC'],
      ['seq_desc', 'ORDER BY i.seq DESC'],
      ['newest', 'ORDER BY s.item_id DESC']
    ]) {
      const c = mockClient()
      c.enqueue(row([catalogRow()]))
      await listShopItems(c, { sort })
      assert.ok(c.calls[0].text.includes(frag), `${sort} 应含 ${frag}`)
    }
    const d = mockClient()
    d.enqueue(row([catalogRow()]))
    await listShopItems(d, {})
    assert.ok(d.calls[0].text.includes('ORDER BY i.seq DESC'))
  })

  test('折扣未过期：currentPrice 用折扣价，isDiscounted true', async () => {
    const c = mockClient()
    const future = new Date(Date.now() + 60_000).toISOString()
    c.enqueue(row([catalogRow({ price: '500', discount_price: '400', discount_until: future })]))

    const list = await listShopItems(c, {})
    assert.equal(list[0].price, 500)
    assert.equal(list[0].currentPrice, 400)
    assert.equal(list[0].isDiscounted, true)
    assert.ok(list[0].discountUntil)
  })

  test('折扣已过期：currentPrice 用原价，isDiscounted false', async () => {
    const c = mockClient()
    const past = new Date(Date.now() - 60_000).toISOString()
    c.enqueue(row([catalogRow({ price: '500', discount_price: '400', discount_until: past })]))

    const list = await listShopItems(c, {})
    assert.equal(list[0].currentPrice, 500)
    assert.equal(list[0].isDiscounted, false)
  })

  test('无折扣字段：currentPrice = 原价', async () => {
    const c = mockClient()
    c.enqueue(row([catalogRow()]))
    const list = await listShopItems(c, {})
    assert.equal(list[0].currentPrice, 500)
    assert.equal(list[0].isDiscounted, false)
  })

  test('限量剩余数计算', async () => {
    const c = mockClient()
    c.enqueue(row([catalogRow({ daily_limit: 5, sold_today: 2 })]))
    const list = await listShopItems(c, {})
    assert.equal(list[0].dailyLimit, 5)
    assert.equal(list[0].remaining, 3)
  })
})

describe('筛选枚举 listCategories', () => {
  test('返回分类/职业/稀有度 DISTINCT 枚举', async () => {
    const c = mockClient()
    c.enqueue(row([{ category: 'material' }, { category: 'potion' }, { category: 'artifact' }]))
    c.enqueue(row([{ career: '占卜家' }, { career: '通识者' }]))
    c.enqueue(row([{ rarity: 'common' }, { rarity: 'rare' }, { rarity: 'epic' }, { rarity: 'legend' }]))

    const r = await listCategories(c)
    assert.deepEqual(r.categories, ['material', 'potion', 'artifact'])
    assert.deepEqual(r.careers, ['占卜家', '通识者'])
    assert.deepEqual(r.rarities, ['common', 'rare', 'epic', 'legend'])
    assert.ok(c.calls[0].text.includes('DISTINCT category'))
    assert.ok(c.calls[1].text.includes('DISTINCT career'))
    assert.ok(c.calls[2].text.includes('DISTINCT rarity'))
  })
})

describe('限时折扣区 getDiscounts', () => {
  test('筛选当前生效折扣并限制条数', async () => {
    const c = mockClient()
    const future = new Date(Date.now() + 60_000).toISOString()
    c.enqueue(row([catalogRow({ price: '500', discount_price: '400', discount_until: future })]))

    const list = await getDiscounts(c, { limit: 20 })
    assert.equal(list.length, 1)
    assert.equal(list[0].currentPrice, 400)
    assert.equal(list[0].isDiscounted, true)
    assert.ok(c.calls[0].text.includes('discount_price IS NOT NULL'))
    assert.ok(c.calls[0].text.includes('discount_until > now()'))
    assert.ok(c.calls[0].text.includes('LIMIT $1'))
    assert.deepEqual(c.calls[0].params, [20])
  })
})
