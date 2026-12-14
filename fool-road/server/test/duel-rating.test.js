import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row } from './helpers/mock-client.js'
import { newRatings } from '../src/services/ai/elo.js'
import {
  INITIAL_RATING,
  K_FACTOR,
  getRating,
  upsertRating,
  findOpponents,
  reportResult
} from '../src/services/duelRating.js'

describe('Elo 评分服务', () => {
  test('无记录玩家返回初始 1500', async () => {
    const c = mockClient()
    c.enqueue(row([]))
    const r = await getRating(c, 7)
    assert.equal(r, 1500)
    assert.equal(INITIAL_RATING, 1500)
    assert.match(c.calls[0].text, /FROM duel_ratings WHERE user_id = \$1/)
  })

  test('已有记录返回库中评分（REAL 四舍五入为整数）', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: 7, rating: '1634.6' }]))
    const r = await getRating(c, 7)
    assert.equal(r, 1635)
  })

  test('upsertRating 写入/更新评分并返回行', async () => {
    const c = mockClient()
    c.enqueue(row([{ userId: 7, rating: 1600 }]))
    const r = await upsertRating(c, { userId: 7, rating: 1600.4 })
    assert.deepEqual(r, { userId: 7, rating: 1600 })
    assert.match(c.calls[0].text, /ON CONFLICT \(user_id\)/)
    assert.deepEqual(c.calls[0].params, [7, 1600])
  })

  test('reportResult：高分胜低分变化小（与 elo.newRatings 手算一致）', async () => {
    const c = mockClient()
    // 读双方当前分（FOR UPDATE）
    c.enqueue(row([{ id: 100, rating: '1600' }]))
    c.enqueue(row([{ id: 200, rating: '1400' }]))
    // 两次写回
    c.enqueue(row([]))
    c.enqueue(row([]))

    const r = await reportResult(c, { winnerId: 100, loserId: 200 })
    const { ratingA, ratingB } = newRatings(1600, 1400, 1, K_FACTOR)

    assert.equal(r.draw, false)
    assert.equal(r.winner.before, 1600)
    assert.equal(r.loser.before, 1400)
    assert.equal(r.winner.after, ratingA)
    assert.equal(r.loser.after, ratingB)
    assert.equal(r.winner.after, 1608)
    assert.equal(r.loser.after, 1392)

    // 结算读分带行锁，写回累加场次/胜场
    assert.match(c.calls[0].text, /FOR UPDATE/)
    assert.match(c.calls[2].text, /INSERT INTO duel_ratings/)
    assert.deepEqual(c.calls[2].params, [100, 1608, 1]) // 胜者 wins+1
    assert.deepEqual(c.calls[3].params, [200, 1392, 0]) // 负者 wins+0
  })

  test('reportResult：低分爆冷变化大', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: 100, rating: '1400' }])) // 低分胜
    c.enqueue(row([{ id: 200, rating: '1600' }])) // 高分负
    c.enqueue(row([]))
    c.enqueue(row([]))

    const r = await reportResult(c, { winnerId: 100, loserId: 200 })
    assert.equal(r.winner.after, 1424)
    assert.equal(r.loser.after, 1576)
  })

  test('reportResult：平局双方按预期胜率各半调整，不计胜场', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: 100, rating: '1600' }]))
    c.enqueue(row([{ id: 200, rating: '1400' }]))
    c.enqueue(row([]))
    c.enqueue(row([]))

    const r = await reportResult(c, { winnerId: 100, loserId: 200, draw: true })
    assert.equal(r.draw, true)
    assert.equal(r.winner.after, 1592)
    assert.equal(r.loser.after, 1408)
    assert.deepEqual(c.calls[2].params, [100, 1592, 0]) // 平局双方均不加胜场
    assert.deepEqual(c.calls[3].params, [200, 1408, 0])
  })

  test('reportResult：胜负双方不能是同一人', async () => {
    const c = mockClient()
    await assert.rejects(
      () => reportResult(c, { winnerId: 7, loserId: 7 }),
      (e) => e.code === 'SELF_MATCH'
    )
    assert.equal(c.calls.length, 0) // 未写任何库
  })

  test('reportResult：缺少合法双方抛 BAD_RESULT', async () => {
    const c = mockClient()
    await assert.rejects(
      () => reportResult(c, { winnerId: 0, loserId: undefined }),
      (e) => e.code === 'BAD_RESULT'
    )
    assert.equal(c.calls.length, 0)
  })

  test('findOpponents：返回分差升序且排除自己', async () => {
    const c = mockClient()
    // 1. 读自己（1500）
    c.enqueue(row([{ id: 1, rating: '1500' }]))
    // 2. 读全表 rating
    c.enqueue(row([
      { id: 1, rating: '1500' }, // 自己，应排除
      { id: 2, rating: '1600' }, // 差 100
      { id: 3, rating: '1490' }, // 差 10
      { id: 4, rating: '1450' }, // 差 50
      { id: 5, rating: '1510' }  // 差 10（同分差按 rating 升序排后）
    ]))

    const opps = await findOpponents(c, { userId: 1, limit: 3 })
    assert.deepEqual(opps.map((o) => o.id), [3, 5, 4])
    assert.ok(!opps.some((o) => o.id === 1))
  })
})
