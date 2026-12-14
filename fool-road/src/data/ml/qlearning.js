// 表格型 Q-learning（强化学习，纯 JS）——用于「学习路径规划」。
// 学习状态-动作价值函数 Q(s,a)，ε-贪心探索，Q 更新：
//   Q(s,a) ← Q(s,a) + α [ r + γ · max_a' Q(s',a') − Q(s,a) ]
// 环境抽象：reset() 返回初始状态，step(state, action) 返回 { nextState, reward, done }。

export class QLearningAgent {
  constructor(numActions, opts = {}) {
    this.numActions = numActions
    this.alpha = opts.alpha != null ? opts.alpha : 0.1
    this.gamma = opts.gamma != null ? opts.gamma : 0.9
    this.epsilon = opts.epsilon != null ? opts.epsilon : 0.1
    this.Q = new Map()
  }

  _q(state) {
    const k = JSON.stringify(state)
    if (!this.Q.has(k)) this.Q.set(k, new Array(this.numActions).fill(0))
    return this.Q.get(k)
  }

  // ε-贪心选择动作
  chooseAction(state) {
    if (Math.random() < this.epsilon) {
      return Math.floor(Math.random() * this.numActions)
    }
    return this.bestAction(state)
  }

  // 当前最优动作（贪心）
  bestAction(state) {
    const q = this._q(state)
    let best = 0
    for (let a = 1; a < this.numActions; a++) if (q[a] > q[best]) best = a
    return best
  }

  // Q-learning 更新
  update(state, action, reward, nextState, done) {
    const q = this._q(state)
    let maxNext = 0
    if (!done) {
      maxNext = Math.max(...this._q(nextState))
    }
    q[action] += this.alpha * (reward + this.gamma * maxNext - q[action])
  }
}

// 网格世界环境：智能体从左上角出发，寻路到目标格（学习路径的抽象：穿越知识地图抵达晋升）。
// 状态 = [row, col]；动作 0=上 1=右 2=下 3=左；撞墙/障碍原地并惩罚。
export function makeGridWorld({ size, goal, obstacles = [], stepPenalty = -0.1, goalReward = 10 }) {
  const isObstacle = (r, c) => obstacles.some(([or, oc]) => or === r && oc === c)
  const inBounds = (r, c) => r >= 0 && r < size && c >= 0 && c < size
  const moves = [[-1, 0], [0, 1], [1, 0], [0, -1]]

  return {
    size,
    goal,
    actions: [0, 1, 2, 3],
    reset: () => [0, 0],
    step(state, action) {
      const [r, c] = state
      const [dr, dc] = moves[action]
      const nr = r + dr
      const nc = c + dc
      if (!inBounds(nr, nc) || isObstacle(nr, nc)) {
        return { nextState: [r, c], reward: -1, done: false }
      }
      if (nr === goal[0] && nc === goal[1]) {
        return { nextState: [nr, nc], reward: goalReward, done: true }
      }
      return { nextState: [nr, nc], reward: stepPenalty, done: false }
    }
  }
}

// 训练：跑 episodes 轮，每轮从 reset 出发直到 done 或达到 maxSteps；返回每轮总回报
export function trainQLearning(agent, env, episodes, maxSteps = 100) {
  const rewards = []
  for (let e = 0; e < episodes; e++) {
    let state = env.reset()
    let total = 0
    for (let s = 0; s < maxSteps; s++) {
      const action = agent.chooseAction(state)
      const { nextState, reward, done } = env.step(state, action)
      agent.update(state, action, reward, nextState, done)
      total += reward
      state = nextState
      if (done) break
    }
    rewards.push(total)
  }
  return rewards
}

// 用贪心策略走一局，返回步数（评估是否学到最优路径）
export function evaluateGreedy(agent, env, maxSteps = 100) {
  let state = env.reset()
  let steps = 0
  while (steps < maxSteps) {
    const action = agent.bestAction(state)
    const { nextState, reward, done } = env.step(state, action)
    steps++
    state = nextState
    if (done) return steps
  }
  return -1 // 未到达
}
