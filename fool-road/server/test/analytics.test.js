import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row } from './helpers/mock-client.js'
import * as analytics from '../src/services/analytics.js'

// 运营分析看板：白盒驱动，断言每条 SQL 的聚合口径（date_trunc / DISTINCT / GROUP BY）与参数化 days，
// 以及结果映射（金额与计数转 Number、留存与漏斗的转化率、空数据不崩）。

describe('dailyActiveUsers（DAU）', () => {
  test('用 last_login_at 按日聚合 + COUNT(DISTINCT id) + generate_series 补零，days 参数化', async () => {
    const c = mockClient()
    c.enqueue(row([
      { day: '2026-12-10', active_users: '2' },
      { day: '2026-12-11', active_users: '5' }
    ]))
    const r = await analytics.dailyActiveUsers(c, { days: 7 })

    const sql = c.calls[0].text
    assert.match(sql, /date_trunc\('day', last_login_at\)/)
    assert.match(sql, /COUNT\(DISTINCT id\)/)
    assert.match(sql, /FROM users/)
    assert.match(sql, /generate_series\(0, \$1::int - 1\)/)
    assert.deepEqual(c.calls[0].params, [7])

    assert.deepEqual(r, [
      { day: '2026-12-10', activeUsers: 2 },
      { day: '2026-12-11', activeUsers: 5 }
    ])
  })

  test('空数据返回空数组不崩', async () => {
    const c = mockClient()
    c.enqueue(row([]))
    const r = await analytics.dailyActiveUsers(c, { days: 3 })
    assert.deepEqual(r, [])
  })
})

describe('registrationTrend（注册趋势）', () => {
  test('用 created_at 按日分组，COUNT(*)，days 参数化', async () => {
    const c = mockClient()
    c.enqueue(row([{ day: '2026-12-12', registrations: '8' }]))
    const r = await analytics.registrationTrend(c, { days: 10 })

    const sql = c.calls[0].text
    assert.match(sql, /date_trunc\('day', created_at\)/)
    assert.match(sql, /COUNT\(\*\)/)
    assert.match(sql, /FROM users/)
    assert.deepEqual(c.calls[0].params, [10])
    assert.deepEqual(r, [{ day: '2026-12-12', registrations: 8 }])
  })

  test('空数据返回空数组', async () => {
    const c = mockClient()
    c.enqueue(row([]))
    assert.deepEqual(await analytics.registrationTrend(c, { days: 5 }), [])
  })
})

describe('retention（留存）', () => {
  test('按注册日 cohort 分组，D1/D3/D7 用 mastery_events + market_trades 判断活跃，算留存率', async () => {
    const c = mockClient()
    c.enqueue(row([{ reg_day: '2026-12-05', cohort_size: '10', d1: '4', d3: '2', d7: '1' }]))
    const r = await analytics.retention(c, { days: 7 })

    const sql = c.calls[0].text
    assert.match(sql, /FROM mastery_events/)
    assert.match(sql, /FROM market_trades/)
    assert.match(sql, /UNION/)
    assert.match(sql, /d\.reg_day \+ 1/)
    assert.match(sql, /d\.reg_day \+ 3/)
    assert.match(sql, /d\.reg_day \+ 7/)
    assert.match(sql, /COUNT\(DISTINCT u\.id\)/)
    assert.deepEqual(c.calls[0].params, [7])

    assert.equal(r.length, 1)
    assert.equal(r[0].regDay, '2026-12-05')
    assert.equal(r[0].cohortSize, 10)
    assert.equal(r[0].d1Rate, 0.4)
    assert.equal(r[0].d3Rate, 0.2)
    assert.equal(r[0].d7Rate, 0.1)
  })

  test('cohort 为空时留存率为 0 不除零', async () => {
    const c = mockClient()
    c.enqueue(row([{ reg_day: '2026-12-05', cohort_size: '0', d1: '0', d3: '0', d7: '0' }]))
    const r = await analytics.retention(c, { days: 7 })
    assert.equal(r[0].d1Rate, 0)
    assert.equal(r[0].d3Rate, 0)
    assert.equal(r[0].d7Rate, 0)
  })
})

describe('funnel（漏斗）', () => {
  test('四阶段人数与转化率（以注册总数为分母）', async () => {
    const c = mockClient()
    c.enqueue(row([{ total_users: '100', with_profession: '80', chapter1_cleared: '50', promoted: '20' }]))
    const r = await analytics.funnel(c)

    const sql = c.calls[0].text
    assert.match(sql, /FROM users/)
    assert.match(sql, /profession IS NOT NULL/)
    assert.match(sql, /chapter_rewards/)
    assert.match(sql, /chapter1/)
    assert.match(sql, /sequence < 9/)

    assert.deepEqual(r, [
      { key: 'registered', label: '注册用户', count: 100, rate: 1 },
      { key: 'profession', label: '已选职业', count: 80, rate: 0.8 },
      { key: 'chapter1', label: '通关第一章', count: 50, rate: 0.5 },
      { key: 'promoted', label: '已晋升', count: 20, rate: 0.2 }
    ])
  })

  test('零用户时各阶段人数为 0、转化率 0，不除零', async () => {
    const c = mockClient()
    c.enqueue(row([{ total_users: '0', with_profession: '0', chapter1_cleared: '0', promoted: '0' }]))
    const r = await analytics.funnel(c)
    assert.deepEqual(r.map((s) => s.count), [0, 0, 0, 0])
    assert.deepEqual(r.map((s) => s.rate), [0, 0, 0, 0])
  })
})

describe('tradeTrend（交易趋势）', () => {
  test('market_trades 按日聚合 SUM(price)/COUNT(*)，金额转 Number', async () => {
    const c = mockClient()
    c.enqueue(row([{ day: '2026-12-12', amount: '123000', volume: '9' }]))
    const r = await analytics.tradeTrend(c, { days: 7 })

    const sql = c.calls[0].text
    assert.match(sql, /FROM market_trades/)
    assert.match(sql, /SUM\(price\)/)
    assert.match(sql, /COUNT\(\*\)/)
    assert.match(sql, /date_trunc\('day', created_at\)/)
    assert.deepEqual(c.calls[0].params, [7])

    assert.deepEqual(r, [{ day: '2026-12-12', amount: 123000, volume: 9 }])
  })

  test('空数据返回空数组', async () => {
    const c = mockClient()
    c.enqueue(row([]))
    assert.deepEqual(await analytics.tradeTrend(c, { days: 3 }), [])
  })
})

describe('questionTrend（答题趋势）', () => {
  test('mastery_events 按日 count，days 参数化', async () => {
    const c = mockClient()
    c.enqueue(row([{ day: '2026-12-12', answers: '42' }]))
    const r = await analytics.questionTrend(c, { days: 14 })

    const sql = c.calls[0].text
    assert.match(sql, /FROM mastery_events/)
    assert.match(sql, /COUNT\(\*\)/)
    assert.match(sql, /date_trunc\('day', created_at\)/)
    assert.deepEqual(c.calls[0].params, [14])
    assert.deepEqual(r, [{ day: '2026-12-12', answers: 42 }])
  })
})

describe('overview（总览）', () => {
  test('聚合总用户/今日新增/今日活跃/总成交额/总答题数/当前赛季，金额与计数转 Number', async () => {
    const c = mockClient()
    c.enqueue(row([{ c: '100' }]))                       // 总用户
    c.enqueue(row([{ c: '3' }]))                         // 今日新增
    c.enqueue(row([{ c: '12' }]))                        // 今日活跃
    c.enqueue(row([{ amount: '999000' }]))               // 总成交额
    c.enqueue(row([{ c: '456' }]))                       // 总答题数
    c.enqueue(row([{ id: '1', name: '第一赛季', startAt: '2026-01-01', endAt: null, status: 'active' }])) // 当前赛季

    const r = await analytics.overview(c)

    assert.equal(c.calls.length, 6)
    assert.match(c.calls[0].text, /COUNT\(\*\).*FROM users/)
    assert.match(c.calls[1].text, /created_at >= CURRENT_DATE/)
    assert.match(c.calls[2].text, /COUNT\(DISTINCT id\).*last_login_at >= CURRENT_DATE/)
    assert.match(c.calls[3].text, /SUM\(price\).*FROM market_trades/)
    assert.match(c.calls[4].text, /COUNT\(\*\).*FROM mastery_events/)
    assert.match(c.calls[5].text, /FROM seasons/)
    assert.match(c.calls[5].text, /status = 'active'/)

    assert.deepEqual(r, {
      totalUsers: 100,
      todayNew: 3,
      todayActive: 12,
      totalTradeAmount: 999000,
      totalAnswers: 456,
      currentSeason: { id: 1, name: '第一赛季', status: 'active', startAt: '2026-01-01', endAt: null }
    })
  })

  test('空数据返回 0 与 currentSeason=null，不崩', async () => {
    const c = mockClient()
    for (let i = 0; i < 6; i++) c.enqueue(row([]))
    const r = await analytics.overview(c)
    assert.equal(r.totalUsers, 0)
    assert.equal(r.todayNew, 0)
    assert.equal(r.todayActive, 0)
    assert.equal(r.totalTradeAmount, 0)
    assert.equal(r.totalAnswers, 0)
    assert.equal(r.currentSeason, null)
  })
})
