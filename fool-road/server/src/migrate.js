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

  // ===== 古灵阁经济系统 =====

  // 3.1 用户金币字段（DDL，需 postgres 权限，失败由 deploy.sh 兜底）
  await tryQuery('ALTER TABLE users ADD COLUMN IF NOT EXISTS coins BIGINT NOT NULL DEFAULT 0', '补 coins 字段（需 postgres 权限）')
  await tryQuery('ALTER TABLE users ADD COLUMN IF NOT EXISTS coins_frozen BIGINT NOT NULL DEFAULT 0', '补 coins_frozen 字段（需 postgres 权限）')
  await tryQuery('ALTER TABLE users ADD COLUMN IF NOT EXISTS coins_bank BIGINT NOT NULL DEFAULT 0', '补 coins_bank 字段（需 postgres 权限）')
  // 管理端一次性下发失控值（NULL = 无待下发；玩家端应用后回执清空）
  await tryQuery('ALTER TABLE users ADD COLUMN IF NOT EXISTS control_override INTEGER', '补 control_override 字段（需 postgres 权限）')

  // 3.2 新表（foolroad 有建表权限，幂等）
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS items (
       item_id    VARCHAR(64) PRIMARY KEY,
       name       VARCHAR(128) NOT NULL,
       category   VARCHAR(16) NOT NULL CHECK (category IN ('material','potion','artifact')),
       career     VARCHAR(32),
       seq        SMALLINT,
       rarity     VARCHAR(16),
       base_price BIGINT NOT NULL DEFAULT 0 CHECK (base_price >= 0)
     )`,
    '建 items 表'
  )
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS inventory (
       user_id  BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
       item_id  VARCHAR(64) NOT NULL REFERENCES items(item_id),
       quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
       PRIMARY KEY (user_id, item_id)
     )`,
    '建 inventory 表'
  )
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS escrow_items (
       id        BIGSERIAL PRIMARY KEY,
       user_id   BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
       item_id   VARCHAR(64) NOT NULL REFERENCES items(item_id),
       quantity  INTEGER NOT NULL CHECK (quantity > 0),
       ref_type  VARCHAR(16) NOT NULL CHECK (ref_type IN ('listing','auction','barter')),
       ref_id    BIGINT NOT NULL,
       created_at TIMESTAMPTZ DEFAULT now()
     )`,
    '建 escrow_items 表'
  )
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS txns (
       id              BIGSERIAL PRIMARY KEY,
       type            VARCHAR(32) NOT NULL,
       status          VARCHAR(16) NOT NULL DEFAULT 'pending',
       idempotency_key VARCHAR(128),
       created_at      TIMESTAMPTZ DEFAULT now()
     )`,
    '建 txns 表'
  )
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS coin_ledger (
       id            BIGSERIAL PRIMARY KEY,
       txn_id        BIGINT REFERENCES txns(id),
       account       VARCHAR(64) NOT NULL,
       delta         BIGINT NOT NULL,
       balance_after BIGINT,
       reason        VARCHAR(32) NOT NULL,
       ref_id        BIGINT,
       created_at    TIMESTAMPTZ DEFAULT now()
     )`,
    '建 coin_ledger 表'
  )
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS idempotency_keys (
       user_id    BIGINT NOT NULL,
       key        VARCHAR(128) NOT NULL,
       endpoint   VARCHAR(64) NOT NULL,
       response   JSONB,
       created_at TIMESTAMPTZ DEFAULT now(),
       PRIMARY KEY (user_id, key)
     )`,
    '建 idempotency_keys 表'
  )
  // 旧库若 idempotency_keys 带外键，需去掉（外键校验的 FOR KEY SHARE 会与业务 FOR UPDATE 锁升级死锁）
  await tryQuery(
    'ALTER TABLE idempotency_keys DROP CONSTRAINT IF EXISTS idempotency_keys_user_id_fkey',
    '去掉 idempotency_keys 外键'
  )
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS shop_items (
       item_id     VARCHAR(64) PRIMARY KEY REFERENCES items(item_id),
       price       BIGINT NOT NULL CHECK (price > 0),
       daily_limit INTEGER,
       sold_today  INTEGER NOT NULL DEFAULT 0,
       unlock_seq  SMALLINT DEFAULT 9,
       active      BOOLEAN DEFAULT TRUE
     )`,
    '建 shop_items 表'
  )
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS item_ledger (
       id         BIGSERIAL PRIMARY KEY,
       txn_id     BIGINT REFERENCES txns(id),
       account    VARCHAR(64) NOT NULL,
       item_id    VARCHAR(64) NOT NULL REFERENCES items(item_id),
       delta      INTEGER NOT NULL,
       reason     VARCHAR(32) NOT NULL,
       ref_id     BIGINT,
       created_at TIMESTAMPTZ DEFAULT now()
     )`,
    '建 item_ledger 表'
  )
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS chapter_rewards (
       user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
       chapter_id VARCHAR(16) NOT NULL,
       coins      BIGINT NOT NULL,
       granted_at TIMESTAMPTZ DEFAULT now(),
       PRIMARY KEY (user_id, chapter_id)
     )`,
    '建 chapter_rewards 表'
  )
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS market_listings (
       id         BIGSERIAL PRIMARY KEY,
       type       VARCHAR(16) NOT NULL DEFAULT 'listing' CHECK (type IN ('listing','buy_order','barter','auction')),
       seller_id  BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
       item_id    VARCHAR(64) NOT NULL REFERENCES items(item_id),
       quantity   INTEGER NOT NULL CHECK (quantity > 0),
       price      BIGINT NOT NULL CHECK (price >= 0),
       want_item_id VARCHAR(64) REFERENCES items(item_id),
       status     VARCHAR(16) NOT NULL DEFAULT 'active',
       expire_at  TIMESTAMPTZ,
       created_at TIMESTAMPTZ DEFAULT now()
     )`,
    '建 market_listings 表'
  )
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS auction_bids (
       id         BIGSERIAL PRIMARY KEY,
       listing_id BIGINT NOT NULL REFERENCES market_listings(id) ON DELETE CASCADE,
       bidder_id  BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
       price      BIGINT NOT NULL CHECK (price > 0),
       created_at TIMESTAMPTZ DEFAULT now()
     )`,
    '建 auction_bids 表'
  )
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS market_trades (
       id         BIGSERIAL PRIMARY KEY,
       txn_id     BIGINT REFERENCES txns(id),
       listing_id BIGINT REFERENCES market_listings(id),
       buyer_id   BIGINT REFERENCES users(id),
       seller_id  BIGINT REFERENCES users(id),
       item_id    VARCHAR(64) REFERENCES items(item_id),
       quantity   INTEGER NOT NULL,
       price      BIGINT NOT NULL,
       fee        BIGINT NOT NULL DEFAULT 0,
       created_at TIMESTAMPTZ DEFAULT now()
     )`,
    '建 market_trades 表'
  )
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS market_prices (
       item_id   VARCHAR(64) NOT NULL REFERENCES items(item_id),
       day       DATE NOT NULL DEFAULT CURRENT_DATE,
       avg_price BIGINT NOT NULL,
       volume    INTEGER NOT NULL DEFAULT 0,
       PRIMARY KEY (item_id, day)
     )`,
    '建 market_prices 表'
  )
  // market_listings 增量：旧库补 want_item_id 列 + 放宽 price 约束（易物 price=0）
  await tryQuery(
    'ALTER TABLE market_listings ADD COLUMN IF NOT EXISTS want_item_id VARCHAR(64) REFERENCES items(item_id)',
    '补 market_listings.want_item_id'
  )
  await tryQuery(
    'ALTER TABLE market_listings DROP CONSTRAINT IF EXISTS market_listings_price_check',
    '删 market_listings 旧 price 约束'
  )
  await tryQuery(
    'ALTER TABLE market_listings ADD CONSTRAINT market_listings_price_check CHECK (price >= 0)',
    '放宽 market_listings price 约束'
  )
  await tryQuery(
    'ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_ip VARCHAR(45)',
    '补 users.last_login_ip（需 postgres 权限）'
  )
  await tryQuery(
    'ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar VARCHAR(255)',
    '补 users.avatar（需 postgres 权限）'
  )
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS risk_events (
       id         BIGSERIAL PRIMARY KEY,
       user_id    BIGINT,
       kind       VARCHAR(32) NOT NULL,
       detail     JSONB DEFAULT '{}'::jsonb,
       created_at TIMESTAMPTZ DEFAULT now()
     )`,
    '建 risk_events 表'
  )
  // 旧库若 risk_events 带外键，需去掉（外键会在风控写入时与业务行锁自死锁）
  await tryQuery(
    'ALTER TABLE risk_events DROP CONSTRAINT IF EXISTS risk_events_user_id_fkey',
    '去掉 risk_events 外键'
  )

  // 巅峰对决成绩表
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS duel_results (
       id         BIGSERIAL PRIMARY KEY,
       config_id  BIGINT NOT NULL REFERENCES duel_configs(id) ON DELETE CASCADE,
       user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
       score      INTEGER NOT NULL DEFAULT 0,
       correct    INTEGER NOT NULL DEFAULT 0,
       total      INTEGER NOT NULL DEFAULT 0,
       elapsed_ms INTEGER NOT NULL DEFAULT 0,
       created_at TIMESTAMPTZ DEFAULT now()
     )`,
    '建 duel_results 表'
  )
  await tryQuery(
    'CREATE INDEX IF NOT EXISTS idx_duel_results_rank ON duel_results (config_id, score DESC, elapsed_ms ASC)',
    '建对决成绩索引'
  )

  // 社区：帖子加分区/标签，新增回复/点赞/通知表
  await tryQuery('ALTER TABLE posts ADD COLUMN IF NOT EXISTS board VARCHAR(32) DEFAULT \'综合交流\'', '补 posts.board')
  await tryQuery("ALTER TABLE posts ADD COLUMN IF NOT EXISTS tags JSONB DEFAULT '[]'::jsonb", '补 posts.tags')
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS post_replies (
       id         BIGSERIAL PRIMARY KEY,
       post_id    BIGINT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
       parent_id  BIGINT REFERENCES post_replies(id) ON DELETE CASCADE,
       account    VARCHAR(64),
       user_id    BIGINT REFERENCES users(id) ON DELETE SET NULL,
       nickname   VARCHAR(24),
       content    TEXT NOT NULL,
       status     VARCHAR(16) DEFAULT 'pending',
       review_remark TEXT,
       reviewed_at TIMESTAMPTZ,
       created_at TIMESTAMPTZ DEFAULT now()
     )`,
    '建 post_replies 表'
  )
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS post_likes (
       post_id    BIGINT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
       user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
       created_at TIMESTAMPTZ DEFAULT now(),
       PRIMARY KEY (post_id, user_id)
     )`,
    '建 post_likes 表'
  )
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS notifications (
       id         BIGSERIAL PRIMARY KEY,
       user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
       kind       VARCHAR(16) NOT NULL,
       post_id    BIGINT REFERENCES posts(id) ON DELETE CASCADE,
       content    TEXT,
       read       BOOLEAN DEFAULT FALSE,
       created_at TIMESTAMPTZ DEFAULT now()
     )`,
    '建 notifications 表'
  )

  // ===== 任务系统 =====
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS tasks (
       id           TEXT PRIMARY KEY,
       type         VARCHAR(16) NOT NULL CHECK (type IN ('main','side','daily')),
       title        VARCHAR(64) NOT NULL,
       description  TEXT NOT NULL,
       event        VARCHAR(32) NOT NULL,
       param        VARCHAR(32),
       target       INTEGER NOT NULL DEFAULT 1 CHECK (target > 0),
       reward_coins BIGINT NOT NULL DEFAULT 0 CHECK (reward_coins >= 0),
       reward_items JSONB NOT NULL DEFAULT '[]'::jsonb,
       sort_order   INTEGER NOT NULL DEFAULT 0
     )`,
    '建 tasks 表'
  )
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS user_tasks (
       user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
       task_id    TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
       progress   INTEGER NOT NULL DEFAULT 0,
       claimed_at TIMESTAMPTZ,
       PRIMARY KEY (user_id, task_id)
     )`,
    '建 user_tasks 表'
  )

  // ===== 装备强化系统 =====
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS user_artifacts (
       id          BIGSERIAL PRIMARY KEY,
       user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
       artifact_id VARCHAR(32) NOT NULL,
       level       INTEGER NOT NULL DEFAULT 1 CHECK (level >= 1),
       affixes     JSONB NOT NULL DEFAULT '[]'::jsonb,
       equipped    BOOLEAN NOT NULL DEFAULT FALSE,
       created_at  TIMESTAMPTZ DEFAULT now()
     )`,
    '建 user_artifacts 表'
  )
  await tryQuery(
    'CREATE INDEX IF NOT EXISTS idx_user_artifacts_user ON user_artifacts (user_id)',
    '建 user_artifacts 索引'
  )

  // ===== 抽卡系统 =====
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS user_gacha (
       user_id      BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
       pity         INTEGER NOT NULL DEFAULT 0,
       total_pulls  INTEGER NOT NULL DEFAULT 0,
       legend_pulls INTEGER NOT NULL DEFAULT 0,
       updated_at   TIMESTAMPTZ DEFAULT now()
     )`,
    '建 user_gacha 表'
  )
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS gacha_history (
       id         BIGSERIAL PRIMARY KEY,
       user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
       item_id    VARCHAR(64) NOT NULL,
       item_name  VARCHAR(128) NOT NULL,
       rarity     VARCHAR(16) NOT NULL,
       created_at TIMESTAMPTZ DEFAULT now()
     )`,
    '建 gacha_history 表'
  )
  await tryQuery(
    'CREATE INDEX IF NOT EXISTS idx_gacha_history_user ON gacha_history (user_id, created_at DESC)',
    '建 gacha_history 索引'
  )

  // ===== 好友与组队系统 =====
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS friend_requests (
       id         BIGSERIAL PRIMARY KEY,
       from_user  BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
       to_user    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
       status     VARCHAR(16) NOT NULL DEFAULT 'pending',
       created_at TIMESTAMPTZ DEFAULT now(),
       UNIQUE (from_user, to_user)
     )`,
    '建 friend_requests 表'
  )
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS friendships (
       id         BIGSERIAL PRIMARY KEY,
       user_a     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
       user_b     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
       created_at TIMESTAMPTZ DEFAULT now(),
       UNIQUE (user_a, user_b)
     )`,
    '建 friendships 表'
  )
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS teams (
       id         BIGSERIAL PRIMARY KEY,
       name       VARCHAR(64) NOT NULL,
       leader_id  BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
       status     VARCHAR(16) NOT NULL DEFAULT 'active',
       created_at TIMESTAMPTZ DEFAULT now()
     )`,
    '建 teams 表'
  )
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS team_members (
       team_id   BIGINT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
       user_id   BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
       joined_at TIMESTAMPTZ DEFAULT now(),
       PRIMARY KEY (team_id, user_id)
     )`,
    '建 team_members 表'
  )
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS team_sessions (
       id          BIGSERIAL PRIMARY KEY,
       team_id     BIGINT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
       target      INTEGER NOT NULL DEFAULT 10,
       correct     INTEGER NOT NULL DEFAULT 0,
       status      VARCHAR(16) NOT NULL DEFAULT 'active',
       created_at  TIMESTAMPTZ DEFAULT now(),
       finished_at TIMESTAMPTZ
     )`,
    '建 team_sessions 表'
  )
  await tryQuery(
    'CREATE INDEX IF NOT EXISTS idx_team_sessions_team ON team_sessions (team_id, created_at DESC)',
    '建 team_sessions 索引'
  )

  // ===== AI 知识追踪（DKT 掌握度） =====
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS knowledge_mastery (
       user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
       kp_id      VARCHAR(32) NOT NULL,
       mastery    REAL NOT NULL DEFAULT 0.5,
       updated_at TIMESTAMPTZ DEFAULT now(),
       PRIMARY KEY (user_id, kp_id)
     )`,
    '建 knowledge_mastery 表'
  )
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS mastery_events (
       id         BIGSERIAL PRIMARY KEY,
       user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
       kp_id      VARCHAR(32) NOT NULL,
       correct    BOOLEAN NOT NULL,
       created_at TIMESTAMPTZ DEFAULT now()
     )`,
    '建 mastery_events 表'
  )
  await tryQuery(
    'CREATE INDEX IF NOT EXISTS idx_mastery_events_user ON mastery_events (user_id, id)',
    '建 mastery_events 索引'
  )

  // ===== AI 服务游戏机制：错题本间隔重复 / 对决 Elo / 自适应出题 IRT =====
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS wrong_book (
       id            BIGSERIAL PRIMARY KEY,
       user_id       BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
       chapter_id    VARCHAR(32) NOT NULL,
       quiz_key      VARCHAR(64) NOT NULL,
       mode          VARCHAR(16),
       subject       VARCHAR(64),
       question      TEXT,
       wrong_count   INTEGER NOT NULL DEFAULT 1,
       mastery       INTEGER NOT NULL DEFAULT 0,
       mastered      BOOLEAN NOT NULL DEFAULT FALSE,
       ease          REAL NOT NULL DEFAULT 2.5,
       interval_days REAL NOT NULL DEFAULT 0,
       repetitions   INTEGER NOT NULL DEFAULT 0,
       due_at        TIMESTAMPTZ DEFAULT now(),
       created_at    TIMESTAMPTZ DEFAULT now(),
       UNIQUE (user_id, chapter_id, quiz_key, mode)
     )`,
    '建 wrong_book 表'
  )
  await tryQuery(
    'CREATE INDEX IF NOT EXISTS idx_wrong_book_due ON wrong_book (user_id, mastered, due_at)',
    '建 wrong_book 索引'
  )
  // wrong_book 补完整题目字段（供前端重做时本地判分）
  await tryQuery("ALTER TABLE wrong_book ADD COLUMN IF NOT EXISTS options JSONB DEFAULT '[]'::jsonb", '补 wrong_book.options')
  await tryQuery("ALTER TABLE wrong_book ADD COLUMN IF NOT EXISTS answer JSONB", '补 wrong_book.answer')
  await tryQuery("ALTER TABLE wrong_book ADD COLUMN IF NOT EXISTS explain TEXT", '补 wrong_book.explain')
  await tryQuery("ALTER TABLE wrong_book ADD COLUMN IF NOT EXISTS type VARCHAR(16) DEFAULT 'choice'", '补 wrong_book.type')
  // 订正门槛由 3 次调整为 2 次：历史 mastery 已达 2 但未标记 mastered 的卡片补齐标记
  await tryQuery(
    'UPDATE wrong_book SET mastered = TRUE WHERE mastery >= 2 AND mastered = FALSE',
    '补订正完成标记（门槛 2 次）'
  )
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS duel_ratings (
       user_id    BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
       rating     REAL NOT NULL DEFAULT 1500,
       matches    INTEGER NOT NULL DEFAULT 0,
       wins       INTEGER NOT NULL DEFAULT 0,
       updated_at TIMESTAMPTZ DEFAULT now()
     )`,
    '建 duel_ratings 表'
  )
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS ability_estimates (
       user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
       subject    VARCHAR(64) NOT NULL,
       theta      REAL NOT NULL DEFAULT 0,
       updated_at TIMESTAMPTZ DEFAULT now(),
       PRIMARY KEY (user_id, subject)
     )`,
    '建 ability_estimates 表'
  )
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS user_question_attempts (
       id            BIGSERIAL PRIMARY KEY,
       user_id       BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
       chapter_id    VARCHAR(32) NOT NULL,
       quiz_key      VARCHAR(64) NOT NULL,
       mode          VARCHAR(16),
       subject       VARCHAR(64),
       correct_count INTEGER NOT NULL DEFAULT 0,
       wrong_count   INTEGER NOT NULL DEFAULT 0,
       created_at    TIMESTAMPTZ DEFAULT now(),
       updated_at    TIMESTAMPTZ DEFAULT now(),
       UNIQUE (user_id, chapter_id, quiz_key, mode)
     )`,
    '建 user_question_attempts 表'
  )
  await tryQuery(
    'CREATE INDEX IF NOT EXISTS idx_user_question_attempts_user ON user_question_attempts (user_id, subject)',
    '建 user_question_attempts 索引'
  )

  // ===== 古灵阁大型交易系统：部分成交 =====
  await tryQuery(
    'ALTER TABLE market_listings ADD COLUMN IF NOT EXISTS filled_qty INTEGER NOT NULL DEFAULT 0',
    '补 market_listings.filled_qty'
  )

  // ===== 古灵阁大型交易系统：购物车 + 订单 + 收藏 + 折扣 =====
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS cart_items (
       user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
       item_id    VARCHAR(64) NOT NULL REFERENCES items(item_id),
       quantity   INTEGER NOT NULL CHECK (quantity > 0),
       created_at TIMESTAMPTZ DEFAULT now(),
       PRIMARY KEY (user_id, item_id)
     )`,
    '建 cart_items 表'
  )
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS orders (
       id           BIGSERIAL PRIMARY KEY,
       user_id      BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
       status       VARCHAR(16) NOT NULL DEFAULT 'pending',
       total_amount BIGINT NOT NULL DEFAULT 0,
       created_at   TIMESTAMPTZ DEFAULT now(),
       paid_at      TIMESTAMPTZ,
       cancelled_at TIMESTAMPTZ
     )`,
    '建 orders 表'
  )
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS order_items (
       id         BIGSERIAL PRIMARY KEY,
       order_id   BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
       item_id    VARCHAR(64) NOT NULL,
       name       VARCHAR(128) NOT NULL,
       quantity   INTEGER NOT NULL,
       unit_price BIGINT NOT NULL
     )`,
    '建 order_items 表'
  )
  await tryQuery(
    'CREATE INDEX IF NOT EXISTS idx_orders_user ON orders (user_id, created_at DESC)',
    '建 orders 索引'
  )
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS watchlist (
       user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
       item_id    VARCHAR(64) NOT NULL REFERENCES items(item_id),
       created_at TIMESTAMPTZ DEFAULT now(),
       PRIMARY KEY (user_id, item_id)
     )`,
    '建 watchlist 表'
  )
  await tryQuery(
    'ALTER TABLE shop_items ADD COLUMN IF NOT EXISTS discount_price BIGINT',
    '补 shop_items.discount_price'
  )
  await tryQuery(
    'ALTER TABLE shop_items ADD COLUMN IF NOT EXISTS discount_until TIMESTAMPTZ',
    '补 shop_items.discount_until'
  )

  // ===== 找回密码（验证码） =====
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS password_resets (
       id         BIGSERIAL PRIMARY KEY,
       account    VARCHAR(64) NOT NULL,
       code       VARCHAR(16) NOT NULL,
       expires_at TIMESTAMPTZ NOT NULL,
       attempts   INTEGER NOT NULL DEFAULT 0,
       used       BOOLEAN NOT NULL DEFAULT FALSE,
       created_at TIMESTAMPTZ DEFAULT now(),
       UNIQUE (account)
     )`,
    '建 password_resets 表'
  )

  // ===== 公会系统 =====
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS guilds (
       id                BIGSERIAL PRIMARY KEY,
       name              VARCHAR(64) NOT NULL UNIQUE,
       leader_id         BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
       motto             VARCHAR(128),
       announcement      TEXT,
       level             INTEGER NOT NULL DEFAULT 1,
       total_contribution BIGINT NOT NULL DEFAULT 0,
       created_at        TIMESTAMPTZ DEFAULT now()
     )`,
    '建 guilds 表'
  )
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS guild_members (
       guild_id     BIGINT NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
       user_id      BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
       role         VARCHAR(16) NOT NULL DEFAULT 'member',
       contribution BIGINT NOT NULL DEFAULT 0,
       joined_at    TIMESTAMPTZ DEFAULT now(),
       PRIMARY KEY (guild_id, user_id)
     )`,
    '建 guild_members 表'
  )
  await tryQuery(
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_guild_members_user ON guild_members (user_id)',
    '建 guild_members 一人一公会索引'
  )
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS guild_applications (
       id         BIGSERIAL PRIMARY KEY,
       guild_id   BIGINT NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
       user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
       message    VARCHAR(255),
       status     VARCHAR(16) NOT NULL DEFAULT 'pending',
       created_at TIMESTAMPTZ DEFAULT now()
     )`,
    '建 guild_applications 表'
  )
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS guild_logs (
       id         BIGSERIAL PRIMARY KEY,
       guild_id   BIGINT NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
       user_id    BIGINT,
       action     VARCHAR(32) NOT NULL,
       detail     TEXT,
       created_at TIMESTAMPTZ DEFAULT now()
     )`,
    '建 guild_logs 表'
  )

  // ===== 赛季系统 =====
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS seasons (
       id         BIGSERIAL PRIMARY KEY,
       name       VARCHAR(64) NOT NULL,
       start_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
       end_at     TIMESTAMPTZ,
       status     VARCHAR(16) NOT NULL DEFAULT 'active',
       created_at TIMESTAMPTZ DEFAULT now()
     )`,
    '建 seasons 表'
  )
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS season_rankings (
       id          BIGSERIAL PRIMARY KEY,
       season_id   BIGINT NOT NULL REFERENCES seasons(id) ON DELETE CASCADE,
       user_id     BIGINT NOT NULL,
       rank        INTEGER NOT NULL,
       score       BIGINT NOT NULL DEFAULT 0,
       first_score BIGINT NOT NULL DEFAULT 0,
       nickname    VARCHAR(64),
       profession  VARCHAR(64),
       sequence    SMALLINT,
       created_at  TIMESTAMPTZ DEFAULT now(),
       UNIQUE (season_id, user_id)
     )`,
    '建 season_rankings 表'
  )
  await tryQuery(
    'CREATE INDEX IF NOT EXISTS idx_season_rankings ON season_rankings (season_id, rank)',
    '建 season_rankings 索引'
  )

  // ===== 赛季奖励发放 =====
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS season_rewards (
       id         BIGSERIAL PRIMARY KEY,
       season_id  BIGINT NOT NULL REFERENCES seasons(id) ON DELETE CASCADE,
       user_id    BIGINT NOT NULL,
       rank       INTEGER NOT NULL,
       coins      BIGINT NOT NULL,
       granted_at TIMESTAMPTZ DEFAULT now(),
       UNIQUE (season_id, user_id)
     )`,
    '建 season_rewards 表'
  )

  // ===== 成就系统 =====
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS user_achievements (
       user_id        BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
       achievement_id VARCHAR(32) NOT NULL,
       unlocked_at    TIMESTAMPTZ DEFAULT now(),
       PRIMARY KEY (user_id, achievement_id)
     )`,
    '建 user_achievements 表'
  )

  // ===== 古灵阁深化：优惠券 / 秒杀 / 交易评价 =====
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS coupons (
       id         BIGSERIAL PRIMARY KEY,
       name       VARCHAR(64) NOT NULL,
       type       VARCHAR(16) NOT NULL DEFAULT 'reduce',
       value      BIGINT NOT NULL,
       min_spend  BIGINT NOT NULL DEFAULT 0,
       total      INTEGER NOT NULL,
       remaining  INTEGER NOT NULL,
       expire_at  TIMESTAMPTZ,
       active     BOOLEAN DEFAULT TRUE,
       created_at TIMESTAMPTZ DEFAULT now()
     )`,
    '建 coupons 表'
  )
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS user_coupons (
       id         BIGSERIAL PRIMARY KEY,
       user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
       coupon_id  BIGINT NOT NULL REFERENCES coupons(id) ON DELETE CASCADE,
       used       BOOLEAN NOT NULL DEFAULT FALSE,
       claimed_at TIMESTAMPTZ DEFAULT now(),
       used_at    TIMESTAMPTZ,
       UNIQUE (user_id, coupon_id)
     )`,
    '建 user_coupons 表'
  )
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS flash_sales (
       id          BIGSERIAL PRIMARY KEY,
       item_id     VARCHAR(64) NOT NULL REFERENCES items(item_id),
       flash_price BIGINT NOT NULL,
       stock       INTEGER NOT NULL,
       sold        INTEGER NOT NULL DEFAULT 0,
       start_at    TIMESTAMPTZ NOT NULL,
       end_at      TIMESTAMPTZ NOT NULL,
       active      BOOLEAN DEFAULT TRUE
     )`,
    '建 flash_sales 表'
  )
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS trade_reviews (
       id          BIGSERIAL PRIMARY KEY,
       trade_id    BIGINT NOT NULL REFERENCES market_trades(id) ON DELETE CASCADE,
       reviewer_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
       rating      INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
       comment     TEXT,
       created_at  TIMESTAMPTZ DEFAULT now(),
       UNIQUE (trade_id, reviewer_id)
     )`,
    '建 trade_reviews 表'
  )
  await tryQuery(
    'CREATE INDEX IF NOT EXISTS idx_trade_reviews_trade ON trade_reviews (trade_id)',
    '建 trade_reviews 索引'
  )

  // ===== 古灵阁股票高级机制：止损单 / 做空 =====
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS stop_orders (
       id           BIGSERIAL PRIMARY KEY,
       user_id      BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
       item_id      VARCHAR(64) NOT NULL REFERENCES items(item_id),
       quantity     INTEGER NOT NULL,
       stop_price   BIGINT NOT NULL,
       status       VARCHAR(16) NOT NULL DEFAULT 'active',
       created_at   TIMESTAMPTZ DEFAULT now(),
       triggered_at TIMESTAMPTZ
     )`,
    '建 stop_orders 表'
  )
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS short_positions (
       id            BIGSERIAL PRIMARY KEY,
       user_id       BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
       item_id       VARCHAR(64) NOT NULL REFERENCES items(item_id),
       quantity      INTEGER NOT NULL,
       entry_price   BIGINT NOT NULL,
       margin        BIGINT NOT NULL,
       sell_proceeds BIGINT NOT NULL,
       status        VARCHAR(16) NOT NULL DEFAULT 'open',
       opened_at     TIMESTAMPTZ DEFAULT now(),
       closed_at     TIMESTAMPTZ
     )`,
    '建 short_positions 表'
  )
  // ===== 无尽试炼（爬塔）进度 =====
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS tower_progress (
       user_id       BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
       highest_floor INTEGER NOT NULL DEFAULT 0,
       total_clears  INTEGER NOT NULL DEFAULT 0,
       updated_at    TIMESTAMPTZ DEFAULT now()
     )`,
    '建 tower_progress 表'
  )

  // ===== 常驻服务/权益（如晋升仪式VIP服务）=====
  // 一次性购买、账号级永久生效；主键天然防重复开通。
  await tryQuery(
    `CREATE TABLE IF NOT EXISTS user_services (
       user_id      BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
       service_key  VARCHAR(64) NOT NULL,
       price        BIGINT      NOT NULL DEFAULT 0,
       purchased_at TIMESTAMPTZ DEFAULT now(),
       PRIMARY KEY (user_id, service_key)
     )`,
    '建 user_services 表'
  )

  // escrow_items.ref_type 允许止损单托管
  await tryQuery(
    "ALTER TABLE escrow_items DROP CONSTRAINT IF EXISTS escrow_items_ref_type_check",
    '删 escrow_items 旧 ref_type 约束'
  )
  await tryQuery(
    "ALTER TABLE escrow_items ADD CONSTRAINT escrow_items_ref_type_check CHECK (ref_type IN ('listing','auction','barter','stop_order'))",
    '加 escrow_items 新 ref_type 约束'
  )
}
