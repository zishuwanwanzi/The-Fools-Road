# 《愚者之路》AI 算法应用文档

> 记录项目里每个人工智能算法**实际用在游戏的什么地方**、怎么调用、数据从哪来、坏了怎么降级。
> 每次接入新算法或改动调用链时，必须同步更新本文档与文末「更新日志」。

---

## 1. 总体架构

```
Vue 页面（src/views）
  │ 只调用 src/api/index.js 封装的 /api/*
  ▼
Node 后端（server/src/routes → services）
  │ 鉴权、读写 PostgreSQL、业务事务
  │ 需要模型推理时调用内网 Python 服务（失败则降级到现有 JS 实现）
  ▼
Python 模型服务（ml/app，FastAPI，端口 8001）
  │ 训练 / 推理的唯一实现（NumPy 手写算法，不依赖 sklearn）
  ▼
返回结构化结果 → Node 落库 / 透传给前端
```

硬规则：
- **前端不直连 Python**，一律走 `src/api/index.js`。
- **服务端是模型唯一实现**：Python 负责算法计算，Node 只做数据准备、鉴权、写库与降级。
- **必须可降级**：Python 服务不可用时，已有 JS 实现（`services/ai/irt.js`、`services/ai/elo.js`、`services/ai/spacedRepetition.js`、`services/anomaly.js`、`services/recommend.js`）兜底，答题主流程不能卡死。
- **写操作仍走原有不变量**：金币 / 物品 / 幂等 / 事务规则不因 AI 接入而改变。

配置项：
- `server/.env` 的 `ML_URL`（默认 `http://127.0.0.1:8001`），对应 `server/src/config.js` 的 `config.mlUrl`。
- 启动 ML：`cd fool-road/ml && uvicorn app.main:app --host 127.0.0.1 --port 8001`。

---

## 2. 算法应用总表

状态说明：`✅ 已接入` = 前端页面/游戏流程实际使用；`🟡 接口已就绪` = 后端接口与测试完成，前端入口待接；`📚 库内自测` = 仅保留 Python/JS 模块与自测，未接入游戏流程。

| 算法（Python 模块） | 游戏内应用位置 | 状态 | 调用链 |
|---|---|---|---|
| DKT 深度知识追踪（`dkt.py`/`lstm.py`） | 仪式室「愚者洞察 · 八门学科」、藏书室修行路径掌握度 | ✅ 已接入（原有） | 答题 `QuizPanel` → `/api/ai/mastery/record` → Python `/dkt/predict` → `knowledge_mastery` |
| IRT 项目反应理论（`irt.py`） | 无尽试炼爬塔自适应出题（按玩家能力挑难度）+ 能力估计 | ✅ 已接入（本次） | 答题上报 `/api/adaptive/answer` → Python `/irt/update`；战斗取难度 `/api/adaptive/next` → Python `/irt/next` |
| 间隔重复 SM-2（`spaced_repetition.py`） | 封印室错题本复习排期 | 🟡 现有 JS 版本已接入；Python 版本待统一 | 错题答对 → `/api/wrong-book/review` → `services/ai/spacedRepetition.js` |
| 隔离森林 / LOF（`isolation_forest.py`/`lof.py`） | 管理后台风控中心「AI 异常检测」（刷分/异常账号，写 `risk_events`） | ✅ 已接入（本次） | 管理员点击扫描 → `/api/admin/risk/ai`、`/ai-scan` → Python `/anomaly/detect` |
| TF-IDF + 余弦相似度（`tfidf.py`） | 封印室错题卡片「相似封印物」推荐 | ✅ 已接入（本次） | 前端 → `/api/recommend/similar` → Python `/recommend/similar` |
| 矩阵分解 Funk-SVD（`matrix_factorization.py`） | 古灵阁柜台「猜你喜欢」商品推荐 | ✅ 已接入（本次） | 前端 → `/api/gulingge/recommend/items` → Python `/recommend/mf` |
| 遗传算法自动组卷（`genetic_algorithm.py`） | 管理后台「AI 智能组卷」 | ✅ 已接入（本次） | 管理员 → `/api/admin/paper/compose` → Python `/paper/compose` |
| K-Means / PCA（`kmeans.py`/`pca.py`） | 管理后台学情分析「AI 玩家分群 / 能力降维」 | ✅ 已接入（本次） | 管理员 → `/api/admin/analysis/ai-clusters` → Python `/cluster/kmeans`、`/analysis/pca` |
| 朴素贝叶斯 / 决策树 / KNN / 逻辑回归 | 管理后台题库学科标签辅助分类 | 🟡 接口待接 | Python `/classify/*` |
| 线性回归 | 玩家得分 / 物品均价趋势预测（可选） | 📚 库内自测 | 暂无业务入口 |
| Elo（`elo.py`） | 巅峰对决匹配与结算 | ✅ 已接入（现有 JS `services/ai/elo.js`；Python 版备用） | `/api/duel/*`、`/api/duel-live/*` |
| 图算法拓扑/Dijkstra（`graph.py`） | 藏书室「建议修行路径」 | ✅ 已接入（现有 JS `services/learningPath.js`；Python 版备用） | `/api/learning-path` |
| 内容推荐 / 协同过滤（`content_based.py`/`collaborative_filtering.py`） | 学习侧薄弱学科/题目推荐 | 🟡 现有 JS 规则版已接入；Python 版备用 | `/api/recommend/*` |

---

## 3. 各算法详细说明

### 3.1 DKT 深度知识追踪（原有）

- Python：`ml/app/dkt.py`、`lstm.py`、`data_gen.py`、`metrics.py`、`main.py` 的 `/dkt/train`、`/dkt/predict`。
- Node：`server/src/services/ai/mastery.js`、`client.js`，路由 `/api/ai/mastery`、`/api/ai/mastery/record`。
- 前端：`QuizPanel.vue` 答题上报；`RitualRoomView.vue`「愚者洞察」、`CodexView.vue` 学习路径读取掌握度。
- 数据表：`mastery_events`、`knowledge_mastery`。
- 输入：用户答题序列 `[{skill, correct}]`；输出：8 门学科掌握度 0~1。

### 3.2 IRT 自适应出题（本次接入）

- 游戏场景：**无尽试炼爬塔战斗**。每场战斗开始（以及每次作答后）按玩家当前学科能力 θ 选择「答对概率最接近 70%」的题目难度，让题目贴合玩家水平。
- Python：`ml/app/irt.py` 的 `online_theta_update`、`select_next_difficulty`；接口 `POST /irt/update`、`POST /irt/next`。
- Node：`server/src/services/adaptive.js`
  - `updateAbility` 优先调用 Python `/irt/update`，失败回退 JS `estimateTheta`；写 `ability_estimates`。
  - `selectDifficulty` 优先调用 Python `/irt/next`，失败回退 JS `selectNextDifficulty`。
  - 路由 `/api/adaptive/answer`、`/api/adaptive/next`、`/api/adaptive/ability`。
- 前端：`BattleView.vue` 按玩家职业对应学科，调用 `/api/adaptive/next` 获取目标难度；每回合按难度挑选题目；作答后上报 `/api/adaptive/answer`。未登录或接口失败时平滑退回原有固定循环出题。
- 数据表：`ability_estimates`。
- 降级：Python 不可用 → JS IRT，行为与原实现一致。

### 3.3 隔离森林 / LOF 异常检测（本次接入）

- 游戏场景：**管理后台 · 风控中心**。扫描玩家账号的异常行为（积分/首答分/得分事件频次），把明显离群的账号写入 `risk_events`，供管理员排查刷分。
- 特征：每名玩家的 `[score, first_score, 得分事件总数]`，按列 z-score 标准化后送入模型。
- Python：`ml/app/isolation_forest.py`、`lof.py`；接口 `POST /anomaly/detect`（`method=isolation|lof`，返回异常分数与标签）。
- Node：`server/src/services/anomaly.js` 新增 `detectAiAnomalies`（可注入 detect 便于测试）；路由 `GET /api/admin/risk/ai`、`POST /api/admin/risk/ai-scan`（写 `risk_events`，kind=`ai_anomaly`）。
- 前端：`src/views/admin/AdminRisk.vue` 新增 AI 异常检测卡片，支持隔离森林 / LOF 切换与扫描落库。
- 降级：ML 不可用时接口返回 502 提示，不阻断原有 z-score 扫描。

### 3.4 TF-IDF 相似题推荐（本次接入）

- 游戏场景：**封印室错题本**。展开某道错题并作答后，展示「相似封印物」——从玩家自己的错题库中找出与当前题最相似的错题，方便同类强化。
- Python：`ml/app/tfidf.py`；接口 `POST /recommend/similar`（接收分词后的题目集合，返回相似 id 列表）。
- Node：`server/src/services/similar.js`（中文二元切词 `tokenize`、查询玩家错题、调用 Python、失败时回退 JS 余弦相似度）；路由 `GET /api/recommend/similar`。
- 前端：`SealRoomView.vue` 在错题反馈区展示相似错题标签，点击可打开对应错题。
- 降级：Python 不可用 → JS 词频余弦。

### 3.5 矩阵分解 古灵阁「猜你喜欢」（本次接入）

- 游戏场景：**古灵阁柜台**。根据全服玩家已支付订单的物品购买矩阵，用 Funk-SVD 预测当前玩家可能需要的晋升魔药/材料；未购买过的物品优先展示。
- Python：`ml/app/matrix_factorization.py`；接口 `POST /recommend/mf`（评分训练 + 推荐）。
- Node：`server/src/services/itemRecommend.js`（读取 `shop_items`、已支付订单 `orders/order_items`、玩家背包排除已拥有；ML 失败时按职业/下一序列/价格做内容降级）；路由 `GET /api/gulingge/recommend/items`。
- 前端：`GulinggeView.vue` 柜台页新增「猜你喜欢」推荐区，支持直接购买 / 加入购物车。
- 降级：Python 不可用 → 按职业与下一序列晋升材料优先排序。

### 3.6 遗传算法智能组卷（本次接入）

- 游戏场景：**管理后台 · 学习分析**的「AI 智能组卷」：管理员选定目标总分与目标难度，从当前题目池中用遗传算法选出最贴近目标的题集，用于出卷/复习参考。
- Python：`ml/app/genetic_algorithm.py` 的 `PaperComposer`；接口 `POST /paper/compose`。
- Node：`server/src/services/paper.js`（校验参数并调用 Python）；路由 `POST /api/admin/paper/compose`（管理员鉴权）。
- 前端：`AdminAnalysis.vue` 新增组卷面板，展示入选题目。
- 降级：ML 不可用时返回 502 提示。

### 3.7 K-Means / PCA 学情分析（本次接入）

- 游戏场景：**管理后台 · 学习分析**的「AI 玩家分群」：以玩家积分/首答分/答题量等特征做 KMeans 聚类，并给出 PCA 前两个主成分的降维坐标与方差解释率，用于识别玩家分层。
- Python：`ml/app/kmeans.py`、`pca.py`；接口 `POST /cluster/kmeans`、`POST /analysis/pca`。
- Node：`server/src/services/analysisAi.js`；路由 `GET /api/admin/analysis/ai-clusters`（管理员鉴权）。
- 前端：`AdminAnalysis.vue` 展示分群结果与主成分方差解释率。
- 降级：ML 不可用时返回 502 提示。

### 3.8 其余已有算法与未接入项

- 错题间隔重复（SM-2）：现有 JS `services/ai/spacedRepetition.js` 接入封印室；Python 版作为对照实现保留。
- 学习路径（Kahn 拓扑 + Dijkstra）：现有 JS `services/learningPath.js` 接入藏书室「建议修行路径」。
- 薄弱学科推荐（内容推荐规则版）：`services/recommend.js` 接入封印室「愚者低语」。
- Python 的协同过滤、基于内容推荐、朴素贝叶斯、决策树、KNN、逻辑回归、线性回归、TF-IDF 文本关键词等模块目前保留为库与自测；后续可按需接入（见第 7 节）。

---

## 4. ML 服务接口清单（`ml/app/main.py`）

| 方法 | 路径 | 用途 | 主要入参 | 返回 |
|---|---|---|---|---|
| GET | `/health` | 健康检查 | - | 服务与模型状态 |
| POST | `/dkt/train` | 训练 DKT | num_skills/epochs/... | 损失、AUC |
| POST | `/dkt/predict` | 预测掌握度 | interactions | mastery[8] |
| POST | `/irt/update` | IRT 在线更新能力 θ | theta, responses | theta |
| POST | `/irt/next` | 选目标难度 | theta, difficulties, targetProb | difficulty, probability |
| POST | `/anomaly/detect` | 异常检测 | points, method, threshold... | scores, labels |
| POST | `/recommend/similar` | TF-IDF 相似条目 | items[{id,tokens}], targetId, topN | list[{id,score}] |
| POST | `/recommend/mf` | 矩阵分解推荐 | ratings, numUsers, numItems, targetUser... | list[{index,score}] |
| POST | `/paper/compose` | 遗传算法组卷 | scores, difficulties, targetScore, targetDifficulty | selected, totalScore, weightedDifficulty |
| POST | `/cluster/kmeans` | KMeans 聚类 | points, k | labels, centroids, inertia |
| POST | `/analysis/pca` | PCA 降维 | points, components | coordinates, explainedVarianceRatio |

Node 对应路由：

| Node 路由 | 鉴权 | 说明 |
|---|---|---|
| `/api/adaptive/ability`、`/answer`、`/next` | 玩家 | IRT 能力估计与自适应难度 |
| `/api/admin/risk/ai`、`/ai-scan` | 管理员 | 隔离森林 / LOF 扫描（后者写风控事件） |
| `/api/recommend/similar` | 玩家 | 相似错题推荐 |
| `/api/gulingge/recommend/items` | 玩家 | 古灵阁猜你喜欢 |
| `/api/admin/paper/compose` | 管理员 | 遗传算法智能组卷 |
| `/api/admin/analysis/ai-clusters` | 管理员 | KMeans + PCA 学情分析 |

---

## 5. 部署与运维

1. 服务器需 Python 3.11+ 环境，安装依赖：`cd fool-road/ml && pip install -r requirements.txt`。
2. 启动模型服务（独立于 Node）：
   ```bash
   cd fool-road/ml && uvicorn app.main:app --host 127.0.0.1 --port 8001
   ```
   可用 pm2 托管（如 `pm2 start "uvicorn app.main:app --host 127.0.0.1 --port 8001" --name foolroad-ml`）或 systemd。
3. 在 `fool-road/server/.env` 配置 `ML_URL=http://127.0.0.1:8001`（`.env.example` 已有）。
4. Python 服务不可用时，DKT、IRT、Elo、SM-2、推荐等已有 JS 兜底逻辑继续工作；新增的 AI 功能（AI 风控、相似题、猜你喜欢、智能组卷、聚类分析）会提示模型服务不可用或走降级推荐。
5. 部署脚本 `fool-road/deploy.sh` 已同步 `ml/` 目录并重启 `foolroad-ml`（若服务器上已安装 Python 依赖）。

---

## 6. 验证方式

- 前端：`cd fool-road && npm test`（Node 内置 `node:test`，含 `--import ./test/setup.mjs`）。
- 后端：`cd fool-road/server && npm test`。
- 前端构建：`cd fool-road && npm run build`。
- 模型服务自测：`cd fool-road/ml && python3 -m unittest discover -s tests -v`（本次新增接口测试），各算法模块仍可 `python3 -m app.<模块>` 运行自测 demo。
- 手动验收（本地 Mac）：
  1. 启动 ML 服务与后端（`npm run dev` / `npm start`）。
  2. 爬塔进入战斗，确认顶部显示 IRT 自适应难度提示且答题正常。
  3. 管理后台 → 风控中心 → 点击 AI 异常检测（隔离森林/LOF）。
  4. 封印室 → 展开错题并作答 → 查看相似封印物推荐。
  5. 古灵阁 → 柜台 → 查看猜你喜欢并购买/加购。
  6. 管理后台 → 学习分析 → 智能组卷 / AI 玩家分群。
  7. 停掉 ML 服务再试，确认已有功能不崩、降级生效。

---

## 7. 未接入算法与后续计划

- SM-2、Elo、图算法：已有 JS 实现在跑，后续可统一改为 Python `ml/app` 为唯一实现（保留 JS 降级）。
- 朴素贝叶斯 / 决策树 / KNN / 逻辑回归：计划用于管理后台题库自动学科标签、难度预测；当前仅提供库与自测。
- 线性回归：计划用于得分趋势 / 商品均价预测，优先级低。
- 协同过滤 / 基于内容推荐：可与矩阵分解互补，后续接入学习题推荐与古灵阁推荐。
- 额外模型训练接口（如 `/classification/*`）可视需要补充。

---

## 8. 更新日志

### 2026-12-28 · Step 0：建档与基础设施
- 创建本文档，梳理现有算法应用现状与三层架构（Vue → Node → Python）。
- 待完成：ML 服务接口扩展、Node ML 客户端封装。

### 2026-12-28 · Step 1：ML 服务接口与客户端 ✅
- `ml/app/main.py` 新增接口：`/irt/update`、`/irt/next`、`/anomaly/detect`、`/recommend/similar`、`/recommend/mf`、`/paper/compose`、`/cluster/kmeans`、`/analysis/pca`。
- `ml/app/schemas.py` 补充对应 Pydantic 请求/响应模型。
- `ml/app/irt.py` 新增 `online_theta_update`（与 JS `estimateTheta` 同口径）、`select_next_difficulty`。
- `server/src/services/ai/client.js` 新增通用 `callMl(baseUrl, path, body, timeoutMs)`，统一超时与错误码（`ML_SERVICE_UNAVAILABLE` / `ML_SERVICE_ERROR`，status 502）。
- 新增 `ml/tests/test_api.py`（15 个接口用例），`cd fool-road/ml && python3 -m unittest discover -s tests -v` 全部通过。

### 2026-12-28 · Step 2：P0 IRT 自适应出题 ✅
- `server/src/services/adaptive.js`：新增 `mlUpdateTheta`（调 Python `/irt/update`）与 `mlSelectDifficulty`（调 Python `/irt/next`）；`updateAbility` / `selectDifficulty` 优先调 Python，失败自动降级 JS `estimateTheta` / `selectNextDifficulty`，参数支持注入 `remote` 便于测试。
- `src/views/BattleView.vue`（无尽试炼爬塔）：题池补充难度标度；按玩家职业本命学科调用 `/api/adaptive/next` 获取推荐难度，按难度挑选下一题；每题作答后上报 `/api/adaptive/answer` 并刷新推荐难度；顶部显示「智推难度 · 答对率约 X%」。未登录或接口失败时退回原固定题序。
- `server/test/adaptive.test.js` 新增 3 个用例：Python 路径、失败降级、可选难度降级，11 个用例全部通过。

### 2026-12-28 · Step 3：P0 AI 异常检测风控 ✅
- `server/src/services/anomaly.js`：新增 `standardizeColumns`（按列 z-score 标准化）与 `detectAiAnomalies`（读取玩家积分/首答分/得分事件数 → 调 Python `/anomaly/detect` → 映射异常账号；不足 3 人跳过模型）；阈值在 Node 侧显式给出（隔离森林 0.6、LOF 1.5），避免固定比例误报。
- `server/src/routes/anomaly.js`：新增 `GET /admin/risk/ai`（只读扫描）、`POST /admin/risk/ai-scan`（写入 `risk_events`，kind=`ai_anomaly`）。
- `src/api/index.js`、`src/data/admin.js`：新增 `aiAnomalies` / `aiScan` 封装。
- `src/views/admin/AdminRisk.vue`：新增「AI 异常检测 · 隔离森林 / LOF」卡片，可切换算法并写入风控事件；风控事件列表补充 `ai_anomaly`、`score_anomaly`、`rapid_score` 中文标签。
- `server/test/anomaly.test.js` 新增 5 个用例（标准化、AI 映射、人数不足、SQL 校验），17 个用例全部通过。

### 2026-12-28 · Step 4：P1 相似题推荐（TF-IDF）✅
- 新增 `server/src/services/similar.js`：`tokenize`（中文二元切词）、`textSimilarity`（JS 降级余弦）、`similarQuestions`（读玩家错题本 → 调 Python `/recommend/similar`，失败回退 JS）。
- `server/src/routes/recommend.js` 新增 `GET /api/recommend/similar?chapterId=&quizKey=&mode=&limit=`（需登录）。
- `src/api/index.js` 的 `recommend` 新增 `similar(params)`。
- `src/views/SealRoomView.vue`：错题作答（choice/fill/order）后自动拉取相似错题，在反馈区展示「相似封印物 · 同类强化」，点击可切换并展开对应错题。
- 新增 `server/test/similar.test.js`（7 个用例：分词、降级余弦、模型映射、失败降级、边界情况）全部通过。

### 2026-12-28 · Step 5：P1 古灵阁猜你喜欢（矩阵分解）✅
- 新增 `server/src/services/itemRecommend.js`：读取在售魔药/材料、玩家背包（排除已拥有）、已支付订单购买矩阵 → 调 Python `/recommend/mf`；失败时用 `rankFallback` 按职业 / 下一晋升序列 / 价格降级。
- `server/src/routes/gulingge.js` 新增 `GET /api/gulingge/recommend/items?limit=`（需登录）。
- `src/api/index.js` 的 `gulingge` 新增 `recommendItems(limit)`。
- `src/views/GulinggeView.vue` 柜台页新增「猜你喜欢 · 智能推荐」区块，支持直接购买 / 加入购物车；购买后刷新推荐。
- 新增 `server/test/item-recommend.test.js`（5 个用例：降级排序、MF 组装与映射、失败降级、空商店）全部通过。

### 2026-12-28 · Step 6：P2 智能组卷 / 聚类分析 / 部署 ✅
- **遗传算法智能组卷**：
  - 新增 `server/src/services/paper.js`（参数校验 + 调用 Python `/paper/compose` + 过滤越界下标）。
  - `server/src/routes/admin.js` 新增 `POST /api/admin/paper/compose`（管理员鉴权）。
  - `src/api/index.js`（`admin.composePaper`）、`src/data/admin.js`（`composePaper`）新增封装。
  - `src/views/admin/AdminAnalysis.vue` 新增「AI 智能组卷 · 遗传算法」卡片：目标总分/难度输入、生成并展示入选题目（行数据补充 `score` 与 `paperDifficulty`）。
- **KMeans + PCA 玩家分群**：
  - 新增 `server/src/services/analysisAi.js`（读取玩家积分/首答分/序列/掌握度事件数 → 标准化 → Python `/cluster/kmeans` + `/analysis/pca`，PCA 失败不影响聚类）。
  - `server/src/routes/admin.js` 新增 `GET /api/admin/analysis/ai-clusters?k=`（管理员鉴权）。
  - `src/views/admin/AdminAnalysis.vue` 新增「AI 玩家分群 · KMeans + PCA」卡片：分群人数、平均积分、成员列表、PCA 方差解释率。
- **爬塔自适应接口补充**：`server/src/routes/adaptive.js` 的 `/next` 同时返回 `probability`，前端可显示「答对率约 X%」。
- **部署脚本**：`fool-road/deploy.sh` 打包时同步 `ml/`（排除 `__pycache__` / `.venv`）；服务器端在 `python3` 可用时安装依赖并用 pm2 托管/重启 `foolroad-ml`（uvicorn 127.0.0.1:8001），`foolroad-api` 地址与进程名保持不变。
- 新增 `server/test/paper.test.js`（4 个用例）与 `server/test/analysis-ai.test.js`（3 个用例）全部通过。

### 2026-12-28 · Step 13：组队刷题搜索/加入与闯关修复 ✅
- **缺少队伍搜索**：原先玩家只能手输「队伍 ID」加入，无队伍列表可看。新增 `GET /api/team/list?q=&limit=`（`services/team.js` 的 `listTeams`，只列 active 队伍、支持名称 ILIKE 模糊搜索、带队长名/人数/是否已满），`TeamView.vue` 未入队时新增「搜索队伍」区块，可搜索并一键加入（满员禁用）。
- **组队刷题提交必失败**：`startSession` 返回 `{ sessionId, target }`，前端却只存了 `{ target, correct, status }` 没存 `id`，答题调用 `api.team.answer(teamId, undefined, ...)` 导致提交失败。已改为 `session.value = { id: r.data.sessionId, ... }`，并新增「刷新进度」按钮让队友同步他人开启/推进的闯关。
- **解散按钮不显示**：原判断 `game.account && team.leaderId === game.id` 引用了不存在的 `game.id`，导致队长永远看不到「解散」。改为用 `getCurrentUser().id` 作为 `myId`；非队长显示「退出」、队长显示「解散」。
- **队长退出导致孤儿队伍**：`leaveTeam` 增加规则——队长且还有其他成员时抛 `LEADER_CANNOT_LEAVE`（需先解散）；仅剩队长一人时退出等同解散。
- 测试：`server/test/friend-team.test.js` 新增 7 个用例（搜索列表/模糊搜索/空结果/退出成员/队长限制/单人解散/非成员），后端 637 用例、前端 136 用例全过，`npm run build` 通过。

### 2026-12-28 · Step 12：公会名录对公会成员可见 ✅
- 现象：玩家建立或加入公会后，公会页只显示自己的公会，看不到其他公会（后端 `GET /api/guild/rank` 实际返回全部公会，属前端展示问题）。
- 修复：`src/views/GuildView.vue` 在「有公会」分支新增「公会名录 · 其他公会」区块，展示除本公会外的全服公会（排名序号、等级、总贡献、人数、会长、宣言），`loadGuild` 后同步刷新 `loadRank()`。
- 验证：线上接口复测确认 `rank` 返回全部公会；前端构建通过、136 用例全过。

### 2026-12-28 · Step 11：抽卡十连修复与页面滚动修复 ✅
- **抽卡十连失败（线上 500）**：`server/src/services/gacha.js` 抽到重复牌返还金币时把 `itemId`（如 `tarot:9`）传给 `creditLocked` 作为 `ref_id`，而 `coin_ledger.ref_id` 是 BIGINT 列，触发 `invalid input syntax for type bigint` 导致整笔事务回滚（十连几乎必出重复牌 → 必挂；单抽抽到重复牌同样会挂）。改为传塔罗编号 `card.num`（数字）。
- **抽卡界面无法下滑**：全局 `html, body, #app` 为 `height:100%; overflow:hidden`，`GachaView` 根容器却只有 `min-height: 100vh` 没有独立滚动容器。改为 `height:100%; overflow-y:auto`，并给左侧抽卡面板加 `max-height` + 内部滚动，确保「十连」按钮在小屏也能点到（移动端取消 sticky）。
- **AI 实验室无法下滑**：`MlLabView`（`.ml`）与 `ClassicMlView`（`.cm`）同因修复为 `height:100%; overflow-y:auto`。
- 顺手排查同类问题，同时修复 `FriendView` / `GuildView` / `EquipmentView` / `TeamView` 的根容器滚动。
- 测试：`server/test/gacha.test.js` 新增断言（返币流水 `ref_id` 必须为数字）与「十连含重复牌不炸事务、退款完整」用例；后端 630 用例、前端 136 用例全过，`npm run build` 通过。

### 2026-12-28 · Step 10：封印室订正门槛与相似题作答 ✅
- **订正完成门槛 2 次**：`src/store/game.js` 的 `MASTERY_THRESHOLD`、`server/src/services/wrongBook.js` 的 `MASTERED_AT` 统一由 3 改为 2；`migrate.js` 增加迁移语句，把历史 `mastery >= 2` 但未标记的卡片补为已订正。
- **订正后仍可见错题记录**：封印室文案改为「待订正 / 已订正（曾错记录）」，卡片保留「曾错 N 次」与题目、解析，可随时展开回顾；订正完成时弹出提示并移入「已订正」页签。
- **修复远端卡片状态不刷新**：新增 `handleReview`（`SealRoomView.vue`）：本地乐观更新 + 调 `/api/wrong-book/review` 后用服务端权威卡片覆盖展示对象，连续答对 2 次后页面立即显示「✓ 订正完成」。
- **相似题推荐可直接作答**：
  - `server/src/services/similar.js`：错题本内相似题优先（返回完整 options/answer/explain），不足时从 408 题库按题面 TF-IDF 相似度 + 同科目前置补足；返回统一的可作答结构（`source: 'wrong' | 'bank'`）。
  - `SealRoomView.vue`：相似题列表改为可展开卡片，点击即内联作答（选四选一 → 判对错 → 展示正确答案与解析 → 可再答一次）；排序/填空题回退「打开原错题」；本地兜底同时覆盖错题本与 408 题库。
- 测试：`server/test/similar.test.js` 新增题库补足/可作答断言（9 用例）、`server/test/wrong-book.test.js` 调整为 2 次门槛（17 用例）、`test/game.logic.test.js` 新增封印室订正门槛 2 用例；前端 136 用例、后端 629 用例全过，`npm run build` 通过。

### 2026-12-28 · Step 9：408 选择题题库与推荐池扩充 ✅
- 新增 `fool-road/src/data/questionBank.js`：**280 道 408 四选一选择题**（数据结构、算法设计、操作系统、计算机组成原理各 70 题；难度 -1/0/1 分布 115/119/46；选项已打乱、答案分布均衡；每题带解析与 subjectKey）。
- 新增 `fool-road/src/data/towerQuiz.js`：`pickTowerQuestion` 按 IRT 推荐难度优先抽取「未出过」的题，题库耗尽后才重置轮换（重置时排除当前题避免立刻重复）。
- 爬塔接入：
  - `BattleView.vue` 移除原本硬编码的 8 道示例题，改用 408 题库；题目显示学科标签；作答按题目 `subjectKey` 上报 IRT 能力。
  - `store/game.js` 新增存档字段 `towerAskedIds: []`（含 `load()` 老存档兜底），跨楼层、跨刷新/会话去重，不再每层重置；`resetGame` 自动清空。
- 推荐池扩充：
  - `src/data/ml/questionCorpus.js` 追加 408 题库，AI 实验室「相似题推荐」语料由约 80 条提升到 360+ 条。
  - `server/src/services/questionBank.js`（服务端题库加载器）+ `recommend.recommendPracticeQuestions`：`/api/recommend/questions` 以 `question_stats` 优先、不足部分用 408 题库按学科补足（默认一次返回 10 题），返回带完整题面/选项/解析；`deploy.sh` 同步复制 `questionBank.js` 到 `server/data/`。
- 测试：新增 `test/questionBank.test.js`（题库完整性、字段合法性、答案分布、爬塔不重复抽题/难度优先/耗尽轮换）与 `server/test/recommend-bank.test.js`（题库推荐补足、统计题优先、四科题量）；前端 134 用例、后端 626 用例全部通过；`npm run build` 通过并成功拆分出 `questionBank` 独立 chunk。

### 2026-12-28 · Step 8：可发现性修复（AI 不再藏起来）✅
背景：AI 功能上线后藏在子页面且受多重条件限制（仪式室只在待晋升时出现、封印室需先作答且服务端错题≥2、爬塔要进战斗才看到），
真实玩家在主界面几乎感受不到。本次把入口与展示前置：
- **源堡主界面常驻「AI 洞察 · 愚者智识」面板**（`SourceburgView.vue`）：登录即显示八门学科 DKT 掌握度条、IRT 能力估计（前 3 名）、薄弱补强建议，以及「进入 AI 实验室」入口（`/ml-lab`）。
- **爬塔列表页**（`TowerView.vue`）：顶部状态栏直接显示「AI 智推难度 简单/适中/较难（答对率约 X%）」，不用进战斗才能看到。
- **仪式室**（`RitualRoomView.vue`）：把「愚者洞察 · 八门学科」从「待晋升」分支移到页面顶部常驻，登录且模型可用即显示。
- **封印室**（`SealRoomView.vue`）：展开错题卡片即拉取并展示「相似封印物 · AI 同类强化」，不再要求先作答；服务端接口为空或不可用时用本地错题本做汉字二元组相似度兜底。
- 前次 Step 7 的验证是作者用构造存档 + 直接访问隐藏子页面完成的，不代表真实玩家路径可发现；本步已按真实玩家视角重新补齐。

### 2026-12-28 · Step 7：全量验证 ✅
- 前端：`npm test` 127 用例全过；`npm run build` 通过。
- 后端：`npm test` 622 用例全过（新增 27 个用例覆盖 IRT/异常检测/相似推荐/古灵阁推荐/组卷/聚类）。
- 模型服务：`cd fool-road/ml && python3 -m unittest discover -s tests -v` 15 用例全过。
- 额外人工核对：84 个 quiz 变体全部带分值（智能组卷池可用）；8 职业 × 序列 8→2 晋升材料选项完整性通过（沿用前次修复）。
- 剩余未接入项见第 7 节（朴素贝叶斯/决策树/KNN/逻辑回归/线性回归/协同过滤等保留为库与自测，可后续按需接入）。
