// 好友服务：好友申请 / 接受 / 拒绝 / 删除 / 列表。
// 好友关系为双向（friendships 用 user_a < user_b 保证唯一）。
import { query, queryOne } from '../db.js'
import { httpError } from './errors.js'

// 搜索用户（按账号或昵称模糊匹配，供「添加好友」）
export async function searchUsers(q) {
  const kw = `%${String(q || '').trim()}%`
  if (!q || !String(q).trim()) return []
  return query(
    `SELECT id, account, COALESCE(nickname, account) AS name, profession, sequence
     FROM users
     WHERE (account ILIKE $1 OR nickname ILIKE $1) AND banned = FALSE
     ORDER BY id
     LIMIT 20`,
    [kw]
  )
}

// 发送好友申请
export async function sendRequest(fromUserId, toUserId) {
  if (Number(fromUserId) === Number(toUserId)) throw httpError('不能添加自己为好友', 'SELF_FRIEND', 400)
  const to = await queryOne('SELECT id FROM users WHERE id = $1', [toUserId])
  if (!to) throw httpError('用户不存在', 'USER_NOT_FOUND', 404)

  const friend = await queryOne(
    'SELECT id FROM friendships WHERE (user_a = $1 AND user_b = $2) OR (user_a = $2 AND user_b = $1)',
    [fromUserId, toUserId]
  )
  if (friend) throw httpError('你们已经是好友', 'ALREADY_FRIEND', 400)

  const existing = await queryOne(
    `SELECT id FROM friend_requests
     WHERE ((from_user = $1 AND to_user = $2) OR (from_user = $2 AND to_user = $1)) AND status = 'pending'`,
    [fromUserId, toUserId]
  )
  if (existing) throw httpError('已有待处理的好友申请', 'REQUEST_EXISTS', 400)

  await query(
    "INSERT INTO friend_requests (from_user, to_user, status) VALUES ($1, $2, 'pending')",
    [fromUserId, toUserId]
  )
  return { ok: true }
}

// 好友列表
export async function listFriends(userId) {
  return query(
    `SELECT u.id, COALESCE(u.nickname, u.account) AS name, u.profession, u.sequence,
            u.score, u.first_score AS "firstScore", f.created_at AS "since"
     FROM friendships f
     JOIN users u ON u.id = CASE WHEN f.user_a = $1 THEN f.user_b ELSE f.user_a END
     WHERE f.user_a = $1 OR f.user_b = $1
     ORDER BY f.created_at DESC`,
    [userId]
  )
}

// 收到的好友申请
export async function listRequests(userId) {
  return query(
    `SELECT r.id, r.from_user AS "fromUserId", COALESCE(u.nickname, u.account) AS "fromName", r.created_at AS "createdAt"
     FROM friend_requests r JOIN users u ON u.id = r.from_user
     WHERE r.to_user = $1 AND r.status = 'pending'
     ORDER BY r.created_at DESC`,
    [userId]
  )
}

// 接受申请（事务内：建双向好友关系 + 更新申请状态）
export async function acceptRequest(client, userId, requestId) {
  const r = await client.query(
    'SELECT from_user, to_user, status FROM friend_requests WHERE id = $1 FOR UPDATE',
    [requestId]
  )
  if (!r.rowCount) throw httpError('申请不存在', 'REQUEST_NOT_FOUND', 404)
  const req = r.rows[0]
  if (Number(req.to_user) !== Number(userId)) throw httpError('无权处理该申请', 'NOT_YOURS', 403)
  if (req.status !== 'pending') throw httpError('申请已处理', 'REQUEST_HANDLED', 400)

  const a = Math.min(Number(req.from_user), Number(userId))
  const b = Math.max(Number(req.from_user), Number(userId))
  await client.query(
    'INSERT INTO friendships (user_a, user_b) VALUES ($1, $2) ON CONFLICT (user_a, user_b) DO NOTHING',
    [a, b]
  )
  await client.query("UPDATE friend_requests SET status = 'accepted' WHERE id = $1", [requestId])
  return { friendId: Number(req.from_user) }
}

// 拒绝申请
export async function rejectRequest(userId, requestId) {
  const r = await queryOne('SELECT to_user, status FROM friend_requests WHERE id = $1', [requestId])
  if (!r) throw httpError('申请不存在', 'REQUEST_NOT_FOUND', 404)
  if (Number(r.to_user) !== Number(userId)) throw httpError('无权处理该申请', 'NOT_YOURS', 403)
  await query("UPDATE friend_requests SET status = 'rejected' WHERE id = $1", [requestId])
  return { ok: true }
}

// 删除好友
export async function removeFriend(userId, friendId) {
  const a = Math.min(Number(userId), Number(friendId))
  const b = Math.max(Number(userId), Number(friendId))
  await query('DELETE FROM friendships WHERE user_a = $1 AND user_b = $2', [a, b])
  return { ok: true }
}

// ========== 管理端管控 ==========
// 全部好友关系
export async function adminListFriendships() {
  return query(
    `SELECT f.id, f.user_a AS "userA", COALESCE(ua.nickname, ua.account) AS "nameA",
            f.user_b AS "userB", COALESCE(ub.nickname, ub.account) AS "nameB", f.created_at AS "createdAt"
     FROM friendships f
     JOIN users ua ON ua.id = f.user_a
     JOIN users ub ON ub.id = f.user_b
     ORDER BY f.created_at DESC`
  )
}

// 管理端删除好友关系（管控）
export async function adminRemoveFriendship(friendshipId) {
  const r = await queryOne('SELECT id FROM friendships WHERE id = $1', [friendshipId])
  if (!r) throw httpError('好友关系不存在', 'FRIENDSHIP_NOT_FOUND', 404)
  await query('DELETE FROM friendships WHERE id = $1', [friendshipId])
  return { ok: true }
}
