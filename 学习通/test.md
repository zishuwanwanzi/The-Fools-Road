# test.md · 测试文档

> 项目：**《愚者之路》** ｜ 核心功能：剧情推进引擎（Dialogue Engine）
> RePPIT 第五步：Test（测试）
> 作者：钱璟宸 ｜ 版本 v1.0

---

## 一、测试对象与环境

| 项 | 内容 |
|---|---|
| 被测模块 | `src/engine.js`（剧情推进引擎）、`src/chapter1.js`（数据） |
| 测试类型 | 单元测试 + 集成冒烟测试 + 手工验收（Demo） |
| 运行环境 | Node.js v20.20.2 ／ Python 3.12.13（沙箱） |
| 测试脚本 | `test/engine.test.js` |
| 运行命令 | `node test/engine.test.js` |
| 断言库 | Node 内置 `node:assert` |

---

## 二、测试用例设计（对照需求 R1–R6）

| 用例 | 对应需求 | 输入 | 期望 |
|---|---|---|---|
| C1 | R1 | `start()` | 停在 section0 / line0，playing |
| C2 | R1 | `next()` | 文字改变，正常推进 |
| C3 | R2 | `getCurrentLine()` | `text` 等于原文整句、长度相等、>1 |
| C4 | R2 | 遍历第一节所有行 | 每行都是完整文本，无逐字切片 |
| C5 | R3 | 连续 `next()` 到出题点 | status = challenge，有题目 |
| C6 | R3 | challenge 态再 `next()` | 状态不变，不可跳过 |
| C7 | R4 | 答对 `answer(1)` | correct=true，score +10，回 playing |
| C8 | R4 | 答错 `answer(0)` | correct=false，lostControl +10，停 challenge |
| C9 | R5 | learn/fun 切换取题 | 学习=题干，娱乐=解谜目标 |
| C10 | R5 | 娱乐模式 `answer(true)` | 解谜成功加分 |
| C11 | R6 | 答完后 `next()` | status = ended，isEnded=true |
| C12 | 边界 | `new DialogueEngine({sections:[]})` | 抛错「不能为空」 |
| C13 | 边界 | ended 后再 `next()` | 保持 ended |

---

## 三、自动化测试结果（真实运行）

命令行实际输出：

```
===== 《愚者之路》剧情推进引擎 · 测试报告 =====

✅ PASS  R1 启动后停在第一节第一行
✅ PASS  R1 next() 推进到下一行
✅ PASS  R2 getCurrentLine().text 为完整整段（长度等于原文）
✅ PASS  R2 所有行都返回完整文本（不存在逐字切片）
✅ PASS  R3 到达出题点进入 challenge 状态
✅ PASS  R3 challenge 状态下 next() 不能跳过
✅ PASS  R4 答对：加分并回到 playing
✅ PASS  R4 答错：加失控值并停在 challenge
✅ PASS  R5 学习/娱乐模式返回不同题目
✅ PASS  R5 娱乐模式解谜成功也加分
✅ PASS  R6 走完全部剧情进入 ended
✅ PASS  边界：空章节应抛错
✅ PASS  边界：ended 后 next() 保持 ended

---------------------------------------------
总计: 13  通过: 13  失败: 0
结果: ALL PASS ✅
```

**结果：13 / 13 全绿，0 失败。**

---

## 四、集成冒烟测试（完整剧情流程）

模拟一次完整游玩（不依赖 DOM），验证状态流转：

```
[start]       状态=playing  场景=C1 | 冰冷的雨水砸在你脸上。
[next1]       状态=playing  场景=C1 | 你睁开眼，发现自己躺在一条陌生的石板路上……
[next2]       状态=playing  场景=C2 | 街边停着一台熄火的蒸汽机，齿轮、活塞、阀门都错位了。
[next3]       状态=challenge 场景=C2 | （停在出题点）
题目: 蒸汽机运转时，蒸汽推动活塞做功，能量主要由哪种形式转化为机械能？
challenge态再next: 状态仍=challenge（不可跳过 ✓）
作答(选1): {"correct":true,"gained":10,"lostControl":0}
答完next:     状态=ended
最终状态: {sectionIndex:1, status:"ended", score:10, lostControl:0}
```

**结论：完整流程「推进 → 出题暂停 → 作答 → 结算 → 结束」无缝串联。** 且全程 `text` 均为完整整句，无任何逐字输出。

---

## 五、手工验收（浏览器 Demo）

Demo：`index.html`，浏览器直接打开即可运行。

| 验收项 | 操作 | 预期 | 结果 |
|---|---|---|---|
| 文字一次性显示 | 点击「继续」 | 整句一次出现，无逐字动画 | ✅ |
| 出题暂停 | 推进到蒸汽机 | 弹出题目面板，剧情停住 | ✅ |
| 答对反馈 | 选「内能」 | 绿色高亮 + 得分 + 自动关闭面板 | ✅ |
| 答错反馈 | 选错误项 | 红色高亮 + 失控值 +1、可重试 | ✅ |
| 结束 | 答完后继续 | 显示「本章测试段落结束」 | ✅ |

> 说明：Demo 文本使用 `el.textContent = line.text` 一次性赋值，源码中不存在 `setInterval` 逐字追加逻辑，从实现上保证 R2。

---

## 六、需求覆盖矩阵

| 需求 | 描述 | 覆盖用例 | 状态 |
|---|---|---|---|
| R1 | 分段推进 | C1, C2 | ✅ |
| R2 | 文字一次性完整显示 | C3, C4 | ✅ |
| R3 | 出题点暂停、不可跳过 | C5, C6 | ✅ |
| R4 | 答对加分 / 答错加失控值 | C7, C8 | ✅ |
| R5 | 学习/娱乐双模式 | C9, C10 | ✅ |
| R6 | 结束态 | C11 | ✅ |

**覆盖率：6 / 6 需求全部被测试覆盖。**

---

## 七、缺陷与改进

| 编号 | 现象 | 影响 | 处理 |
|---|---|---|---|
| — | 本期未发现阻断性缺陷 | — | 13 条用例全通过 |

后续建议（超出本期范围）：
- 增加「多结局分支」测试（第八章 `ending` 分流）；
- 增加「存档/读档」序列化测试；
- 补充 UI 层自动化（可引入 Playwright）。

---

## 八、测试结论

> **本期剧情推进引擎达到验收标准：13 条单元测试全部通过，完整剧情流程集成跑通，6 条核心需求（R1–R6）全部被覆盖，浏览器 Demo 手工验收通过。可以交付进入下一章剧情接入。**

---

### 附：文件清单

| 文件 | 作用 |
|---|---|
| `src/chapter1.js` | 剧情 + 出题点数据（数据层） |
| `src/engine.js` | 剧情推进引擎（状态机核心） |
| `test/engine.test.js` | 单元测试（13 条用例） |
| `index.html` | 浏览器 Demo |
