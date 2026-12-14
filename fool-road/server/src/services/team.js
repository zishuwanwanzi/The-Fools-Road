// 队伍服务：组队 + 组队刷题闯关（会话）。
// 队伍最多 4 人；组队刷题 = 全队共同答题累计正确数，达到目标即闯关成功。
// 管理端可查看全部队伍/会话并解散。
import { query, queryOne } from '../db.js'
import { httpError } from './errors.js'

export const TEAM_MAX_MEMBERS = 4

// 创建队伍（一人一队，创建者即队长）
export async function createTeam(client, userId, name) {
  const existing = await client.query('SELECT team_id FROM team_members WHERE user_id = $1', [userId])
  if (existing.rowCount) throw httpError('你已在队伍中', 'ALREADY_IN_TEAM', 400)

  const t = await client.query('INSERT INTO teams (name, leader_id) VALUES ($1, $2) RETURNING id', [name, userId])
  const teamId = t.rows[0].id
  await client.query('INSERT INTO team_members (team_id, user_id) VALUES ($1, $2)', [teamId, userId])
  return { teamId }
}

// 加入队伍
export async function joinTeam(client, userId, teamId) {
  const existing = await client.query('SELECT team_id FROM team_members WHERE user_id = $1', [userId])
  if (existing.rowCount) throw httpError('你已在队伍中', 'ALREADY_IN_TEAM', 400)

  const team = await client.query("SELECT id, status FROM teams WHERE id = $1 FOR UPDATE", [teamId])
  if (!team.rowCount) throw httpError('队伍不存在', 'TEAM_NOT_FOUND', 404)
  if (team.rows[0].status !== 'active') throw httpError('队伍已解散', 'TEAM_DISBANDED', 400)

  const cnt = await client.query('SELECT count(*)::int AS c FROM team_members WHERE team_id = $1', [teamId])
  if (cnt.rows[0].c >= TEAM_MAX_MEMBERS) throw httpError('队伍已满', 'TEAM_FULL', 400)

  await client.query('INSERT INTO team_members (team_id, user_id) VALUES ($1, $2)', [teamId, userId])
  return { teamId }
}

// 我的队伍（含成员）
export async function myTeam(userId) {
  const member = await queryOne('SELECT team_id FROM team_members WHERE user_id = $1', [userId])
  if (!member) return null
  const team = await queryOne(
    'SELECT id, name, leader_id AS "leaderId", status, created_at AS "createdAt" FROM teams WHERE id = $1',
    [member.team_id]
  )
  const members = await query(
    `SELECT u.id, COALESCE(u.nickname, u.account) AS name, u.profession, u.sequence, tm.joined_at AS "joinedAt"
     FROM team_members tm JOIN users u ON u.id = tm.user_id
     WHERE tm.team_id = $1 ORDER BY tm.joined_at`,
    [member.team_id]
  )
  return { ...team, members }
}

// 退出队伍
export async function leaveTeam(client, userId, teamId) {
  const member = await client.query('SELECT 1 FROM team_members WHERE team_id = $1 AND user_id = $2', [teamId, userId])
  if (!member.rowCount) throw httpError('你不在该队伍中', 'NOT_MEMBER', 403)
  await client.query('DELETE FROM team_members WHERE team_id = $1 AND user_id = $2', [teamId, userId])
  return { teamId }
}

// 解散队伍（仅队长）
export async function disbandTeam(client, userId, teamId) {
  const team = await client.query('SELECT leader_id, status FROM teams WHERE id = $1 FOR UPDATE', [teamId])
  if (!team.rowCount) throw httpError('队伍不存在', 'TEAM_NOT_FOUND', 404)
  if (Number(team.rows[0].leader_id) !== Number(userId)) throw httpError('只有队长能解散队伍', 'NOT_LEADER', 403)
  await client.query("UPDATE teams SET status = 'disbanded' WHERE id = $1", [teamId])
  await client.query('DELETE FROM team_members WHERE team_id = $1', [teamId])
  return { teamId }
}

// 开始组队刷题闯关（一个会话，全队累计答对达目标）
export async function startSession(client, userId, teamId, target = 10) {
  const member = await client.query('SELECT 1 FROM team_members WHERE team_id = $1 AND user_id = $2', [teamId, userId])
  if (!member.rowCount) throw httpError('你不是该队成员', 'NOT_MEMBER', 403)

  const active = await client.query("SELECT id FROM team_sessions WHERE team_id = $1 AND status = 'active'", [teamId])
  if (active.rowCount) throw httpError('已有进行中的闯关', 'SESSION_ACTIVE', 400)

  const s = await client.query(
    'INSERT INTO team_sessions (team_id, target, correct) VALUES ($1, $2, 0) RETURNING id',
    [teamId, Math.max(1, Math.floor(Number(target) || 10))]
  )
  return { sessionId: s.rows[0].id, target: Math.max(1, Math.floor(Number(target) || 10)) }
}

// 提交答题结果（答对则累计，达标则完成）
export async function submitAnswer(client, { userId, teamId, sessionId, correct }) {
  const member = await client.query('SELECT 1 FROM team_members WHERE team_id = $1 AND user_id = $2', [teamId, userId])
  if (!member.rowCount) throw httpError('你不是该队成员', 'NOT_MEMBER', 403)

  const s = await client.query(
    'SELECT id, target, correct, status FROM team_sessions WHERE id = $1 AND team_id = $2 FOR UPDATE',
    [sessionId, teamId]
  )
  if (!s.rowCount) throw httpError('闯关不存在', 'SESSION_NOT_FOUND', 404)
  const sess = s.rows[0]
  if (sess.status !== 'active') throw httpError('闯关已结束', 'SESSION_DONE', 400)

  let newCorrect = Number(sess.correct)
  let completed = false
  if (correct) {
    newCorrect += 1
    if (newCorrect >= Number(sess.target)) completed = true
  }

  if (completed) {
    await client.query(
      "UPDATE team_sessions SET correct = $2, status = 'completed', finished_at = now() WHERE id = $1",
      [sessionId, newCorrect]
    )
  } else {
    await client.query('UPDATE team_sessions SET correct = $2 WHERE id = $1', [sessionId, newCorrect])
  }

  return { sessionId, correct: newCorrect, target: Number(sess.target), completed }
}

// 队伍当前的会话
export async function currentSession(teamId) {
  return queryOne(
    "SELECT id, target, correct, status, created_at AS \"createdAt\" FROM team_sessions WHERE team_id = $1 AND status = 'active' ORDER BY id DESC LIMIT 1",
    [teamId]
  )
}

// ========== 管理端管控 ==========
// 全部队伍（含成员数与状态）
export async function adminListTeams() {
  return query(
    `SELECT t.id, t.name, t.status, t.created_at AS "createdAt",
            COALESCE(u.nickname, u.account) AS leader,
            (SELECT count(*) FROM team_members tm WHERE tm.team_id = t.id)::int AS "memberCount"
     FROM teams t JOIN users u ON u.id = t.leader_id
     ORDER BY t.created_at DESC`
  )
}

// 全部组队刷题会话
export async function adminListSessions() {
  return query(
    `SELECT s.id, s.team_id AS "teamId", t.name AS "teamName", s.target, s.correct, s.status,
            s.created_at AS "createdAt", s.finished_at AS "finishedAt"
     FROM team_sessions s JOIN teams t ON t.id = s.team_id
     ORDER BY s.created_at DESC`
  )
}

// 管理端解散队伍
export async function adminDisbandTeam(teamId) {
  const r = await queryOne('SELECT id FROM teams WHERE id = $1', [teamId])
  if (!r) throw httpError('队伍不存在', 'TEAM_NOT_FOUND', 404)
  await query("UPDATE teams SET status = 'disbanded' WHERE id = $1", [teamId])
  await query('DELETE FROM team_members WHERE team_id = $1', [teamId])
  return { teamId }
}
