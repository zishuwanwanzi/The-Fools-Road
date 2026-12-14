# 测试规则

> **完整测试说明见根目录 `测试文档.md`**：47 个测试文件、498 个用例的逐项清单、不变量验证矩阵、已知缺口与排查。

## 运行测试

- 后端：`cd fool-road/server && npm test`（`npm run test:coverage` 生成覆盖率）。
- 前端：`cd fool-road && npm test`（`npm run test:coverage`）——脚本已含 `--import ./test/setup.mjs`，**不要裸跑 `node --test`**，否则 `.png` 导入报错。
- 模型服务：`cd fool-road/ml && python3 -m app.<模块>` 跑各算法自测 demo。
- 测试框架为 Node 内置 `node:test`，**不引入 vitest/jest 等新依赖**。

## 改动要求

- 改动 `store/game.js` 逻辑 → 同步 `fool-road/test/game.logic.test.js`。
- 改动 `server/src/services/` → 同步 `server/test/` 对应测试（用 `mock-client.js` 白盒驱动）。
- 改动 `data/` 数据 → 同步数据完整性测试（掉落==晋升材料、序列 9→0、22 张塔罗等）。
- 合并前必须：`npm test` 全部通过、`npm run build` 通过、覆盖率不下降（当前后端 >81%、前端 >93% 行覆盖）。

## 断言重点（不变量）

- 复式记账：用户 +delta 必有系统 −delta 配对。
- 余额/库存不足必须阻断且不写流水。
- 固定锁顺序防死锁。
- 手续费 5% 向下取整，无分币。
- 章节奖励幂等（重复发放返回 `alreadyGranted`）。
- 首答分只在首次答对时计入。
- 失控值封顶 100、灵性封顶于上限。
