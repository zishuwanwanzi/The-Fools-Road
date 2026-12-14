import { query, queryOne, withTransaction } from '../db.js'

// 幂等：写接口重复请求返回同一结果，防止超时重试导致重复扣款/发货。
// 用法见 withIdempotency。

export async function getIdempotencyResponse(userId, key) {
  const row = await queryOne(
    'SELECT response FROM idempotency_keys WHERE user_id = $1 AND key = $2',
    [userId, key]
  )
  return row ? row.response : null
}

// 事务内声明幂等键；首次返回 true，已存在返回 false（此时首请求已提交）
export async function claimIdempotency(client, userId, key, endpoint) {
  const r = await client.query(
    `INSERT INTO idempotency_keys (user_id, key, endpoint) VALUES ($1, $2, $3)
     ON CONFLICT (user_id, key) DO NOTHING RETURNING key`,
    [userId, key, endpoint]
  )
  return r.rowCount === 1
}

// 事务提交后写入响应，供重放直接返回
export async function storeIdempotencyResponse(userId, key, response) {
  await query(
    'UPDATE idempotency_keys SET response = $3 WHERE user_id = $1 AND key = $2',
    [userId, key, response]
  )
}

// 幂等包装器：fn(client) 只在新请求时执行一次。
// 返回 { replay, response } | { conflict } | { replay: false, result }
export async function withIdempotency(userId, key, endpoint, fn) {
  const cached = await getIdempotencyResponse(userId, key)
  if (cached) return { replay: true, response: cached }

  const outcome = await withTransaction(async (client) => {
    const isNew = await claimIdempotency(client, userId, key, endpoint)
    if (!isNew) return { duplicate: true }
    const result = await fn(client)
    return { duplicate: false, result }
  })

  if (outcome.duplicate) {
    const cached2 = await getIdempotencyResponse(userId, key)
    if (cached2) return { replay: true, response: cached2 }
    return { conflict: true }
  }
  return { replay: false, result: outcome.result }
}
