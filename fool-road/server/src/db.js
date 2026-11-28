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
