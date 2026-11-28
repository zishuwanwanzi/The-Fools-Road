// 《亵渎石板》知识图谱数据
// 节点来源：八章剧情题（learn 模式）自动派生 —— 42 个知识点
// 布局：中心为石板，九条支脉（八学科 + 非凡通识）向外延展，同学科按章节顺序串成链
// 状态：全部由现有存档推算（chapterProgress / wrongBook），不新增存档字段

import { chapters } from './chapters'
import { SUBJECTS } from './radar'
import { chapter1Quizzes } from './chapter1'
import { chapter2Quizzes } from './chapter2'
import { chapter3Quizzes } from './chapter3'
import { chapter4Quizzes } from './chapter4'
import { chapter5Quizzes } from './chapter5'
import { chapter6Quizzes } from './chapter6'
import { chapter7Quizzes } from './chapter7'
import { chapter8Quizzes } from './chapter8'

const QUIZ_SOURCES = {
  chapter1: chapter1Quizzes,
  chapter2: chapter2Quizzes,
  chapter3: chapter3Quizzes,
  chapter4: chapter4Quizzes,
  chapter5: chapter5Quizzes,
  chapter6: chapter6Quizzes,
  chapter7: chapter7Quizzes,
  chapter8: chapter8Quizzes
}

// 知识点短名 + 学科归属（学科 key 见 radar.js SUBJECTS；general = 非凡通识）
const NODE_META = {
  'chapter1:q1': { name: '指令周期', subject: 'computerOrg' },
  'chapter1:q2': { name: '复杂度阶', subject: 'dataStructure' },
  'chapter1:q3': { name: '扮演法', subject: 'general' },
  'chapter1:q4': { name: '死亡时刻推算', subject: 'advMath' },
  'chapter1:q5': { name: '独立事件概率', subject: 'probability' },
  'chapter1:q6': { name: '线索拓扑序', subject: 'algorithm' },
  'chapter1:q7': { name: '二分查找', subject: 'algorithm' },

  'chapter2:q1': { name: '队列 · 先进先出', subject: 'dataStructure' },
  'chapter2:q2': { name: '抽样与推断', subject: 'statistics' },
  'chapter2:q3': { name: '层次之树', subject: 'dataStructure' },
  'chapter2:q4': { name: '塔罗会之约', subject: 'general' },
  'chapter2:q5': { name: '递归与记忆化', subject: 'algorithm' },
  'chapter2:q6': { name: '先来先处理', subject: 'dataStructure' },

  'chapter3:q1': { name: '最短航线', subject: 'algorithm' },
  'chapter3:q2': { name: '三次独立抽取', subject: 'probability' },
  'chapter3:q3': { name: '弹药均分', subject: 'advMath' },
  'chapter3:q4': { name: '遍历取证', subject: 'algorithm' },
  'chapter3:q5': { name: '一次遍历成环', subject: 'algorithm' },

  'chapter4:q1': { name: '指令流水线', subject: 'computerOrg' },
  'chapter4:q2': { name: '编码与解码', subject: 'computerOrg' },
  'chapter4:q3': { name: '最优流程排序', subject: 'algorithm' },
  'chapter4:q4': { name: '傅里叶谐波', subject: 'advMath' },
  'chapter4:q5': { name: '并行吞吐', subject: 'computerOrg' },

  'chapter5:q1': { name: '短作业优先', subject: 'os' },
  'chapter5:q2': { name: '循环等待 · 死锁', subject: 'os' },
  'chapter5:q3': { name: '银行家算法', subject: 'os' },
  'chapter5:q4': { name: '最短平均等待', subject: 'os' },

  'chapter6:q1': { name: '期望估价', subject: 'statistics' },
  'chapter6:q2': { name: '二点分布方差', subject: 'probability' },
  'chapter6:q3': { name: '随机抽样', subject: 'statistics' },
  'chapter6:q4': { name: '遗迹路径', subject: 'algorithm' },
  'chapter6:q5': { name: '长期平均风险', subject: 'statistics' },

  'chapter7:q1': { name: '矩阵特征值', subject: 'linearAlgebra' },
  'chapter7:q2': { name: '学科的统一序', subject: 'general' },
  'chapter7:q3': { name: '拓扑还原', subject: 'algorithm' },
  'chapter7:q4': { name: '汉诺塔递归', subject: 'algorithm' },
  'chapter7:q5': { name: '不变量', subject: 'linearAlgebra' },

  'chapter8:q1': { name: '特征方向', subject: 'linearAlgebra' },
  'chapter8:q2': { name: '从机制到本质', subject: 'general' },
  'chapter8:q3': { name: '自指之环', subject: 'algorithm' },
  'chapter8:q4': { name: '看穿不可理解', subject: 'general' },
  'chapter8:q6': { name: '知识的统一', subject: 'general' }
}

// 通识支脉（不属于八学科的世界观 / 综合知识点）
export const GENERAL_ROOT = { key: 'general', name: '非凡通识', profession: '亵渎石板', en: 'Adept Lore' }

// 九条支脉（角度顺序固定）
export const ROOTS = [
  ...SUBJECTS.map((s) => ({ key: s.key, name: s.name, profession: s.profession })),
  { key: GENERAL_ROOT.key, name: GENERAL_ROOT.name, profession: GENERAL_ROOT.profession }
]

// 跨学科洞见（塞西莉亚的批注）：两端支脉各有已点亮知识点时显现
export const INSIGHTS = [
  {
    a: 'computerOrg',
    b: 'os',
    title: '顺序与调度本是同源',
    note: '取指—译码—执行是硬件的顺序，进程调度是资源的顺序；二者都在回答「下一步该是谁」。'
  },
  {
    a: 'dataStructure',
    b: 'algorithm',
    title: '结构决定代价',
    note: '复杂度不是算法的属性，而是算法与结构耦合后的属性：同一遍历，队列与堆给出的答案不同。'
  },
  {
    a: 'algorithm',
    b: 'advMath',
    title: '分解到不可再分',
    note: '递归把问题拆到基例，傅里叶把波形拆到基波——本质都是寻找一组「不可再分的基底」。'
  },
  {
    a: 'probability',
    b: 'statistics',
    title: '一体两面',
    note: '概率从参数出发推现象，统计从现象反推参数；命运之轮与白塔，说的是同一件事的两面。'
  },
  {
    a: 'linearAlgebra',
    b: 'algorithm',
    title: '变化中的不变',
    note: '特征向量是被变换后方向依旧的方向，不变量是推演后依旧为真的命题。'
  },
  {
    a: 'dataStructure',
    b: 'os',
    title: '队列即秩序',
    note: '先进先出既是流水线的规矩，也是操作系统的公平；有队列处，秩序才成立。'
  }
]

// ========== 节点派生 ==========

export const knowledgeNodes = chapters.flatMap((ch) => {
  const src = QUIZ_SOURCES[ch.id]
  if (!src) return []
  return Object.entries(src).map(([qid, q]) => {
    const learn = q.learn || q.fun || {}
    const meta = NODE_META[`${ch.id}:${qid}`] || {}
    return {
      id: `${ch.id}:${qid}`,
      chapter: ch.id,
      chapterNo: ch.no,
      chapterIndex: chapters.findIndex((c) => c.id === ch.id),
      chapterTitle: ch.title,
      region: ch.region,
      name: meta.name || learn.subject || qid,
      subject: meta.subject || 'general',
      tag: learn.subject || '',
      question: learn.question || '',
      explain: learn.explain || '',
      // 错题本按题面匹配（learn / fun 两种模式的题面都要覆盖）
      questions: [learn.question, q.fun?.question].filter(Boolean),
      isRitual: /晋升|考核/.test(learn.subject || '')
    }
  })
})

export function nodesOfRoot(key) {
  return knowledgeNodes.filter((n) => n.subject === key)
}

export function rootByKey(key) {
  return ROOTS.find((r) => r.key === key)
}

// ========== 星图坐标 ==========
// 中心石板 + 九条支脉：根节点在内环，子节点沿同角度向外均匀排布（同章多题时轻微偏摆）
export function buildGraph(width = 760, height = 760) {
  const cx = width / 2
  const cy = height / 2
  const rootR = 108
  const innerR = 156
  const outerR = 340
  const sector = (Math.PI * 2) / ROOTS.length
  const start = -Math.PI / 2

  const roots = ROOTS.map((r, i) => {
    const angle = start + sector * i
    return {
      ...r,
      index: i,
      angle,
      x: cx + Math.cos(angle) * rootR,
      y: cy + Math.sin(angle) * rootR
    }
  })

  const rootMap = Object.fromEntries(roots.map((r) => [r.key, r]))

  const nodes = []
  roots.forEach((root) => {
    const list = nodesOfRoot(root.key).sort(
      (a, b) => a.chapterIndex - b.chapterIndex || a.id.localeCompare(b.id)
    )
    const n = list.length
    const step = n > 1 ? (outerR - innerR) / (n - 1) : 0
    list.forEach((node, k) => {
      // 奇偶轻微偏摆，避免支脉过于死板
      const sway = n > 2 ? (k % 2 === 0 ? -1 : 1) * Math.min(0.055, sector * 0.16) : 0
      const angle = root.angle + sway
      const r = innerR + step * k
      nodes.push({
        ...node,
        rootKey: root.key,
        angle,
        x: cx + Math.cos(angle) * r,
        y: cy + Math.sin(angle) * r,
        r
      })
    })
  })

  // 同学科链：根 → 第一个节点，节点之间依次相连
  const links = []
  roots.forEach((root) => {
    const chain = nodes.filter((n) => n.rootKey === root.key).sort((a, b) => a.r - b.r)
    chain.forEach((node, i) => {
      if (i === 0) {
        links.push({ from: root, to: node, kind: 'root' })
      } else {
        links.push({ from: chain[i - 1], to: node, kind: 'chain' })
      }
    })
  })

  return { cx, cy, roots, rootMap, nodes, links, width, height }
}

// ========== 状态推算 ==========

export const NODE_STATE = {
  LOCKED: 'locked',
  FLAWED: 'flawed',
  MASTERED: 'mastered'
}

export const STATE_LABEL = {
  locked: '待点亮',
  flawed: '封印中',
  mastered: '已掌握'
}

// 错题本按题面匹配
function wrongEntryOf(node, game) {
  if (!game.wrongBook?.length) return null
  return game.wrongBook.find((w) => node.questions.includes(w.question)) || null
}

/**
 * 单个知识点状态
 * - 未到达该章且无错题 → locked（灰显遮蔽）
 * - 有未掌握错题 → flawed
 * - 章节已通关 / 剧情已读完 / 错题已掌握 → mastered
 */
export function nodeState(node, game) {
  const cp = game.chapterProgress?.[node.chapter] || {}
  const reached = !!cp.cleared || !!cp.storyCleared || game.progress === node.chapter
  const wrong = wrongEntryOf(node, game)
  if (wrong && !wrong.mastered) return NODE_STATE.FLAWED
  if (reached || (wrong && wrong.mastered)) return NODE_STATE.MASTERED
  return NODE_STATE.LOCKED
}

export function wrongInfoOf(node, game) {
  return wrongEntryOf(node, game)
}

// 图例统计：已掌握 / 封印中 / 待点亮
export function graphSummary(game) {
  const total = knowledgeNodes.length
  let mastered = 0
  let flawed = 0
  knowledgeNodes.forEach((n) => {
    const s = nodeState(n, game)
    if (s === NODE_STATE.MASTERED) mastered += 1
    else if (s === NODE_STATE.FLAWED) flawed += 1
  })
  return { total, mastered, flawed, locked: total - mastered - flawed }
}

// 每条支脉的点亮进度
export function rootProgress(game) {
  const map = {}
  ROOTS.forEach((r) => {
    const list = nodesOfRoot(r.key)
    const lit = list.filter((n) => nodeState(n, game) !== NODE_STATE.LOCKED).length
    map[r.key] = { lit, total: list.length }
  })
  return map
}

// 洞见是否已显现：两端支脉都有已点亮的节点
export function insightRevealed(insight, game) {
  const lit = (key) => nodesOfRoot(key).some((n) => nodeState(n, game) !== NODE_STATE.LOCKED)
  return lit(insight.a) && lit(insight.b)
}

// 章节解锁文案（灰显遮蔽时给出条件）
export function lockHintOf(node) {
  return `通关${node.chapterNo}「${node.chapterTitle}」后方才显现`
}
