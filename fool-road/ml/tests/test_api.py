"""AI 模型服务接口测试：直接调用 FastAPI 路由函数，不依赖 httpx。

运行：cd fool-road/ml && python3 -m unittest discover -s tests -v
"""
import unittest

import numpy as np
from fastapi import HTTPException

from app.main import (
    irt_update, irt_next, anomaly_detect, recommend_similar,
    recommend_mf, paper_compose, cluster_kmeans, analysis_pca,
)
from app.schemas import (
    IrtUpdateRequest, IrtResponse, IrtNextRequest,
    AnomalyRequest, SimilarRequest, SimilarItem,
    MfRequest, PaperRequest, KmeansRequest, PcaRequest,
)


class TestIrt(unittest.TestCase):
    def test_update_correct_increases_theta(self):
        r = irt_update(IrtUpdateRequest(theta=0.0, responses=[IrtResponse(b=0.5, correct=True)]))
        self.assertTrue(r['ok'])
        self.assertGreater(r['theta'], 0.5)

    def test_update_wrong_decreases_theta(self):
        r = irt_update(IrtUpdateRequest(theta=0.0, responses=[IrtResponse(b=-0.5, correct=False)]))
        self.assertLess(r['theta'], 0.0)

    def test_next_picks_nearest_probability(self):
        r = irt_next(IrtNextRequest(theta=0.0, difficulties=[-2, -1, 0, 1, 2], targetProb=0.7))
        self.assertIn(r['difficulty'], [-1.0, 0.0])
        self.assertAlmostEqual(r['probability'], 0.7, delta=0.2)

    def test_next_higher_theta_harder(self):
        low = irt_next(IrtNextRequest(theta=-2, difficulties=[-2, -1, 0, 1, 2]))
        high = irt_next(IrtNextRequest(theta=2, difficulties=[-2, -1, 0, 1, 2]))
        self.assertGreater(high['difficulty'], low['difficulty'])


class TestAnomaly(unittest.TestCase):
    def test_isolation_flags_outlier(self):
        points = [[0, 0], [0.1, 0.1], [-0.1, 0.05], [0.05, -0.05], [8, 8]]
        r = anomaly_detect(AnomalyRequest(points=points, method='isolation', threshold=0.55))
        self.assertTrue(r['ok'])
        self.assertEqual(len(r['scores']), len(points))
        self.assertEqual(r['labels'][-1], 1)
        self.assertNotIn(1, r['labels'][:-1])

    def test_lof_flags_outlier_with_enough_points(self):
        rng = np.random.default_rng(42)
        normal = rng.normal(0, 1, (30, 2)).tolist()
        points = normal + [[9, 9], [9.2, 8.8]]
        r = anomaly_detect(AnomalyRequest(points=points, method='lof', nNeighbors=10, threshold=1.5))
        self.assertEqual(r['labels'][-2], 1)
        self.assertEqual(r['labels'][-1], 1)

    def test_small_input_does_not_crash(self):
        r = anomaly_detect(AnomalyRequest(points=[[1, 2]], method='lof'))
        self.assertEqual(r['labels'], [0])

    def test_unknown_method_rejected(self):
        with self.assertRaises(HTTPException):
            anomaly_detect(AnomalyRequest(points=[[1, 2], [3, 4]], method='knn'))


class TestRecommend(unittest.TestCase):
    def test_similar_prefers_shared_tokens(self):
        items = [
            SimilarItem(id='a', tokens=['数据结构', '二分查找', '有序']),
            SimilarItem(id='b', tokens=['数据结构', '二分查找', '数组']),
            SimilarItem(id='c', tokens=['操作系统', '进程调度', '死锁']),
        ]
        r = recommend_similar(SimilarRequest(items=items, targetId='a', topN=2))
        ids = [x['id'] for x in r['list']]
        self.assertEqual(ids[0], 'b')
        self.assertNotIn('a', ids)
        self.assertGreater(r['list'][0]['score'], 0)

    def test_similar_missing_target_returns_empty(self):
        items = [SimilarItem(id='a', tokens=['x']), SimilarItem(id='b', tokens=['y'])]
        r = recommend_similar(SimilarRequest(items=items, targetId='zzz', topN=2))
        self.assertEqual(r['list'], [])

    def test_mf_recommends_excluding_interacted(self):
        r = recommend_mf(MfRequest(
            ratings=[[0, 0, 5], [1, 0, 5], [1, 1, 4], [0, 1, 4], [2, 0, 1]],
            numUsers=3, numItems=2, targetUser=0, topN=1, exclude=[1], epochs=15,
        ))
        self.assertTrue(r['ok'])
        self.assertEqual(len(r['list']), 1)
        self.assertNotIn(1, [x['index'] for x in r['list']])


class TestPaperAndCluster(unittest.TestCase):
    def test_paper_compose_selects_subset(self):
        scores = [10, 20, 50, 10, 20, 50]
        difficulties = [0.1, 0.4, 0.9, 0.2, 0.5, 0.8]
        r = paper_compose(PaperRequest(
            scores=scores, difficulties=difficulties,
            targetScore=70, targetDifficulty=0.7, popSize=12, generations=30, seed=7,
        ))
        self.assertTrue(r['ok'])
        self.assertTrue(all(0 <= i < len(scores) for i in r['selected']))
        self.assertGreater(r['totalScore'], 0)

    def test_paper_rejects_mismatched_lengths(self):
        with self.assertRaises(HTTPException):
            paper_compose(PaperRequest(scores=[10, 20], difficulties=[0.5], targetScore=10, targetDifficulty=0.5))

    def test_kmeans_separates_clusters(self):
        points = [[0, 0], [0.1, 0], [0, 0.1], [10, 10], [10.1, 10], [10, 10.1]]
        r = cluster_kmeans(KmeansRequest(points=points, k=2, seed=1))
        self.assertEqual(len(r['labels']), 6)
        self.assertEqual(len(set(r['labels'][:3])), 1)
        self.assertEqual(len(set(r['labels'][3:])), 1)
        self.assertNotEqual(r['labels'][0], r['labels'][3])

    def test_pca_explained_ratio(self):
        points = [[1, 2, 1], [2, 4, 2], [3, 6, 3], [4, 8, 4]]
        r = analysis_pca(PcaRequest(points=points, components=2))
        self.assertEqual(len(r['coordinates'][0]), 2)
        self.assertEqual(len(r['explainedVarianceRatio']), 2)
        self.assertAlmostEqual(sum(r['explainedVarianceRatio']), 1.0, delta=0.05)


if __name__ == '__main__':
    unittest.main()
