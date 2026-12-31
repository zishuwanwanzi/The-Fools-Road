// 管理后台学情分析 · AI 玩家分群（KMeans + PCA）：
// 以玩家积分为特征（积分、首答分、序列、掌握度事件数）做列标准化后，
// 调 Python 模型服务做 KMeans 聚类与 PCA 降维，返回分群结果与主成分坐标。
import { query as dbQuery } from '../db.js'
import { config } from '../config.js'
import { callMl } from './ai/client.js'
import { standardizeColumns } from './anomaly.js'

const defaultDb = {
  async query(text, params) {
    const rows = await dbQuery(text, params)
    return { rows, rowCount: rows.length }
  }
}

async function mlKmeans(payload) {
  return callMl(config.mlUrl, '/cluster/kmeans', payload, 3000)
}

async function mlPca(payload) {
  return callMl(config.mlUrl, '/analysis/pca', payload, 3000)
}

// 玩家分群：返回 { k, clusters, pca }；不足 3 名玩家时返回空结构。
// db / remoteKmeans / remotePca 可注入（测试用）。
export async function aiPlayerClusters(
  db = defaultDb,
  { k = 3, remoteKmeans = mlKmeans, remotePca = mlPca } = {}
) {
  const r = await db.query(
    `SELECT u.id, u.account, u.score, u.first_score, u.sequence,
            COALESCE(e.events, 0) AS events
     FROM users u
     LEFT JOIN (
       SELECT user_id, count(*)::int AS events FROM mastery_events GROUP BY user_id
     ) e ON e.user_id = u.id
     ORDER BY u.id`
  )
  const users = (r.rows || []).map((row) => ({
    id: Number(row.id),
    account: row.account || '',
    score: Number(row.score) || 0,
    firstScore: Number(row.first_score) || 0,
    sequence: Number(row.sequence) || 0,
    events: Number(row.events) || 0
  }))
  if (users.length < 3) {
    return { k: 0, clusters: [], pca: { explainedVarianceRatio: [], points: [] } }
  }

  const raw = users.map((u) => [u.score, u.firstScore, u.sequence, u.events])
  const points = standardizeColumns(raw)
  const kk = Math.max(1, Math.min(Math.floor(Number(k)) || 3, users.length))
  const km = await remoteKmeans({ points, k: kk, maxIter: 200, seed: 42 })
  const labels = Array.isArray(km && km.labels) ? km.labels : []

  let pca = { coordinates: [], explainedVarianceRatio: [] }
  try {
    const p = await remotePca({ points, components: Math.min(2, points[0].length) })
    if (p && Array.isArray(p.coordinates)) pca = p
  } catch {
    /* PCA 失败不影响聚类结果返回 */
  }

  const groups = new Map()
  for (let i = 0; i < users.length; i++) {
    const label = Number(labels[i]) || 0
    if (!groups.has(label)) groups.set(label, [])
    groups.get(label).push(users[i])
  }
  const clusters = [...groups.entries()]
    .map(([id, members]) => ({
      id,
      size: members.length,
      avgScore: Math.round(members.reduce((sum, u) => sum + u.score, 0) / members.length),
      members: members.map((u) => ({
        userId: u.id,
        account: u.account,
        score: u.score,
        sequence: u.sequence
      }))
    }))
    .sort((a, b) => b.size - a.size || a.id - b.id)

  const pcaPoints = users.map((u, i) => {
    const coord = pca.coordinates && pca.coordinates[i] ? pca.coordinates[i] : []
    return {
      userId: u.id,
      account: u.account,
      cluster: Number(labels[i]) || 0,
      x: coord.length > 0 ? coord[0] : null,
      y: coord.length > 1 ? coord[1] : null
    }
  })

  return {
    k: clusters.length,
    clusters,
    pca: {
      explainedVarianceRatio: Array.isArray(pca.explainedVarianceRatio) ? pca.explainedVarianceRatio : [],
      points: pcaPoints
    }
  }
}
