import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient, row } from './helpers/mock-client.js'
import { aiPlayerClusters } from '../src/services/analysisAi.js'

function usersRows() {
  return [
    { id: 1, account: 'a', score: 100, first_score: 100, sequence: 8, events: 10 },
    { id: 2, account: 'b', score: 120, first_score: 120, sequence: 8, events: 12 },
    { id: 3, account: 'c', score: 900, first_score: 900, sequence: 3, events: 50 }
  ]
}

describe('aiPlayerClusters 玩家分群', () => {
  test('读取特征、调用 KMeans/PCA 并组装分群结果', async () => {
    const c = mockClient()
    c.enqueue(row(usersRows()))
    let capturedK = null
    const remoteKmeans = async (payload) => {
      capturedK = payload
      return { labels: [0, 0, 1], centroids: [[0, 0], [1, 1]], inertia: 1.2 }
    }
    const remotePca = async () => ({
      coordinates: [[-0.5, 0.1], [-0.4, 0.2], [2.0, -0.1]],
      explainedVarianceRatio: [0.9, 0.1]
    })
    const r = await aiPlayerClusters(c, { k: 2, remoteKmeans, remotePca })
    assert.equal(capturedK.k, 2)
    assert.equal(capturedK.points.length, 3)
    assert.equal(capturedK.points[0].length, 4)
    assert.equal(r.k, 2)
    assert.equal(r.clusters.length, 2)
    const big = r.clusters.find((x) => x.size === 2)
    assert.ok(big, '应有 2 人的分群')
    assert.equal(big.members.length, 2)
    assert.equal(r.pca.explainedVarianceRatio.length, 2)
    assert.equal(r.pca.points.length, 3)
    assert.equal(r.pca.points[2].cluster, 1)
    assert.equal(r.pca.points[0].x, -0.5)
  })

  test('玩家不足 3 人返回空结构且不调用模型', async () => {
    const c = mockClient()
    c.enqueue(row(usersRows().slice(0, 2)))
    let called = 0
    const remoteKmeans = async () => { called += 1; return { labels: [] } }
    const r = await aiPlayerClusters(c, { remoteKmeans })
    assert.equal(called, 0)
    assert.deepEqual(r, { k: 0, clusters: [], pca: { explainedVarianceRatio: [], points: [] } })
  })

  test('PCA 失败时仍返回聚类结果', async () => {
    const c = mockClient()
    c.enqueue(row(usersRows()))
    const remoteKmeans = async () => ({ labels: [0, 0, 1] })
    const remotePca = async () => { throw new Error('pca down') }
    const r = await aiPlayerClusters(c, { k: 2, remoteKmeans, remotePca })
    assert.equal(r.clusters.length, 2)
    assert.deepEqual(r.pca.explainedVarianceRatio, [])
  })
})
