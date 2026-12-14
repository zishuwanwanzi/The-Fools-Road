"""矩阵分解推荐（Funk-SVD / 隐语义模型）—— 基于 NumPy 手写。

学习游戏语境：把「玩家 × 题目」评分矩阵分解为「玩家潜在偏好 P」与
「题目潜在属性 Q」两个低维矩阵，R ≈ mu + bu + bi + P @ Q^T。
训练用随机梯度下降（SGD），损失含 L2 正则，防止过拟合到少数高分题。

预测：pred(u, i) = mu + bu[u] + bi[i] + P[u] · Q[i]。

只依赖 NumPy + 标准库。
"""
import numpy as np


class MatrixFactorization:
    """SGD 隐语义模型：评分矩阵 R ≈ mu + bu + bi + P @ Q^T。"""

    def __init__(self, num_users, num_items, latent_dim=8, lr=0.01, reg=0.02, seed=42):
        self.num_users = num_users
        self.num_items = num_items
        self.latent_dim = latent_dim
        self.lr = lr
        self.reg = reg
        rng = np.random.default_rng(seed)
        self.P = rng.normal(0, 0.1, (num_users, latent_dim))
        self.Q = rng.normal(0, 0.1, (num_items, latent_dim))
        self.bu = np.zeros(num_users)   # 用户偏置
        self.bi = np.zeros(num_items)   # 条目偏置
        self.mu = 0.0                   # 全局均值
        self.rng = rng

    def _normalize_train(self, train):
        """把训练集统一成 (u_arr, i_arr, r_arr) 三个数组。"""
        if isinstance(train, tuple):
            u_arr, i_arr, r_arr = train
            return (np.asarray(u_arr, dtype=int),
                    np.asarray(i_arr, dtype=int),
                    np.asarray(r_arr, dtype=float))
        u_arr = np.array([t[0] for t in train], dtype=int)
        i_arr = np.array([t[1] for t in train], dtype=int)
        r_arr = np.array([t[2] for t in train], dtype=float)
        return u_arr, i_arr, r_arr

    def fit(self, train, epochs=100, lr=None, lr_decay=1.0, on_epoch=None):
        """SGD 训练。

        参数：
            train：[(user, item, rating), ...] 或 (u_arr, i_arr, r_arr)。
            epochs：迭代轮数。
            lr：学习率（不传则用构造时值）。
            lr_decay：每轮学习率衰减系数（乘到 lr 上，越训越稳）。
            on_epoch：可选回调 on_epoch(epoch, loss)。
        返回：
            每个 epoch 的损失（MSE + L2 正则）列表。
        """
        lr = self.lr if lr is None else lr
        reg = self.reg
        u_arr, i_arr, r_arr = self._normalize_train(train)
        n = len(r_arr)
        self.mu = float(r_arr.mean())
        loss_history = []

        for e in range(epochs):
            total_sq = 0.0
            order = np.arange(n)
            self.rng.shuffle(order)
            for idx in order:
                u = int(u_arr[idx])
                i = int(i_arr[idx])
                r = float(r_arr[idx])
                pred = self.mu + self.bu[u] + self.bi[i] + float(self.P[u] @ self.Q[i])
                err = r - pred

                self.bu[u] += lr * (err - reg * self.bu[u])
                self.bi[i] += lr * (err - reg * self.bi[i])
                pu = self.P[u].copy()
                self.P[u] += lr * (err * self.Q[i] - reg * self.P[u])
                self.Q[i] += lr * (err * pu - reg * self.Q[i])
                total_sq += err * err

            reg_loss = reg * (np.sum(self.P ** 2) + np.sum(self.Q ** 2)
                              + np.sum(self.bu ** 2) + np.sum(self.bi ** 2))
            loss = float(total_sq / n + reg_loss)
            loss_history.append(loss)
            if on_epoch:
                on_epoch(e, loss)
            lr *= lr_decay

        return loss_history

    def predict(self, u, i):
        """预测单个 (用户, 条目) 评分。"""
        return float(self.mu + self.bu[u] + self.bi[i] + self.P[u] @ self.Q[i])

    def predict_all(self, u):
        """预测某用户对全部条目的评分向量。"""
        return self.mu + self.bu[u] + self.bi + self.P[u] @ self.Q.T

    def recommend(self, u, top_n=5, exclude=None):
        """给用户推荐 top_n 个条目（可排除已交互条目）。"""
        scores = self.predict_all(u)
        if exclude:
            for i in exclude:
                if 0 <= i < self.num_items:
                    scores[i] = -np.inf
        order = np.argsort(-scores)[:top_n]
        return [(int(i), float(scores[i])) for i in order]


if __name__ == '__main__':
    # 合成数据：真实隐因子生成评分，加噪声，再切训练 / 留出集。
    rng = np.random.default_rng(0)
    num_users, num_items, latent = 30, 20, 3
    true_P = rng.normal(0, 0.6, (num_users, latent))
    true_Q = rng.normal(0, 0.6, (num_items, latent))

    samples = []
    for u in range(num_users):
        for i in range(num_items):
            if rng.random() < 0.9:
                r = 3.0 + true_P[u] @ true_Q[i] + rng.normal(0, 0.1)
                samples.append((u, i, float(np.clip(r, 1, 5))))

    rng.shuffle(samples)
    split = int(len(samples) * 0.8)
    train, holdout = samples[:split], samples[split:]

    mf = MatrixFactorization(num_users, num_items, latent_dim=latent, lr=0.01, reg=0.01, seed=1)
    losses = mf.fit(train, epochs=100, lr_decay=0.99)

    # 留出集 RMSE 与「全局均值」基线对比
    baseline = float(np.mean([t[2] for t in train]))
    se = 0.0
    base_se = 0.0
    for u, i, r in holdout:
        se += (r - mf.predict(u, i)) ** 2
        base_se += (r - baseline) ** 2
    rmse = float(np.sqrt(se / len(holdout)))
    base_rmse = float(np.sqrt(base_se / len(holdout)))

    print('矩阵分解自测：')
    print('  训练样本 %d，留出 %d，隐维度 %d' % (len(train), len(holdout), latent))
    print('  损失 %.4f -> %.4f（下降 %.4f）' % (losses[0], losses[-1], losses[0] - losses[-1]))
    print('  留出集 RMSE = %.3f（均值基线 RMSE = %.3f）' % (rmse, base_rmse))
    print('  用户 0 推荐 top3 =', [i for i, _ in mf.recommend(0, top_n=3)])
