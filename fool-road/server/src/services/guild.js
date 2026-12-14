// 公会服务：持久化社交组织，是临时组队（team.js）的升级版。
// 角色分 leader（会长）/ elder（长老）/ member（成员）；会长、长老具备管理权限。
// 关键约束：一人一公会；会长不能直接退出（需先转让）；贡献金币复用 wallet 的复式记账。
//
// db 可注入：读方法接收 db（.query 返回 { rows, rowCount }），路由传真实 pool、测试传 mock-client；
// 写方法接收事务 client（withTransaction 传入），内部用行锁串行化身份/角色变更。
import { httpError } from './errors.js'
import { debitLocked } from './wallet.js'

// 贡献金币的系统反向账户：会员扣款 + 系统入账，保证 coin_ledger 全服对账平衡
export const GUILD_CONTRIBUTE_ACCOUNT = 'system:guild'

// 公会任务阶段：按公会累计贡献金币（guilds.total_contribution）分档。
// 阶段由 total_contribution 推导，无需单独进度表；达标奖励为公会等级 +1（复用 guilds.level）。
export const GUILD_TASK_STAGES = [
  { stage: 1, target: 1000, name: '初阶·灰雾集聚' },
  { stage: 2, target: 5000, name: '中阶·塔罗共鸣' },
  { stage: 3, target: 20000, name: '高阶·愚者加冕' }
]

// 由累计贡献推导已达标阶段数（target 升序，达标即累计；0 表示尚未达标）
export function deriveStage(totalContribution) {
  let reached = 0
  for (const s of GUILD_TASK_STAGES) {
    if (Number(totalContribution) >= s.target) reached = s.stage
  }
  return reached
}

// 当前所处阶段名（排行展示用）：返回已达标最高阶段名，未达标时返回第一阶段名
export function stageName(totalContribution) {
  const reached = deriveStage(totalContribution)
  if (reached === 0) return GUILD_TASK_STAGES[0].name
  return GUILD_TASK_STAGES[reached - 1].name
}

// 会长/长老均具备管理权限
function isManager(role) {
  return role === 'leader' || role === 'elder'
}

// 创建公会（创建者即会长）。一人一公会；公会名由 UNIQUE 约束兜底。
export async function createGuild(client, { userId, name, motto }) {
  const existing = await client.query('SELECT guild_id FROM guild_members WHERE user_id = $1', [userId])
  if (existing.rowCount) throw httpError('你已加入公会', 'ALREADY_IN_GUILD', 400)

  const t = await client.query(
    'INSERT INTO guilds (name, leader_id, motto) VALUES ($1, $2, $3) RETURNING id',
    [name, userId, motto]
  )
  const guildId = t.rows[0].id
  await client.query(
    "INSERT INTO guild_members (guild_id, user_id, role) VALUES ($1, $2, 'leader')",
    [guildId, userId]
  )
  return { guildId: Number(guildId) }
}

// 我的公会（含公会信息、我的角色/贡献、成员列表）。不在公会返回 null。
export async function myGuild(db, { userId }) {
  const member = await db.query(
    'SELECT guild_id, role, contribution FROM guild_members WHERE user_id = $1',
    [userId]
  )
  const me = member.rows[0]
  if (!me) return null

  const g = await db.query(
    `SELECT id, name, leader_id AS "leaderId", motto, announcement, level,
            total_contribution AS "totalContribution", created_at AS "createdAt"
     FROM guilds WHERE id = $1`,
    [me.guild_id]
  )
  const guild = g.rows[0]
  if (!guild) return null

  const members = await db.query(
    `SELECT gm.user_id AS "userId",
            COALESCE(u.nickname, u.account) AS name,
            u.profession, u.sequence, gm.role, gm.contribution, gm.joined_at AS "joinedAt"
     FROM guild_members gm
     JOIN users u ON u.id = gm.user_id
     WHERE gm.guild_id = $1
     ORDER BY CASE gm.role WHEN 'leader' THEN 0 WHEN 'elder' THEN 1 ELSE 2 END, gm.joined_at`,
    [me.guild_id]
  )

  return {
    id: Number(guild.id),
    name: guild.name,
    motto: guild.motto,
    announcement: guild.announcement,
    level: Number(guild.level),
    totalContribution: Number(guild.totalContribution),
    leaderId: Number(guild.leaderId),
    createdAt: guild.createdAt,
    myRole: me.role,
    myContribution: Number(me.contribution),
    members: members.rows.map((m) => ({
      userId: Number(m.userId),
      name: m.name,
      profession: m.profession,
      sequence: m.sequence,
      role: m.role,
      contribution: Number(m.contribution),
      joinedAt: m.joinedAt
    }))
  }
}

// 申请入会（写入待审批申请）。已在公会/已有待审批申请则抛错。
export async function applyGuild(client, { userId, guildId, message }) {
  const existing = await client.query('SELECT guild_id FROM guild_members WHERE user_id = $1', [userId])
  if (existing.rowCount) throw httpError('你已加入公会', 'ALREADY_IN_GUILD', 400)

  const g = await client.query('SELECT id FROM guilds WHERE id = $1 FOR UPDATE', [guildId])
  if (!g.rowCount) throw httpError('公会不存在', 'GUILD_NOT_FOUND', 404)

  const applied = await client.query(
    "SELECT id FROM guild_applications WHERE guild_id = $1 AND user_id = $2 AND status = 'pending'",
    [guildId, userId]
  )
  if (applied.rowCount) throw httpError('已有待处理的入会申请', 'APPLICATION_EXISTS', 400)

  await client.query(
    'INSERT INTO guild_applications (guild_id, user_id, message) VALUES ($1, $2, $3)',
    [guildId, userId, message]
  )
  return { guildId: Number(guildId) }
}

// 我作为会长/长老看到的待审批入会申请（先校验管理身份）。
export async function listApplications(db, { userId }) {
  const me = await db.query(
    "SELECT guild_id, role FROM guild_members WHERE user_id = $1 AND role IN ('leader', 'elder')",
    [userId]
  )
  const row = me.rows[0]
  if (!row) throw httpError('你无权查看入会申请', 'NOT_MANAGER', 403)

  const apps = await db.query(
    `SELECT a.id, a.guild_id AS "guildId", a.user_id AS "userId",
            COALESCE(u.nickname, u.account) AS name, u.profession, u.sequence,
            a.message, a.status, a.created_at AS "createdAt"
     FROM guild_applications a
     JOIN users u ON u.id = a.user_id
     WHERE a.guild_id = $1 AND a.status = 'pending'
     ORDER BY a.created_at DESC`,
    [row.guild_id]
  )
  return apps.rows.map((a) => ({
    id: Number(a.id),
    guildId: Number(a.guildId),
    userId: Number(a.userId),
    name: a.name,
    profession: a.profession,
    sequence: a.sequence,
    message: a.message,
    status: a.status,
    createdAt: a.createdAt
  }))
}

// 审批入会（会长/长老）。approve=true 加入成员（角色 member）并把申请置 approved；否则置 rejected。
export async function approveApplication(client, { userId, applicationId, approve }) {
  const a = await client.query(
    'SELECT id, guild_id, user_id, status FROM guild_applications WHERE id = $1 FOR UPDATE',
    [applicationId]
  )
  if (!a.rowCount) throw httpError('申请不存在', 'APPLICATION_NOT_FOUND', 404)
  const app = a.rows[0]
  if (app.status !== 'pending') throw httpError('申请已处理', 'APPLICATION_HANDLED', 400)

  const me = await client.query(
    'SELECT role FROM guild_members WHERE guild_id = $1 AND user_id = $2 FOR UPDATE',
    [app.guild_id, userId]
  )
  if (!me.rowCount || !isManager(me.rows[0].role)) throw httpError('只有会长或长老能审批入会', 'NOT_MANAGER', 403)

  const targetStatus = approve ? 'approved' : 'rejected'
  if (approve) {
    // 防御性检查：申请人可能已加入其它公会（应用层再挡一次）
    const inGuild = await client.query('SELECT 1 FROM guild_members WHERE user_id = $1', [app.user_id])
    if (inGuild.rowCount) throw httpError('申请人已在公会', 'ALREADY_IN_GUILD', 400)
  }

  await client.query('UPDATE guild_applications SET status = $2 WHERE id = $1', [applicationId, targetStatus])

  if (approve) {
    await client.query(
      "INSERT INTO guild_members (guild_id, user_id, role) VALUES ($1, $2, 'member')",
      [app.guild_id, app.user_id]
    )
  }
  return { applicationId: Number(applicationId), status: targetStatus }
}

// 退出公会。会长不能直接退（需先转让）。
export async function leaveGuild(client, { userId }) {
  const m = await client.query(
    'SELECT guild_id, role FROM guild_members WHERE user_id = $1 FOR UPDATE',
    [userId]
  )
  if (!m.rowCount) throw httpError('你不在任何公会', 'NOT_MEMBER', 403)
  const { guild_id: guildId, role } = m.rows[0]
  if (role === 'leader') throw httpError('会长不能直接退出，请先转让会长', 'LEADER_CANNOT_LEAVE', 400)

  await client.query('DELETE FROM guild_members WHERE guild_id = $1 AND user_id = $2', [guildId, userId])
  return { guildId: Number(guildId) }
}

// 转让会长（旧会长变 elder，新会长变 leader）。
export async function transferLeader(client, { userId, targetUserId }) {
  if (Number(targetUserId) === Number(userId)) throw httpError('不能转让给自己', 'SELF_TRANSFER', 400)

  const me = await client.query(
    'SELECT guild_id, role FROM guild_members WHERE user_id = $1 FOR UPDATE',
    [userId]
  )
  if (!me.rowCount) throw httpError('你不在任何公会', 'NOT_MEMBER', 403)
  if (me.rows[0].role !== 'leader') throw httpError('只有会长能转让会长', 'NOT_LEADER', 403)
  const guildId = me.rows[0].guild_id

  const target = await client.query(
    'SELECT user_id FROM guild_members WHERE guild_id = $1 AND user_id = $2 FOR UPDATE',
    [guildId, targetUserId]
  )
  if (!target.rowCount) throw httpError('目标不是本公会成员', 'TARGET_NOT_MEMBER', 400)

  await client.query("UPDATE guild_members SET role = 'elder' WHERE guild_id = $1 AND user_id = $2", [guildId, userId])
  await client.query("UPDATE guild_members SET role = 'leader' WHERE guild_id = $1 AND user_id = $2", [guildId, targetUserId])
  await client.query('UPDATE guilds SET leader_id = $2 WHERE id = $1', [guildId, targetUserId])
  return { guildId: Number(guildId), newLeaderId: Number(targetUserId) }
}

// 解散公会（仅会长）。删除全部成员后删除公会（级联删除申请与日志）。
export async function disbandGuild(client, { userId }) {
  const g = await client.query(
    'SELECT id, leader_id FROM guilds WHERE leader_id = $1 FOR UPDATE',
    [userId]
  )
  if (!g.rowCount) throw httpError('只有会长能解散公会', 'NOT_LEADER', 403)
  const guildId = g.rows[0].id

  await client.query('DELETE FROM guild_members WHERE guild_id = $1', [guildId])
  await client.query('DELETE FROM guilds WHERE id = $1', [guildId])
  return { guildId: Number(guildId) }
}

// 设置公会公告（会长/长老）。
export async function setAnnouncement(client, { userId, content }) {
  const m = await client.query(
    'SELECT guild_id, role FROM guild_members WHERE user_id = $1 FOR UPDATE',
    [userId]
  )
  if (!m.rowCount) throw httpError('你不在任何公会', 'NOT_MEMBER', 403)
  if (!isManager(m.rows[0].role)) throw httpError('只有会长或长老能设置公告', 'NOT_MANAGER', 403)
  const guildId = m.rows[0].guild_id

  await client.query('UPDATE guilds SET announcement = $2 WHERE id = $1', [guildId, content])
  return { guildId: Number(guildId) }
}

// 公会排行：按公会成员贡献总和降序。
export async function guildRank(db, { limit = 50 } = {}) {
  const lim = Math.max(1, Math.min(200, Math.floor(Number(limit) || 50)))
  const rows = await db.query(
    `SELECT g.id, g.name, g.motto, g.level,
            COALESCE(SUM(gm.contribution), 0)::bigint AS "totalContribution",
            COUNT(gm.user_id)::int AS "memberCount",
            COALESCE(u.nickname, u.account) AS leader
     FROM guilds g
     LEFT JOIN guild_members gm ON gm.guild_id = g.id
     LEFT JOIN users u ON u.id = g.leader_id
     GROUP BY g.id, u.nickname, u.account
     ORDER BY "totalContribution" DESC, g.id ASC
     LIMIT $1`,
    [lim]
  )
  return rows.rows.map((r) => {
    const total = Number(r.totalContribution)
    return {
      id: Number(r.id),
      name: r.name,
      motto: r.motto,
      level: Number(r.level),
      totalContribution: total,
      memberCount: Number(r.memberCount),
      leader: r.leader,
      stage: stageName(total),
      reachedStage: deriveStage(total)
    }
  })
}

// 公会任务进度：累计贡献 + 当前阶段 + 下一阶段目标 + 进度百分比。
// 阶段与进度均由 guilds.total_contribution 推导，不落进度表。
export async function getGuildProgress(db, { guildId }) {
  const g = await db.query(
    'SELECT id, name, level, total_contribution FROM guilds WHERE id = $1',
    [guildId]
  )
  if (!g.rowCount) throw httpError('公会不存在', 'GUILD_NOT_FOUND', 404)
  const guild = g.rows[0]
  const totalContribution = Number(guild.total_contribution)
  const reached = deriveStage(totalContribution)
  const currentStage = Math.min(reached + 1, GUILD_TASK_STAGES.length)
  const nextStage = reached < GUILD_TASK_STAGES.length ? GUILD_TASK_STAGES[reached] : null
  const prevTarget = reached > 0 ? GUILD_TASK_STAGES[reached - 1].target : 0
  const progress = nextStage
    ? Math.min(100, Math.round(((totalContribution - prevTarget) / (nextStage.target - prevTarget)) * 100))
    : 100

  return {
    guildId: Number(guild.id),
    name: guild.name,
    level: Number(guild.level),
    totalContribution,
    reachedStage: reached,
    currentStage,
    currentStageName: GUILD_TASK_STAGES[currentStage - 1].name,
    nextTarget: nextStage ? nextStage.target : null,
    nextStageName: nextStage ? nextStage.name : null,
    progress,
    stages: GUILD_TASK_STAGES.map((s) => ({
      stage: s.stage,
      name: s.name,
      target: s.target,
      reached: totalContribution >= s.target
    }))
  }
}

// 领取阶段奖励：达标且未领取的阶段逐档领取（公会等级 +1 + 写 guild_logs），需会长/长老。
// 幂等：已领取则跳过并返回 claimed: false；用 guild_logs(action='claim_stage') 记录已领取阶段。
export async function claimStageReward(client, { userId, guildId }) {
  const m = await client.query(
    'SELECT role FROM guild_members WHERE guild_id = $1 AND user_id = $2 FOR UPDATE',
    [guildId, userId]
  )
  if (!m.rowCount) throw httpError('你不在该公会', 'NOT_MEMBER', 403)
  if (!isManager(m.rows[0].role)) throw httpError('只有会长或长老能领取阶段奖励', 'NOT_MANAGER', 403)

  const g = await client.query(
    'SELECT id, level, total_contribution FROM guilds WHERE id = $1 FOR UPDATE',
    [guildId]
  )
  if (!g.rowCount) throw httpError('公会不存在', 'GUILD_NOT_FOUND', 404)
  const guild = g.rows[0]
  const totalContribution = Number(guild.total_contribution)
  const reached = deriveStage(totalContribution)
  if (reached === 0) throw httpError('尚未达到任何阶段目标', 'STAGE_NOT_REACHED', 400)

  const logs = await client.query(
    "SELECT detail FROM guild_logs WHERE guild_id = $1 AND action = 'claim_stage'",
    [guildId]
  )
  const claimed = new Set(logs.rows.map((r) => Number(r.detail)))

  // 找到最早达标但尚未领取的阶段，逐档领取
  let stageToClaim = 0
  for (const s of GUILD_TASK_STAGES) {
    if (totalContribution >= s.target && !claimed.has(s.stage)) {
      stageToClaim = s.stage
      break
    }
  }
  if (stageToClaim === 0) {
    return { guildId: Number(guildId), stage: reached, claimed: false, level: Number(guild.level) }
  }

  await client.query('UPDATE guilds SET level = level + 1 WHERE id = $1', [guildId])
  await client.query(
    'INSERT INTO guild_logs (guild_id, user_id, action, detail) VALUES ($1, $2, $3, $4)',
    [guildId, userId, 'claim_stage', String(stageToClaim)]
  )
  return { guildId: Number(guildId), stage: stageToClaim, claimed: true, level: Number(guild.level) + 1 }
}

// 成员贡献金币：扣金币（复式记账），公会总贡献 + 成员贡献 + amount，写公会日志。
export async function contribute(client, { userId, amount }) {
  if (!Number.isFinite(amount) || amount <= 0) throw httpError('金额必须为正整数', 'BAD_AMOUNT', 400)

  const m = await client.query(
    'SELECT guild_id FROM guild_members WHERE user_id = $1 FOR UPDATE',
    [userId]
  )
  if (!m.rowCount) throw httpError('你不在任何公会', 'NOT_MEMBER', 403)
  const guildId = m.rows[0].guild_id

  // 新建流水事务号，供 coin_ledger 关联（与古灵阁同构）
  const txn = await client.query("INSERT INTO txns (type, status) VALUES ('guild_contribute', 'done') RETURNING id")
  const txnId = txn.rows[0].id

  // 扣款：user -amount，system:guild +amount，写 coin_ledger
  await debitLocked(client, userId, txnId, amount, 'guild_contribute', GUILD_CONTRIBUTE_ACCOUNT, guildId)

  await client.query('UPDATE guilds SET total_contribution = total_contribution + $2 WHERE id = $1', [guildId, amount])
  await client.query(
    'UPDATE guild_members SET contribution = contribution + $2 WHERE guild_id = $1 AND user_id = $3',
    [guildId, amount, userId]
  )
  await client.query(
    'INSERT INTO guild_logs (guild_id, user_id, action, detail) VALUES ($1, $2, $3, $4)',
    [guildId, userId, 'contribute', String(amount)]
  )
  return { guildId: Number(guildId), amount }
}
