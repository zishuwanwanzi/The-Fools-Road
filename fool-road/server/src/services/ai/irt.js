// 项目反应理论（IRT）在线能力估计。
// 对应游戏机制：自适应出题难度——用作答记录在线估计玩家能力 theta，
// 能力越强下一题越难，使题目始终贴合玩家水平（目标正确率约 70%）。
// 纯逻辑实现，不依赖数据库，方便单元测试。

// IRT 三参数模型：答对概率
//   P = guess + (1 - guess) / (1 + exp(-discrimination * (theta - difficulty)))
export function irtProbability(theta, difficulty, discrimination = 1, guess = 0) {
  const a = discrimination
  return guess + (1 - guess) / (1 + Math.exp(-a * (theta - difficulty)))
}

// 用梯度上升最大似然估计玩家能力 theta。
// responses: [{ difficulty, correct, discrimination?, guess? }]，
// discrimination / guess 缺省为 1 / 0；lr 学习率、epochs 迭代轮数。
// 每次迭代用平均梯度更新 theta（对作答条数取平均，避免数量影响步长）。
export function estimateTheta(theta, responses, lr = 0.1, epochs = 20) {
  let t = theta
  for (let e = 0; e < epochs; e++) {
    let grad = 0
    for (const r of responses) {
      const a = r.discrimination ?? 1
      const g = r.guess ?? 0
      const d = r.difficulty
      const p = irtProbability(t, d, a, g)
      // dP/dtheta = (1 - g) * a * expTerm / (1 + expTerm)^2，expTerm = exp(-a*(t-d))
      const expTerm = Math.exp(-a * (t - d))
      const dp = ((1 - g) * a * expTerm) / Math.pow(1 + expTerm, 2)
      // 对数似然梯度：答对 +dP/P，答错 -dP/(1-P)
      grad += r.correct ? dp / p : -dp / (1 - p)
    }
    if (responses.length) t += (lr * grad) / responses.length
  }
  return t
}

// 自适应难度选择：从难度列表里选出「答对概率最接近 targetProb」的题。
// 使用 discrimination=1、guess=0 的简化模型；空列表返回 null。
export function selectNextDifficulty(theta, difficulties, targetProb = 0.7) {
  if (!difficulties || difficulties.length === 0) return null
  let best = difficulties[0]
  let bestDiff = Infinity
  for (const d of difficulties) {
    const p = irtProbability(theta, d)
    const diff = Math.abs(p - targetProb)
    if (diff < bestDiff) {
      bestDiff = diff
      best = d
    }
  }
  return best
}
