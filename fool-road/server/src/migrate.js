import { pool } from './db.js'

// 运行时幂等迁移：后端每次启动时执行。
//
// 关键背景（曾导致生产故障）：
//   users 表的 owner 是 postgres（超级用户），而业务连接用户 foolroad 只是数据库 owner、
//   不是表 owner，因此 foolroad 执行 `ALTER TABLE users ADD COLUMN` 会报
//   "must be owner of table users"，字段永远加不上。
// 所以这里：DDL 加字段/建索引这步只能由 postgres 用户做（deploy.sh 里用 sudo -u postgres 兜底），
// 本函数对每步单独容错——能做的做，做不了的打告警，绝不阻断启动。

async function tryQuery(sql, label) {
  try {
    await pool.query(sql)
    console.log(`[迁移] 完成：${label}`)
  } catch (e) {
    console.warn(`[迁移] 跳过：${label}（${e && e.message}）`)
  }
}

export async function runMigrations() {
  // 1. DML 回填：普通连接用户有 UPDATE 权限即可执行
  await tryQuery(
    'UPDATE users SET first_score = GREATEST(first_score, score) WHERE first_score < score',
    '回填 first_score'
  )
  await tryQuery(
    `UPDATE users u SET nickname = u.account
     WHERE u.nickname IS NULL
       AND NOT EXISTS (SELECT 1 FROM users x WHERE x.nickname = u.account AND x.id <> u.id)`,
    '回填空昵称'
  )

  // 2. 新表：foolroad 是数据库 owner，可在 public schema 建表
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS question_stats (
       id         BIGSERIAL PRIMARY KEY,
       chapter_id VARCHAR(32) NOT NULL,
       quiz_key   VARCHAR(64) NOT NULL,
       mode       VARCHAR(16),
       subject    VARCHAR(64),
       question   TEXT,
       attempts   INTEGER DEFAULT 0,
       correct    INTEGER DEFAULT 0,
       updated_at TIMESTAMPTZ DEFAULT now(),
       UNIQUE (chapter_id, quiz_key, mode)
     )`,
    '建 question_stats 表'
  )

  // 3. DDL（需 postgres 表 owner 权限）：失败仅告警，由 deploy.sh 的 sudo -u postgres 兜底
  await tryQuery(
    'ALTER TABLE users ADD COLUMN IF NOT EXISTS first_score INTEGER DEFAULT 0',
    '补 first_score 字段（需 postgres 权限）'
  )
  await tryQuery(
    'ALTER TABLE users ADD COLUMN IF NOT EXISTS score_updated_at TIMESTAMPTZ',
    '补 score_updated_at 字段（需 postgres 权限）'
  )
  await tryQuery('DROP INDEX IF EXISTS idx_users_leaderboard', '删旧排行榜索引')
  await tryQuery(
    'CREATE INDEX IF NOT EXISTS idx_users_leaderboard ON users (first_score DESC, score DESC, sequence ASC, score_updated_at ASC NULLS LAST, created_at ASC)',
    '建排行榜索引（需 postgres 权限）'
  )
}
