// 学习路径服务：基于 8 门学科的前置依赖图，用图算法规划「从最薄弱到晋升」的最短学习路径。
// 玩家只看到"先学什么再学什么"的清单，看不到底层拓扑排序 / Dijkstra 算法。
import { query } from '../db.js'
import { httpError } from './errors.js'
import { getMastery } from './ai/mastery.js'

// 8 门学科的前置依赖邻接表（按学习顺序定义）。
// 键为 kpId，值为后继学科列表 { to, weight }；weight 表示学习代价（相对难度），供 Dijkstra 使用。
// 数学链：高数 → 线代 → 概率 → 统计；计算机链：数据结构 → 算法设计 → 操作系统 → 组成原理。
// 桥梁边：高数 → 数据结构（先修数学基础）、概率 → 算法设计（随机算法依赖概率论）。
export const KNOWLEDGE_GRAPH = {
  advMath: [
    { to: 'linearAlgebra', weight: 1 },
    { to: 'dataStructure', weight: 2 }
  ],
  linearAlgebra: [{ to: 'probability', weight: 1 }],
  probability: [
    { to: 'statistics', weight: 1 },
    { to: 'algorithm', weight: 2 }
  ],
  statistics: [],
  dataStructure: [{ to: 'algorithm', weight: 1 }],
  algorithm: [{ to: 'os', weight: 1 }],
  os: [{ to: 'computerOrg', weight: 1 }],
  computerOrg: []
}

// Kahn 拓扑排序：返回合法学习顺序（kpId 数组）。存在环则抛 KNOWLEDGE_GRAPH_CYCLE。
// graph 可注入（测试用），默认使用 KNOWLEDGE_GRAPH。
export function topoOrder(graph = KNOWLEDGE_GRAPH) {
  const indeg = {}
  const out = {}
  for (const node of Object.keys(graph)) {
    indeg[node] = 0
    out[node] = []
  }
  for (const [from, edges] of Object.entries(graph)) {
    for (const { to } of edges) {
      indeg[to] = (indeg[to] ?? 0) + 1
      out[from].push(to)
    }
  }

  const queue = Object.keys(graph).filter((n) => indeg[n] === 0)
  const result = []
  while (queue.length) {
    const cur = queue.shift()
    result.push(cur)
    for (const nxt of out[cur]) {
      indeg[nxt]--
      if (indeg[nxt] === 0) queue.push(nxt)
    }
  }
  if (result.length !== Object.keys(graph).length) {
    throw httpError('学科依赖图中存在环，无法规划学习路径', 'KNOWLEDGE_GRAPH_CYCLE', 500)
  }
  return result
}

// Dijkstra 求两点最短学习路径（按依赖边权重）。
// 返回途经 kpId 数组（含起点与终点）；不可达返回 null。
export function shortestPath(start, goal) {
  const nodes = Object.keys(KNOWLEDGE_GRAPH)
  const dist = {}
  const prev = {}
  for (const n of nodes) dist[n] = Infinity
  dist[start] = 0

  const unvisited = new Set(nodes)
  while (unvisited.size) {
    let u = null
    for (const n of unvisited) {
      if (u === null || dist[n] < dist[u]) u = n
    }
    if (u === null || dist[u] === Infinity) break
    unvisited.delete(u)
    if (u === goal) break

    for (const { to, weight } of KNOWLEDGE_GRAPH[u] || []) {
      const alt = dist[u] + (weight ?? 1)
      if (alt < dist[to]) {
        dist[to] = alt
        prev[to] = u
      }
    }
  }

  if (dist[goal] === Infinity) return null
  const path = []
  let cur = goal
  while (cur !== undefined) {
    path.unshift(cur)
    if (cur === start) break
    cur = prev[cur]
  }
  return path
}

// 学习路径规划：读玩家各学科掌握度（无记录默认 0.5），把掌握度 < 0.8 的学科
// 按「依赖拓扑序（前置先学）+ 掌握度升序（最薄弱优先）」排成路径，返回 [{ kpId, name, mastery, order }]。
// db 可注入（测试用 mock-client），默认使用全局 query。
export async function planPath(db = { query }, { userId }) {
  const masteryList = await getMastery(userId, db)
  const masteryMap = {}
  const nameMap = {}
  for (const m of masteryList) {
    masteryMap[m.kpId] = m.mastery
    nameMap[m.kpId] = m.name
  }

  // 弱项集合（掌握度 < 0.8）
  const weak = masteryList.filter((m) => m.mastery < 0.8).map((m) => m.kpId)
  const weakSet = new Set(weak)

  // 只保留弱项之间的前置边：已达标学科视为已满足，不再阻塞后续
  const indeg = {}
  const out = {}
  for (const id of weak) {
    indeg[id] = 0
    out[id] = []
  }
  for (const [from, edges] of Object.entries(KNOWLEDGE_GRAPH)) {
    if (!weakSet.has(from)) continue
    for (const { to } of edges) {
      if (weakSet.has(to)) {
        indeg[to]++
        out[from].push(to)
      }
    }
  }

  // 优先级拓扑排序：每次从「前置已满足」的学科里挑掌握度最低的（并列按 kpId 字典序保证确定性）
  const ready = weak.filter((id) => indeg[id] === 0)
  const result = []
  while (ready.length) {
    ready.sort((a, b) => masteryMap[a] - masteryMap[b] || (a < b ? -1 : a > b ? 1 : 0))
    const cur = ready.shift()
    result.push(cur)
    for (const nxt of out[cur]) {
      indeg[nxt]--
      if (indeg[nxt] === 0) ready.push(nxt)
    }
  }

  return result.map((kpId, i) => ({
    kpId,
    name: nameMap[kpId],
    mastery: masteryMap[kpId],
    order: i + 1
  }))
}
