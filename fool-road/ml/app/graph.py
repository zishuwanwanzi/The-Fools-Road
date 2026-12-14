"""图算法 —— 知识点依赖与学习路径规划。

用邻接表表示知识点关系图，提供三类算法：
  - dijkstra：非负权最短路，用于找「投入最少、收益最高」的学习路径。
  - astar：启发式搜索（A*），在已知目标方向时更快地搜到最短路径。
  - topological_sort：Kahn 拓扑排序，用于推导知识点的前置学习顺序。

邻接表统一用 dict 表示：
  加权图 graph = {node: [(neighbor, weight), ...]}
  依赖图 graph = {node: [neighbor, ...]}（有向边 node → neighbor 表示「先学 node 再学 neighbor」）
"""
from collections import deque
from math import inf

import heapq


def dijkstra(graph, start):
    """Dijkstra 最短路（边权非负）。

    返回 (dist, prev)：dist 为起点到各点的最短距离，prev 为最短路径前驱。
    """
    dist = {start: 0.0}
    prev = {}
    pq = [(0.0, start)]
    while pq:
        d, u = heapq.heappop(pq)
        if d > dist.get(u, inf):
            continue
        for v, w in graph.get(u, []):
            nd = d + w
            if nd < dist.get(v, inf):
                dist[v] = nd
                prev[v] = u
                heapq.heappush(pq, (nd, v))
    return dist, prev


def reconstruct_path(prev, start, goal):
    """由前驱表反推 start → goal 的最短路径（无路径返回空列表）。"""
    if goal != start and goal not in prev:
        return []
    path = [goal]
    while path[-1] != start:
        path.append(prev[path[-1]])
    return list(reversed(path))


def astar(graph, start, goal, heuristic):
    """A* 启发式搜索。

    heuristic(node) 需给出「该点到终点的估计代价」，且可采纳（不高估），
    返回最短路径节点列表；找不到路径返回空列表。
    """
    g_score = {start: 0.0}
    came_from = {}
    open_heap = [(heuristic(start), start)]
    closed = set()

    while open_heap:
        _, u = heapq.heappop(open_heap)
        if u in closed:
            continue
        if u == goal:
            return reconstruct_path(came_from, start, goal)
        closed.add(u)
        for v, w in graph.get(u, []):
            tentative = g_score[u] + w
            if tentative < g_score.get(v, inf):
                came_from[v] = u
                g_score[v] = tentative
                heapq.heappush(open_heap, (tentative + heuristic(v), v))
    return []


def topological_sort(graph):
    """Kahn 拓扑排序：返回合法的学习顺序（前置知识点在前）。

    graph：{node: [后续节点, ...]}，有向边 node → next 表示「先学 node 才能学 next」。
    若图中存在环（依赖自相矛盾），抛 ValueError。
    """
    indegree = {n: 0 for n in graph}
    for u in graph:
        for v in graph[u]:
            if v not in indegree:
                indegree[v] = 0
            indegree[v] += 1

    queue = deque([n for n in indegree if indegree[n] == 0])
    order = []
    while queue:
        u = queue.popleft()
        order.append(u)
        for v in graph[u]:
            indegree[v] -= 1
            if indegree[v] == 0:
                queue.append(v)

    if len(order) != len(indegree):
        raise ValueError('知识点依赖图中存在环，无法拓扑排序')
    return order


def _demo():
    print('== 图算法演示 ==')
    # 学习路径（加权图）：节点为学习阶段，边权为所需「投入/时间」代价
    path_graph = {
        '入门': [('序章', 1.0), ('基础', 2.0)],
        '序章': [('第一章', 3.0)],
        '基础': [('第一章', 1.0), ('第二章', 4.0)],
        '第一章': [('晋升', 2.0)],
        '第二章': [('晋升', 1.0)],
        '晋升': [],
    }
    dist, prev = dijkstra(path_graph, '入门')
    route = reconstruct_path(prev, '入门', '晋升')
    print('Dijkstra 最短学习路径：', ' → '.join(route), f'，总代价={dist["晋升"]}')

    # A*：用直线距离做启发（假设各阶段有坐标），验证与 Dijkstra 结果一致
    coords = {
        '入门': (0, 0), '序章': (1, 0), '基础': (0, 1),
        '第一章': (1, 1), '第二章': (0, 2), '晋升': (1, 2),
    }

    def h(node):
        x1, y1 = coords[node]
        x2, y2 = coords['晋升']
        return ((x1 - x2) ** 2 + (y1 - y2) ** 2) ** 0.5

    astar_route = astar(path_graph, '入门', '晋升', h)
    print('A* 最短学习路径：', ' → '.join(astar_route))

    # 拓扑排序：知识点依赖
    dep_graph = {
        '高数': ['线代', '概率论'],
        '线代': ['机器学习'],
        '概率论': ['机器学习'],
        '机器学习': ['深度学习'],
        '深度学习': [],
        '408': ['机器学习'],
    }
    order = topological_sort(dep_graph)
    print('拓扑学习顺序：', ' → '.join(order))


if __name__ == '__main__':
    _demo()
