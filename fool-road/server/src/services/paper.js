// AI 智能组卷服务（遗传算法）：
// 管理员给定目标总分与目标难度，从题目池中选出一个子集，使总分与加权难度尽量贴近目标。
// 算法由 Python 模型服务（/paper/compose，GeneticAlgorithm + PaperComposer）完成；
// 本层只做参数校验、请求转发与结果裁剪。
import { config } from '../config.js'
import { callMl } from './ai/client.js'
import { httpError } from './errors.js'

async function mlCompose(payload) {
  return callMl(config.mlUrl, '/paper/compose', payload, 4000)
}

// 组卷：params 含 scores / difficulties / targetScore / targetDifficulty（可选 popSize / generations / seed / diffWeight）
// remote 可注入（测试用）。返回 { selected, totalScore, weightedDifficulty }。
export async function composePaper(params = {}, { remote = mlCompose } = {}) {
  const scores = Array.isArray(params.scores) ? params.scores.map(Number) : []
  const difficulties = Array.isArray(params.difficulties) ? params.difficulties.map(Number) : []
  if (!scores.length) throw httpError('题目池为空', 'EMPTY_POOL', 400)
  if (scores.length !== difficulties.length) {
    throw httpError('题目分值与难度数量不一致', 'BAD_POOL', 400)
  }
  if (!scores.every(Number.isFinite) || !difficulties.every(Number.isFinite)) {
    throw httpError('题目分值或难度包含非法值', 'BAD_POOL', 400)
  }
  const targetScore = Number(params.targetScore)
  const targetDifficulty = Number(params.targetDifficulty)
  if (!Number.isFinite(targetScore) || targetScore <= 0) {
    throw httpError('目标总分必须为正数', 'BAD_TARGET', 400)
  }
  if (!Number.isFinite(targetDifficulty) || targetDifficulty < 0 || targetDifficulty > 1) {
    throw httpError('目标难度需在 0~1 之间', 'BAD_TARGET', 400)
  }

  const payload = {
    scores,
    difficulties,
    targetScore,
    targetDifficulty,
    popSize: Math.min(100, Math.max(10, Math.floor(Number(params.popSize)) || 50)),
    generations: Math.min(200, Math.max(10, Math.floor(Number(params.generations)) || 80)),
    seed: Number.isInteger(Number(params.seed)) ? Number(params.seed) : 42,
    diffWeight: Number.isFinite(Number(params.diffWeight)) ? Number(params.diffWeight) : 1
  }

  const data = await remote(payload)
  const selected = Array.isArray(data && data.selected)
    ? data.selected.map(Number).filter((i) => Number.isInteger(i) && i >= 0 && i < scores.length)
    : []
  return {
    selected,
    totalScore: Number(data && data.totalScore) || 0,
    weightedDifficulty: Number(data && data.weightedDifficulty) || 0
  }
}
