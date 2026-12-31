# 《愚者之路》（fool-road）

## 1. 项目名称

- **项目名称**：《愚者之路》
- **工程/代码内名称**：`fool-road`（前端 `package.json` name 为 `fool-road`，页面标题为「愚者之路 · 灰雾之上」，后端包名 `foolroad-server`）
- **仓库根目录**：`诡秘之主设计`（设计文档 + 素材 + 全部代码，代码集中在 `fool-road/`）
- **定位**：以《诡秘之主》世界观为背景的**剧情驱动型学习游戏**，同人非商业作品，与原著版权方无关。

## 2. 功能描述

### 2.1 项目做什么、解决什么问题

《愚者之路》把考研 **408（数据结构、算法设计、操作系统、计算机组成原理）+ 数学一（高数、线代、概率、统计）** 的知识点融入一段「穿越者从序列 9 晋升到序列 0」的八章主线剧情：玩家不是做独立答题卡，而是在剧情情境中「用知识解谜、答对推进剧情、答错累积失控值」。项目同时提供**学习模式**（考研级专业题）与**娱乐模式**（同剧情的解谜题），兼顾知识训练与纯游戏体验。

### 2.2 核心玩法规格

- **世界与职业**：22 张大阿卡纳（塔罗身份）、8 条途径/职业（占卜家、通识者、仲裁人、学徒、窥秘人、观众、怪物、阅读者），每个职业绑定 1 门本命学科（如占卜家=算法设计）。
- **序列成长**：序列 9 → 0，只能通过晋升流程推进；每章固定流程为「读完剧情 → 仪式室校验晋升材料与本章掌握度 ≥ 80% → 完成晋升」。
- **两种模式与两档难度**：学习模式（408 + 数一）与娱乐模式（解谜），题目数据中 `learn` / `fun` 双分支共享剧情；难度分休闲 / 硬核（答错失控值 +3 / +8，硬核禁用部分能力）。
- **数值机制**：灵性（使用能力消耗，答对 +6，晋升回满）、失控值 0–100（满值触发失控但不清进度）、连击倍率（3 连 ×1.2 / 5 连 ×1.5）、积分与首答分（只有首次答对计入首答分，用于排行榜防刷）。

### 2.3 核心功能列表

- **剧情与答题**：序章 + 第一至八章主线剧情播放器（场景/对话/选项/自动续玩），四选一、数值填空、排序/连线、多步推导等题型；题目覆盖八学科，另有 280 道 408 选择题题库（数据/算法/OS/组成各 70 题）供爬塔与推荐使用。
- **仪式室**：晋升坛（校验材料 + 掌握度）、转职坛、重塑坛；晋升仪式 VIP 服务（一键晋升）、愚者洞察（八门学科 AI 掌握度）。
- **封印室（错题本）**：错题自动收录为「封印物档案」，间隔重复复习，连续答对 2 次标记「订正完成」并保留曾错记录；AI 推荐相似题并支持直接作答。
- **藏书室与占星室**：知识图谱、典籍图鉴、建议修行路径（知识图谱拓扑 + Dijkstra 最短路径）、占星求助提示。
- **无尽试炼（爬塔）**：30 层怪物答题战斗（答对攻击、答错反噬、状态效果、连击），408 题库跨楼层不重复抽题，按玩家能力推荐难度（IRT 自适应）。
- **命运卡池（抽卡）**：22 张大阿卡纳收集，单抽 / 十连，软保底 + 硬保底，重复牌折算金币返还；金币消耗与返还是服务端复式记账。
- **古灵阁经济系统**：单一货币「金币」（不可直接交易，只能交易物品）；柜台商店、购物车、金库、背包、交易厅（挂单/求购/易物/拍卖，成交抽 5% 手续费）、行情 K 线、技术指标、收藏盯盘、优惠券、限时秒杀、VIP、止损单、做空、猜你喜欢智能推荐；写操作均走事务 + 行锁 + 幂等。
- **社交**：好友（搜索/申请/通过）、组队刷题（4 人组队、搜索/加入队伍、全队累计答对闯关）、公会（创建/申请/审批/贡献/任务阶段/排行/转让/解散，成员可浏览其他公会名录）。
- **对决与排行**：巅峰对决（Elo 匹配结算）、实时对决（SSE 推送）、综合/职业/赛季排行榜。
- **其他玩法与资源**：任务簿、装备/封印物强化、灰雾周报、历史之镜、世界地图、成就系统、能力雷达图、秘典图鉴。
- **AI 算法应用**：DKT 深度知识追踪（学科掌握度）、IRT 自适应出题、SM-2 间隔重复、隔离森林/LOF 异常检测（管理端风控）、TF-IDF 相似题推荐、矩阵分解猜你喜欢、遗传算法智能组卷、KMeans + PCA 学情分群，以及 AI 实验室页面（神经网络/知识追踪/相似题/经典机器学习演示）。详见根目录 `AI算法应用文档.md`。
- **管理后台（`/admin`）**：数据总览、玩家档案、学习分析（每题正确率、智能组卷、玩家分群）、题库管理、社区审核、公告发布、巅峰对决、交易监控、风控中心（AI 异常检测、风控配置、同 IP 检测）、数值配置、审计日志。
- **测试体系**：前端 15 个测试文件 / 136 用例，后端 54 个测试文件 / 637 用例（Node 内置 `node:test`），ML 服务 15 个接口用例。

## 3. 文件夹分工

### 3.1 根目录（设计文档 + 素材 + 代码）

```
诡秘之主设计/
├─ README.md                        ← 本文件
├─ AGENTS.md                        ← 仓库开发约定（领域不变量、改动流程）
├─ AI算法应用文档.md                ← AI 算法接入位置、接口、部署与更新日志
├─ 软件需求规格说明书 .md            ← 需求权威来源（SRS，注意文件名含空格）
├─ 题目要求说明.md                   ← 各章出题点、题型、分值权威表
├─ 玩家指导.md                       ← 面向玩家的玩法说明
├─ 主线剧情大纲.md                   ← 八章主线剧情大纲
├─ 愚者之路v0.1开发文档.md           ← 页面流程与图片资源清单
├─ 愚者之路前端设计文档.md           ← 配色/字体/组件规范
├─ 界面布局设计方案.md               ← 源堡主界面布局设计
├─ 玩家能力雷达图功能设计文档.md      ← 能力雷达图设计与算法
├─ 排行榜功能开发文档.md             ← 排行榜排序规则与实现
├─ 物品分发与晋升材料校验开发文档.md  ← 掉落与晋升材料一致性设计
├─ 图片动画资源需求清单.md            ← 素材需求清单
├─ 章节细分/                         ← 序章 + 八章正文剧情（主线剧情·序章.md、第一章·初醒.md …）
├─ 第一章/ … 第八章/                 ← 各章场景素材图（png）
├─ 题目要求/                         ← 题目要求说明、娱乐模式关卡问题集、角色形象
├─ 详细题目设计/                     ← 第一章题目集等详细题库设计
├─ 仪式室/                           ← 仪式室功能设计与剧情改造文档 + 场景图
├─ 古灵阁/                           ← 古灵阁开发文档（经济系统规划）+ 场景图
├─ 藏书室/                           ← 藏书室素材 + 八职业晋升路径与材料全表.md
├─ 灰雾周报/                         ← 灰雾周报报社开发文档、报纸内容集、场景图
├─ 地图设计/                         ← 世界观地图总索引、各地区地图与设定（南大陆、因蒂斯等）
├─ 身份系统/                         ← 玩家身份与账号系统、现代身份系统设计方案
├─ 管理员/                           ← 管理者模式开发文档
├─ 文档规范/                         ← 需求/开发计划/运行环境及部署步骤/项目架构及技术选型
├─ 测试文档/                         ← 单元/集成/系统/验收测试文档；测试文档.md 为测试总览
├─ 安全扫描/                         ← 安全扫描结果
├─ review/                           ← 项目评审规范
├─ 学习通/                           ← 项目规划、可行性研究、反思总结等课程材料
├─ 图片/                             ← 公共图片素材（塔罗牌、序章）
├─ 宣传主视觉.png 等                 ← 宣传物料
└─ fool-road/                        ← ★ 全部代码（前端 + 后端 + 模型服务）
```

### 3.2 `fool-road/` 代码目录

```
fool-road/
├─ index.html / vite.config.js / package.json   ← 前端入口与构建配置（Vite 5，base './'，/api 代理到 :3000）
├─ deploy.sh                                    ← 一键部署脚本（打包→构建→上传→DDL→pm2）
├─ AGENTS.md                                    ← 面向开发者的代码约定
├─ src/                                         ← Vue 3 前端
│  ├─ main.js / App.vue                         ← 应用入口与全局布局
│  ├─ router/index.js                           ← hash 路由（createWebHashHistory，51 条路由，懒加载）
│  ├─ store/game.js                             ← 全局状态（reactive 单例，无 Pinia；localStorage 持久化键 fool_road_save_v1）
│  ├─ api/index.js                              ← 全部接口封装（页面禁止裸写 fetch）
│  ├─ views/                                    ← 51 个页面组件（XxxView.vue）：源堡、章节、封印室、仪式室、古灵阁、爬塔、抽卡、公会、组队、AI 实验室等
│  ├─ views/admin/                              ← 11 个管理后台子页（数据总览/玩家档案/学习分析/题库/社区/公告/对决/交易监控/风控中心/数值配置/审计）
│  ├─ components/                               ← 通用组件（AbilityRadar、RadarChart、TowerProgress 等）
│  ├─ composables/                              ← 组合式函数（useChapterPlayer 剧情播放器）
│  ├─ data/                                     ← 静态内容与规则数据：chapter1~8.js（剧情+题目）、questionBank.js（408 题库）、towerQuiz.js（抽题）、tarot/professions/ascension/ritual/library/monsters/battle/tower 等；data/ml/ 为前端纯 JS 算法（神经网络、DKT、相似题推荐）
│  ├─ styles/                                   ← 全局样式（main.css CSS 变量、library.css、admin.css）
│  └─ assets/                                   ← 图片素材（按章节/塔罗/地图分类，import 引入）
├─ server/                                      ← Node.js 后端（Express 4 + PostgreSQL）
│  ├─ src/start.js / gateway.js                 ← 微服务编排：网关对外 :3000，按前缀反代到 core:3001 / market:3002 / community:3003
│  ├─ src/index.js                              ← 单进程兼容启动（全部路由挂一个 Express 实例）
│  ├─ src/apps/                                 ← 三个业务服务：core.js（账号/存档/排行/管理/AI/好友/组队/抽卡等）、market.js（古灵阁经济 + 风控 + 定时任务）、community.js（帖子/公告/通知）
│  ├─ src/routes/                               ← 36 个路由文件（auth、admin、gulingge、adaptive、recommend、tower、gacha、guild、team、friend 等）
│  ├─ src/services/                             ← 47 个业务逻辑文件（wallet 复式记账、shop/market/orders/orderBook、inventory、equipment、gacha、guild、team、tower、ascension、wrongBook、similar、itemRecommend、paper、analysisAi、adaptive、anomaly、recommend、learningPath 等）
│  ├─ src/middleware/                           ← auth（JWT 玩家/管理员分离）、logger、rateLimit、validate
│  ├─ src/config.js / db.js                     ← 环境配置与 pg Pool / query / queryOne / withTransaction
│  ├─ src/migrate.js / seed.js / jobs.js        ← 幂等迁移、物品种子、定时任务
│  ├─ schema.sql / openapi.yaml                 ← 数据库 DDL 文档与接口文档
│  ├─ data/                                     ← 部署时由 deploy.sh 复制的物品种子副本（已 gitignore）
│  ├─ test/                                     ← 54 个单元测试文件（mock-client 白盒驱动）
│  └─ test-integration/                         ← 集成测试
├─ ml/                                          ← Python AI 模型服务（FastAPI + NumPy，独立部署 :8001）
│  ├─ app/main.py / schemas.py                  ← FastAPI 入口与 Pydantic 模型：/dkt/*、/irt/*、/anomaly/detect、/recommend/*、/paper/compose、/cluster/kmeans、/analysis/pca
│  ├─ app/*.py                                  ← 手写算法：dkt/lstm/irt/tfidf/matrix_factorization/genetic_algorithm/kmeans/pca/isolation_forest/lof/naive_bayes/decision_tree/knn/logistic_regression/linear_regression/collaborative_filtering/content_based/graph/elo/spaced_repetition
│  ├─ tests/                                    ← ML 接口单元测试（test_api.py）
│  └─ requirements.txt                          ← fastapi / uvicorn / numpy / pydantic
└─ test/                                        ← 前端 15 个测试文件（node:test + 图片桩 setup.mjs）
```

### 3.3 主要数据流

```
Vue 页面（src/views）
  → src/api/index.js（/api/*）
  → Node 后端（server/src：路由 → services → PostgreSQL）
  → 需要模型推理时调用 Python 模型服务（ml/app，http://127.0.0.1:8001）
     失败时自动降级：IRT/推荐/相似题等回退到已有 JS 实现
```

## 4. 部署说明

### 4.1 运行环境与依赖

| 组件 | 要求 |
|---|---|
| Node.js | ≥ 20.6（本地实测 v20.18.0；npm 随 Node 自带） |
| PostgreSQL | 16（数据库名 `foolroad`，业务用户建议 `foolroad`） |
| Python | 3.11+（仅 AI 模型服务需要；不启动时游戏主流程仍可用，AI 功能降级） |
| 操作系统 | macOS / Linux 均可 |

前端依赖：`vue`、`vue-router`（构建工具 `vite`、`@vitejs/plugin-vue`）。
后端依赖：`express`、`pg`、`bcryptjs`、`jsonwebtoken`、`cors`、`dotenv`。
模型服务依赖：`fastapi`、`uvicorn`、`numpy`、`pydantic`（见 `fool-road/ml/requirements.txt`）。

### 4.2 数据库准备（本地开发机）

```bash
# 以 postgres 超级用户创建业务用户与数据库（密码自行替换）
sudo -u postgres psql -c "CREATE USER foolroad WITH PASSWORD '你的密码';"
sudo -u postgres psql -c "CREATE DATABASE foolroad OWNER foolroad;"
```

首次启动后端时 `core` 服务会自动执行幂等迁移（建表）与物品种子导入，无需手工导入 `schema.sql`。

### 4.3 后端配置

```bash
cd fool-road/server
cp .env.example .env
```

`.env` 关键配置项（参见 `fool-road/server/.env.example` 与 `src/config.js`）：

| 变量 | 说明 | 默认 |
|---|---|---|
| `PORT` | 单进程形态对外端口 | 3000 |
| `GATEWAY_PORT` | 网关对外端口 | 3000 |
| `CORE_PORT` / `MARKET_PORT` / `COMMUNITY_PORT` | 内部微服务端口 | 3001 / 3002 / 3003 |
| `DATABASE_URL` | PostgreSQL 连接串，如 `postgres://foolroad:密码@127.0.0.1:5432/foolroad` | 必填 |
| `JWT_SECRET` | JWT 签名密钥（换成长随机串） | dev 占位值 |
| `ADMIN_ACCOUNT` | 管理员账号 | zishuwanwanzi |
| `ML_URL` | Python 模型服务地址 | `http://127.0.0.1:8001` |

> `.env` 含真实密钥，已被 `.gitignore` 排除，不会进入仓库；仅 `.env.example` 入库。

### 4.4 本地安装与启动（开发机）

```bash
# 1) 安装依赖
cd fool-road && npm install
cd fool-road/server && npm install

# 2) 启动后端（网关 :3000，编排 gateway + core + market + community 四个进程）
cd fool-road/server && npm run dev
#   （等价于 node --watch src/start.js；单进程兼容：node src/index.js）

# 3) 启动前端（:5173，/api 已由 Vite 代理到 127.0.0.1:3000）
cd fool-road && npm run dev
#   浏览器访问 http://localhost:5173

# 4)（可选）启动 AI 模型服务（:8001）
cd fool-road/ml
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8001
#   健康检查：curl http://127.0.0.1:8001/health
```

前端固定请求 `/api`；本地开发由 `fool-road/vite.config.js` 的 proxy 转发到后端 `:3000`；生产环境由 Nginx 反向代理到 `:3000`（同源，无跨域）。

### 4.5 测试与构建（开发机）

```bash
cd fool-road && npm test        # 前端测试（脚本已含 --import ./test/setup.mjs，不要裸跑 node --test）
cd fool-road && npm run build   # 前端生产构建，产物在 dist/
cd fool-road/server && npm test # 后端测试
cd fool-road/ml && python3 -m unittest discover -s tests -v  # ML 接口测试
```

### 4.6 生产部署

生产环境：前端静态目录 `/var/www/foolroad/`，后端 pm2 进程 `foolroad-api`（编排四进程），AI 服务 pm2 进程 `foolroad-ml`（uvicorn 监听 127.0.0.1:8001）。

在**本地开发机**执行一键部署脚本（脚本会 SSH 到生产服务器并提示输入一次 root 密码）：

```bash
cd fool-road && bash deploy.sh
```

`deploy.sh` 流程：
1. 打包 `server/` 与 `ml/`（剔除 `node_modules`、`.env`、`__pycache__`），并把 `src/data/compendium.js`、`monsters.js`、`questionBank.js` 复制到 `server/data/` 供生产加载；
2. 本地 `npm run build` 生成 `dist/`；
3. 建立 SSH 连接，scp 上传后端压缩包与前端产物；
4. 服务器端解压后端，用 `sudo -u postgres psql -d foolroad` 执行 `users` 表等 DDL 迁移（`users` 表 owner 是 postgres，业务用户 `foolroad` 无 ALTER 权限）；
5. 自动检测并安装 Python 依赖，依赖可 `import` 时用 pm2 启动/重启 `foolroad-ml`，否则跳过（AI 功能降级，不影响游戏主流程）；
6. `pm2 restart foolroad-api`、`pm2 save`，并验证 AI 服务 `/health` 与排行榜接口。

服务器端服务由 Nginx 将静态站点与 `/api` 反代到 `http://127.0.0.1:3000`。**不要修改 `deploy.sh` 中的服务器地址与 pm2 进程名**。

### 4.7 常见问题排查

- **`npm: command not found`**：Node 未加入 PATH，先补 PATH（如 `export PATH="$HOME/.workbuddy/binaries/node/versions/20.18.0/bin:$PATH"`）。
- **排行榜/接口报 `first_score` 缺失**：迁移未执行或后端未重启，查看 `pm2 logs foolroad-api --lines 60 --nostream`。
- **AI 功能提示模型服务不可用**：检查 `ML_URL` 与 `curl http://127.0.0.1:8001/health`；依赖安装失败时查看 `fool-road/ml` 目录下的 `deploy-ml.log`，或按 4.4 手动安装 requirements（缺 `python3-venv` 时先安装系统包）。
- **本地前端调不到后端**：确认后端已监听 `:3000` 且 Vite 已重启（proxy 在 `vite.config.js`）。
- **查看测试/接口说明**：`测试文档.md`、`fool-road/server/openapi.yaml`、`AI算法应用文档.md`。

## 5. 其他必要说明

### 5.1 技术栈

| 层 | 技术 |
|---|---|
| 前端 | Vue 3（`<script setup>`）+ Vite 5 + vue-router 4（hash 路由、懒加载），无 TypeScript、无 Pinia、无 UI 框架；手写 CSS 变量主题 |
| 后端 | Node.js ESM + Express 4 + `pg` + `bcryptjs` + `jsonwebtoken`；网关 + core/market/community 微服务；PostgreSQL 16；JWT 玩家/管理员双 token 分离 |
| AI/模型 | Python 3 + FastAPI + NumPy（手写算法，不依赖 sklearn）；独立服务 :8001，Node 通过内网 HTTP 调用，失败自动降级 |
| 测试 | Node 内置 `node:test`（前后端）、Python `unittest`（ML） |

### 5.2 使用示例

- **玩家主流程**：开篇页 → 登录/注册 → 昵称 → 现代身份 → 塔罗 → 角色卡 → 模式/难度 → 职业 → 序章 → 源堡（枢纽）→ 章节剧情/答题 → 仪式室晋升 → 下一章；源堡四门（占星室/藏书室/封印室/仪式室）与古灵阁、无尽试炼、命运卡池、好友/组队/公会、巅峰对决、排行榜等入口均可从源堡进入。
- **快速体验**：注册账号后在源堡打开 `无尽试炼`（408 题库答题战斗）、`古灵阁 → 柜台`（猜你喜欢/商店）、`封印室`（错题与相似题）；AI 实验室页面为 `/#/ml-lab`（神经网络、知识追踪、相似题推荐）与 `/#/ml-classic`。
- **接口调用示例**：

```bash
# 注册并获取 token
curl -s -X POST http://localhost:3000/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"account":"demo001","password":"Test1234"}'

# 用 token 查询我的公会 / 搜索队伍
curl -s http://localhost:3000/api/guild/my -H "Authorization: Bearer <token>"
curl -s "http://localhost:3000/api/team/list?q=远征" -H "Authorization: Bearer <token>"
```

### 5.3 注意事项

- **存档与数据**：玩家进度默认保存在浏览器 `localStorage`（键 `fool_road_save_v1`），换设备不同步；服务端负责账号、排行榜、古灵阁经济、错题本、社交等共享状态，是价值转移的唯一真相源。
- **领域不变量**：序列只能经晋升流程推进；积分/首答分只增不减且仅首个答对计入首答分；章节掉落必须与该职业该序列晋升材料完全一致；古灵阁写操作必须单事务 + 行锁 + 幂等 + 复式流水；成交手续费 5% 向下取整。详见 `AGENTS.md`。
- **题目模式**：学习模式题目为 408 + 数一，娱乐模式为解谜题，二者共享剧情；题目数据中 `learn`/`fun` 两份都要提供。
- **用户表 DDL**：给 `users` 加字段时需同时写入 `server/src/migrate.js` 与 `server/deploy.sh` 的 SQL 块（生产 `users` 表归 `postgres` 所有）。
- **内容与素材**：所有文字由代码渲染，AI 生成图片禁止出现文字；缺图使用「渐变 + 场景名」占位。
- **AI 降级**：Python 模型服务不可用时，IRT/DKT/推荐/相似题等已有 JS 兜底；管理端 AI 分析类接口会返回 502 提示，不影响主流程。
- **不提交的内容**：`node_modules/`、`dist/`、`.DS_Store`、`fool-road/server/.env`、`server/data/` 部署副本等均在 `.gitignore` 中排除。

### 5.4 同人声明与许可

- 本作是基于《诡秘之主》世界观的**同人非商业作品**，与原著作者及版权方无任何关联；同人声明保留在游戏开篇页（SRS FR-030）。
- 项目不做商业收费，仅用于学习/交流展示；未经允许请勿将世界观素材用于商业用途。仓库当前未附带正式开源许可证文件，如需对外分发请先确认素材与代码授权。
