# AGENTS.md

本文件面向在本仓库工作的 AI 编码助手。**开始改代码前先读完第 6、7 两节**，那里写了不能碰的规则和"文档说有、代码其实没有"的功能，踩这两个坑会直接改错。

---

## 1. 项目是什么

《愚者之路》——以《诡秘之主》世界观为背景的剧情驱动型学习游戏。玩家作为穿越者，靠 408 + 数学一的知识解谜推进八章主线，序列从 9 晋升到 0。

- 两种模式：**学习模式**（考研级专业题）/ **娱乐模式**（同剧情的解谜题），题目数据里 `learn` 与 `fun` 各一份。
- 两档难度：`casual` / `hardcore`（影响答错惩罚 +3 / +8，硬核禁用「揭示」能力）。
- 22 张大阿卡纳（塔罗身份）、8 个职业、8 门学科。
- 同人非商业作品，开篇必须展示同人声明（SRS FR-030）。

仓库分两层：**根目录是设计文档（.md）+ 素材图**，**`fool-road/` 是全部代码**（前端 + Node 后端 + Python 模型服务）。改代码只在 `fool-road/` 里动手。

---

## 2. 目录地图

```
诡秘之主设计/                  ← 工作区根，设计文档为主
├─ 软件需求规格说明书 .md        ★ 需求权威来源（注意文件名里有个空格）
├─ 题目要求说明.md               ★ 每章出题点、题型、分值的权威表
├─ 愚者之路前端设计文档.md        ★ 配色/字体/组件规范
├─ 愚者之路v0.1开发文档.md        页面流程与图片资源清单
├─ 玩家指导.md                   面向玩家的玩法说明
├─ 古灵阁/古灵阁开发文档.md       ★ 经济系统规划（尚未实现，见第 9 节）
├─ 章节细分/                     序章 + 八章正文
├─ 地图设计/ 藏书室/ 灰雾周报/ 仪式室/ 身份系统/ 题目要求/ 详细题目设计/ 管理员/
└─ fool-road/                   ← 全部代码
   ├─ index.html  vite.config.js  package.json
   ├─ deploy.sh                 生产部署脚本
   ├─ src/                      前端（Vue 3 SPA）
   ├─ server/                   后端（Express 微服务 + PostgreSQL）
   └─ ml/                       AI 模型服务（Python FastAPI + NumPy，独立部署）
```

`fool-road/` 内部：

```
src/
├─ main.js  App.vue
├─ router/index.js          hash 路由，全部懒加载
├─ store/game.js            全局状态（不是 Pinia，见 4.1）
├─ api/index.js             fetch 封装 + 全部接口定义
├─ composables/useChapterPlayer.js   剧情播放器（场景/行/自动播放/续玩）
├─ components/              AbilityRadar.vue（能力雷达图）RadarChart.vue
├─ data/                    静态内容层：chapter1~8、chapters、tarot、professions、
│                           identities、ritual、ascension、library、map、newspaper、
│                           compendium、achievements、radar、leaderboard、admin、historyMirror
├─ styles/                  main.css（CSS 变量）、library.css、admin.css
├─ views/                   39 个 .vue（页面 + QuizPanel 答题面板），页面命名 XxxView.vue
└─ views/admin/             管理后台 8 个子页
server/
├─ schema.sql               数据库结构（DDL 文档，含全部建表）
├─ .env.example             复制为 .env（含 ML_URL）
└─ src/
   ├─ gateway.js  start.js  网关（对外 3000）与微服务编排
   ├─ apps/                 core(3001) / market(3002) / community(3003) 三个业务服务
   ├─ config.js  db.js      env 配置 / pg Pool 与 query(queryOne/withTransaction)
   ├─ migrate.js            幂等迁移（有坑，见 5.3）
   ├─ seed.js  jobs.js      物品种子 / 定时任务
   ├─ middleware/           auth（JWT）、logger、rateLimit、validate
   ├─ services/             业务逻辑（wallet/market/shop/inventory/equipment/gacha/friend/team/task/duel/risk/ascension/ai）
   └─ routes/               auth、adminAuth、leaderboard、admin、gulingge、content、equipment、gacha、friend、team、tasks、ai
ml/
├─ requirements.txt         FastAPI + uvicorn + numpy + pydantic
└─ app/                     activations / lstm / dkt / data_gen / metrics / schemas / main
```

---

## 3. 技术栈与命令

前端：Vue 3（`<script setup>`）+ Vite 5 + vue-router 4，无 TypeScript、无 Pinia、无 UI 库；测试用 Node 内置 `node:test`。
后端：Express 4 + `pg` + `bcryptjs` + `jsonwebtoken`，ESM（`"type": "module"`），已微服务化（网关 + core/market/community，见 §5.1）。
模型服务：Python 3 + FastAPI + NumPy，独立子项目 `fool-road/ml/`，通过内网 HTTP 供后端调用（见 §5.5）。
数据库：PostgreSQL 16。

```bash
cd fool-road && npm install && npm run dev      # 前端 http://localhost:5173
cd fool-road && npm run build                   # 产物 dist/
cd fool-road/server && npm install && npm run dev   # 后端网关 :3000，需先配 .env
cd fool-road/server && npm start                # 生产同款启动（编排网关 + 3 个微服务）
cd fool-road/ml && pip install -r requirements.txt && uvicorn app.main:app --host 0.0.0.0 --port 8001   # 模型服务
```

后端 `.env`（参照 `server/.env.example`）：`PORT` / `DATABASE_URL` / `JWT_SECRET` / `ADMIN_ACCOUNT` / `ML_URL`。
前端请求固定走 `/api`，生产由 Nginx 反代到后端（同源，无跨域）；本地开发没有配 Vite proxy，调后端需自行处理。

---

## 4. 前端架构约定

### 4.1 状态管理只有一个 store

`src/store/game.js` 导出 `useGame()` 返回一个 `reactive` 对象，全站共享。**没有 Pinia，不要引入**。

- 持久化：`watch(deep)` 自动写 `localStorage`，键 `fool_road_save_v1`，写入时剔除 `toasts`。
- 读档：`load()` 用 `{ ...defaultState, ...parsed }` 合并，因此**新增字段必须同时加进 `defaultState`**，否则老存档没有该字段会读到 `undefined`。
- 老存档兼容逻辑已有先例（`firstScore` 兜底、`syncLoot()` 补发掉落），改存档结构时照这个思路加兜底，不要直接改数据结构导致旧档失效。

### 4.2 其他 localStorage 键

| 键 | 用途 |
|---|---|
| `fool_road_save_v1` | 整份游戏存档 |
| `fool_road_user_token_v1` / `fool_road_admin_token_v1` | 玩家 / 管理员 JWT |
| `fool_road_user_v1` | 当前登录用户信息 |
| `fool_road_remember_v1` | 记住账号 |
| `fool_road_admin_override_v1` | 题库覆盖（前端本地，见 7.3） |
| `fool_road_peak_rank` | 巅峰对决成绩（本地） |
| `fool_road_sound` | 音效开关 |

### 4.3 页面与路由

hash 路由（`createWebHashHistory`），`vite base: './'`，所以**不要用 `createWebHistory`，也不要用绝对路径引用静态资源**。

页面按流程：`/` 开篇 → `/login` → `/nickname` → `/modern-identity` → `/tarot` → `/player-card` → `/mode` → `/profession` → `/prologue` → `/sourceburg`（枢纽）→ `/chapter1~8` → `/chapter-clear`。
源堡四门：`/astrology`、`/library`、`/seal-room`、`/ritual-room`，另有 `/history-mirror`、`/newspaper`、`/inventory`、`/map`、`/community`、`/leaderboard`、`/peak-duel`。管理后台 `/admin`。

`progress` 字段与路由的映射在 `store/game.js` 的 `progressRoute`，加流程节点时两处一起改。

### 4.4 样式

- 全部颜色/字体用 `src/styles/main.css` 里的 CSS 变量：`--bg #14141a`、`--paper #e9e0cb`、`--gold #c9a45c`、`--spirit #5a7a9a`、`--danger #8a3a3a`、`--serif` / `--sans`。
- 视觉基调：灰雾 + 暗金 + 古籍纸感，冷峻神秘，不用亮色/圆润卡通风格。
- 组件用 `<style scoped>`（35/39 个 .vue 文件如此），跨页面复用样式才进 `main.css`。
- 不引 UI 框架，不写内联大段样式。

### 4.5 代码风格

- 2 空格缩进，**不写分号**，单引号，ESM。
- 注释和 UI 文案一律中文，文案风格贴合世界观（"封印物""灵性""失控"）。
- 文件名：页面 `XxxView.vue`，数据 `xxx.js`，图片按章节放 `src/assets/chapterN/`，用 `import` 引入（不用 `public/`）。

### 4.6 题材硬约束

- **所有文字必须由代码渲染**（标题、牌名、对话、数值）。AI 生成的图里禁止出现文字，避免乱码。
- 缺图时用「渐变 + 场景名」占位（`chapter1.js` 有现成写法），不要留空白或写死外链。
- 同人声明必须保留在开篇页。

---

## 5. 后端架构

### 5.1 结构

后端已微服务化：`start.js` 编排四个进程，`gateway.js` 对外 3000，按路径前缀反代到下游：

| 端口 | 进程 | 职责 |
|---|---|---|
| 3000 | `gateway.js` | API 网关，反代到 core / market / community |
| 3001 | `apps/core.js` | 账号/存档/排行榜/题库/管理/好友/组队/任务/装备/抽卡/对决/AI |
| 3002 | `apps/market.js` | 古灵阁经济（金币/商店/交易所/拍卖/晋升）+ 风控 + 定时任务 |
| 3003 | `apps/community.js` | 帖子/公告/通知 |

路由全部前缀 `/api`，鉴权沿用：`/api/auth` 注册登录公开、其余 `authUser`；`/api/admin*` 全部 `authAdmin`；新增 `/api/ai`（知识追踪掌握度，需 `authUser`）。

统一错误处理：路由里 `try/catch → next(e)`，返回 `{ error: '中文提示' }`。**新接口沿用这个格式**，前端 `api/index.js` 的 `request()` 依赖 `data.error` 显示提示。

### 5.2 鉴权

JWT 载荷 `{ sub, account, role }`，`role` 区分 `user` / `admin`，有效期 30 天。玩家与管理员**两套 token 分开存、分开校验**（SRS FR-014），不要合并。

`db.js` 提供 `query` / `queryOne` / `withTransaction` 三个函数。古灵阁等写操作必须经 `withTransaction(fn)`（自动 BEGIN/COMMIT/ROLLBACK + release），不要手写事务。

### 5.3 迁移的坑（已在生产踩过）

`users` 表的 owner 是 `postgres` 超级用户，业务连接用户 `foolroad` 只是数据库 owner，**没有 `ALTER TABLE users` 权限**。

所以：
- `migrate.js` 每步单独 `tryQuery` 容错，失败只告警、不阻断启动；
- `users` 表的 DDL 由 `deploy.sh` 里 `sudo -u postgres psql` 兜底执行。
- 给 `users` 加字段时，**两处都要写**：`migrate.js` 和 `deploy.sh` 的 SQL 块；新建表放 `migrate.js` 即可（`foolroad` 有建表权限）。

### 5.4 部署

`fool-road/deploy.sh`：打包 `server/` → 本地 `npm run build` → scp 到服务器 → `sudo -u postgres` 跑 DDL → `pm2 restart foolroad-api`。

生产：`121.196.46.236`，前端静态目录 `/var/www/foolroad/`，pm2 进程名 `foolroad-api`。

> 服务器只开密码认证 SSH，助手没有密钥。**不要尝试自动部署**，改完代码让用户自己执行 `cd fool-road && bash deploy.sh`。

### 5.5 Python 模型服务（`ml/`）

独立于 Node 后端的 AI 模型服务，Python 3 + FastAPI + NumPy，默认端口 8001。Node 后端通过 `config.mlUrl` 内网调用，前端不直连。

- **定位**：承载 AI 课程算法模型（知识追踪、推荐、异常检测等）的训练与推理，**服务端是模型唯一实现**，前端不重复实现算法。
- **依赖分层**：仅 AI/模型层允许引入 Python 生态（numpy / scikit-learn / fastapi / pydantic 等）；前端与 Node 业务层仍不引 UI 框架、状态库、ORM、TypeScript。
- **现有模块**：`ml/app/dkt.py` 深度知识追踪（DKT，NumPy 手写 LSTM + BPTT）、`data_gen.py` 合成答题数据、`metrics.py` 评估（AUC）、`main.py` FastAPI 入口（`/health`、`/dkt/train`、`/dkt/predict`）。
- **与 Node 对接**：`services/ai/client.js` 封装 HTTP 调用，`services/ai/mastery.js` 落库 `knowledge_mastery` / `mastery_events`，路由 `/api/ai/*`。
- **部署**：模型服务单独跑 `uvicorn`（或 pm2/systemd），与 Node 后端分离；服务器需装 Python 环境。

---

## 6. 领域模型与不变量（改之前必须确认）

`store/game.js` 的 `defaultState` 是唯一事实来源，关键字段：

| 字段 | 含义 | 不变量 |
|---|---|---|
| `sequence` | 序列 9→0 | 只能由晋升流程改，不要手动跳变 |
| `spirituality` / `spiritualityMax` | 灵性 | 使用能力消耗，答对 +6，晋升回满 |
| `lossOfControl` | 失控值 0–100 | 答错累加（休闲 +3 / 硬核 +8），满 100 触发失控但**不清进度** |
| `score` / `firstScore` | 积分 / 首答分 | 只增不减；`firstScore` 只累计**首次作答答对**，用于排行榜防刷 |
| `combo` / `bestCombo` | 连击 | 答错清零；倍率 3 连 ×1.2、5 连 ×1.5 |
| `chapterProgress[id]` | `{ scene, line, storyCleared, cleared }` | 见下方流程 |
| `chapterStats[id]` | 本章正确/错误计数 | 掌握度 = correct/(correct+wrong)，晋升门槛 0.8 |
| `questionStats[key]` | `chapter:quiz:mode` 首答记录 | 判 `firstScore` 与「每题正确率」的唯一依据 |
| `inventory.items[name].qty` | 背包 | 按名称聚合数量 |
| `lootGranted[id]` | 掉落是否已发 | 幂等标记，防重复发放 |
| `ascensionDone[id]` | 晋升是否完成 | 仪式室用 |
| `ending` | `'A' / 'B' / 'C'` | C 为隐藏结局，需前七章全通 |

**章节推进的正确顺序**（最容易改错的地方）：

```
剧情播放完 → markChapterStoryCleared(id)   # storyCleared=true，首次发晋升套装
          → 仪式室 checkAscension()        # 校验材料 + 掌握度 ≥ 0.8
          → completeAscension(id, seqTo)   # cleared=true，序列 +1，积分 +100/+500，解锁下一章
```

- `resetChapterProgress(id)` 只重置 `scene/line`，**保留** `cleared/storyCleared`，用于回炉复习。
- 掉落必须与该职业该序列的晋升材料**完全一致**（`data/ascension.js` + `藏书室/八职业晋升路径与材料全表.md`），一个不多一个不少。
- 模式只影响题目内容（`quiz.learn` / `quiz.fun`），**不影响剧情**；写题目时两个分支都要给。

### 分值口径

- 题目数据里的 `score`：简单 10 / 中档 20 / 难题 50；历史回响题 300（`chapter2/3/7` 的回响题）；第八章 Boss 题 200。
- 流程加分写在 `store/game.js` 里：首次通关 +100、晋升 +500（`completeAscension`），**不要在题目数据里再重复加一次**。
- 只有首次作答答对才计入 `firstScore`，重打章节刷不到首答分。

> 已知不一致：`题目要求说明.md` 写"连击加成 ×5"，代码实际是 ×1.2 / ×1.5。**以代码为准**，改之前先问清楚，不要单方面对齐文档。

### 题型

`choice`（四选一）/ `fill`（数值填空）/ `order`（排序）/ `multi`（多步推导，分步解锁）。渲染与判分都在 `views/QuizPanel.vue`，新题型要改这里 + 题目数据结构 + 管理后台的编辑表单。

---

## 7. 真实状态：已实现 vs 只是文档

这一节是为了避免助手把"文档写了"当成"已经能用"。**以下缺口是已知的、有意留白的，改相关内容时不要假设它们已经存在。**

### 7.1 服务端已有且可用

账号注册/登录（bcrypt + JWT + 5 次失败锁 15 分钟，锁存在内存 Map，重启即失效）、资料更新、排行榜与我的排名（SQL 窗口函数 + `first_score` 排序索引）、单题正确率聚合（`question_stats`）、公告、帖子提交与审核、巅峰对决配置、数值配置、封禁、改密、审计日志。

### 7.2 表建了但没人用（不要以为是"云存档"）

| 表 | 实际状态 |
|---|---|
| `saves` | **零引用**。存档只在 `localStorage`，换设备即丢，违背 SRS §2.4 双端一致 |
| `score_events` | **从未 INSERT**。积分由前端算完上报，服务端只 `GREATEST(score, $n)` 取大，等于不设防 |
| `quiz_overrides` | 管理端能写库，但玩家端 `resolveQuiz()` 读的是 `localStorage`（`data/admin.js:89`），**管理员改题对玩家不生效** |

### 7.3 只在前端的功能

错题本（`wrongBook`）、占星求助（`starHints`）、成就、背包、巅峰对决成绩（`fool_road_peak_rank`）、题库覆盖，全部只存在浏览器里。

### 7.4 明确没做

- 巅峰对决排行榜：`routes/leaderboard.js` 里 `type === 'duel'` 直接 `return { list: [] }`。
- 文件上传：全站没有任何上传接口，头像只能用预设图。
- 找回密码 / 验证码：设计文档写了（`身份系统/玩家身份与账号系统设计方案.md` §1.4），代码里没有。
- 服务端判分、事务封装、参数校验库、限流、接口测试、OpenAPI：都没有。

要做这些属于**新增能力**，不是修 bug。动之前先跟用户确认范围。

---

## 8. 接口速查

前端所有调用集中在 `src/api/index.js` 的 `api` 对象，**新增接口必须同时在这里加方法**，不要在页面里裸写 `fetch`。

```
POST /api/auth/register | login
GET  /api/auth/me
PUT  /api/auth/profile                 # 昵称/身份/职业/序列/score/firstScore
POST /api/auth/question-stat           # 单题作答上报
GET  /api/leaderboard?type=overall|career|duel&career=
GET  /api/leaderboard/me
GET  /api/announcements | /api/posts | /api/duel | /api/tuning
POST /api/posts                        # 需登录，进 pending 待审
GET/POST/DELETE /api/admin/*           # 公告/审核/对决/数值/封禁/覆盖/统计/账号/审计
POST /api/admin-auth/login | setup | change-password
```

排行榜排序规则固定为：`first_score DESC, score DESC, sequence ASC, score_updated_at ASC NULLS LAST, created_at ASC`，改排序要同时改 `schema.sql` 的索引。

---

## 9. 古灵阁（规划中，未实现）

`古灵阁/古灵阁开发文档.md` 定义了游戏唯一经济体，**当前代码里一行都没有，也没有对应页面和路由**。用户明确说过"不着急开发"，除非再次明确要求，**不要自行开工**。

如果要做，必须遵守文档里的这些硬决定（不要自作主张改）：

- 单一货币「金币」，**金币不可交易**（只能交易物品），避免刷金洗钱。
- 交易厅四种形态：挂单 `listing` / 求购 `buy_order` / 易物 `barter` / 拍卖 `auction`，同表 `market_listings` 用 `type` 区分。
- 成交统一抽 **5%** 手续费；拍卖按成交价、易物按市场均价估值。
- 银行收保管费（约每日 0.1%）作为金币回收口。
- 封印物只在商店**限量/高阶/活动限定**出售。
- 写操作全部：**单事务 + `SELECT ... FOR UPDATE` 行锁 + `idempotency_key` 幂等**；每笔金币变动写 `coin_ledger`（含 `balance_after`）。
- 定时任务：商品每日刷新、挂单过期退回、拍卖到点结算、保管费扣取、行情快照。

**与现有实现的冲突（落地时必须一起改）**：现在 `grantChapterLoot()` 通关直接发材料套装（`store/game.js` + `data/ascension.js`），古灵阁要求**通关只发金币**，玩家自己去买。同时要改：仪式室材料校验（材料来源变化）、背包页（显示金币）、藏书室（查需求）、新增 `/gulingge` 页面与路由、`users` 加 `coins` / `coins_bank` 字段（记得同步 `migrate.js` 和 `deploy.sh`）。

分期：① 金币+流水+商店 ② 挂单 ③ 求购+易物 ④ 拍卖+行情 ⑤ 银行+风控+审计。

---

## 10. 改动流程

1. **先读文档**：玩法/数值改动看 `软件需求规格说明书 .md` 和 `题目要求说明.md`；视觉改动看 `愚者之路前端设计文档.md`；对应模块的 `*开发文档.md` 优先于口头描述。
2. **改存档结构**：先加 `defaultState` 字段，再加 `load()` 兜底，最后改逻辑。
3. **改接口**：`server/src/routes/` 加路由 → `index.js` 挂载（若新文件）→ `src/api/index.js` 加方法 → 页面调用。改动 `users` 字段同步 `migrate.js` + `deploy.sh`。
4. **验证**（已有测试框架：Node 内置 `node:test`，共 47 个测试文件 / 498 个用例；详见根目录 `测试文档.md`）：
   - `cd fool-road/server && npm test` 全部通过（当前 383 用例）。
   - `cd fool-road && npm test` 全部通过（当前 115 用例）；**脚本已含 `--import ./test/setup.mjs`，不要裸跑 `node --test`**。
   - `npm run build` 必须通过，无 Vue 编译警告。
   - 手动跑通主链路：注册 → 昵称 → 身份 → 职业 → 序章 → 源堡 → 第一章答一道题 → 仪式室晋升。
   - 刷新页面看进度是否还在；开无痕窗口确认新存档不会崩。
   - 涉及后端时再验管理员登录 → 对应管理页能读到数据。
   - 改 `ml/` 算法时跑对应模块自测 demo。
5. **不要做的事**：
   - 不删除项目里的隐藏目录（如 `.codebuddy/`），不提交 `node_modules/`、`dist/`、`.DS_Store`。
   - 依赖约束分层：前端与 Node 业务层不引 UI 框架、状态库、ORM、TypeScript；**仅 AI/模型层（`ml/`）允许引入 Python 生态**（numpy / scikit-learn / fastapi 等），新增依赖需先说明用途。
   - 不改 `deploy.sh` 里的服务器地址和 pm2 进程名。
   - 不把设计文档里的静态内容（地图、报纸、塔罗描述）搬进数据库——除了多几张表证明不了任何东西。
   - 不动现有排行榜排序口径和 `firstScore` 语义，那是有意设计。
