"""朴素贝叶斯分类器（高斯朴素贝叶斯, Gaussian Naive Bayes）—— NumPy 手写。

用于「学习游戏」中的题目分类 / 玩家画像：朴素假设下，每类样本的每个特征
服从高斯分布且特征间条件独立。用贝叶斯公式估计后验概率：

    P(c | x) ∝ P(c) ∏_j P(x_j | c)，其中 P(x_j | c) ~ N(μ_jc, σ²_jc)

似然用高斯密度估计（方差加小量防除零），预测取对数后验最大的类别。
"""
import numpy as np


class GaussianNaiveBayes:
    """高斯朴素贝叶斯分类器。"""

    def fit(self, X, y):
        """按类别估计每个特征的均值 / 方差与类别先验。"""
        X = np.asarray(X, dtype=float)
        y = np.asarray(y)
        self.classes_ = np.unique(y)
        self.means_ = {}
        self.vars_ = {}
        self.priors_ = {}
        for c in self.classes_:
            Xc = X[y == c]
            self.means_[c] = Xc.mean(axis=0)
            # 方差加极小量，避免某类某特征方差为 0 导致除零
            self.vars_[c] = Xc.var(axis=0) + 1e-9
            self.priors_[c] = len(Xc) / len(X)
        return self

    def _log_posteriors(self, x):
        """计算单个样本在各类别下的对数后验概率（未归一化）。"""
        log_probs = {}
        for c in self.classes_:
            log_prior = np.log(self.priors_[c])
            # 高斯对数密度：-0.5 * [log(2πσ²) + (x-μ)²/σ²] 求和
            log_lik = -0.5 * np.sum(
                np.log(2 * np.pi * self.vars_[c]) + (x - self.means_[c]) ** 2 / self.vars_[c]
            )
            log_probs[c] = log_prior + log_lik
        return log_probs

    def _predict_one(self, x):
        log_probs = self._log_posteriors(x)
        return max(log_probs, key=log_probs.get)

    def predict(self, X):
        """预测一批样本的类别。"""
        X = np.asarray(X, dtype=float)
        return np.array([self._predict_one(x) for x in X])

    def predict_proba(self, X):
        """返回每个样本属于各类的归一化概率（对对数后验做 softmax）。"""
        X = np.asarray(X, dtype=float)
        probs = []
        for x in X:
            lp = self._log_posteriors(x)
            vals = np.array([lp[c] for c in self.classes_])
            vals = vals - vals.max()  # 减去最大值，防止 exp 溢出
            exps = np.exp(vals)
            probs.append(exps / exps.sum())
        return np.array(probs)

    def score(self, X, y):
        """分类准确率。"""
        return float(np.mean(self.predict(X) == np.asarray(y)))


if __name__ == '__main__':
    rng = np.random.default_rng(7)
    n = 200
    # 两类题目：简单题分布紧凑、难题分布更分散，训练高斯朴素贝叶斯
    X_easy = rng.normal(loc=[0.0, 0.0], scale=0.8, size=(n, 2))
    X_hard = rng.normal(loc=[2.5, 2.5], scale=1.8, size=(n, 2))
    X = np.vstack([X_easy, X_hard])
    y = np.array([0] * n + [1] * n)
    perm = rng.permutation(len(X))
    X, y = X[perm], y[perm]

    split = int(len(X) * 0.8)
    model = GaussianNaiveBayes()
    model.fit(X[:split], y[:split])
    acc = model.score(X[split:], y[split:])
    print(f'朴素贝叶斯测试集准确率：{acc:.4f}（随机基线约 0.5）')
    print('新样本属于两类概率：', np.round(model.predict_proba([[0.2, 0.1], [2.6, 2.4]]), 3).tolist())
