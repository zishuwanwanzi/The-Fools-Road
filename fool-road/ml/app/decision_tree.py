"""决策树分类器（CART + 基尼系数）—— NumPy 手写。

用于「学习游戏」的可解释规则分类：根据题目特征（难度、知识点、平均用时等）
递归二分数据，每步选择基尼系数增益最大的「特征 + 阈值」切分，直到叶子纯净
或达到深度 / 样本数限制。树以嵌套字典表示，规则可读、可解释。
"""
import numpy as np


class DecisionTreeClassifier:
    """CART 决策树分类器：连续特征 + 二分切分，基尼系数选特征。"""

    def __init__(self, max_depth=5, min_samples_split=2):
        self.max_depth = max_depth
        self.min_samples_split = min_samples_split

    def _gini(self, y):
        """基尼系数：衡量节点的不纯度，取值 0（纯）~ 1（均匀）。"""
        _, counts = np.unique(y, return_counts=True)
        p = counts / counts.sum()
        return 1.0 - float(np.sum(p ** 2))

    def _majority(self, y):
        """多数类，用于叶子节点标签。"""
        values, counts = np.unique(y, return_counts=True)
        return values[np.argmax(counts)]

    def _best_split(self, X, y):
        """遍历所有特征与候选阈值，返回基尼增益最大的切分 (feature, threshold) 与增益。"""
        best_gain = 0.0
        best_split = None
        parent_gini = self._gini(y)
        n = len(y)
        for feat in range(X.shape[1]):
            values = np.sort(np.unique(X[:, feat]))
            if len(values) < 2:
                continue
            # 候选阈值取相邻不同值的中点
            thresholds = (values[:-1] + values[1:]) / 2.0
            for t in thresholds:
                left = X[:, feat] <= t
                nl = int(left.sum())
                nr = n - nl
                if nl == 0 or nr == 0:
                    continue
                gain = parent_gini - (nl / n) * self._gini(y[left]) - (nr / n) * self._gini(y[~left])
                if gain > best_gain:
                    best_gain = gain
                    best_split = (feat, float(t))
        return best_split, best_gain

    def fit(self, X, y):
        """递归建树。"""
        X = np.asarray(X, dtype=float)
        y = np.asarray(y)
        self.tree_ = self._build(X, y, depth=0)
        return self

    def _build(self, X, y, depth):
        # 停止条件：节点纯净 / 到达最大深度 / 样本不足以继续切分
        if len(np.unique(y)) == 1 or depth >= self.max_depth or len(y) < self.min_samples_split:
            return {'leaf': True, 'class': self._majority(y)}

        split, gain = self._best_split(X, y)
        if split is None or gain <= 1e-12:
            return {'leaf': True, 'class': self._majority(y)}

        feat, threshold = split
        left_mask = X[:, feat] <= threshold
        return {
            'leaf': False,
            'feature': feat,
            'threshold': threshold,
            'left': self._build(X[left_mask], y[left_mask], depth + 1),
            'right': self._build(X[~left_mask], y[~left_mask], depth + 1),
        }

    def _predict_one(self, x):
        """沿树从根到叶子走一遍，返回叶子类别。"""
        node = self.tree_
        while not node['leaf']:
            if x[node['feature']] <= node['threshold']:
                node = node['left']
            else:
                node = node['right']
        return node['class']

    def predict(self, X):
        """预测一批样本的类别。"""
        X = np.asarray(X, dtype=float)
        return np.array([self._predict_one(x) for x in X])

    def score(self, X, y):
        """分类准确率。"""
        return float(np.mean(self.predict(X) == np.asarray(y)))


if __name__ == '__main__':
    rng = np.random.default_rng(42)
    n = 150
    # 合成两类题目：简单题（均值低）与难题（均值高），二维特征 = [难度, 平均用时]
    X_easy = rng.normal(loc=[0.0, 0.0], scale=1.0, size=(n, 2))
    X_hard = rng.normal(loc=[3.0, 3.0], scale=1.0, size=(n, 2))
    X = np.vstack([X_easy, X_hard])
    y = np.array([0] * n + [1] * n)
    perm = rng.permutation(len(X))
    X, y = X[perm], y[perm]

    split = int(len(X) * 0.8)
    model = DecisionTreeClassifier(max_depth=4)
    model.fit(X[:split], y[:split])
    acc = model.score(X[split:], y[split:])
    print(f'决策树测试集准确率：{acc:.4f}（随机基线约 0.5）')
    print('根节点切分特征与阈值：', model.tree_['feature'], round(model.tree_['threshold'], 3))
