import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row } from './helpers/mock-client.js'
import {
  createGuild, myGuild, applyGuild, listApplications, approveApplication,
  leaveGuild, transferLeader, disbandGuild, setAnnouncement, guildRank, contribute,
  getGuildProgress, claimStageReward, deriveStage, stageName,
  GUILD_CONTRIBUTE_ACCOUNT, GUILD_TASK_STAGES
} from '../src/services/guild.js'

// 构造 users 行（与 wallet.lockUser 的 SELECT 字段一一对应）
function user(coins, extra = {}) {
  return { coins, coins_frozen: 0, coins_bank: 0, sequence: 9, ...extra }
}

// 快捷构造公会成员行
function member(guildId, role, contribution = '0') {
  return { guild_id: guildId, role, contribution }
}

describe('公会 · 创建 createGuild', () => {
  test('创建成功：会长自动入会，角色 leader', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })  // 检查已在公会
    c.enqueue(row([{ id: 5 }]))           // INSERT guilds RETURNING id
    c.enqueue({ rows: [], rowCount: 1 })  // INSERT guild_members

    const r = await createGuild(c, { userId: 7, name: '愚者集会', motto: '守护愚者' })
    assert.equal(r.guildId, 5)
    assert.deepEqual(c.calls[2].params, [5, 7])
  })

  test('已在公会：抛 ALREADY_IN_GUILD', async () => {
    const c = mockClient()
    c.enqueue(row([{ guild_id: 3 }]))
    await assert.rejects(() => createGuild(c, { userId: 7, name: 'x', motto: '' }), (e) => e.code === 'ALREADY_IN_GUILD')
  })
})

describe('公会 · 我的公会 myGuild', () => {
  test('返回公会信息、我的角色与成员列表', async () => {
    const c = mockClient()
    c.enqueue(row([member(5, 'leader', '10')]))
    c.enqueue(row([{ id: 5, name: '愚者集会', leaderId: 7, motto: 'm', announcement: 'a', level: 1, totalContribution: '100', createdAt: '2024-01-01' }]))
    c.enqueue(row([{ userId: 7, name: '克莱恩', profession: '占卜家', sequence: 9, role: 'leader', contribution: '10', joinedAt: '2024-01-01' }]))

    const r = await myGuild(c, { userId: 7 })
    assert.equal(r.id, 5)
    assert.equal(r.myRole, 'leader')
    assert.equal(r.myContribution, 10)
    assert.equal(r.members.length, 1)
    assert.equal(r.members[0].userId, 7)
    assert.equal(r.members[0].contribution, 10)
  })

  test('不在公会：返回 null', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })
    assert.equal(await myGuild(c, { userId: 7 }), null)
  })
})

describe('公会 · 申请入会 applyGuild', () => {
  test('申请成功：写入 pending 申请', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })        // 检查已在公会
    c.enqueue(row([{ id: 5 }]))                 // SELECT guild FOR UPDATE
    c.enqueue({ rows: [], rowCount: 0 })        // 已有 pending 申请
    c.enqueue({ rows: [], rowCount: 1 })        // INSERT application

    const r = await applyGuild(c, { userId: 7, guildId: 5, message: '求加入' })
    assert.equal(r.guildId, 5)
    assert.deepEqual(c.calls[3].params, [5, 7, '求加入'])
  })

  test('已在公会：抛 ALREADY_IN_GUILD', async () => {
    const c = mockClient()
    c.enqueue(row([{ guild_id: 3 }]))
    await assert.rejects(() => applyGuild(c, { userId: 7, guildId: 5, message: '' }), (e) => e.code === 'ALREADY_IN_GUILD')
  })

  test('公会不存在：抛 GUILD_NOT_FOUND', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })
    c.enqueue({ rows: [], rowCount: 0 })
    await assert.rejects(() => applyGuild(c, { userId: 7, guildId: 999, message: '' }), (e) => e.code === 'GUILD_NOT_FOUND')
  })

  test('已有待处理申请：抛 APPLICATION_EXISTS', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })
    c.enqueue(row([{ id: 5 }]))
    c.enqueue(row([{ id: 9 }]))
    await assert.rejects(() => applyGuild(c, { userId: 7, guildId: 5, message: '' }), (e) => e.code === 'APPLICATION_EXISTS')
  })
})

describe('公会 · 入会申请列表 listApplications', () => {
  test('会长/长老看到待审批申请', async () => {
    const c = mockClient()
    c.enqueue(row([member(5, 'elder')]))
    c.enqueue(row([{ id: 1, guildId: 5, userId: 9, name: '罗塞尔', profession: 'x', sequence: 9, message: 'hi', status: 'pending', createdAt: '2024-01-01' }]))

    const list = await listApplications(c, { userId: 7 })
    assert.equal(list.length, 1)
    assert.equal(list[0].id, 1)
    assert.equal(list[0].userId, 9)
  })

  test('普通成员：抛 NOT_MANAGER', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })
    await assert.rejects(() => listApplications(c, { userId: 7 }), (e) => e.code === 'NOT_MANAGER')
  })
})

describe('公会 · 审批入会 approveApplication', () => {
  test('通过：申请置 approved 并加入成员（member）', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: 1, guild_id: 5, user_id: 9, status: 'pending' }])) // SELECT application FOR UPDATE
    c.enqueue(row([{ role: 'leader' }]))                                    // SELECT my role FOR UPDATE
    c.enqueue({ rows: [], rowCount: 0 })                                    // 申请人是否已在公会
    c.enqueue({ rows: [], rowCount: 1 })                                    // UPDATE application approved
    c.enqueue({ rows: [], rowCount: 1 })                                    // INSERT member

    const r = await approveApplication(c, { userId: 7, applicationId: 1, approve: true })
    assert.deepEqual(r, { applicationId: 1, status: 'approved' })
    assert.deepEqual(c.calls[4].params, [5, 9])
  })

  test('拒绝：仅置 rejected，不加入成员', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: 1, guild_id: 5, user_id: 9, status: 'pending' }]))
    c.enqueue(row([{ role: 'elder' }]))
    c.enqueue({ rows: [], rowCount: 1 }) // UPDATE application rejected

    const r = await approveApplication(c, { userId: 7, applicationId: 1, approve: false })
    assert.deepEqual(r, { applicationId: 1, status: 'rejected' })
    assert.equal(c.calls.length, 3) // 无 INSERT member
  })

  test('非会长/长老：抛 NOT_MANAGER', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: 1, guild_id: 5, user_id: 9, status: 'pending' }]))
    c.enqueue(row([{ role: 'member' }]))
    await assert.rejects(() => approveApplication(c, { userId: 7, applicationId: 1, approve: true }), (e) => e.code === 'NOT_MANAGER')
  })

  test('申请已处理：抛 APPLICATION_HANDLED', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: 1, guild_id: 5, user_id: 9, status: 'approved' }]))
    await assert.rejects(() => approveApplication(c, { userId: 7, applicationId: 1, approve: true }), (e) => e.code === 'APPLICATION_HANDLED')
  })

  test('申请不存在：抛 APPLICATION_NOT_FOUND', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })
    await assert.rejects(() => approveApplication(c, { userId: 7, applicationId: 1, approve: true }), (e) => e.code === 'APPLICATION_NOT_FOUND')
  })
})

describe('公会 · 退出 leaveGuild', () => {
  test('普通成员退出成功', async () => {
    const c = mockClient()
    c.enqueue(row([member(5, 'member')]))
    c.enqueue({ rows: [], rowCount: 1 }) // DELETE member

    const r = await leaveGuild(c, { userId: 7 })
    assert.equal(r.guildId, 5)
  })

  test('会长不能直接退：抛 LEADER_CANNOT_LEAVE', async () => {
    const c = mockClient()
    c.enqueue(row([member(5, 'leader')]))
    await assert.rejects(() => leaveGuild(c, { userId: 7 }), (e) => e.code === 'LEADER_CANNOT_LEAVE')
  })

  test('不在公会：抛 NOT_MEMBER', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })
    await assert.rejects(() => leaveGuild(c, { userId: 7 }), (e) => e.code === 'NOT_MEMBER')
  })
})

describe('公会 · 转让会长 transferLeader', () => {
  test('转让成功：旧会长变 elder、新会长变 leader', async () => {
    const c = mockClient()
    c.enqueue(row([member(5, 'leader')]))                 // 我的角色
    c.enqueue(row([{ user_id: 9 }]))                      // 目标成员
    c.enqueue({ rows: [], rowCount: 1 })                  // 旧会长 → elder
    c.enqueue({ rows: [], rowCount: 1 })                  // 新会长 → leader
    c.enqueue({ rows: [], rowCount: 1 })                  // 更新 guilds.leader_id

    const r = await transferLeader(c, { userId: 7, targetUserId: 9 })
    assert.deepEqual(r, { guildId: 5, newLeaderId: 9 })
    assert.deepEqual(c.calls[3].params, [5, 9])
    assert.deepEqual(c.calls[4].params, [5, 9])
  })

  test('非会长：抛 NOT_LEADER', async () => {
    const c = mockClient()
    c.enqueue(row([member(5, 'elder')]))
    await assert.rejects(() => transferLeader(c, { userId: 7, targetUserId: 9 }), (e) => e.code === 'NOT_LEADER')
  })

  test('目标非成员：抛 TARGET_NOT_MEMBER', async () => {
    const c = mockClient()
    c.enqueue(row([member(5, 'leader')]))
    c.enqueue({ rows: [], rowCount: 0 })
    await assert.rejects(() => transferLeader(c, { userId: 7, targetUserId: 9 }), (e) => e.code === 'TARGET_NOT_MEMBER')
  })

  test('转让给自己：抛 SELF_TRANSFER', async () => {
    const c = mockClient()
    await assert.rejects(() => transferLeader(c, { userId: 7, targetUserId: 7 }), (e) => e.code === 'SELF_TRANSFER')
    assert.equal(c.calls.length, 0)
  })
})

describe('公会 · 解散 disbandGuild', () => {
  test('会长解散成功：删除成员与公会', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: 5, leader_id: 7 }])) // SELECT guild FOR UPDATE
    c.enqueue({ rows: [], rowCount: 1 })      // DELETE members
    c.enqueue({ rows: [], rowCount: 1 })      // DELETE guild

    const r = await disbandGuild(c, { userId: 7 })
    assert.equal(r.guildId, 5)
  })

  test('非会长：抛 NOT_LEADER', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })
    await assert.rejects(() => disbandGuild(c, { userId: 7 }), (e) => e.code === 'NOT_LEADER')
  })
})

describe('公会 · 设置公告 setAnnouncement', () => {
  test('长老设置成功', async () => {
    const c = mockClient()
    c.enqueue(row([member(5, 'elder')]))
    c.enqueue({ rows: [], rowCount: 1 }) // UPDATE announcement

    const r = await setAnnouncement(c, { userId: 7, content: '今晚集会' })
    assert.equal(r.guildId, 5)
    assert.deepEqual(c.calls[1].params, [5, '今晚集会'])
  })

  test('普通成员：抛 NOT_MANAGER', async () => {
    const c = mockClient()
    c.enqueue(row([member(5, 'member')]))
    await assert.rejects(() => setAnnouncement(c, { userId: 7, content: 'x' }), (e) => e.code === 'NOT_MANAGER')
  })
})

describe('公会 · 排行 guildRank', () => {
  test('按公会总贡献降序返回', async () => {
    const c = mockClient()
    c.enqueue(row([
      { id: 5, name: 'g1', motto: 'm1', level: 2, totalContribution: '300', memberCount: 4, leader: 'x' },
      { id: 6, name: 'g2', motto: 'm2', level: 1, totalContribution: '100', memberCount: 2, leader: 'y' }
    ]))

    const list = await guildRank(c, { limit: 10 })
    assert.equal(list.length, 2)
    assert.equal(list[0].id, 5)
    assert.equal(list[0].totalContribution, 300)
    assert.equal(list[1].memberCount, 2)
    assert.match(c.calls[0].text, /SUM\(gm\.contribution\)/)
  })
})

describe('公会 · 贡献金币 contribute', () => {
  test('贡献成功：扣金币 + 公会总贡献 + 成员贡献 + 日志', async () => {
    const c = mockClient()
    c.enqueue(row([member(5, 'member')]))  // 1 我的公会成员
    c.enqueue(row([{ id: 99 }]))           // 2 INSERT txns RETURNING id
    c.enqueue(row([user(500)]))            // 3 lockUser（debitLocked）
    c.enqueue({ rows: [], rowCount: 1 })   // 4 UPDATE users coins
    c.enqueue({ rows: [], rowCount: 1 })   // 5 coin_ledger user -
    c.enqueue({ rows: [], rowCount: 1 })   // 6 coin_ledger system +
    c.enqueue({ rows: [], rowCount: 1 })   // 7 UPDATE guilds total_contribution
    c.enqueue({ rows: [], rowCount: 1 })   // 8 UPDATE guild_members contribution
    c.enqueue({ rows: [], rowCount: 1 })   // 9 INSERT guild_logs

    const r = await contribute(c, { userId: 7, amount: 100 })
    assert.deepEqual(r, { guildId: 5, amount: 100 })

    // 复式记账：用户 -100、系统 +100，txn 关联 99
    assert.deepEqual(c.calls[4].params, [99, 'user:7', -100, 'guild_contribute', 5, 400])
    assert.deepEqual(c.calls[5].params, [99, GUILD_CONTRIBUTE_ACCOUNT, 100, 'guild_contribute', 5, null])
    // 公会总贡献与成员贡献 +100
    assert.deepEqual(c.calls[6].params, [5, 100])
    assert.deepEqual(c.calls[7].params, [5, 100, 7])
    // 公会日志
    assert.deepEqual(c.calls[8].params, [5, 7, 'contribute', '100'])
  })

  test('不在公会：抛 NOT_MEMBER', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })
    await assert.rejects(() => contribute(c, { userId: 7, amount: 100 }), (e) => e.code === 'NOT_MEMBER')
  })

  test('金额非法：抛 BAD_AMOUNT，不发查询', async () => {
    const c = mockClient()
    await assert.rejects(() => contribute(c, { userId: 7, amount: 0 }), (e) => e.code === 'BAD_AMOUNT')
    assert.equal(c.calls.length, 0)
  })
})

describe('公会边界：审批权限与金额', () => {
  test('approveApplication 申请人已在其它公会：抛 ALREADY_IN_GUILD', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: 1, guild_id: 5, user_id: 9, status: 'pending' }])) // 申请
    c.enqueue(row([{ role: 'leader' }]))                                    // 审批人角色
    c.enqueue(row([{ 1: 1 }]))                                              // 申请人已在公会（rowCount>0）
    await assert.rejects(
      () => approveApplication(c, { userId: 7, applicationId: 1, approve: true }),
      (e) => e.code === 'ALREADY_IN_GUILD'
    )
  })

  test('approveApplication 审批人不在公会：抛 NOT_MANAGER', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: 1, guild_id: 5, user_id: 9, status: 'pending' }]))
    c.enqueue({ rows: [], rowCount: 0 }) // 无我的成员记录
    await assert.rejects(
      () => approveApplication(c, { userId: 7, applicationId: 1, approve: true }),
      (e) => e.code === 'NOT_MANAGER'
    )
  })

  test('leaveGuild 长老（管理角色但非会长）可退出', async () => {
    const c = mockClient()
    c.enqueue(row([member(5, 'elder')]))
    c.enqueue({ rows: [], rowCount: 1 }) // DELETE member
    const r = await leaveGuild(c, { userId: 7 })
    assert.equal(r.guildId, 5)
  })

  test('contribute 金额 NaN：抛 BAD_AMOUNT 不触库', async () => {
    const c = mockClient()
    await assert.rejects(() => contribute(c, { userId: 7, amount: NaN }), (e) => e.code === 'BAD_AMOUNT')
    assert.equal(c.calls.length, 0)
  })

  test('contribute 金额负数：抛 BAD_AMOUNT 不触库', async () => {
    const c = mockClient()
    await assert.rejects(() => contribute(c, { userId: 7, amount: -1 }), (e) => e.code === 'BAD_AMOUNT')
    assert.equal(c.calls.length, 0)
  })

  test('contribute 余额不足：抛 INSUFFICIENT_COINS', async () => {
    const c = mockClient()
    c.enqueue(row([member(5, 'member')])) // 1 我的成员
    c.enqueue(row([{ id: 99 }]))          // 2 INSERT txns
    c.enqueue(row([user(10)]))            // 3 lockUser 余额 10 < 100
    await assert.rejects(
      () => contribute(c, { userId: 7, amount: 100 }),
      (e) => e.code === 'INSUFFICIENT_COINS'
    )
  })

  test('guildRank limit 越界：负→1、超大→200', async () => {
    const c = mockClient()
    c.enqueue(row([]))
    await guildRank(c, { limit: -5 })
    assert.deepEqual(c.calls[0].params, [1])

    const c2 = mockClient()
    c2.enqueue(row([]))
    await guildRank(c2, { limit: 9999 })
    assert.deepEqual(c2.calls[0].params, [200])
  })
})

describe('公会任务 · 阶段推导 deriveStage', () => {
  test('1000/5000/20000 分档推导正确', () => {
    assert.equal(deriveStage(0), 0)
    assert.equal(deriveStage(999), 0)
    assert.equal(deriveStage(1000), 1)
    assert.equal(deriveStage(4999), 1)
    assert.equal(deriveStage(5000), 2)
    assert.equal(deriveStage(19999), 2)
    assert.equal(deriveStage(20000), 3)
    assert.equal(deriveStage(99999), 3)
  })

  test('stageName 返回已达标最高阶段名，未达标返回第一阶段名', () => {
    assert.equal(stageName(0), GUILD_TASK_STAGES[0].name)
    assert.equal(stageName(1000), GUILD_TASK_STAGES[0].name)
    assert.equal(stageName(5000), GUILD_TASK_STAGES[1].name)
    assert.equal(stageName(20000), GUILD_TASK_STAGES[2].name)
  })
})

describe('公会任务 · 进度 getGuildProgress', () => {
  test('阶段推导正确：2500 → 已达标 1、冲击阶段 2、下一目标 5000', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: 5, name: 'g', level: 1, total_contribution: '2500' }]))

    const r = await getGuildProgress(c, { guildId: 5 })
    assert.equal(r.totalContribution, 2500)
    assert.equal(r.reachedStage, 1)
    assert.equal(r.currentStage, 2)
    assert.equal(r.nextTarget, 5000)
    assert.equal(r.progress, Math.round((1500 / 4000) * 100))
    assert.deepEqual(r.stages.map((s) => s.reached), [true, false, false])
  })

  test('未达标：currentStage 1、进度 0、下一目标 1000', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: 5, name: 'g', level: 1, total_contribution: '0' }]))

    const r = await getGuildProgress(c, { guildId: 5 })
    assert.equal(r.reachedStage, 0)
    assert.equal(r.currentStage, 1)
    assert.equal(r.nextTarget, 1000)
    assert.equal(r.progress, 0)
  })

  test('全部达标：nextTarget null、进度 100', async () => {
    const c = mockClient()
    c.enqueue(row([{ id: 5, name: 'g', level: 3, total_contribution: '20000' }]))

    const r = await getGuildProgress(c, { guildId: 5 })
    assert.equal(r.reachedStage, 3)
    assert.equal(r.currentStage, 3)
    assert.equal(r.nextTarget, null)
    assert.equal(r.progress, 100)
  })

  test('公会不存在：抛 GUILD_NOT_FOUND', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })
    await assert.rejects(() => getGuildProgress(c, { guildId: 999 }), (e) => e.code === 'GUILD_NOT_FOUND')
  })
})

describe('公会任务 · 领取阶段奖励 claimStageReward', () => {
  test('达标可领：等级 +1、写 claim_stage 日志', async () => {
    const c = mockClient()
    c.enqueue(row([{ role: 'leader' }]))                          // 1 会员角色
    c.enqueue(row([{ id: 5, level: 1, total_contribution: '1000' }])) // 2 公会
    c.enqueue(row([]))                                            // 3 已领取日志（空）
    c.enqueue({ rows: [], rowCount: 1 })                          // 4 UPDATE level
    c.enqueue({ rows: [], rowCount: 1 })                          // 5 INSERT guild_logs

    const r = await claimStageReward(c, { userId: 7, guildId: 5 })
    assert.deepEqual(r, { guildId: 5, stage: 1, claimed: true, level: 2 })
    assert.deepEqual(c.calls[3].params, [5])
    assert.deepEqual(c.calls[4].params, [5, 7, 'claim_stage', '1'])
  })

  test('未达标：抛 STAGE_NOT_REACHED', async () => {
    const c = mockClient()
    c.enqueue(row([{ role: 'leader' }]))
    c.enqueue(row([{ id: 5, level: 1, total_contribution: '500' }]))
    await assert.rejects(() => claimStageReward(c, { userId: 7, guildId: 5 }), (e) => e.code === 'STAGE_NOT_REACHED')
  })

  test('重复领取：幂等跳过，不升级不写日志', async () => {
    const c = mockClient()
    c.enqueue(row([{ role: 'leader' }]))
    c.enqueue(row([{ id: 5, level: 2, total_contribution: '1000' }]))
    c.enqueue(row([{ detail: '1' }])) // 已领取阶段 1

    const r = await claimStageReward(c, { userId: 7, guildId: 5 })
    assert.deepEqual(r, { guildId: 5, stage: 1, claimed: false, level: 2 })
    assert.equal(c.calls.length, 3) // 无 UPDATE / INSERT
  })

  test('非会长/长老：抛 NOT_MANAGER', async () => {
    const c = mockClient()
    c.enqueue(row([{ role: 'member' }]))
    await assert.rejects(() => claimStageReward(c, { userId: 7, guildId: 5 }), (e) => e.code === 'NOT_MANAGER')
  })

  test('不在公会：抛 NOT_MEMBER', async () => {
    const c = mockClient()
    c.enqueue({ rows: [], rowCount: 0 })
    await assert.rejects(() => claimStageReward(c, { userId: 7, guildId: 5 }), (e) => e.code === 'NOT_MEMBER')
  })

  test('跳档领取：一次贡献跨多档时逐档领取（本次领最早未领档）', async () => {
    const c = mockClient()
    c.enqueue(row([{ role: 'elder' }]))
    c.enqueue(row([{ id: 5, level: 1, total_contribution: '6000' }]))
    c.enqueue(row([]))                   // 无已领取记录
    c.enqueue({ rows: [], rowCount: 1 }) // UPDATE level
    c.enqueue({ rows: [], rowCount: 1 }) // INSERT claim_stage

    const r = await claimStageReward(c, { userId: 7, guildId: 5 })
    assert.equal(r.stage, 1)
    assert.equal(r.claimed, true)
    assert.deepEqual(c.calls[4].params, [5, 7, 'claim_stage', '1'])
  })
})

describe('公会任务 · 贡献累加 total_contribution', () => {
  test('contribute 累加 guilds.total_contribution（任务进度唯一来源）', async () => {
    const c = mockClient()
    c.enqueue(row([member(5, 'member')])) // 1 我的成员
    c.enqueue(row([{ id: 99 }]))          // 2 INSERT txns
    c.enqueue(row([user(500)]))           // 3 lockUser
    c.enqueue({ rows: [], rowCount: 1 })  // 4 UPDATE users coins
    c.enqueue({ rows: [], rowCount: 1 })  // 5 coin_ledger user -
    c.enqueue({ rows: [], rowCount: 1 })  // 6 coin_ledger system +
    c.enqueue({ rows: [], rowCount: 1 })  // 7 UPDATE guilds total_contribution
    c.enqueue({ rows: [], rowCount: 1 })  // 8 UPDATE guild_members contribution
    c.enqueue({ rows: [], rowCount: 1 })  // 9 INSERT guild_logs

    await contribute(c, { userId: 7, amount: 100 })
    assert.match(c.calls[6].text, /UPDATE guilds SET total_contribution = total_contribution \+ \$2/)
    assert.deepEqual(c.calls[6].params, [5, 100])
  })
})
