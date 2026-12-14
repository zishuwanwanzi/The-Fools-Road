"""K 近邻分类器（K-Nearest Neighbors）—— NumPy 手写，无任何外部机器学习依赖。

用于「学习游戏」中的题目分类 / 玩家聚类场景：给定样本的特征（例如一道题的
难度、平均作答用时），在与训练集中欧氏距离最近的 K 个邻居里多数投票，
决定新样本的类别。核心思想「近朱者赤」，无需训练过程（惰性学习）。
"""
import numpy as np


class KNNClassifier:
    """K 近邻分类器：fit 仅记录训练集，predict 时计算距离并投票。"""

    def __init__(self, k=3):
        self.k = k

    def fit(self, X, y):
        """记录训练样本与标签（惰性，不做实际计算）。"""
        self.X_train = np.asarray(X, dtype=float)
        self.y_train = np.asarray(y)
        self.classes_ = np.unique(self.y_train)
        return self

    def _euclidean_distances(self, x):
        """计算单个样本 x 到所有训练样本的欧氏距离。"""
        diff = self.X_train - x
        return np.sqrt(np.sum(diff ** 2, axis=1))

    def _predict_one(self, x):
        """对单个样本：取最近 K 个邻居，多数投票。"""
        dists = self._euclidean_distances(x)
        order = np.argsort(dists, kind='stable')[:self.k]
        neighbors = self.y_train[order]
        # 多数投票：统计每个类别的票数，取最高（平票时优先类别编号较小者）
        best_class = self.classes_[0]
        best_votes = -1
        for c in self.classes_:
            votes = int(np.count_nonzero(neighbors == c))
            if votes > best_votes:
                best_votes = votes
                best_class = c
        return best_class

    def predict(self, X):
        """预测一批样本的类别。"""
        X = np.asarray(X, dtype=float)
        return np.array([self._predict_one(x) for x in X])

    def score(self, X, y):
        """分类准确率：预测正确的样本占比。"""
        return float(np.mean(self.predict(X) == np.asarray(y)))


if __name__ == '__main__':
    rng = np.random.default_rng(42)
    n = 150
    # 合成两类「题目」：简单题（均值低）与难题（均值高），二维特征 = [难度, 平均用时]
    X_easy = rng.normal(loc=[0.0, 0.0], scale=1.0, size=(n, 2))
    X_hard = rng.normal(loc=[3.0, 3.0], scale=1.0, size=(n, 2))
    X = np.vstack([X_easy, X_hard])
    y = np.array([0] * n + [1] * n)
    perm = rng.permutation(len(X))
    X, y = X[perm], y[perm]

    split = int(len(X) * 0.8)
    model = KNNClassifier(k=5)
    model.fit(X[:split], y[:split])
    acc = model.score(X[split:], y[split:])
    print(f'KNN 测试集准确率：{acc:.4f}（随机基线约 0.5）')
    print('新样本预测（简单 / 困难）：', model.predict([[0.2, 0.1], [3.1, 2.9]]).tolist())
