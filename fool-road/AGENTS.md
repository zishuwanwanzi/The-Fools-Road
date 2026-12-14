# AGENTS.md · 前端工程规约（fool-road/）

本文件面向在本目录工作的 AI 编码助手，只讲**前端**的约定。整体项目规约见根目录 `AGENTS.md`，冲突时以根目录为准；但本文件描述的**现状**（已实现能力）优先于根目录可能滞后的描述。

## 1. 技术栈

Vue 3（`<script setup>`）+ Vite 5 + vue-router 4。**无 TypeScript、无 Pinia、无 UI 库、无测试框架（用 Node 内置 node:test）**。ESM，`"type": "module"`。

## 2. 目录约定

```
src/
├─ main.js  App.vue
├─ router/index.js          hash 路由，全部懒加载
├─ store/game.js            全局状态（reactive 单例，非 Pinia）
├─ api/index.js             fetch 封装 + 全部接口定义
├─ composables/useChapterPlayer.js
├─ components/              AbilityRadar / RadarChart
├─ data/                    静态内容层（chapter1~8、chapters、tarot、professions、identities、ritual、ascension、library、map、newspaper、compendium、achievements、radar、leaderboard、admin、historyMirror）
├─ styles/                  main.css（CSS 变量）、library.css、admin.css
└─ views/                   39 个 .vue + views/admin/
test/                       node:test 测试（见第 7 节）
```

## 3. 状态管理（唯一事实来源）

- `store/game.js` 导出 `useGame()` 返回 `reactive` 对象，全站共享。
- `defaultState` 是存档结构唯一来源：**新增字段必须同步加进 `defaultState`**，否则老存档读不到。
- 持久化：`watch(deep)` 自动写 `localStorage`（键 `fool_road_save_v1`），写入时剔除 `toasts`。
- 读档 `load()` 用 `{ ...defaultState, ...parsed }` 合并，老字段兼容用兜底逻辑（如 `firstScore` 兜底、`syncLoot()` 补发）。
- `progress` 与路由映射在 `progressRoute`，加流程节点两处一起改。

其他 localStorage 键：`fool_road_user_token_v1`、`fool_road_admin_token_v1`、`fool_road_user_v1`、`fool_road_remember_v1`、`fool_road_admin_override_v1`、`fool_road_peak_rank`、`fool_road_sound`。

## 4. 领域不变量（改之前必读根目录 AGENTS.md 第 6 节）

- `sequence` 只能由晋升流程改；`score`/`firstScore` 只增不减；`firstScore` 只累计**首次作答答对**。
- 章节推进顺序：剧情读完 → `markChapterStoryCleared` → 仪式室校验（材料+掌握度≥0.8）→ `completeAscension`。
- 模式只影响题目（`quiz.learn`/`quiz.fun`），不影响剧情。
- 分值：题目 `score` 简单 10/中 20/难 50/回响 300/第八章 Boss 200；流程加分（通关+100、晋升+500）写在 store，**不在题目数据重复加**。

## 5. 样式与文案

- 颜色/字体一律用 `src/styles/main.css` 的 CSS 变量：`--bg #14141a`、`--paper #e9e0cb`、`--gold #c9a45c`、`--spirit #5a7a9a`、`--danger #8a3a3a`。
- 视觉基调：灰雾 + 暗金 + 古籍纸感，不用亮色/圆润卡通。
- 组件用 `<style scoped>`；跨页面复用样式才进 `main.css`。
- 注释和 UI 文案一律中文，贴合世界观（封印物/灵性/失控）。

## 6. 题材硬约束

- **所有文字必须由代码渲染**（标题、牌名、对话、数值），AI 生成图里禁止出现文字。
- 缺图用「渐变 + 场景名」占位（`chapter1.js` 有现成写法），不留空白、不写死外链。
- 同人声明保留在开篇页。

## 7. 测试约定

- 测试在 `fool-road/test/`，用 `node --test`，零新增依赖。
- `test/setup.mjs` 提供 `localStorage` 桩 + `assets-loader.mjs`（处理无扩展名导入与图片资源），通过 `--import` 预加载。
- 测三类：纯数据模块完整性、`store/game.js` 纯逻辑、晋升材料/掉落一致性。
- 运行：`cd fool-road && npm test`、`npm run test:coverage`（覆盖率已 >90% 行覆盖）。
- 改 `game.js` 逻辑必须同步跑 `game.logic.test.js`，不要破坏既有断言。

## 8. 改动流程

1. 改存档结构：先 `defaultState`，再 `load()` 兜底，最后逻辑。
2. 改接口：`api/index.js` 加方法（不要在页面裸写 fetch）。
3. 加题型：改 `views/QuizPanel.vue` + 题目数据结构 + 管理后台编辑表单。
4. 验证：`npm run build` 通过、`npm test` 通过、手动走通主链路、刷新看进度、无痕窗口不崩。
5. 不引入新依赖、不删隐藏目录、不提交 `node_modules`/`dist`/`.DS_Store`。
