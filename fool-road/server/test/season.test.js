import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row, calledWith } from './helpers/mock-client.js'
import {
  getCurrentSeason, listSeasons, getLeaderboard,
  createSeason, settleSeason, endSeason,
  seasonRewardCoins, grantSeasonRewards
} from '../src/services/season.js'

// 赛季系统白盒测试：只依赖注入的 mock-client，不连真实 PostgreSQL。
// 覆盖：当前赛季、赛季列表倒序、active 实时榜 / ended 快照榜、创建赛季（自动结算旧赛季）、
// 结算快照 + 标记 ended、幂等、参数校验。

describe('当前赛季 getCurrentSeason', () => {
  test('存在 active 赛季：返回该赛季', async () => {
    const db = mockClient()
    db.enqueue(row([{ id: '1', name: '第一赛季', start_at: null, end_at: null, status: 'active', created_at: null }]))
    const s = await getCurrentSeason(db)
    assert.equal(s.id, 1)
    assert.equal(s.status, 'active')
    assert.match(db.calls[0].text, /WHERE status = 'active'/)
  })

  test('无 active 赛季：返回 null', async () => {
    const db = mockClient()
    db.enqueue({ rows: [], rowCount: 0 })
    assert.equal(await getCurrentSeason(db), null)
  })
})

describe('赛季列表 listSeasons', () => {
  test('按 start_at 倒序返回全部赛季', async () => {
    const db = mockClient()
    db.enqueue(row([
      { id: '2', name: 'S2', start_at: null, end_at: null, status: 'ended', created_at: null },
      { id: '1', name: 'S1', start_at: null, end_at: null, status: 'active', created_at: null }
    ]))
    const list = await listSeasons(db)
    assert.equal(list.length, 2)
    assert.equal(list[0].id, 2)
    assert.match(db.calls[0].text, /ORDER BY start_at DESC/)
  })
})

describe('创建赛季 createSeason', () => {
  test('名称空白：抛 SEASON_NAME_REQUIRED 且不触库', async () => {
    const c = mockClient()
    await assert.rejects(() => createSeason(c, { name: '   ' }), (e) => e.code === 'SEASON_NAME_REQUIRED')
    assert.equal(c.calls.length, 0)
  })

  test('已有 active 赛季：先结束并结算旧赛季，再建新赛季', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: '1' }]))                       // 1. 查 active 赛季
    c.enqueue(row([{ id: '1', status: 'active' }]))     // 2. settleSeason 查旧赛季
    c.enqueue({ rows: [], rowCount: 0 })                // 3. 清空旧快照
    c.enqueue({ rows: [], rowCount: 3 })                // 4. 快照前 100
    c.enqueue({ rows: [], rowCount: 1 })                // 5. 标记旧赛季 ended
    c.enqueue(row([{ id: '99' }]))                      // 6. 发奖：建 txns 事务号
    c.enqueue({ rows: [], rowCount: 0 })                // 7. 发奖：读快照（空，无奖励）
    c.enqueue({ rows: [], rowCount: 0 })                // 8. 查重名（无重名）
    c.enqueue(row([{ id: '2' }]))                       // 9. 插入新赛季

    const r = await createSeason(c, { name: '第二赛季' })
    assert.deepEqual(r, { seasonId: 2, name: '第二赛季' })
    assert.match(c.calls[0].text, /WHERE status = 'active'/)
    assert.match(c.calls[3].text, /INSERT INTO season_rankings/)
    assert.match(c.calls[3].text, /ROW_NUMBER/)
    assert.match(c.calls[4].text, /SET status = 'ended'/)
    assert.match(c.calls[7].text, /WHERE name =/)
    assert.match(c.calls[8].text, /INSERT INTO seasons/)
  })

  test('无 active 赛季：直接建新赛季', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })                // 1. 无 active 赛季
    c.enqueue({ rows: [], rowCount: 0 })                // 2. 查重名（无重名）
    c.enqueue(row([{ id: '7' }]))                       // 3. 插入新赛季

    const r = await createSeason(c, { name: '第一赛季' })
    assert.deepEqual(r, { seasonId: 7, name: '第一赛季' })
    assert.equal(c.calls.length, 3)
    assert.match(c.calls[2].text, /INSERT INTO seasons/)
  })
})

describe('结算赛季 settleSeason', () => {
  test('快照排行榜并标记 ended', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: '5', status: 'active' }]))     // 1. 查赛季
    c.enqueue({ rows: [], rowCount: 0 })                // 2. 清空旧快照
    c.enqueue({ rows: [], rowCount: 2 })                // 3. 快照前 100
    c.enqueue({ rows: [], rowCount: 1 })                // 4. 标记 ended
    c.enqueue(row([{ id: '99' }]))                      // 5. 发奖：建 txns 事务号
    c.enqueue({ rows: [], rowCount: 0 })                // 6. 发奖：读快照（空，无奖励）

    const r = await settleSeason(c, { seasonId: 5 })
    assert.deepEqual(r, { seasonId: 5, settled: true, count: 2 })
    assert.match(c.calls[1].text, /DELETE FROM season_rankings/)
    assert.match(c.calls[2].text, /INSERT INTO season_rankings/)
    assert.match(c.calls[2].text, /LIMIT 100/)
    assert.match(c.calls[3].text, /SET status = 'ended'/)
  })

  test('已 ended 的赛季：幂等跳过', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: '5', status: 'ended' }]))
    const r = await settleSeason(c, { seasonId: 5 })
    assert.deepEqual(r, { seasonId: 5, settled: false, skipped: true })
    assert.equal(c.calls.length, 1)
  })

  test('赛季不存在：抛 SEASON_NOT_FOUND', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })
    await assert.rejects(() => settleSeason(c, { seasonId: 999 }), (e) => e.code === 'SEASON_NOT_FOUND')
  })

  test('endSeason 等价 settleSeason', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: '5', status: 'active' }]))
    c.enqueue({ rows: [], rowCount: 0 })
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue({ rows: [], rowCount: 1 })
    c.enqueue(row([{ id: '99' }]))
    c.enqueue({ rows: [], rowCount: 0 })
    const r = await endSeason(c, { seasonId: 5 })
    assert.deepEqual(r, { seasonId: 5, settled: true, count: 1 })
  })
})

describe('赛季排行榜 getLeaderboard', () => {
  test('active 赛季：实时读 users，沿用 SORT', async () => {
    const db = mockClient()
    db.enqueue(row([{ id: '1', name: 'S1', start_at: null, end_at: null, status: 'active', created_at: null }]))
    db.enqueue(row([
      { id: '7', nickname: 'A', tarotIdentity: 'x', profession: 'p', sequence: '9', firstScore: '100', score: '50', createdAt: null },
      { id: '8', nickname: 'B', tarotIdentity: 'y', profession: 'p', sequence: '9', firstScore: '90', score: '40', createdAt: null }
    ]))

    const { season, list } = await getLeaderboard(db, { seasonId: 1, type: 'overall', career: '' })
    assert.equal(season.status, 'active')
    assert.equal(list.length, 2)
    assert.equal(list[0].firstScore, 100)
    assert.equal(list[0].score, 50)
    assert.match(db.calls[1].text, /banned = FALSE/)
    assert.match(db.calls[1].text, /ORDER BY first_score DESC, score DESC, sequence ASC/)
  })

  test('active 赛季 + career 过滤', async () => {
    const db = mockClient()
    db.enqueue(row([{ id: '1', name: 'S1', start_at: null, end_at: null, status: 'active', created_at: null }]))
    db.enqueue({ rows: [], rowCount: 0 })

    await getLeaderboard(db, { seasonId: 1, type: 'career', career: '占卜家' })
    assert.match(db.calls[1].text, /AND profession = \$1/)
    assert.deepEqual(db.calls[1].params, ['占卜家'])
  })

  test('ended 赛季：读快照，按 rank 排序', async () => {
    const db = mockClient()
    db.enqueue(row([{ id: '2', name: 'S2', start_at: null, end_at: null, status: 'ended', created_at: null }]))
    db.enqueue(row([
      { id: '7', nickname: 'A', profession: 'p', sequence: '9', rank: '1', score: '100', first_score: '90' }
    ]))

    const { season, list } = await getLeaderboard(db, { seasonId: 2 })
    assert.equal(season.status, 'ended')
    assert.equal(list[0].rank, 1)
    assert.equal(list[0].firstScore, 90)
    assert.match(db.calls[1].text, /FROM season_rankings/)
    assert.match(db.calls[1].text, /ORDER BY rank/)
  })

  test('赛季不存在：抛 SEASON_NOT_FOUND', async () => {
    const db = mockClient()
    db.enqueue({ rows: [], rowCount: 0 })
    await assert.rejects(() => getLeaderboard(db, { seasonId: 999 }), (e) => e.code === 'SEASON_NOT_FOUND')
  })
})

describe('赛季边界：空榜与名称', () => {
  test('createSeason 名称去除首尾空白后写入', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 }) // 无 active 赛季
    c.enqueue({ rows: [], rowCount: 0 }) // 查重名（无重名）
    c.enqueue(row([{ id: '7' }]))
    const r = await createSeason(c, { name: '  第三赛季  ' })
    assert.deepEqual(r, { seasonId: 7, name: '第三赛季' })
    assert.deepEqual(c.calls[2].params, ['第三赛季'])
  })

  test('settleSeason 空排行榜：count=0 仍标记 ended', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: '5', status: 'active' }]))
    c.enqueue({ rows: [], rowCount: 0 }) // 清空旧快照
    c.enqueue({ rows: [], rowCount: 0 }) // 无用户，快照 0 行
    c.enqueue({ rows: [], rowCount: 1 }) // 标记 ended
    c.enqueue(row([{ id: '99' }]))       // 发奖：建 txns 事务号
    c.enqueue({ rows: [], rowCount: 0 }) // 发奖：读快照（空）
    const r = await settleSeason(c, { seasonId: 5 })
    assert.deepEqual(r, { seasonId: 5, settled: true, count: 0 })
  })

  test('getLeaderboard active 空榜单：返回空 list', async () => {
    const db = mockClient()
    db.enqueue(row([{ id: '1', name: 'S1', start_at: null, end_at: null, status: 'active', created_at: null }]))
    db.enqueue(row([]))
    const { list } = await getLeaderboard(db, { seasonId: 1 })
    assert.deepEqual(list, [])
  })

  test('getLeaderboard ended 空快照：返回空 list', async () => {
    const db = mockClient()
    db.enqueue(row([{ id: '2', name: 'S2', start_at: null, end_at: null, status: 'ended', created_at: null }]))
    db.enqueue(row([]))
    const { list } = await getLeaderboard(db, { seasonId: 2 })
    assert.deepEqual(list, [])
  })

  test('getLeaderboard ended：空 profession/sequence 兜底为 — / null', async () => {
    const db = mockClient()
    db.enqueue(row([{ id: '2', name: 'S2', start_at: null, end_at: null, status: 'ended', created_at: null }]))
    db.enqueue(row([{ id: '7', nickname: 'A', profession: null, sequence: null, rank: '1', score: '100', first_score: '90' }]))
    const { list } = await getLeaderboard(db, { seasonId: 2 })
    assert.equal(list[0].profession, '—')
    assert.equal(list[0].sequence, null)
  })
})

describe('赛季奖励规则 seasonRewardCoins', () => {
  test('各档位金币正确', () => {
    assert.equal(seasonRewardCoins(1), 5000)
    assert.equal(seasonRewardCoins(2), 3000)
    assert.equal(seasonRewardCoins(3), 3000)
    assert.equal(seasonRewardCoins(4), 1000)
    assert.equal(seasonRewardCoins(10), 1000)
    assert.equal(seasonRewardCoins(11), 200)
    assert.equal(seasonRewardCoins(100), 200)
    assert.equal(seasonRewardCoins(101), 0)
  })
})

describe('发放赛季奖励 grantSeasonRewards', () => {
  test('读快照、逐用户入账、写 season_rewards、已存在用户跳过、返回 granted/totalCoins', async () => {
    const c = mockClient()
    // 快照：rank 1 → 5000；rank 3 → 3000；rank 101 → 0（不发）
    c.enqueue(row([
      { user_id: '7', rank: '1' },
      { user_id: '8', rank: '3' },
      { user_id: '9', rank: '101' }
    ]))
    // user 7：抢占 season_rewards 成功 → creditLocked 入账（lockUser + UPDATE + 两条流水）
    c.enqueue(row([{ id: '1' }]))                                                           // INSERT season_rewards
    c.enqueue(row([{ coins: '0', coins_frozen: '0', coins_bank: '0', sequence: '9' }]))    // lockUser
    c.enqueue({ rows: [], rowCount: 1 })                                                   // UPDATE users +金币
    c.enqueue({ rows: [], rowCount: 1 })                                                   // coin_ledger user
    c.enqueue({ rows: [], rowCount: 1 })                                                   // coin_ledger system
    // user 8：season_rewards 已存在 → ON CONFLICT DO NOTHING，跳过入账
    c.enqueue({ rows: [], rowCount: 0 })

    const r = await grantSeasonRewards(c, { seasonId: 5, txnId: 99 })
    assert.deepEqual(r, { granted: 1, totalCoins: 5000 })

    assert.match(c.calls[0].text, /FROM season_rankings/)
    assert.match(c.calls[0].text, /ORDER BY rank/)
    assert.match(c.calls[1].text, /INSERT INTO season_rewards/)
    assert.match(c.calls[1].text, /ON CONFLICT \(season_id, user_id\) DO NOTHING/)
    assert.ok(calledWith(c.calls, 'UPDATE users SET coins = coins +'))
    assert.ok(calledWith(c.calls, 'INSERT INTO coin_ledger'))
    // 仅 user 7 入账：user 8 已存在被跳过，user 9 rank>100 不发
    assert.equal(c.calls.filter((x) => x.text.includes('UPDATE users SET coins = coins +')).length, 1)
  })
})

describe('结算赛季自动发奖励', () => {
  test('settleSeason 标记 ended 后建 txns、读快照并写 season_rewards/入账', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: '5', status: 'active' }]))     // 1. 查赛季
    c.enqueue({ rows: [], rowCount: 0 })                // 2. 清空旧快照
    c.enqueue({ rows: [], rowCount: 2 })                // 3. 快照前 100
    c.enqueue({ rows: [], rowCount: 1 })                // 4. 标记 ended
    c.enqueue(row([{ id: '99' }]))                      // 5. 发奖：建 txns 事务号
    c.enqueue(row([{ user_id: '7', rank: '1' }]))       // 6. 发奖：读快照
    c.enqueue(row([{ id: '1' }]))                       // 7. INSERT season_rewards 抢占成功
    c.enqueue(row([{ coins: '0', coins_frozen: '0', coins_bank: '0', sequence: '9' }])) // 8. lockUser
    c.enqueue({ rows: [], rowCount: 1 })                // 9. UPDATE users +金币
    c.enqueue({ rows: [], rowCount: 1 })                // 10. coin_ledger user
    c.enqueue({ rows: [], rowCount: 1 })                // 11. coin_ledger system

    const r = await settleSeason(c, { seasonId: 5 })
    assert.deepEqual(r, { seasonId: 5, settled: true, count: 2 })
    assert.ok(calledWith(c.calls, 'INSERT INTO txns'))
    assert.ok(calledWith(c.calls, 'INSERT INTO season_rewards'))
    assert.ok(calledWith(c.calls, 'UPDATE users SET coins = coins +'))
  })
})
