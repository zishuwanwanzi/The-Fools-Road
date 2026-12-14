// 任务服务：任务定义 + 玩家进度 + 奖励发放。
// 奖励是金币/物品（价值转移），因此领取必须走服务端事务 + 钱包/物品服务，保证复式记账与幂等。
// 进度由前端上报游戏事件（答对/通关/晋升/连击/购买）累加，服务端只做匹配与封顶。
import { query, queryOne } from '../db.js'
import { httpError } from './errors.js'
import { lockUser, creditLocked, SYSTEM_ACCOUNTS } from './wallet.js'
import { grantItem } from './inventory.js'

// 列出某用户的全部任务 + 进度（进度封顶于 target，供前端展示进度条）
export async function listTasks(userId) {
  const rows = await query(
    `SELECT t.id, t.type, t.title, t.description, t.event, t.target,
            t.reward_coins AS "rewardCoins", t.reward_items AS "rewardItems",
            LEAST(COALESCE(ut.progress, 0), t.target) AS progress,
            (ut.claimed_at IS NOT NULL) AS claimed
     FROM tasks t
     LEFT JOIN user_tasks ut ON ut.task_id = t.id AND ut.user_id = $1
     ORDER BY t.sort_order, t.id`,
    [userId]
  )
  return rows.map((r) => ({
    ...r,
    target: Number(r.target),
    progress: Number(r.progress),
    rewardCoins: Number(r.rewardCoins),
    claimable: !r.claimed && Number(r.progress) >= Number(r.target)
  }))
}

// 上报事件：把匹配该事件（event + 可选 param）的任务进度 +count
export async function reportEvent(userId, event, param, count = 1) {
  await query(
    `INSERT INTO user_tasks (user_id, task_id, progress)
     SELECT $1, t.id, $4
     FROM tasks t
     WHERE t.event = $2 AND (t.param IS NULL OR t.param = $3)
     ON CONFLICT (user_id, task_id)
     DO UPDATE SET progress = user_tasks.progress + $4`,
    [userId, event, param || null, Math.max(1, Math.floor(Number(count) || 1))]
  )
}

// 领取任务奖励（事务内，幂等：claimed_at 标记 + 用户行锁防并发重复领取）
export async function claimTask(client, { userId, taskId, txnId }) {
  // 先锁用户行，防并发重复领取（固定锁顺序：用户 → 任务）
  await lockUser(client, userId)

  const t = await client.query(
    'SELECT id, target, reward_coins, reward_items FROM tasks WHERE id = $1',
    [taskId]
  )
  if (!t.rowCount) throw httpError('任务不存在', 'TASK_NOT_FOUND', 404)
  const task = t.rows[0]

  const ut = await client.query(
    'SELECT progress, claimed_at FROM user_tasks WHERE user_id = $1 AND task_id = $2 FOR UPDATE',
    [userId, taskId]
  )
  const progress = ut.rowCount ? Number(ut.rows[0].progress) : 0
  if (ut.rowCount && ut.rows[0].claimed_at) throw httpError('任务已领取', 'TASK_ALREADY_CLAIMED', 400)
  if (progress < Number(task.target)) throw httpError('任务尚未完成', 'TASK_NOT_COMPLETE', 400)

  // 标记已领取
  await client.query(
    `INSERT INTO user_tasks (user_id, task_id, progress, claimed_at)
     VALUES ($1, $2, $3, now())
     ON CONFLICT (user_id, task_id)
     DO UPDATE SET claimed_at = now()`,
    [userId, taskId, progress]
  )

  // 发放金币奖励（复式记账：用户 +、系统 faucet −）
  let balance = null
  if (Number(task.reward_coins) > 0) {
    balance = await creditLocked(client, userId, txnId, Number(task.reward_coins), 'task_reward', SYSTEM_ACCOUNTS.faucet, null)
  }
  // 发放物品奖励
  const items = task.reward_items || []
  for (const it of items) {
    await grantItem(client, userId, it.itemId, it.qty, txnId, 'task_reward')
  }

  return { taskId, rewardCoins: Number(task.reward_coins), rewardItems: items, balance }
}
