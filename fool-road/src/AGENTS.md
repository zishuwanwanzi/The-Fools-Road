# AGENTS.md · 前端 src/ 各模块规约

本文件面向修改 `fool-road/src/` 内模块的 AI 编码助手，逐模块说明「改这里要注意什么」。整体规约见 `fool-road/AGENTS.md` 与根目录 `AGENTS.md`。

## 1. `store/game.js` —— 全局状态（改之前必读）

- `defaultState` 是存档结构唯一来源，**新增字段必须先加进 `defaultState`**，再在 `load()` 写老档兜底。
- 全站通过 `useGame()` 取 `state`（reactive 代理），不要另起状态。
- `progressRoute` 与 `progress` 字段绑定，加流程节点两处一起改。
- 领域不变量：`sequence` 只由晋升流程改；`firstScore` 只累计首次答对；`score` 只增不减。
- 已导出大量纯逻辑函数（`comboMultiplier`/`wrongPenalty`/`answerCorrect`/`checkAscensionAgainst`/`chapterMastery`/`canAscend`/`completeAscension`/`useAbility`…），改动须同步 `fool-road/test/game.logic.test.js`。

## 2. `data/` —— 静态内容层

- 章节 `chapter1~8.js` 导出 `chapterNScenes`（剧情行：narration/speech/emphasis/quiz）与 `chapterNQuizzes`（`learn`/`fun` 双份）。
- 每章题目**两个分支都要给**（`quiz.learn` / `quiz.fun`），模式只影响题目内容。
- `ascension.js` 的晋升材料直接引用 `compendium.js`（途径全典），**不手写第二份**，保证掉落 == 晋升校验所需名称。
- `compendium.js` 由「藏书室/八职业晋升路径与材料全表.md」生成，**勿手改**。
- 图片一律 `import` 引入（不用 `public/`），按章节放 `src/assets/chapterN/`。
- 题目分值：简单 10 / 中 20 / 难 50 / 回响 300 / 第八章 Boss 200；流程加分（通关+100、晋升+500）在 store，不在此重复。

## 3. `api/index.js` —— 接口客户端

- 全部接口集中在 `api` 对象，**新接口必须在此加方法**，页面禁止裸写 `fetch`。
- 错误处理依赖后端 `{ error: '中文提示' }`，`request()` 已统一解析。
- 古灵阁接口在 `api.gulingge.*`，社区在 `api.public.*`，管理在 `api.admin.*`。

## 4. `views/` —— 页面

- 命名 `XxxView.vue`（39 个），管理后台在 `views/admin/`。
- 页面内交互逻辑尽量薄，重逻辑下沉到 `store/` 或 `composables/`。
- `QuizPanel.vue` 是题型渲染与判分的唯一入口，加题型要改它 + 题目数据结构 + 管理后台编辑表单。

## 5. `components/` / `composables/` / `styles/`

- `components/` 只放可复用组件（当前 AbilityRadar/RadarChart）。
- `composables/useChapterPlayer.js` 负责剧情播放（场景/行/自动播放/续玩）。
- 样式优先 `<style scoped>`；跨页复用的颜色/字体变量在 `styles/main.css`。

## 6. 测试

- 测试在 `fool-road/test/`，用 Node 内置 `node:test`，`npm test` 运行。
- 数据完整性测试：`compendium`/`ascension`/`chapters`/`professions`/`achievements`/`tarot`/`ritual`。
- 逻辑测试：`game.logic.test.js`（驱动 store 纯逻辑）。
- 改动数据层后跑 `npm test`，确认「掉落==晋升材料」「序列 9→0 连续」「22 张塔罗」等不变量未被破坏。
