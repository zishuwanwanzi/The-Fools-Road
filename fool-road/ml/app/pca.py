"""主成分分析（PCA）—— NumPy 手写，含协方差、特征值分解、方差解释率与降维。

学习游戏语境：可把「玩家能力降维」用在这里——把玩家的多门学科成绩、
答题用时、连击等众多特征压缩成少数几个「主成分」，便于可视化能力雷达、
识别能力结构（偏科 / 均衡）或做下游聚类。

算法要点：
  - 中心化后计算协方差矩阵 C = Xcᵀ Xc / (n - 1)。
  - 对对称协方差做特征值分解（np.linalg.eigh），按特征值降序取主成分。
  - 特征值即各主成分方差，解释率 = 特征值 / 特征值总和，累积解释率用于定维数。
"""
import numpy as np


class PCA:
    def __init__(self, n_components=None):
        """n_components 为 None 时保留全部主成分，仅做去相关旋转。"""
        self.n_components = n_components

    def fit(self, X):
        """在训练集上计算均值、协方差矩阵的特征值与主成分方向。"""
        X = np.asarray(X, dtype=float)
        n, d = X.shape
        if n < 2:
            raise ValueError('PCA 至少需要 2 个样本')

        self.mean_ = X.mean(axis=0)
        Xc = X - self.mean_

        # 协方差矩阵（对称），用样本方差的无偏估计 n-1
        cov = (Xc.T @ Xc) / (n - 1)

        # eigh 保证特征值升序，取升序后反转得到降序
        eigvals, eigvecs = np.linalg.eigh(cov)
        order = np.argsort(eigvals)[::-1]
        self.eigenvalues_ = eigvals[order]
        self.components_ = eigvecs[:, order].T  # 每行是一个主成分方向

        total = float(self.eigenvalues_.sum())
        if total <= 0:
            self.explained_variance_ratio_ = np.zeros_like(self.eigenvalues_)
        else:
            self.explained_variance_ratio_ = self.eigenvalues_ / total
        self.cumulative_variance_ratio_ = np.cumsum(self.explained_variance_ratio_)
        return self

    def transform(self, X, n_components=None):
        """把样本投影到前 k 个主成分上，实现降维。"""
        X = np.asarray(X, dtype=float)
        k = n_components if n_components is not None else self.n_components
        if k is None:
            k = self.components_.shape[0]
        if k > self.components_.shape[0]:
            raise ValueError(f'请求主成分数 {k} 超过可用维度 {self.components_.shape[0]}')
        return (X - self.mean_) @ self.components_[:k].T

    def fit_transform(self, X, n_components=None):
        """一次完成拟合与降维。"""
        return self.fit(X).transform(X, n_components=n_components)


if __name__ == '__main__':
    # 合成 3 维「玩家能力」数据：前两维强线性相关，第三维是噪声
    rng = np.random.default_rng(42)
    x = rng.normal(0.0, 1.0, 200)
    y = 2.0 * x + rng.normal(0.0, 0.2, 200)
    z = rng.normal(0.0, 0.5, 200)
    X = np.column_stack([x, y, z])

    pca = PCA().fit(X)
    print('特征值:', np.round(pca.eigenvalues_, 4).tolist())
    print('各主成分方差解释率:', np.round(pca.explained_variance_ratio_, 4).tolist())
    print('累积方差解释率:', np.round(pca.cumulative_variance_ratio_, 4).tolist())

    Z = pca.transform(X, n_components=2)
    print('降维后形状:', Z.shape)
    print('前 2 维累积解释率:', round(float(pca.cumulative_variance_ratio_[1]), 4))
