// 排行榜数据层：从后端 API 读取真实全服数据
import { api } from '../api'
import { professions } from './professions'
import { tarotList } from './tarot'

export const careerNames = professions.map((p) => p.name)

const tarotByName = Object.fromEntries(tarotList.map((t) => [t.name, t]))

// 后端返回 profession / tarotIdentity，映射为模板使用的 career / avatar
// 对决榜额外带 correct / total / elapsedMs，且没有 sequence
function decorate(p, i) {
  return {
    id: p.id,
    nickname: p.nickname,
    avatar: (tarotByName[p.tarotIdentity] || {}).img || '',
    career: p.profession || p.career || '—',
    sequence: p.sequence,
    score: p.score,
    firstScore: p.firstScore,
    correct: p.correct,
    total: p.total,
    elapsedMs: p.elapsedMs,
    rank: p.rank || i + 1
  }
}

// 排行榜列表
export async function fetchLeaderboard(type = 'overall', career = '') {
  const { list } = await api.leaderboard(type, career)
  return (list || []).map(decorate)
}

// 我的排名：返回 { rank, entry }，未上榜 rank 为 null
export async function fetchMyRank(type = 'overall', career = '') {
  const { rank, entry } = await api.myRank(type, career)
  return { rank: rank || null, entry: entry ? decorate(entry, (rank || 1) - 1) : null }
}
