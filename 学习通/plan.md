# plan.md · 计划文档

> 项目：**《愚者之路》** ｜ 核心功能：剧情推进引擎（Dialogue Engine）
> RePPIT 第三步：Plan（计划）
> 作者：钱璟宸 ｜ 版本 v1.0

---

## 一、计划目标

把 proposal 的方案拆成**可顺序执行、每步有验收**的任务，最终交付：可运行的引擎 + Demo + 通过的测试。

---

## 二、里程碑（Milestones）

| 里程碑 | 内容 | 验收标准 | 预计 |
|---|---|---|---|
| M1 | 数据层：第一章前两节剧情数据 | 能 `require` 到合法数据结构 | 0.5 单元 |
| M2 | 引擎骨架：状态机 + 推进 | `start/next` 能逐段推进 | 1 单元 |
| M3 | 文字一次性显示 | `getCurrentLine().text` 为整段 | 0.5 单元 |
| M4 | 出题点暂停 + 双模式 | 到出题点进入 `challenge`，双模式返回不同题 | 1 单元 |
| M5 | 答题结算 | 答对加分、答错加失控值 | 0.5 单元 |
| M6 | UI Demo | 浏览器打开能看剧情、出题、结算 | 1 单元 |
| M7 | 测试用例 + 全绿 | 全部断言通过 | 1 单元 |

---

## 三、任务拆解（WBS）

### 任务 T1 — 数据层
- T1.1 建 `src/chapter1.js`，写第一节（雨夜醒来，2 行，无出题）
- T1.2 写第二节（蒸汽与迷雾，1 行 + 出题点 1-1）
- **产出**：`src/chapter1.js`

### 任务 T2 — 引擎骨架
- T2.1 `class DialogueEngine`：构造函数接收 chapter
- T2.2 `start()`：定位到 (0,0)
- T2.3 `next()`：行→行、行→节、节→节 的推进
- **产出**：`src/engine.js`

### 任务 T3 — 文字一次性显示（R2）
- T3.1 `getCurrentLine()` 返回 `{speaker, text, scene}`，text 为完整原文
- T3.2 自检：引擎代码中**不得出现**逐字定时器/切片
- **产出**：同 engine.js

### 任务 T4 — 出题点暂停 + 双模式（R3/R5）
- T4.1 到达带 challenge 的节末尾 → `status = 'challenge'`、`pendingChallenge` 赋值
- T4.2 `next()` 在 challenge 态直接返回、不推进
- T4.3 `setMode()` + `getCurrentChallenge()` 按 mode 返回 learn/fun
- **产出**：同 engine.js

### 任务 T5 — 答题结算（R4）
- T5.1 `answer(idx)` 判定对错
- T5.2 对：`score += 分值`；错：`lostControl += 10`
- T5.3 清空 challenge，回 playing；若是最后一节则 ended
- **产出**：同 engine.js

### 任务 T6 — UI Demo
- T6.1 `index.html`：全屏场景占位 + 底部对话框 + 出题弹层
- T6.2 文本用 `textContent = line.text`（一次性）
- **产出**：`index.html`

### 任务 T7 — 测试
- T7.1 `test/engine.test.js`：R1–R6 各至少 1 条断言
- T7.2 `node test/engine.test.js` 全绿
- **产出**：`test/engine.test.js` + 运行结果

---

## 四、执行顺序

```
T1 → T2 → T3 → T4 → T5 → T7 → T6
```

> 先写数据与引擎逻辑，**先测通逻辑（T7）再补界面（T6）**——保证核心逻辑无论 UI 如何都正确。

---

## 五、风险与应对

| 风险 | 应对 |
|---|---|
| 状态机边界（最后一行/最后一节）易错 | 测试专门覆盖「最后一节答完 → ended」 |
| 出题点被 `next()` 跳过 | 测试覆盖「challenge 态 next() 无效」 |
| 把 Demo 写成带打字机 | 代码评审 + 测试 R2 |

---

## 六、完成定义（DoD）

- [ ] M1–M7 全部达成
- [ ] `node test/engine.test.js` 输出全部通过
- [ ] Demo 可在浏览器演示「一次性显示 + 出题暂停」
- [ ] 四个文档（research/proposal/plan/test）齐全

---

> 计划结论：**7 个里程碑、7 个任务包，按「数据→引擎→测试→界面」顺序推进，每条需求都对应到具体任务与验收断言。**
