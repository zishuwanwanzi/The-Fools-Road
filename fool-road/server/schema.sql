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
  avatar           VARCHAR(255),                   -- 头像（上传文件路径，预设图则为空）
  last_login_at    TIMESTAMPTZ,
  last_login_ip    VARCHAR(45),                    -- 最近登录 IP（风控：同 IP 关联检测）
  created_at       TIMESTAMPTZ  DEFAULT now(),    -- 注册时间（同分排序末位）
  updated_at       TIMESTAMPTZ  DEFAULT now(),
  -- 古灵阁经济系统（金币与积分物理隔离，BIGINT 禁止浮点）
  coins            BIGINT       NOT NULL DEFAULT 0 CHECK (coins >= 0),        -- 钱包
  coins_frozen     BIGINT       NOT NULL DEFAULT 0 CHECK (coins_frozen >= 0), -- 托管中
  coins_bank       BIGINT       NOT NULL DEFAULT 0 CHECK (coins_bank >= 0)    -- 金库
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
  board        VARCHAR(32) DEFAULT '综合交流', -- 学科分区（SRS FR-021）
  tags         JSONB DEFAULT '[]'::jsonb,       -- 类型标签数组
  content      TEXT NOT NULL,
  status       VARCHAR(16) DEFAULT 'pending',  -- pending / published / rejected / deleted
  review_remark TEXT,
  reviewed_at  TIMESTAMPTZ,
  created_at   TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_posts_status ON posts (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_board ON posts (board, status, created_at DESC);

-- 7b. 帖子回复（多级：parent_id 自引用）
CREATE TABLE IF NOT EXISTS post_replies (
  id           BIGSERIAL PRIMARY KEY,
  post_id      BIGINT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  parent_id    BIGINT REFERENCES post_replies(id) ON DELETE CASCADE,
  account      VARCHAR(64),
  user_id      BIGINT REFERENCES users(id) ON DELETE SET NULL,
  nickname     VARCHAR(24),
  content      TEXT NOT NULL,
  status       VARCHAR(16) DEFAULT 'pending',  -- pending / published / rejected / deleted
  review_remark TEXT,
  reviewed_at  TIMESTAMPTZ,
  created_at   TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_replies_post ON post_replies (post_id, status, created_at);

-- 7c. 帖子点赞
CREATE TABLE IF NOT EXISTS post_likes (
  post_id    BIGINT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);

-- 7d. 站内通知（回复/点赞/审核结果）
CREATE TABLE IF NOT EXISTS notifications (
  id         BIGSERIAL PRIMARY KEY,
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind       VARCHAR(16) NOT NULL,  -- reply / like / reviewed
  post_id    BIGINT REFERENCES posts(id) ON DELETE CASCADE,
  content    TEXT,
  read       BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_notif_user ON notifications (user_id, read, created_at DESC);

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

-- ---------- 9b. 巅峰对决成绩（每期每人可多次作答，榜单取最好一次） ----------
CREATE TABLE IF NOT EXISTS duel_results (
  id         BIGSERIAL    PRIMARY KEY,
  config_id  BIGINT       NOT NULL REFERENCES duel_configs(id) ON DELETE CASCADE,
  user_id    BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  score      INTEGER      NOT NULL DEFAULT 0,  -- 服务端判分结果
  correct    INTEGER      NOT NULL DEFAULT 0,
  total      INTEGER      NOT NULL DEFAULT 0,
  elapsed_ms INTEGER      NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ  DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_duel_results_rank ON duel_results (config_id, score DESC, elapsed_ms ASC);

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

-- =============================================================
-- 13. 古灵阁经济系统（金币账本 / 物品 / 商店）
-- 说明：金额一律 BIGINT；用户金币字段已并入 users 表。
--       coin_ledger 采用复式记账，全服 SUM(delta) 恒为 0。
-- =============================================================

-- 物品字典：稳定 item_id + 展示名。一份物品 = 一次晋升用量。
CREATE TABLE IF NOT EXISTS items (
  item_id    VARCHAR(64)  PRIMARY KEY,
  name       VARCHAR(128) NOT NULL,
  category   VARCHAR(16)  NOT NULL CHECK (category IN ('material', 'potion', 'artifact')),
  career     VARCHAR(32),
  seq        SMALLINT,
  rarity     VARCHAR(16),
  base_price BIGINT       NOT NULL DEFAULT 0 CHECK (base_price >= 0)
);

-- 玩家背包：按 (user, item) 聚合数量
CREATE TABLE IF NOT EXISTS inventory (
  user_id  BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_id  VARCHAR(64)  NOT NULL REFERENCES items(item_id),
  quantity INTEGER      NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  PRIMARY KEY (user_id, item_id)
);

-- 托管中的物品（挂单/易物/拍卖锁定），与背包分离，杜绝一物多卖
CREATE TABLE IF NOT EXISTS escrow_items (
  id        BIGSERIAL    PRIMARY KEY,
  user_id   BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_id   VARCHAR(64)  NOT NULL REFERENCES items(item_id),
  quantity  INTEGER      NOT NULL CHECK (quantity > 0),
  ref_type  VARCHAR(16)  NOT NULL CHECK (ref_type IN ('listing', 'auction', 'barter')),
  ref_id    BIGINT       NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_escrow_ref ON escrow_items (ref_type, ref_id);

-- 交易事务：记录每笔业务，状态机 pending / done / rolled_back
CREATE TABLE IF NOT EXISTS txns (
  id              BIGSERIAL    PRIMARY KEY,
  type            VARCHAR(32)  NOT NULL,  -- shop_buy / shop_sell / bank_fee / chapter_reward / market_*
  status          VARCHAR(16)  NOT NULL DEFAULT 'pending',
  idempotency_key VARCHAR(128),
  created_at      TIMESTAMPTZ  DEFAULT now()
);

-- 金币流水（复式记账，含 system 反向账户）
CREATE TABLE IF NOT EXISTS coin_ledger (
  id            BIGSERIAL    PRIMARY KEY,
  txn_id        BIGINT       REFERENCES txns(id),
  account       VARCHAR(64)  NOT NULL,  -- 'user:<id>' 或 'system:faucet|fee|shop|bank'
  delta         BIGINT       NOT NULL,
  balance_after BIGINT,                -- 仅用户账户快照
  reason        VARCHAR(32)  NOT NULL,
  ref_id        BIGINT,
  created_at    TIMESTAMPTZ  DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ledger_account ON coin_ledger (account, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ledger_txn ON coin_ledger (txn_id);

-- 物品流水（复式记账，与 coin_ledger 同构）：记录物品增减，供对账第 3 条使用
CREATE TABLE IF NOT EXISTS item_ledger (
  id         BIGSERIAL    PRIMARY KEY,
  txn_id     BIGINT       REFERENCES txns(id),
  account    VARCHAR(64)  NOT NULL,  -- 'user:<id>' 或 'system:shop' / 'system:consume'
  item_id    VARCHAR(64)  NOT NULL REFERENCES items(item_id),
  delta      INTEGER      NOT NULL,
  reason     VARCHAR(32)  NOT NULL,
  ref_id     BIGINT,
  created_at TIMESTAMPTZ  DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_item_ledger ON item_ledger (item_id, account);

-- 幂等键：写接口重复请求返回同一结果。
-- 注意：user_id 故意不加外键——外键校验会在 INSERT 时对 users 行取 FOR KEY SHARE，
-- 而业务随后对该行 FOR UPDATE，两个并发事务会因锁升级互相等待，产生 40P01 死锁。
CREATE TABLE IF NOT EXISTS idempotency_keys (
  user_id    BIGINT       NOT NULL,
  key        VARCHAR(128) NOT NULL,
  endpoint   VARCHAR(64)  NOT NULL,
  response   JSONB,
  created_at TIMESTAMPTZ  DEFAULT now(),
  PRIMARY KEY (user_id, key)
);

-- 商店商品配置
CREATE TABLE IF NOT EXISTS shop_items (
  item_id     VARCHAR(64)  PRIMARY KEY REFERENCES items(item_id),
  price       BIGINT       NOT NULL CHECK (price > 0),
  daily_limit INTEGER,                   -- NULL 表示不限量
  sold_today  INTEGER      NOT NULL DEFAULT 0,
  unlock_seq  SMALLINT     DEFAULT 9,    -- 序列门槛：玩家 sequence <= unlock_seq 可购买
  active      BOOLEAN      DEFAULT TRUE
);

-- 章节通关金币奖励（每章每用户一次，天然幂等）
CREATE TABLE IF NOT EXISTS chapter_rewards (
  user_id    BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  chapter_id VARCHAR(16)  NOT NULL,
  coins      BIGINT       NOT NULL,
  granted_at TIMESTAMPTZ  DEFAULT now(),
  PRIMARY KEY (user_id, chapter_id)
);

-- 交易所挂单（挂单/求购/易物/拍卖同表，type 区分）
CREATE TABLE IF NOT EXISTS market_listings (
  id         BIGSERIAL    PRIMARY KEY,
  type       VARCHAR(16)  NOT NULL DEFAULT 'listing' CHECK (type IN ('listing','buy_order','barter','auction')),
  seller_id  BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_id    VARCHAR(64)  NOT NULL REFERENCES items(item_id),
  quantity   INTEGER      NOT NULL CHECK (quantity > 0),
  price      BIGINT       NOT NULL CHECK (price >= 0),  -- 单价（求购=出价；拍卖=起拍价；易物=0）
  want_item_id VARCHAR(64) REFERENCES items(item_id),  -- 易物：想换的物品
  filled_qty   INTEGER     NOT NULL DEFAULT 0,          -- 已成交数量（部分成交）
  status     VARCHAR(16)  NOT NULL DEFAULT 'active',   -- active/sold/cancelled/expired
  expire_at  TIMESTAMPTZ,
  created_at TIMESTAMPTZ  DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_listing_open ON market_listings (type, status, expire_at);

-- 拍卖出价（托管买家金币）
CREATE TABLE IF NOT EXISTS auction_bids (
  id         BIGSERIAL    PRIMARY KEY,
  listing_id BIGINT       NOT NULL REFERENCES market_listings(id) ON DELETE CASCADE,
  bidder_id  BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  price      BIGINT       NOT NULL CHECK (price > 0),
  created_at TIMESTAMPTZ  DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_bids_listing ON auction_bids (listing_id, price DESC);

-- 成交记录（行情数据源）
CREATE TABLE IF NOT EXISTS market_trades (
  id         BIGSERIAL    PRIMARY KEY,
  txn_id     BIGINT       REFERENCES txns(id),
  listing_id BIGINT       REFERENCES market_listings(id),
  buyer_id   BIGINT       REFERENCES users(id),
  seller_id  BIGINT       REFERENCES users(id),
  item_id    VARCHAR(64)  REFERENCES items(item_id),
  quantity   INTEGER      NOT NULL,
  price      BIGINT       NOT NULL,
  fee        BIGINT       NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ  DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_trades_item ON market_trades (item_id, created_at);

-- 行情日快照
CREATE TABLE IF NOT EXISTS market_prices (
  item_id   VARCHAR(64) NOT NULL REFERENCES items(item_id),
  day       DATE        NOT NULL DEFAULT CURRENT_DATE,
  avg_price BIGINT      NOT NULL,
  volume    INTEGER     NOT NULL DEFAULT 0,
  PRIMARY KEY (item_id, day)
);

-- 风控事件（序列门槛/单日限额/价格异常/IP 关联/金额暴涨）
-- 注意：user_id 故意不加外键——风控事件由独立连接写入，若加 FK 会在业务事务持有
-- users 行锁时触发 FOR KEY SHARE 阻塞，造成自死锁。风控日志只作审计，不做关系约束。
CREATE TABLE IF NOT EXISTS risk_events (
  id         BIGSERIAL    PRIMARY KEY,
  user_id    BIGINT,
  kind       VARCHAR(32)  NOT NULL,
  detail     JSONB        DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ  DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_risk_kind ON risk_events (kind, created_at DESC);

-- =============================================================
-- 14. AI 知识追踪（DKT 掌握度）
-- 说明：knowledge_mastery 存模型预测的掌握度（0~1，下一题答对概率）；
--       mastery_events 存答题交互序列，作为 DKT 模型的输入历史。
--       两个表由 Node 后端经 Python 模型服务（FastAPI）预测后写入。
-- =============================================================
CREATE TABLE IF NOT EXISTS knowledge_mastery (
  user_id    BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kp_id      VARCHAR(32) NOT NULL,
  mastery    REAL        NOT NULL DEFAULT 0.5,
  updated_at TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (user_id, kp_id)
);

CREATE TABLE IF NOT EXISTS mastery_events (
  id         BIGSERIAL   PRIMARY KEY,
  user_id    BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kp_id      VARCHAR(32) NOT NULL,
  correct    BOOLEAN     NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_mastery_events_user ON mastery_events (user_id, id);

-- =============================================================
-- 15. AI 服务游戏机制（幕后引擎，玩家无感知）
-- 说明：错题本间隔重复（SM-2）、巅峰对决 Elo 评分、自适应出题 IRT 能力估计。
-- =============================================================
CREATE TABLE IF NOT EXISTS wrong_book (
  id            BIGSERIAL   PRIMARY KEY,
  user_id       BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  chapter_id    VARCHAR(32) NOT NULL,
  quiz_key      VARCHAR(64) NOT NULL,
  mode          VARCHAR(16),
  subject       VARCHAR(64),
  question      TEXT,
  options       JSONB       NOT NULL DEFAULT '[]'::jsonb,
  answer        JSONB,
  explain       TEXT,
  type          VARCHAR(16) NOT NULL DEFAULT 'choice',
  wrong_count   INTEGER     NOT NULL DEFAULT 1,
  mastery       INTEGER     NOT NULL DEFAULT 0,
  mastered      BOOLEAN     NOT NULL DEFAULT FALSE,
  ease          REAL        NOT NULL DEFAULT 2.5,
  interval_days REAL        NOT NULL DEFAULT 0,
  repetitions   INTEGER     NOT NULL DEFAULT 0,
  due_at        TIMESTAMPTZ DEFAULT now(),
  created_at    TIMESTAMPTZ DEFAULT now(),
  UNIQUE (user_id, chapter_id, quiz_key, mode)
);
CREATE INDEX IF NOT EXISTS idx_wrong_book_due ON wrong_book (user_id, mastered, due_at);

CREATE TABLE IF NOT EXISTS duel_ratings (
  user_id    BIGINT      PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  rating     REAL        NOT NULL DEFAULT 1500,
  matches    INTEGER     NOT NULL DEFAULT 0,
  wins       INTEGER     NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ability_estimates (
  user_id    BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject    VARCHAR(64) NOT NULL,
  theta      REAL        NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (user_id, subject)
);

-- 题目推荐：每个用户每道题的作答计数（协同过滤 / 内容推荐的数据源）
CREATE TABLE IF NOT EXISTS user_question_attempts (
  id            BIGSERIAL   PRIMARY KEY,
  user_id       BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  chapter_id    VARCHAR(32) NOT NULL,
  quiz_key      VARCHAR(64) NOT NULL,
  mode          VARCHAR(16),
  subject       VARCHAR(64),
  correct_count INTEGER     NOT NULL DEFAULT 0,
  wrong_count   INTEGER     NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ DEFAULT now(),
  updated_at    TIMESTAMPTZ DEFAULT now(),
  UNIQUE (user_id, chapter_id, quiz_key, mode)
);
CREATE INDEX IF NOT EXISTS idx_user_question_attempts_user ON user_question_attempts (user_id, subject);

-- =============================================================
-- 16. 古灵阁大型交易系统 · 电商侧（购物车 / 订单 / 收藏 / 折扣）
-- =============================================================
CREATE TABLE IF NOT EXISTS cart_items (
  user_id    BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_id    VARCHAR(64) NOT NULL REFERENCES items(item_id),
  quantity   INTEGER     NOT NULL CHECK (quantity > 0),
  created_at TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (user_id, item_id)
);

CREATE TABLE IF NOT EXISTS orders (
  id           BIGSERIAL   PRIMARY KEY,
  user_id      BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status       VARCHAR(16) NOT NULL DEFAULT 'pending',
  total_amount BIGINT      NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ DEFAULT now(),
  paid_at      TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS order_items (
  id         BIGSERIAL   PRIMARY KEY,
  order_id   BIGINT      NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  item_id    VARCHAR(64) NOT NULL,
  name       VARCHAR(128) NOT NULL,
  quantity   INTEGER     NOT NULL,
  unit_price BIGINT      NOT NULL
);

CREATE TABLE IF NOT EXISTS watchlist (
  user_id    BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_id    VARCHAR(64) NOT NULL REFERENCES items(item_id),
  created_at TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (user_id, item_id)
);

-- 商店限时折扣
ALTER TABLE shop_items ADD COLUMN IF NOT EXISTS discount_price BIGINT;
ALTER TABLE shop_items ADD COLUMN IF NOT EXISTS discount_until TIMESTAMPTZ;

-- =============================================================
-- 17. 找回密码（验证码）
-- =============================================================
CREATE TABLE IF NOT EXISTS password_resets (
  id         BIGSERIAL   PRIMARY KEY,
  account    VARCHAR(64) NOT NULL,
  code       VARCHAR(16) NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  attempts   INTEGER     NOT NULL DEFAULT 0,
  used       BOOLEAN     NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (account)
);

-- =============================================================
-- 18. 公会系统（持久组织：会长/长老/成员 + 贡献 + 申请 + 排行 + 日志）
-- =============================================================
CREATE TABLE IF NOT EXISTS guilds (
  id                 BIGSERIAL   PRIMARY KEY,
  name               VARCHAR(64) NOT NULL UNIQUE,
  leader_id          BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  motto              VARCHAR(128),
  announcement       TEXT,
  level              INTEGER     NOT NULL DEFAULT 1,
  total_contribution BIGINT      NOT NULL DEFAULT 0,
  created_at         TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS guild_members (
  guild_id     BIGINT      NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  user_id      BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role         VARCHAR(16) NOT NULL DEFAULT 'member',
  contribution BIGINT      NOT NULL DEFAULT 0,
  joined_at    TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (guild_id, user_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_guild_members_user ON guild_members (user_id);

CREATE TABLE IF NOT EXISTS guild_applications (
  id         BIGSERIAL   PRIMARY KEY,
  guild_id   BIGINT      NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  user_id    BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message    VARCHAR(255),
  status     VARCHAR(16) NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS guild_logs (
  id         BIGSERIAL   PRIMARY KEY,
  guild_id   BIGINT      NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  user_id    BIGINT,
  action     VARCHAR(32) NOT NULL,
  detail     TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- =============================================================
-- 19. 赛季系统（排行榜分赛季 + 结算快照）
-- =============================================================
CREATE TABLE IF NOT EXISTS seasons (
  id         BIGSERIAL   PRIMARY KEY,
  name       VARCHAR(64) NOT NULL,
  start_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  end_at     TIMESTAMPTZ,
  status     VARCHAR(16) NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS season_rankings (
  id          BIGSERIAL   PRIMARY KEY,
  season_id   BIGINT      NOT NULL REFERENCES seasons(id) ON DELETE CASCADE,
  user_id     BIGINT      NOT NULL,
  rank        INTEGER     NOT NULL,
  score       BIGINT      NOT NULL DEFAULT 0,
  first_score BIGINT      NOT NULL DEFAULT 0,
  nickname    VARCHAR(64),
  profession  VARCHAR(64),
  sequence    SMALLINT,
  created_at  TIMESTAMPTZ DEFAULT now(),
  UNIQUE (season_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_season_rankings ON season_rankings (season_id, rank);

-- =============================================================
-- 20. 赛季奖励 + 成就系统（玩法闭环）
-- =============================================================
CREATE TABLE IF NOT EXISTS season_rewards (
  id         BIGSERIAL   PRIMARY KEY,
  season_id  BIGINT      NOT NULL REFERENCES seasons(id) ON DELETE CASCADE,
  user_id    BIGINT      NOT NULL,
  rank       INTEGER     NOT NULL,
  coins      BIGINT      NOT NULL,
  granted_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (season_id, user_id)
);

CREATE TABLE IF NOT EXISTS user_achievements (
  user_id        BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  achievement_id VARCHAR(32) NOT NULL,
  unlocked_at    TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (user_id, achievement_id)
);

-- =============================================================
-- 21. 古灵阁深化：优惠券 / 秒杀 / 会员 / 交易评价
-- =============================================================
CREATE TABLE IF NOT EXISTS coupons (
  id         BIGSERIAL   PRIMARY KEY,
  name       VARCHAR(64) NOT NULL,
  type       VARCHAR(16) NOT NULL DEFAULT 'reduce',  -- discount 折扣券 / reduce 满减券
  value      BIGINT      NOT NULL,
  min_spend  BIGINT      NOT NULL DEFAULT 0,
  total      INTEGER     NOT NULL,
  remaining  INTEGER     NOT NULL,
  expire_at  TIMESTAMPTZ,
  active     BOOLEAN     DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS user_coupons (
  id         BIGSERIAL   PRIMARY KEY,
  user_id    BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  coupon_id  BIGINT      NOT NULL REFERENCES coupons(id) ON DELETE CASCADE,
  used       BOOLEAN     NOT NULL DEFAULT FALSE,
  claimed_at TIMESTAMPTZ DEFAULT now(),
  used_at    TIMESTAMPTZ,
  UNIQUE (user_id, coupon_id)
);

CREATE TABLE IF NOT EXISTS flash_sales (
  id          BIGSERIAL   PRIMARY KEY,
  item_id     VARCHAR(64) NOT NULL REFERENCES items(item_id),
  flash_price BIGINT      NOT NULL,
  stock       INTEGER     NOT NULL,
  sold        INTEGER     NOT NULL DEFAULT 0,
  start_at    TIMESTAMPTZ NOT NULL,
  end_at      TIMESTAMPTZ NOT NULL,
  active      BOOLEAN     DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS trade_reviews (
  id          BIGSERIAL   PRIMARY KEY,
  trade_id    BIGINT      NOT NULL REFERENCES market_trades(id) ON DELETE CASCADE,
  reviewer_id BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating      INTEGER     NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment     TEXT,
  created_at  TIMESTAMPTZ DEFAULT now(),
  UNIQUE (trade_id, reviewer_id)
);
CREATE INDEX IF NOT EXISTS idx_trade_reviews_trade ON trade_reviews (trade_id);

-- =============================================================
-- 22. 古灵阁股票高级机制：止损单 / 做空
-- =============================================================
CREATE TABLE IF NOT EXISTS stop_orders (
  id           BIGSERIAL   PRIMARY KEY,
  user_id      BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_id      VARCHAR(64) NOT NULL REFERENCES items(item_id),
  quantity     INTEGER     NOT NULL,
  stop_price   BIGINT      NOT NULL,
  status       VARCHAR(16) NOT NULL DEFAULT 'active',
  created_at   TIMESTAMPTZ DEFAULT now(),
  triggered_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS short_positions (
  id            BIGSERIAL   PRIMARY KEY,
  user_id       BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_id       VARCHAR(64) NOT NULL REFERENCES items(item_id),
  quantity      INTEGER     NOT NULL,
  entry_price   BIGINT      NOT NULL,
  margin        BIGINT      NOT NULL,
  sell_proceeds BIGINT      NOT NULL,
  status        VARCHAR(16) NOT NULL DEFAULT 'open',
  opened_at     TIMESTAMPTZ DEFAULT now(),
  closed_at     TIMESTAMPTZ
);

-- 无尽试炼（爬塔）进度：玩家最高已通关层与累计通关次数。
-- highest_floor 只增不减（GREATEST 语义），用于「可挑战下一层」判定与管理端查看。
CREATE TABLE IF NOT EXISTS tower_progress (
  user_id       BIGINT      PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  highest_floor INTEGER     NOT NULL DEFAULT 0,
  total_clears  INTEGER     NOT NULL DEFAULT 0,
  updated_at    TIMESTAMPTZ DEFAULT now()
);

-- =============================================================
-- 23. 常驻服务/权益（如「晋升仪式VIP服务」）
-- 一次性购买、账号级永久生效；主键 (user_id, service_key) 天然防重复开通。
-- =============================================================
CREATE TABLE IF NOT EXISTS user_services (
  user_id      BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  service_key  VARCHAR(64) NOT NULL,
  price        BIGINT      NOT NULL DEFAULT 0,
  purchased_at TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (user_id, service_key)
);
