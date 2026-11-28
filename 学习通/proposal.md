# proposal.md · 方案文档

> 项目：**《愚者之路》** ｜ 核心功能：剧情推进引擎（Dialogue Engine）
> RePPIT 第二步：Proposal（方案）
> 作者：钱璟宸 ｜ 版本 v1.0

---

## 一、方案目标

在调研结论基础上，给出一套**可落地、可测试**的剧情推进引擎方案：用「JSON 剧情数据 + 三态状态机」实现逐段推进、文字一次性显示、出题点暂停、双模式切换、积分/失控值结算。

---

## 二、总体架构

采用**三层分离**，确保逻辑可单测：

```
┌──────────────────────────────────────┐
│  UI 层（本期 Demo：index.html）        │  只负责「显示」和「收集点击」
├──────────────────────────────────────┤
│  引擎层（src/engine.js）              │  状态机 + 推进逻辑（纯逻辑，无 DOM）
├──────────────────────────────────────┤
│  数据层（src/chapter1.js）            │  剧情/出题点 JSON 数据
└──────────────────────────────────────┘
```

- **引擎层不引用任何 DOM**，输入是数据 + 事件（`next` / `answer`），输出是「当前该显示什么」。这样测试直接用 Node 跑引擎即可。
- **UI 层**订阅引擎状态变化，负责渲染——「一次性显示」在这里体现为：直接把 `text` 塞进元素，不做逐字定时器。

---

## 三、核心数据结构

### 3.1 剧情数据（chapter）

```js
const chapter = {
  id: "chapter1",
  title: "第一章·初醒",
  sections: [
    {
      id: "s1",
      title: "雨夜醒来",
      scene: "C1", // 场景图 id
      lines: [
        { speaker: "旁白", text: "冰冷的雨水砸在你脸上。" },
        { speaker: "旁白", text: "你睁开眼，发现自己躺在一条陌生的石板路上。" }
      ],
      challenge: null // 本节无出题点
    },
    {
      id: "s2",
      title: "蒸汽与迷雾",
      scene: "C2",
      lines: [
        { speaker: "旁白", text: "街边停着一台熄火的蒸汽机。" }
      ],
      challenge: {
        id: "1-1",
        learn: { type: "four-choice", stem: "…", options: ["A","B","C","D"], answer: 2, score: 10 },
        fun:   { type: "puzzle", goal: "让蒸汽机重新运转", score: 10 }
      }
    }
  ]
};
```

### 3.2 引擎状态（state）

```js
{
  sectionIndex: 0,      // 当前节下标
  lineIndex: 0,         // 当前节内行下标
  status: "playing",    // playing | challenge | ended
  pendingChallenge: null, // 当前待答出题点
  mode: "learn",        // learn | fun
  score: 0,
  lostControl: 0,
  history: []           // 已展示过的文本（便于回溯/存档）
}
```

### 3.3 三态状态机

```
          next()（有下一行/下一节）
  ┌───────────────────────────────┐
  ▼                               │
playing ──next()──► challenge ──answer()──► playing
  │                    │
  │ 走完全部且无出题     │ 答错（硬核）
  ▼                    ▼
ended              （加失控值，仍回 playing）
```

- **playing**：正常推进，`getCurrentLine()` 返回当前行完整文本。
- **challenge**：停在出题点，`getCurrentChallenge()` 返回题目；此状态下 `next()` 无效（防止跳过）。
- **ended**：全部剧情走完。

---

## 四、核心接口（API 设计）

| 方法 | 作用 | 返回 |
|---|---|---|
| `start()` | 初始化到第一节第一行 | `this` |
| `getCurrentLine()` | 取当前行 | `{ speaker, text, scene }`，**text 为完整整句** |
| `getCurrentChallenge()` | 取当前待答题目 | challenge 对象 或 `null` |
| `next()` | 推进一行/一节 | 新的 state 摘要 |
| `answer(choiceIndex)` | 作答 | `{ correct, gained, lostControl }` |
| `setMode(m)` | 切换 learn/fun | `this` |
| `isEnded()` | 是否结束 | boolean |

**关键约定（对应 R2）**：`getCurrentLine().text` 一律返回**完整字符串**，引擎内部不存在任何逐字定时器或字符切片逻辑。

---

## 五、关键逻辑说明

### 5.1 推进（next）—— R1 / R3

```
next():
  若 status == "challenge" → 直接返回（不许跳过出题点）        # R3
  若当前节还有下一行 → lineIndex++            → status 保持 playing
  否则 → 进入下一节 或 本节结束：
        · 本节有 challenge 且未答过 → status = "challenge"（先展示题目，再继续）
        · 无 challenge → 进下一节 / 全剧终 → status = "ended"
```

### 5.2 文字一次性显示 —— R2

- 引擎**只提供整段 text**，不提供 `substring`；
- UI 层 `el.textContent = line.text`，**不使用** `setInterval` / 逐字追加；
- 测试断言：`getCurrentLine().text.length === 原文长度`。

### 5.3 作答结算 —— R4

- 学习模式：`choiceIndex === answer` → 对；加 `score`；错 → `lostControl += 10`；
- 娱乐模式：由解谜结果给出 `correct` 布尔，走同一结算；
- **答对**：清空 `pendingChallenge`、标记该出题点已答，`status` 回 `playing`；
- **答错**：`lostControl += 10`，`status` 保持 `challenge`（可重试，不跳过）。

### 5.4 双模式切换 —— R5

- `setMode('learn' | 'fun')`；
- `getCurrentChallenge()` 按 `mode` 返回 `challenge.learn` 或 `challenge.fun`。

---

## 六、本期范围与不做的事（明确边界）

| 做 | 不做（后续） |
|---|---|
| 第一章前两节的最小数据 | 八章全量剧情 |
| 三态状态机 + 全部核心 API | 多结局分支（第八章） |
| 一个浏览器 Demo（证明「一次性显示」） | 存档/读档 |
| Node 单元测试 | 联网、数据库 |

---

## 七、方案自检（是否满足调研的需求）

| 需求 | 方案是否覆盖 | 落点 |
|---|---|---|
| R1 分段推进 | ✅ | `next()` + sections/lines |
| R2 文字一次性显示 | ✅ | `getCurrentLine()` 返回整段，无定时器 |
| R3 出题点暂停 | ✅ | `challenge` 态 + `next()` 拦截 |
| R4 答题结算 | ✅ | `answer()` |
| R5 双模式 | ✅ | `mode` + `getCurrentChallenge()` |
| R6 结束态 | ✅ | `ended` |

---

> 方案结论：**以「数据 + 三态状态机」实现引擎，UI 与逻辑分离；`getCurrentLine().text` 永远是整段，从架构上根除打字机。方案覆盖 R1–R6 全部需求。**
