"""隔离森林（Isolation Forest）—— NumPy 手写的无监督异常检测。

学习游戏语境：可用于「刷分异常检测」——发现答题数据里那些「正确率高得反常、
用时短得可疑、多设备同 IP 短时间狂刷」的账号。异常点更容易被随机切分隔离，
平均路径更短，分数越高越可疑。

算法要点：
  - 每棵树：随机子采样 + 随机选特征 + 在特征取值区间内随机切分，递归建树。
  - 异常分数 s(x) = 2^(-E[h(x)] / c(n))，E[h(x)] 为平均路径长度，
    c(n) 为 n 个点的期望路径长度归一化常数；s 越接近 1 越异常。
  - 树深限制为 ceil(log2(样本数))，异常点在此深度内即被隔离。
"""
import numpy as np


class IsolationForest:
    def __init__(self, n_estimators=100, max_samples=256, contamination=0.1, random_state=42):
        self.n_estimators = n_estimators
        self.max_samples = max_samples
        self.contamination = contamination
        self.random_state = random_state

    def _expected_path_length(self, size):
        """n 个样本的二叉搜索树平均路径长度 c(n)，用于归一化。

        c(n) = 2H(n-1) - 2(n-1)/n，H 为调和数，用欧拉常数近似。
        """
        size = int(size)
        if size <= 1:
            return 0.0
        if size == 2:
            return 1.0
        euler = 0.5772156649
        harmonic = np.log(size - 1) + euler
        return 2.0 * harmonic - 2.0 * (size - 1) / size

    def _build_tree(self, X, rng, depth, max_depth):
        """递归建一棵隔离树，返回节点（字典）。"""
        n = X.shape[0]
        if n <= 1 or depth >= max_depth:
            return {'is_leaf': True, 'size': n}

        # 随机选一个特征，并在其取值范围内随机切分
        q = int(rng.integers(0, X.shape[1]))
        col = X[:, q]
        mn, mx = float(col.min()), float(col.max())
        if mn == mx:
            return {'is_leaf': True, 'size': n}

        split_value = float(rng.uniform(mn, mx))
        left_mask = col < split_value
        left = X[left_mask]
        right = X[~left_mask]
        if len(left) == 0 or len(right) == 0:
            return {'is_leaf': True, 'size': n}

        return {
            'is_leaf': False,
            'size': n,
            'split_attr': q,
            'split_value': split_value,
            'left': self._build_tree(left, rng, depth + 1, max_depth),
            'right': self._build_tree(right, rng, depth + 1, max_depth),
        }

    def _path_length(self, x, tree, depth=0):
        """单点在单棵树上的路径长度；到叶子时加上 c(size) 的截断修正。"""
        if tree['is_leaf']:
            return depth + self._expected_path_length(tree['size'])
        if x[tree['split_attr']] < tree['split_value']:
            return self._path_length(x, tree['left'], depth + 1)
        return self._path_length(x, tree['right'], depth + 1)

    def fit(self, X):
        """训练：随机子采样建多棵隔离树。"""
        X = np.asarray(X, dtype=float)
        self._X = X
        n = X.shape[0]
        sample_size = min(self.max_samples, n)
        self._sample_size = sample_size
        self._max_depth = int(np.ceil(np.log2(max(sample_size, 2))))

        rng = np.random.default_rng(self.random_state)
        self._trees = []
        for _ in range(self.n_estimators):
            if sample_size < n:
                idx = rng.choice(n, sample_size, replace=False)
                subsample = X[idx]
            else:
                subsample = X
            self._trees.append(self._build_tree(subsample, rng, 0, self._max_depth))

        self._c = self._expected_path_length(sample_size)
        return self

    def score_samples(self, X):
        """返回异常分数（越接近 1 越异常），逐点取所有树的平均路径长度。"""
        X = np.asarray(X, dtype=float)
        lengths = np.array([
            float(np.mean([self._path_length(x, t) for t in self._trees]))
            for x in X
        ])
        return 2.0 ** (-lengths / self._c)

    def predict(self, X):
        """按 contamination 比例取分数分位数作阈值，返回二值标签（1 为异常）。"""
        scores = self.score_samples(X)
        threshold = float(np.quantile(scores, 1.0 - self.contamination))
        self.threshold_ = threshold
        return (scores > threshold).astype(int)


if __name__ == '__main__':
    # 合成「正常答题者 + 少数刷分异常」数据
    rng = np.random.default_rng(42)
    normal = rng.normal(0.0, 1.0, (200, 2))
    outliers = rng.uniform(6.0, 8.0, (10, 2))
    data = np.vstack([normal, outliers])

    iso = IsolationForest(
        n_estimators=100, max_samples=128, contamination=10 / 210, random_state=42
    ).fit(data)

    scores = iso.score_samples(data)
    labels = iso.predict(data)
    print('异常分数均值(正常):', round(float(scores[:200].mean()), 4))
    print('异常分数均值(离群):', round(float(scores[200:].mean()), 4))
    print('识别为异常的总点数:', int(labels.sum()))
    print('离群点中被正确识别:', int(labels[200:].sum()), '/ 10')
