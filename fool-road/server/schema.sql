-- =============================================================
-- 《愚者之路》数据库 Schema  v2.0
-- 数据库：PostgreSQL 16
-- 覆盖：玩家账号 / 存档 / 积分排行榜  +  管理者模式全部模块
-- （数据总览 / 学习分析 / 题库管理 / 社区审核 / 公告发布 /
--   巅峰对决 / 数值配置 / 审计日志 / 用户封禁 / 重置密码）
--
-- 首次建库建用户（在服务器上执行一次）：
--   sudo -u postgres psql -c "CREATE USER foolroad WITH PASSWORD '强密码';"
--   sudo -u postgres psql -c "CREATE DATABASE foolroad OWNER foolroad;"
-- 然后执行本文件：
--   psql -U foolroad -d foolroad -f schema.sql
-- =============================================================

-- ---------- 1. 玩家账号 ----------
CREATE TABLE IF NOT EXISTS users (
  id               BIGSERIAL PRIMARY KEY,
  account          VARCHAR(64)  UNIQUE NOT NULL,  -- 登录账号（手机/邮箱/自定义，6-20 位）
  password_hash    TEXT         NOT NULL,         -- bcrypt 哈希，绝不明文
  nickname         VARCHAR(24)  UNIQUE,           -- 展示昵称（2-12 字符，全服唯一）
  modern_identity  VARCHAR(64),
  tarot_identity   VARCHAR(64),                   -- 22 张大阿卡纳之一
  profession       VARCHAR(32),                   -- 8 选 1
  mode             VARCHAR(16)  DEFAULT 'learn',  -- learn / fun
  difficulty       VARCHAR(16)  DEFAULT 'casual', -- casual / hardcore
  sequence         SMALLINT     DEFAULT 9,        -- 序列（9 最低，0 最高）
  score            INTEGER      DEFAULT 0,        -- 积分（只增不减，服务端计算）
  first_score      INTEGER      DEFAULT 0,        -- 第一次作答总分（排行榜第一排序依据，防重复刷题）
  score_updated_at TIMESTAMPTZ,                   -- 最近一次积分变动时间（同分排序）
  banned           BOOLEAN      DEFAULT FALSE,    -- 封禁
  ban_reason       TEXT,
  last_login_at    TIMESTAMPTZ,
  created_at       TIMESTAMPTZ  DEFAULT now(),    -- 注册时间（同分排序末位）
  updated_at       TIMESTAMPTZ  DEFAULT now()
);
-- 排行榜排序：第一次作答总分降序 -> 积分降序 -> 序列高者 -> 达分时间早者 -> 注册早者
CREATE INDEX IF NOT EXISTS idx_users_leaderboard
  ON users (first_score DESC, score DESC, sequence ASC, score_updated_at ASC NULLS LAST, created_at ASC);
-- 封禁查询
CREATE INDEX IF NOT EXISTS idx_users_banned ON users (banned);

-- ---------- 2. 积分流水（防作弊 / 审计 / 排行数据来源） ----------
CREATE TABLE IF NOT EXISTS score_events (
  id         BIGSERIAL PRIMARY KEY,
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event_type VARCHAR(32) NOT NULL, -- quiz_easy/quiz_mid/quiz_hard/chapter_clear/history_echo/ascension/boss/combo
  points     INTEGER NOT NULL,
  meta       JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_score_events_user ON score_events (user_id, created_at);

-- ---------- 3. 云端存档 ----------
CREATE TABLE IF NOT EXISTS saves (
  user_id    BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  progress   VARCHAR(32) DEFAULT 'opening',
  data       JSONB NOT NULL DEFAULT '{}'::jsonb, -- 整份游戏状态
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- ---------- 4. 管理员账号 ----------
CREATE TABLE IF NOT EXISTS admins (
  id            BIGSERIAL PRIMARY KEY,
  account       VARCHAR(64) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,                    -- bcrypt
  created_at    TIMESTAMPTZ DEFAULT now(),
  updated_at    TIMESTAMPTZ DEFAULT now()
);

-- ---------- 5. 审计日志 ----------
CREATE TABLE IF NOT EXISTS audit_logs (
  id         BIGSERIAL PRIMARY KEY,
  admin_id   VARCHAR(64),
  action     VARCHAR(64) NOT NULL,   -- 登录/退出/公告/社区审核/题库管理/数值配置/用户封禁/重置密码...
  detail     JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs (created_at DESC);

-- ---------- 6. 公告 ----------
CREATE TABLE IF NOT EXISTS announcements (
  id         BIGSERIAL PRIMARY KEY,
  title      VARCHAR(128) NOT NULL,
  content    TEXT,
  status     VARCHAR(16) DEFAULT 'draft',   -- draft / published
  pinned     BOOLEAN DEFAULT FALSE,          -- 置顶
  end_at     TIMESTAMPTZ,                    -- 过期时间（空 = 长期有效）
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_announce_active ON announcements (status, end_at);

-- ---------- 7. 社区帖子 ----------
CREATE TABLE IF NOT EXISTS posts (
  id           BIGSERIAL PRIMARY KEY,
  account      VARCHAR(64),                    -- 发帖账号（冗余展示）
  user_id      BIGINT REFERENCES users(id) ON DELETE SET NULL,
  nickname     VARCHAR(24),
  content      TEXT NOT NULL,
  status       VARCHAR(16) DEFAULT 'pending',  -- pending / published / rejected / deleted
  review_remark TEXT,
  reviewed_at  TIMESTAMPTZ,
  created_at   TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_posts_status ON posts (status, created_at DESC);

-- ---------- 8. 巅峰对决配置 ----------
CREATE TABLE IF NOT EXISTS duel_configs (
  id         BIGSERIAL PRIMARY KEY,
  status     VARCHAR(16) DEFAULT 'draft',   -- draft / published
  end_at     TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- ---------- 9. 巅峰对决题目 ----------
CREATE TABLE IF NOT EXISTS duel_questions (
  id         BIGSERIAL PRIMARY KEY,
  config_id  BIGINT REFERENCES duel_configs(id) ON DELETE CASCADE,
  sort_order INTEGER DEFAULT 0,
  content    JSONB NOT NULL,   -- { question, options, answer, explain, subject, ... }
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ---------- 10. 题库覆盖（管理员改题） ----------
CREATE TABLE IF NOT EXISTS quiz_overrides (
  id         BIGSERIAL PRIMARY KEY,
  chapter_id VARCHAR(32) NOT NULL,
  quiz_key   VARCHAR(64) NOT NULL,
  mode       VARCHAR(16),
  payload    JSONB NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (chapter_id, quiz_key, mode)
);

-- ---------- 11. 每题正确率统计（全服聚合，学习分析模块） ----------
CREATE TABLE IF NOT EXISTS question_stats (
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
);

-- ---------- 12. 数值配置 / 热更新（key-value） ----------
CREATE TABLE IF NOT EXISTS admin_config (
  key        VARCHAR(64) PRIMARY KEY,
  value      JSONB NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 初始化默认数值配置（与前端 DEFAULT_TUNING 对齐）
INSERT INTO admin_config (key, value) VALUES
  ('tuning', '{"spiritualityMax":100,"lossOfControlMax":100,"scoreMultiplier":1,"comboCap":1000}')
ON CONFLICT (key) DO NOTHING;

-- =============================================================
-- 增量迁移（已有库升级时执行一次）
-- 1) 新增「第一次作答总分」字段
-- 2) 重建排行榜索引，改为以 first_score 优先
-- =============================================================
-- ALTER TABLE users ADD COLUMN IF NOT EXISTS first_score INTEGER DEFAULT 0;
-- UPDATE users SET first_score = GREATEST(first_score, score)
--   WHERE first_score < score;   -- 老玩家以现有积分为初始首答分
-- DROP INDEX IF EXISTS idx_users_leaderboard;
-- CREATE INDEX idx_users_leaderboard
--   ON users (first_score DESC, score DESC, sequence ASC, score_updated_at ASC NULLS LAST, created_at ASC);
