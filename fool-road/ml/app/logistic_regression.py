"""逻辑回归（Logistic Regression）—— NumPy 手写梯度下降。

用于「学习游戏」的二分类：给定题目特征（难度、用时等），预测「答对概率」。
线性决策边界经过 sigmoid 映射到 (0,1)，交叉熵损失优化：

    p = σ(w·x + b)，L = -[y·ln p + (1-y)·ln(1-p)]

全批量梯度下降更新权重与偏置，返回损失曲线用于观察收敛。
"""
import numpy as np

try:
    from .activations import sigmoid
except ImportError:  # 以脚本方式直接运行（python app/logistic_regression.py）时的回退
    from activations import sigmoid


class LogisticRegression:
    """二分类逻辑回归（全批量梯度下降）。"""

    def __init__(self, lr=0.1, epochs=200, seed=42):
        self.lr = lr
        self.epochs = epochs
        self.seed = seed

    def fit(self, X, y):
        """梯度下降训练，返回 self，并记录每轮的交叉熵损失曲线。"""
        X = np.asarray(X, dtype=float)
        y = np.asarray(y, dtype=float)
        rng = np.random.default_rng(self.seed)
        n, d = X.shape
        self.w = rng.normal(0.0, 0.01, size=d)
        self.b = 0.0
        self.loss_history = []

        eps = 1e-12
        for _ in range(self.epochs):
            z = np.clip(X @ self.w + self.b, -500.0, 500.0)  # 防 sigmoid 溢出
            p = sigmoid(z)
            # 交叉熵损失（加小量防 log(0)）
            loss = -np.mean(y * np.log(p + eps) + (1 - y) * np.log(1 - p + eps))
            # 交叉熵对 w、b 的梯度
            grad_w = (X.T @ (p - y)) / n
            grad_b = float(np.mean(p - y))
            self.w -= self.lr * grad_w
            self.b -= self.lr * grad_b
            self.loss_history.append(float(loss))
        return self

    def predict_proba(self, X):
        """返回「答对概率」p(y=1|x)。"""
        X = np.asarray(X, dtype=float)
        z = np.clip(X @ self.w + self.b, -500.0, 500.0)
        return sigmoid(z)

    def predict(self, X, threshold=0.5):
        """按阈值 0.5 输出二分类标签。"""
        return (self.predict_proba(X) >= threshold).astype(int)

    def score(self, X, y):
        """分类准确率。"""
        return float(np.mean(self.predict(X) == np.asarray(y)))


if __name__ == '__main__':
    rng = np.random.default_rng(42)
    n = 200
    # 合成二分类：答对（y=1）与答错（y=0），二维特征 = [难度, 平均用时]
    X_pos = rng.normal(loc=[2.0, 2.0], scale=1.0, size=(n, 2))
    X_neg = rng.normal(loc=[-2.0, -2.0], scale=1.0, size=(n, 2))
    X = np.vstack([X_pos, X_neg])
    y = np.array([1] * n + [0] * n)
    perm = rng.permutation(len(X))
    X, y = X[perm], y[perm]

    split = int(len(X) * 0.8)
    model = LogisticRegression(lr=0.3, epochs=200)
    model.fit(X[:split], y[:split])
    acc = model.score(X[split:], y[split:])
    first, last = model.loss_history[0], model.loss_history[-1]
    print(f'逻辑回归测试集准确率：{acc:.4f}（随机基线约 0.5）')
    print(f'交叉熵损失：{first:.4f} -> {last:.4f}（下降 = {first - last:.4f}）')
    print('新样本答对概率：', np.round(model.predict_proba([[2.1, 1.9], [-2.0, -1.8]]), 4).tolist())
