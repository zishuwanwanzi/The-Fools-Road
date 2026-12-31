import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row } from './helpers/mock-client.js'
import {
  chapterRewardAmount, grantChapterReward, consumeRequirements,
  ASCENSION_VIP, hasAscensionVip, purchaseAscensionVip, consumeWithVip
} from '../src/services/ascension.js'

describe('章节通关金币奖励 · 纯函数', () => {
  test('八章奖励金额与古灵阁文档数值一致', () => {
    const expected = {
      chapter1: 200, chapter2: 300, chapter3: 400, chapter4: 600,
      chapter5: 800, chapter6: 1100, chapter7: 1500, chapter8: 2000
    }
    for (const [id, amt] of Object.entries(expected)) {
      assert.equal(chapterRewardAmount(id), amt)
    }
  })

  test('未知章节返回 null', () => {
    assert.equal(chapterRewardAmount('chapter9'), null)
    assert.equal(chapterRewardAmount('prologue'), null)
    assert.equal(chapterRewardAmount(undefined), null)
  })
})

describe('章节奖励发放 grantChapterReward', () => {
  test('首次发放：锁用户 → 插入记录 → 入账，返回余额', async () => {
    const c = mockClient()
    c.enqueue(row([{ coins: 0, coins_frozen: 0, coins_bank: 0, sequence: 9 }])) // lockUser
    c.enqueue(row([{ chapter_id: 'chapter1' }])) // INSERT chapter_rewards 首次
    c.enqueue(row([{ coins: 0, coins_frozen: 0, coins_bank: 0, sequence: 9 }])) // creditLocked.lockUser（余额 0，入账后为 200）
    c.enqueue({ rows: [], rowCount: 1 }) // creditLocked UPDATE coins
    c.enqueue({ rows: [], rowCount: 1 }) // creditLocked ledger user
    c.enqueue({ rows: [], rowCount: 1 }) // creditLocked ledger system

    const r = await grantChapterReward(c, { userId: 7, chapterId: 'chapter1', txnId: 'tx1' })
    assert.equal(r.alreadyGranted, false)
    assert.equal(r.amount, 200)
    assert.equal(r.balance, 200)

    // 插入章奖励记录时使用正确的 userId / chapterId / amount
    const ins = c.calls.find((q) => q.text.includes('INSERT INTO chapter_rewards'))
    assert.deepEqual(ins.params, [7, 'chapter1', 200])
  })

  test('已发放过：ON CONFLICT 不命中，返回 alreadyGranted 且不重复入账', async () => {
    const c = mockClient()
    c.enqueue(row([{ coins: 0, coins_frozen: 0, coins_bank: 0, sequence: 9 }])) // lockUser
    c.enqueue({ rows: [], rowCount: 0 }) // INSERT chapter_rewards 冲突，返回 0 行

    const r = await grantChapterReward(c, { userId: 7, chapterId: 'chapter1', txnId: 'tx2' })
    assert.equal(r.alreadyGranted, true)
    assert.equal(r.amount, 0)
    // 只到 lockUser + INSERT 就返回，不再触发 creditLocked
    assert.equal(c.calls.length, 2)
  })

  test('未知章节：抛 BAD_CHAPTER，不做任何写入', async () => {
    const c = mockClient()
    await assert.rejects(
      () => grantChapterReward(c, { userId: 7, chapterId: 'chapter9', txnId: 'tx3' }),
      (e) => e.code === 'BAD_CHAPTER'
    )
    assert.equal(c.calls.length, 0)
  })
})

describe('晋升材料消耗 consumeRequirements', () => {
  test('配方不存在：抛 NO_REQUIREMENT', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })
    await assert.rejects(
      () => consumeRequirements(c, { userId: 7, career: '占卜家', seq: 9, txnId: 'tx' }),
      (e) => e.code === 'NO_REQUIREMENT'
    )
  })

  test('配方只取商店在售物品，按 item_id 升序逐一扣除', async () => {
    const c = mockClient()
    c.enqueue(row([{ item_id: '占卜家:8:aux:0' }, { item_id: '占卜家:8:potion' }]))
    // 第 1 件：库存 1 → 消耗后删除
    c.enqueue(row([{ quantity: '1' }]))
    c.enqueue({ rows: [], rowCount: 1 }) // DELETE inventory
    c.enqueue({ rows: [], rowCount: 1 }) // item_ledger user
    c.enqueue({ rows: [], rowCount: 1 }) // item_ledger system
    // 第 2 件：库存 2 → 消耗后剩 1
    c.enqueue(row([{ quantity: '2' }]))
    c.enqueue({ rows: [], rowCount: 1 }) // UPDATE inventory
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 1 })

    const consumed = await consumeRequirements(c, { userId: 7, career: '占卜家', seq: 8, txnId: 'tx' })
    assert.deepEqual(consumed, ['占卜家:8:aux:0', '占卜家:8:potion'])
    assert.match(c.calls[0].text, /shop_items WHERE active = TRUE/)
    assert.deepEqual(c.calls[0].params, ['占卜家:8:%'])
    assert.deepEqual(c.calls[1].params, [7, '占卜家:8:aux:0'])
    const updates = c.calls.filter((q) => q.text.startsWith('UPDATE inventory'))
    assert.equal(updates.length, 1)
    assert.deepEqual(updates[0].params, [7, '占卜家:8:potion', 1])
  })

  test('任一材料库存不足：抛 ITEM_NOT_AVAILABLE 并中止', async () => {
    const c = mockClient()
    c.enqueue(row([{ item_id: '占卜家:8:potion' }]))
    c.enqueue({ rows: [], rowCount: 0 })
    await assert.rejects(
      () => consumeRequirements(c, { userId: 7, career: '占卜家', seq: 8, txnId: 'tx' }),
      (e) => e.code === 'ITEM_NOT_AVAILABLE'
    )
    assert.equal(c.calls.length, 2)
  })
})

describe('晋升仪式VIP服务', () => {
  test('VIP 价格与名称固定', () => {
    assert.equal(ASCENSION_VIP.key, 'ascension_vip')
    assert.equal(ASCENSION_VIP.name, '晋升仪式VIP服务')
    assert.equal(ASCENSION_VIP.price, 888)
  })

  test('hasAscensionVip 依据 user_services 是否存在记录判定', async () => {
    const c1 = mockClient()
    c1.enqueue(row([{ exists: 1 }]))
    assert.equal(await hasAscensionVip(c1, 7), true)

    const c2 = mockClient()
    c2.enqueue({ rows: [], rowCount: 0 })
    assert.equal(await hasAscensionVip(c2, 7), false)
    assert.match(c2.calls[0].text, /user_services/)
    assert.deepEqual(c2.calls[0].params, [7, 'ascension_vip'])
  })

  test('首次开通：写入服务记录并扣款 888，返回余额', async () => {
    const c = mockClient()
    c.enqueue(row([{ coins: 2000, coins_frozen: 0, coins_bank: 0, sequence: 9 }])) // lockUser
    c.enqueue(row([{ service_key: 'ascension_vip' }])) // INSERT user_services 首次
    c.enqueue(row([{ coins: 2000, coins_frozen: 0, coins_bank: 0, sequence: 9 }])) // debitLocked.lockUser
    c.enqueue({ rows: [], rowCount: 1 }) // UPDATE users coins
    c.enqueue({ rows: [], rowCount: 1 }) // coin_ledger user
    c.enqueue({ rows: [], rowCount: 1 }) // coin_ledger system

    const r = await purchaseAscensionVip(c, { userId: 7, txnId: 'tx1' })
    assert.equal(r.alreadyOwned, false)
    assert.equal(r.price, 888)
    assert.equal(r.balance, 1112)

    const ins = c.calls.find((q) => q.text.includes('INSERT INTO user_services'))
    assert.deepEqual(ins.params, [7, 'ascension_vip', 888])
    const upd = c.calls.find((q) => q.text.includes('UPDATE users SET coins'))
    assert.deepEqual(upd.params, [7, 888])
  })

  test('已开通：主键冲突不重复扣款，返回 alreadyOwned', async () => {
    const c = mockClient()
    c.enqueue(row([{ coins: 2000, coins_frozen: 0, coins_bank: 0, sequence: 9 }])) // lockUser
    c.enqueue({ rows: [], rowCount: 0 }) // INSERT user_services 冲突

    const r = await purchaseAscensionVip(c, { userId: 7, txnId: 'tx2' })
    assert.equal(r.alreadyOwned, true)
    assert.equal(r.price, 0)
    assert.equal(c.calls.length, 2)
  })

  test('金币不足：抛 INSUFFICIENT_COINS，不更新余额', async () => {
    const c = mockClient()
    c.enqueue(row([{ coins: 100, coins_frozen: 0, coins_bank: 0, sequence: 9 }])) // lockUser
    c.enqueue(row([{ service_key: 'ascension_vip' }])) // INSERT user_services
    c.enqueue(row([{ coins: 100, coins_frozen: 0, coins_bank: 0, sequence: 9 }])) // debitLocked.lockUser

    await assert.rejects(
      () => purchaseAscensionVip(c, { userId: 7, txnId: 'tx3' }),
      (e) => e.code === 'INSUFFICIENT_COINS'
    )
    assert.ok(!c.calls.some((q) => q.text.includes('UPDATE users SET coins')))
  })

  test('一键晋升未开通VIP：抛 VIP_REQUIRED，不触碰库存', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 }) // hasAscensionVip 无记录
    await assert.rejects(
      () => consumeWithVip(c, { userId: 7, career: '占卜家', seq: 8, txnId: 'tx' }),
      (e) => e.code === 'VIP_REQUIRED'
    )
    assert.equal(c.calls.length, 1)
  })

  test('一键晋升已开通VIP：校验权益后按配方扣除材料', async () => {
    const c = mockClient()
    c.enqueue(row([{ exists: 1 }])) // hasAscensionVip
    c.enqueue(row([{ item_id: '占卜家:8:potion' }])) // 配方查询
    c.enqueue(row([{ quantity: '1' }])) // consumeItem SELECT FOR UPDATE
    c.enqueue({ rows: [], rowCount: 1 }) // DELETE inventory
    c.enqueue({ rows: [], rowCount: 1 }) // item_ledger user
    c.enqueue({ rows: [], rowCount: 1 }) // item_ledger system

    const consumed = await consumeWithVip(c, { userId: 7, career: '占卜家', seq: 8, txnId: 'tx' })
    assert.deepEqual(consumed, ['占卜家:8:potion'])
    assert.match(c.calls[0].text, /user_services/)
  })
})
