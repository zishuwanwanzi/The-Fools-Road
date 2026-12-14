import pg from 'pg'
import { config } from './config.js'

const { Pool } = pg

export const pool = new Pool({
  connectionString: config.databaseUrl,
  max: 10,
  idleTimeoutMillis: 30000
})

// 统一查询：返回 rows
export async function query(text, params) {
  const r = await pool.query(text, params)
  return r.rows
}

// 返回单行（不存在返回 null）
export async function queryOne(text, params) {
  const rows = await query(text, params)
  return rows[0] || null
}

// 事务封装：fn(client) 在单事务内执行，成功 COMMIT、异常 ROLLBACK。
// client 复用 pool 连接，用完自动 release。所有古灵阁写操作必须经由此函数。
export async function withTransaction(fn) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await fn(client)
    await client.query('COMMIT')
    return result
  } catch (e) {
    try { await client.query('ROLLBACK') } catch (_) { /* 回滚失败仅记录，不再覆盖原异常 */ }
    throw e
  } finally {
    client.release()
  }
}
