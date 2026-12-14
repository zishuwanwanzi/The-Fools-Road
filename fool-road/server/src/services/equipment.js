// 装备强化服务：封印物（装备）实例 + 随机词条 + 强化。
// 强化消耗金币（价值转移），因此走服务端事务 + 钱包服务（复式记账）。
// 词条是随机的被动加成，作用于游戏数值（灵性上限/答对回响/失控减免/积分/连击）。
import { query } from '../db.js'
import { httpError } from './errors.js'
import { lockUser, debitLocked, SYSTEM_ACCOUNTS } from './wallet.js'

// 词条定义：key 为数值键，min/max 为随机值域
export const AFFIX_DEFS = [
  { key: 'spirit_max', name: '灵性上限', min: 5, max: 20 },
  { key: 'spirit_regen', name: '灵性回响', min: 1, max: 4 },
  { key: 'control_resist', name: '镇定', min: 1, max: 3 },
  { key: 'score_bonus', name: '智慧', min: 2, max: 8 },
  { key: 'combo_bonus', name: '眷顾', min: 2, max: 6 }
]

// 可强化封印物（七件，对应第一~七章掉落）
export const ARTIFACT_DEFS = [
  { id: 'pen', chapterId: 'chapter1', name: '阿勒苏霍德之笔残影', no: '0-08 复刻 · 低阶版', effect: '书写既成事实，代价是遗忘写下的一切。' },
  { id: 'doll', chapterId: 'chapter2', name: '安提哥努斯家族的木偶', no: '2-049', effect: '木偶替身替你承受一次致命反噬。' },
  { id: 'trident', chapterId: 'chapter3', name: '海神权杖碎片', no: '海神权杖残片', effect: '唤起海雾，短暂遮蔽命运的窥探。' },
  { id: 'painting', chapterId: 'chapter4', name: '恶魔油画', no: '门途径秘法师特性', effect: '将一件物品封入画中，代价是梦境失真。' },
  { id: 'crown', chapterId: 'chapter5', name: '荣耀冠冕碎片', no: '荣耀冠冕残片', effect: '短暂压制失控，代价是傲慢的念头滋长。' },
  { id: 'earth', chapterId: 'chapter6', name: '大地的恩赐残片', no: '大地恩赐残片', effect: '催生一片丰饶之地，地底埋着细碎低语。' },
  { id: 'relic', chapterId: 'chapter7', name: '诡秘侍者遗物', no: '序列1遗物', effect: '一丝序列1的气息，靠近它的人听见历史的回声。' }
]

export const MAX_LEVEL = 10
export const MAX_AFFIXES = 4

// 强化花费：当前等级 × 100 金币（随等级递增）
export function enhanceCost(level) {
  return level * 100
}

// 强化到该等级是否解锁新词条（每 3 级一个）
export function unlockAffixAt(level) {
  return level % 3 === 0
}

// 随机词条：从词条池中取一个（排除已有词条，避免重复）
export function rollAffix(rng = Math.random, existingKeys = []) {
  const pool = AFFIX_DEFS.filter((a) => !existingKeys.includes(a.key))
  const def = pool[Math.floor(rng() * pool.length)]
  const value = def.min + Math.floor(rng() * (def.max - def.min + 1))
  return { key: def.key, name: def.name, value }
}

// 列出某用户的全部装备
export async function listArtifacts(userId) {
  const rows = await query(
    'SELECT id, artifact_id AS "artifactId", level, affixes, equipped FROM user_artifacts WHERE user_id = $1 ORDER BY id',
    [userId]
  )
  return rows.map((r) => {
    const def = ARTIFACT_DEFS.find((a) => a.id === r.artifactId)
    return {
      ...r,
      level: Number(r.level),
      affixes: r.affixes || [],
      name: def ? def.name : r.artifactId,
      no: def ? def.no : '',
      effect: def ? def.effect : ''
    }
  })
}

// 获得封印物（每种最多一件）：初始 1 级、1 条随机词条
export async function obtainArtifact(client, { userId, artifactId }) {
  const def = ARTIFACT_DEFS.find((a) => a.id === artifactId)
  if (!def) throw httpError('封印物不存在', 'ARTIFACT_NOT_FOUND', 404)

  const exists = await client.query(
    'SELECT id FROM user_artifacts WHERE user_id = $1 AND artifact_id = $2',
    [userId, artifactId]
  )
  if (exists.rowCount) return { alreadyOwned: true, artifactId }

  const affix = rollAffix(Math.random)
  const ins = await client.query(
    'INSERT INTO user_artifacts (user_id, artifact_id, level, affixes, equipped) VALUES ($1, $2, 1, $3, FALSE) RETURNING id',
    [userId, artifactId, JSON.stringify([affix])]
  )
  return { alreadyOwned: false, instanceId: ins.rows[0].id, artifactId, affix }
}

// 强化：消耗金币，等级 +1，每 3 级解锁新词条（最多 4 条）
export async function enhance(client, { userId, instanceId, txnId }) {
  await lockUser(client, userId)

  const r = await client.query(
    'SELECT id, level, affixes FROM user_artifacts WHERE id = $1 AND user_id = $2 FOR UPDATE',
    [instanceId, userId]
  )
  if (!r.rowCount) throw httpError('装备不存在', 'ARTIFACT_NOT_FOUND', 404)
  const inst = r.rows[0]
  const level = Number(inst.level)
  if (level >= MAX_LEVEL) throw httpError('已达最高强化等级', 'MAX_LEVEL', 400)

  const cost = enhanceCost(level)
  const balance = await debitLocked(client, userId, txnId, cost, 'artifact_enhance', SYSTEM_ACCOUNTS.shop, null)

  const newLevel = level + 1
  let affixes = inst.affixes || []
  if (unlockAffixAt(newLevel) && affixes.length < MAX_AFFIXES) {
    affixes = [...affixes, rollAffix(Math.random, affixes.map((a) => a.key))]
  }

  await client.query(
    'UPDATE user_artifacts SET level = $2, affixes = $3 WHERE id = $1',
    [instanceId, newLevel, JSON.stringify(affixes)]
  )
  return { instanceId, level: newLevel, cost, affixes, balance }
}

// 装备/卸下
export async function setEquipped(client, { userId, instanceId, equipped }) {
  const r = await client.query(
    'SELECT id FROM user_artifacts WHERE id = $1 AND user_id = $2',
    [instanceId, userId]
  )
  if (!r.rowCount) throw httpError('装备不存在', 'ARTIFACT_NOT_FOUND', 404)
  await client.query('UPDATE user_artifacts SET equipped = $3 WHERE id = $1', [instanceId, equipped])
  return { instanceId, equipped }
}
