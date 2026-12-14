---
name: fool-road-chapter
description: 编写或修改《愚者之路》章节内容（剧情行、题目、晋升 quiz）时使用。当任务涉及新增/修改 fool-road/src/data/chapter1~8.js 的 chapterNScenes（剧情）或 chapterNQuizzes（题目）、仪式室晋升题、掉落材料、或需要校验「掉落==晋升材料」一致性时触发。强制要求 learn/fun 双分支、正确的分值口径与题型结构，禁止手写第二份晋升材料数据。
---

# 章节内容编写规范

编写《愚者之路》八章剧情与题目时的硬性规则。目标：不破坏数据完整性、不违反领域不变量、与权威文档对齐。

## 权威文档（先读，优先级从高到低）

1. `../题目要求说明.md`（根目录）——每章出题点、题型、分值的权威表。
2. `../章节细分/`——各章剧情正文。
3. `../藏书室/八职业晋升路径与材料全表.md`——晋升材料唯一来源。
4. `../软件需求规格说明书 .md`——功能需求。

## 剧情行（chapterNScenes）

- 行类型：`narration`（旁白）/ `speech`（对话，带 `speaker`）/ `emphasis`（强调）/ `quiz`（出题，`quiz: 'q1'`）。
- 场景 `img` 为 null 时用「渐变 + 场景名」占位，不留空白、不写死外链。
- 图片用 `import` 引入，路径 `../assets/chapterN/`。
- **所有文字由代码渲染**，AI 生成图里禁止出现文字。

## 题目（chapterNQuizzes）

每题结构含 `learn` 与 `fun` **两份**（模式只影响题目内容，不影响剧情）。题型四选一：

| 题型 | type | 说明 |
|---|---|---|
| 四选一 | `choice` | `options` + `answer` |
| 数值填空 | `fill` | 数值答案 |
| 排序 | `order` | 步骤排序 |
| 多步推导 | `multi` | 分步解锁 |

### 分值口径（严格）

| 档 | score |
|---|---|
| 简单 | 10 |
| 中档 | 20 |
| 难题 | 50 |
| 历史回响题（第 2/3/7 章） | 300 |
| 第八章 Boss 题 | 200 |

> **流程加分不要写进题目数据**：首次通关 +100、晋升 +500 已在 `store/game.js` 里，题目里重复加会破坏积分口径。

## 晋升 quiz（仪式室复用）

- 每章晋升 quiz（`RITUALS` 的 `quizKey`）在章节题目里：`learn`=晋升综合题、`fun`=仪式步骤。
- 第一~七章晋升考核在仪式室进行，第八章在剧情内晋升。

## 掉落与晋升材料一致性（最易踩坑）

- 掉落 = 该职业该序列晋升材料，**一个不多一个不少**，直接引用 `data/ascension.js`（`getAscensionSet` / `buildLoot`），数据来自 `data/compendium.js`（由藏书室全表生成，勿手改）。
- **禁止手写第二份材料清单**。要新增/改材料，改 `藏书室/八职业晋升路径与材料全表.md` → 重新生成 `compendium.js` → `server/data/compendium.js` 同步。
- 材料文本里「（游戏补全…）」标注由 `splitMaterials` 清理，前后端逻辑必须一致。

## 自检

写完一道题/一个场景后：

1. `learn` 和 `fun` 两份都写了吗？
2. 分值符合口径吗？有没有重复加流程分？
3. 题型结构匹配 `views/QuizPanel.vue` 的渲染与判分吗？
4. 材料名称与 `compendium.js` 完全一致吗？
5. `npm test`（含 `ascension.test.js`「掉落==材料」断言）通过了吗？

改完后运行：`cd fool-road && npm test`。
