"""K-means 聚类 —— NumPy 手写，含 KMeans++ 初始化、迭代质心、收敛判定与 WCSS。

学习游戏语境：可把「题目难度聚类」用在这里——将题库按（难度、知识点、耗时、
首答正确率）等特征聚成若干簇，辅助出题人观察哪些题目偏难 / 偏易 / 偏怪。

算法要点：
  - KMeans++ 初始化：质心按「距已选质心的平方距离」成比例采样，避免初始质心过近。
  - 每次迭代：给每个点分配最近质心，再取簇内均值更新质心。
  - 收敛判定：质心位移（欧氏距离）小于 tol 即停止。
  - WCSS（簇内误差平方和）作为聚类的紧致度指标。
"""
import numpy as np


def _kmeans_plus_plus_init(X, k, rng):
    """KMeans++ 初始化：随机选首质心，其余按「到最近已选质心的平方距离」成比例采样。"""
    n = X.shape[0]
    centroids = np.empty((k, X.shape[1]))
    centroids[0] = X[int(rng.integers(0, n))]

    for c in range(1, k):
        # 每个点到最近已选质心的平方距离（形状 (n,)）
        dists = np.min(
            np.sum((X[:, None, :] - centroids[:c][None, :, :]) ** 2, axis=2),
            axis=1,
        )
        total = float(dists.sum())
        if total <= 0:
            # 所有点与已选质心完全重合，退化为均匀采样
            prob = np.full(n, 1.0 / n)
        else:
            prob = dists / total
        centroids[c] = X[int(rng.choice(n, p=prob))]

    return centroids


class KMeans:
    def __init__(self, n_clusters=3, max_iter=300, tol=1e-4, init='kmeans++', random_state=42):
        self.n_clusters = n_clusters
        self.max_iter = max_iter
        self.tol = tol
        self.init = init
        self.random_state = random_state

    def _assign(self, X, centroids):
        """把每个点分配到最近的质心，返回簇标签。"""
        dists = np.sum((X[:, None, :] - centroids[None, :, :]) ** 2, axis=2)
        return np.argmin(dists, axis=1)

    def _inertia(self, X, centroids, labels):
        """WCSS：所有点到各自簇质心的平方距离之和。"""
        total = 0.0
        for c in range(self.n_clusters):
            members = X[labels == c]
            if len(members):
                total += float(np.sum((members - centroids[c]) ** 2))
        return total

    def fit(self, X):
        """训练：初始化质心并迭代更新，直到收敛或达到最大迭代次数。"""
        X = np.asarray(X, dtype=float)
        n = X.shape[0]
        if self.n_clusters > n:
            raise ValueError(f'簇数 {self.n_clusters} 不能超过样本数 {n}')

        rng = np.random.default_rng(self.random_state)
        if self.init == 'kmeans++':
            centroids = _kmeans_plus_plus_init(X, self.n_clusters, rng)
        elif self.init == 'random':
            centroids = X[rng.choice(n, self.n_clusters, replace=False)].copy()
        else:
            raise ValueError(f'未知初始化方式：{self.init}（支持 kmeans++ / random）')

        self.n_iter_ = 0
        for _ in range(self.max_iter):
            labels = self._assign(X, centroids)
            new_centroids = np.empty_like(centroids)
            for c in range(self.n_clusters):
                members = X[labels == c]
                if len(members) == 0:
                    # 空簇：重新初始化为「距当前质心最远的点」，避免退化
                    far = int(np.argmax(np.sum((X - centroids[c]) ** 2, axis=1)))
                    new_centroids[c] = X[far]
                else:
                    new_centroids[c] = members.mean(axis=0)
            shift = float(np.sqrt(np.sum((new_centroids - centroids) ** 2)))
            centroids = new_centroids
            self.n_iter_ += 1
            if shift < self.tol:
                break

        self.cluster_centers_ = centroids
        self.labels_ = self._assign(X, centroids)
        self.inertia_ = self._inertia(X, centroids, self.labels_)
        return self

    def predict(self, X):
        """给新样本分配簇标签。"""
        X = np.asarray(X, dtype=float)
        return self._assign(X, self.cluster_centers_)


def silhouette_score(X, labels):
    """轮廓系数：衡量簇内紧致、簇间分离，取值 [-1, 1]，越接近 1 聚类越合理。

    对每个点 s = (b - a) / max(a, b)，a 为到同簇其它点的平均距离，b 为到最近异簇的平均距离。
    """
    X = np.asarray(X, dtype=float)
    labels = np.asarray(labels)
    n = X.shape[0]
    if n == 0 or len(np.unique(labels)) < 2:
        return 0.0

    dists = np.sqrt(np.sum((X[:, None, :] - X[None, :, :]) ** 2, axis=2))
    s = np.zeros(n)
    for i in range(n):
        same = labels == labels[i]
        same[i] = False
        a = float(dists[i][same].mean()) if same.any() else 0.0
        # 其它簇的标签；labels != labels[i] 天然排除了点 i 自身
        others = np.unique(labels[labels != labels[i]])
        b = min(float(dists[i][labels == c].mean()) for c in others) if len(others) else 0.0
        s[i] = (b - a) / max(a, b)
    return float(s.mean())


if __name__ == '__main__':
    # 合成三簇「题目」数据（不同难度 / 知识点分布）
    rng = np.random.default_rng(42)
    centers = np.array([[0.0, 0.0], [8.0, 8.0], [-8.0, 6.0]])
    X = np.vstack([rng.normal(c, 1.0, (100, 2)) for c in centers])

    km = KMeans(n_clusters=3, init='kmeans++', random_state=42).fit(X)
    print('簇数:', km.n_clusters)
    print('迭代次数:', km.n_iter_)
    print('WCSS(簇内方差):', round(float(km.inertia_), 2))
    print('轮廓系数:', round(silhouette_score(X, km.labels_), 4))

    new_pts = np.array([[0.0, 0.0], [8.0, 8.0], [-8.0, 6.0], [100.0, 100.0]])
    print('新点归属簇:', km.predict(new_pts).tolist())
