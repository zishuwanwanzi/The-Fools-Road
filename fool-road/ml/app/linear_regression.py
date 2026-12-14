"""线性回归（Linear Regression）—— NumPy 手写正规方程闭式解。

用于「学习游戏」中的玩家能力 / 得分回归：给定特征（练习时长、答题数、
答对率等），预测连续目标（如最终得分）。正规方程一步得到最小二乘解：

    w = (XᵀX)⁻¹ Xᵀ y     （X 已拼入全 1 的截距列）

用伪逆代替求逆以应对共线 / 奇异，均方误差（MSE）评估拟合质量。
"""
import numpy as np


class LinearRegression:
    """线性回归（含截距项，正规方程求解）。"""

    def fit(self, X, y):
        """用正规方程求最小二乘解，返回 self。"""
        X = np.asarray(X, dtype=float)
        y = np.asarray(y, dtype=float).ravel()
        # 拼截距列（全 1）
        Xb = np.hstack([np.ones((X.shape[0], 1)), X])
        # 伪逆求解，避免 XᵀX 奇异时数值不稳定
        self.w = np.linalg.pinv(Xb.T @ Xb) @ Xb.T @ y
        self.intercept_ = float(self.w[0])
        self.coef_ = self.w[1:]
        return self

    def predict(self, X):
        """预测连续目标值。"""
        X = np.asarray(X, dtype=float)
        Xb = np.hstack([np.ones((X.shape[0], 1)), X])
        return Xb @ self.w

    def mse(self, X, y):
        """均方误差：预测值与真实值差的平方均值。"""
        y = np.asarray(y, dtype=float).ravel()
        pred = self.predict(X)
        return float(np.mean((pred - y) ** 2))


if __name__ == '__main__':
    rng = np.random.default_rng(42)
    n = 200
    # 合成回归数据：最终得分 = 5 + 3*练习时长 - 2*错题数 + 噪声
    X = rng.normal(size=(n, 2))
    true_w = np.array([3.0, -2.0])
    y = 5.0 + X @ true_w + rng.normal(0.0, 0.5, size=n)

    model = LinearRegression()
    model.fit(X, y)
    err = model.mse(X, y)
    print(f'线性回归均方误差：{err:.4f}（噪声方差约 0.25，应接近）')
    print(f'恢复截距：{model.intercept_:.3f}（真实 5.0）')
    print(f'恢复系数：{[round(float(v), 3) for v in model.coef_]}（真实 [3.0, -2.0]）')
