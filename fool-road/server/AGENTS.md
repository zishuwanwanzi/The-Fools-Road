# AGENTS.md · 后端工程规约（fool-road/server/）

本文件面向在本目录工作的 AI 编码助手，只讲**后端**的约定。整体规约见根目录 `AGENTS.md`；本文件描述的**现状**（微服务 + 古灵阁已实现）优先于根目录可能滞后的描述。

## 1. 技术栈与形态

Express 4 + `pg` + `bcryptjs` + `jsonwebtoken`，ESM（`"type": "module"`），PostgreSQL 16。

**当前是微服务形态**，`npm run dev` / `npm start` 都是 `node src/start.js`，它会编排启动 4 个进程：

| 进程 | 文件 | 端口 | 职责 |
|---|---|---|---|
| 网关 | `src/gateway.js` | 3000 | 纯 Node http 反向代理，按前缀转发 |
| core | `src/apps/core.js` | 3001 | 账号/存档/排行榜/对决/题库/管理后台 + 迁移 + 种子 |
| market | `src/apps/market.js` | 3002 | 古灵阁经济 + 风控 + 定时任务 |
| community | `src/apps/community.js` | 3003 | 公告/帖子/回复/点赞/通知 |

网关转发规则：`/api/gulingge*`→market；`/api/posts|announcements|notifications`→community；其余→core。

> `src/index.js` 是单进程形态（挂全部路由），仅作旧启动方式兼容，新功能优先放微服务对应进程。

## 2. 目录与分层

```
src/
├─ config.js  db.js           env 配置 / pg Pool + query/queryOne/withTransaction
├─ migrate.js seed.js         幂等迁移 / 物品种子（数据源 server/data/compendium.js，与前端同源）
├─ jobs.js                    定时任务：商品刷新/挂单过期/拍卖结算/保管费
├─ gateway.js start.js index.js
├─ middleware/                auth(JWT 签发) / logger / rateLimit / validate
├─ routes/                    auth / adminAuth / leaderboard / admin / public / content / gulingge
├─ services/                  业务逻辑（唯一真相源）：wallet / inventory / market / shop / ascension / duel / risk / idempotency / errors
└─ apps/                      core / market / community 三个 Express 应用
```

分层原则：**routes 只做参数与鉴权透传，业务逻辑全部在 services**；services 通过 `db.js` 的 `client` 操作数据库。

## 3. 核心不变量（改之前必读）

- **服务端是唯一真相源**：金币/物品/交易/晋升全部落库，前端只读。禁止用前端 localStorage 冒充。
- **复式记账**：每笔价值变动写「用户行 + 系统反向行」，全服 `SUM(delta) = 0`（见 `wallet.js`/`inventory.js`）。
- **单事务 + 行锁 + 幂等**：写操作 `withTransaction` + `SELECT ... FOR UPDATE` + `idempotency_key`；固定锁顺序（user_id 升序 / item_id 升序）防死锁。
- **手续费 5%** 向下取整（`market.js` 的 `calcFee`），易物按市场均价估值。
- **金币不可交易**：只能交易物品，防洗钱。
- **章节奖励每章每用户一次**：`chapter_rewards` 主键天然幂等。
- 排行榜排序固定：`first_score DESC, score DESC, sequence ASC, score_updated_at ASC NULLS LAST, created_at ASC`，改排序要同步 `schema.sql` 索引。

## 4. 数据库访问

`db.js` 只有 `query` / `queryOne` / `withTransaction`，**没有事务封装外的黑魔法**。需要事务用 `withTransaction(fn)`，`fn(client)` 内操作。

**迁移的坑**：`users` 表 owner 是 `postgres` 超级用户，业务连接用户 `foolroad` 无 `ALTER TABLE users` 权限。所以给 `users` 加字段要**两处都写**：`migrate.js`（容错告警）+ `deploy.sh` 的 `sudo -u postgres psql` 块；新建表放 `migrate.js` 即可。

## 5. 鉴权

JWT 载荷 `{ sub, account, role }`，`role` 分 `user`/`admin`，有效期 30 天。玩家与管理员**两套 token 分开存、分开校验**（SRS FR-014），不要合并。中间件见 `middleware/auth.js`。

统一错误：路由 `try/catch → next(e)`，返回 `{ error: '中文提示', code? }`；前端 `api/index.js` 依赖 `data.error` 显示提示，新接口沿用此格式。

## 6. 风控与定时任务

- 风控 `services/risk.js`：序列门槛、单日成交次数/金额限额、价格操纵预警、金额暴涨告警、同 IP 关联；配置存 `admin_config` 的 `market_risk`，带 30 秒缓存（`clearRiskCache()` 失效）。
- 定时任务 `jobs.js`：商品每日刷新、挂单过期退回、拍卖到点结算、保管费扣取、行情快照。

## 7. 测试约定

- 测试在 `test/`，用 `node --test`，零新增依赖。
- `test/helpers/mock-client.js` 提供假 client，让 services 层白盒测试**不连数据库**。
- 运行：`cd fool-road/server && npm test`、`npm run test:coverage`（覆盖率 >80% 行覆盖）。
- 改 services 逻辑必须同步跑对应测试；断言复式记账与调用顺序。

## 8. 改动流程

1. 改接口：`routes/` 加路由 → 对应 `apps/*.js` 挂载（若新前缀）→ 前端 `api/index.js` 加方法。
2. 改业务：写在 `services/`，routes 透传。
3. 改 `users` 字段：`migrate.js` + `deploy.sh` 同步。
4. 验证：`npm test` 通过、管理员登录能读到数据。
5. 不擅自引入依赖、不改 `deploy.sh` 服务器地址与 pm2 进程名。
