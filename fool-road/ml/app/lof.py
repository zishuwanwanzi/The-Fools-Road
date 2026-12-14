"""局部离群因子（Local Outlier Factor, LOF）—— NumPy 手写的基于密度的异常检测。

学习游戏语境：与隔离森林互补，可用于「刷分异常检测」中密度类异常的发现——
一群正常玩家密集扎堆，个别账号在特征空间里孤零零地远离众人（局部密度显著偏低），
即便它离得并不算远，也会被 LOF 判为可疑。

算法要点：
  - k 距离：点到其第 k 近邻的距离，反映局部尺度。
  - 可达距离 reach(a,b) = max(k 距离(b), 实际距离(a,b))，避免距离为 0 的扰动。
  - 局部可达密度 lrd = k / Σ 可达距离，越大说明邻域越密集。
  - LOF = 邻域 lrd 均值 / 自身 lrd，越大于 1 越可能是离群点。
"""
import numpy as np


class LOF:
    def __init__(self, n_neighbors=20):
        self.n_neighbors = n_neighbors

    def fit(self, X):
        """在训练集上计算各点的 k 距离、局部可达密度与 LOF 分数。"""
        X = np.asarray(X, dtype=float)
        self._X = X
        n = X.shape[0]
        if n < 2:
            raise ValueError('LOF 至少需要 2 个样本')
        self._k = min(self.n_neighbors, n - 1)
        k = self._k

        # 训练集内部两两距离，置对角线为无穷以排除自身
        d = np.sqrt(np.sum((X[:, None, :] - X[None, :, :]) ** 2, axis=2))
        np.fill_diagonal(d, np.inf)

        order = np.argsort(d, axis=1)[:, :k]
        knn_dist = np.take_along_axis(d, order, axis=1)

        # 每个训练点的 k 距离 = 第 k 近邻距离
        self._reference_k_dist = knn_dist[:, -1].copy()
        # 可达距离与局部可达密度
        reach = np.maximum(knn_dist, self._reference_k_dist[order])
        self._reference_lrd = k / reach.sum(axis=1)

        # 训练集自身的 LOF：邻域 lrd 均值 / 自身 lrd
        neighbor_lrd = self._reference_lrd[order]
        self._lof_ = neighbor_lrd.sum(axis=1) / (k * self._reference_lrd)
        return self

    def _compute_lof(self, query):
        """对查询点，以训练集为参考计算 LOF 分数。"""
        k = self._k
        X = self._X
        d = np.sqrt(np.sum((query[:, None, :] - X[None, :, :]) ** 2, axis=2))

        order = np.argsort(d, axis=1)[:, :k]
        knn_dist = np.take_along_axis(d, order, axis=1)

        # 可达距离：以「邻居在训练集里的 k 距离」为参照
        reach = np.maximum(knn_dist, self._reference_k_dist[order])
        lrd_q = k / reach.sum(axis=1)

        neighbor_lrd = self._reference_lrd[order]
        lof = neighbor_lrd.sum(axis=1) / (k * lrd_q)
        return lof

    def predict(self, X=None):
        """返回 LOF 分数；X 为 None 时返回训练集自身分数，否则计算新点的分数。

        LOF 越大于 1 越可能是离群点；约等于 1 表示与邻域密度相当。
        """
        if X is None:
            return self._lof_
        X = np.asarray(X, dtype=float)
        return self._compute_lof(X)


if __name__ == '__main__':
    # 合成「密集的正常玩家 + 少数远离群体的异常账号」
    rng = np.random.default_rng(42)
    normal = rng.normal(0.0, 1.0, (200, 2))
    outliers = rng.uniform(5.0, 7.0, (10, 2))
    data = np.vstack([normal, outliers])

    lof = LOF(n_neighbors=20).fit(data)
    scores = lof.predict()

    print('LOF 均值(正常):', round(float(scores[:200].mean()), 4))
    print('LOF 均值(离群):', round(float(scores[200:].mean()), 4))

    top10 = np.argsort(scores)[-10:]
    print('Top10 高 LOF 点中离群点个数:', int(np.sum(top10 >= 200)), '/ 10')

    # 新点预测：贴近正常群 vs 远在异常区
    new_pts = np.array([[0.0, 0.0], [6.0, 6.0]])
    print('新点 LOF 分数:', np.round(lof.predict(new_pts), 4).tolist())
