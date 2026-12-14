"""协同过滤推荐（User-Based Collaborative Filtering）—— 基于 NumPy 手写。

学习游戏语境：把「玩家 × 题目」的得分 / 正确率看成评分矩阵，
找口味相近的玩家（都对同一批题目得分相似），再按邻居的历史表现
给当前玩家推荐「下一题 / 复习章节」。

核心步骤：
    1. 用户相似度：余弦相似度 / 皮尔逊相关系数（只在共同评过分的条目上计算）。
    2. 基于用户的加权评分预测：pred = 用户均值 + Σ sim * (邻居评分 - 邻居均值) / Σ |sim|。
    3. 冷启动兜底：新玩家没有历史评分时，退回「热门条目」推荐。

只依赖 NumPy + 标准库，评分矩阵中缺失值用 NaN 表示。
"""
import numpy as np


def cosine_similarity(a, b, eps=1e-12):
    """两个评分向量的余弦相似度（只在共同评过分的条目上计算，缺失为 NaN）。"""
    a = np.asarray(a, dtype=float)
    b = np.asarray(b, dtype=float)
    common = ~np.isnan(a) & ~np.isnan(b)
    if not np.any(common):
        return 0.0
    x = a[common]
    y = b[common]
    denom = np.linalg.norm(x) * np.linalg.norm(y)
    if denom < eps:
        return 0.0
    return float(np.dot(x, y) / denom)


def pearson_similarity(a, b):
    """两个评分向量的皮尔逊相关系数（均中心化，消除玩家打分松紧差异）。"""
    a = np.asarray(a, dtype=float)
    b = np.asarray(b, dtype=float)
    common = ~np.isnan(a) & ~np.isnan(b)
    if np.sum(common) < 2:
        return 0.0
    x = a[common]
    y = b[common]
    x = x - x.mean()
    y = y - y.mean()
    denom = np.linalg.norm(x) * np.linalg.norm(y)
    if denom < 1e-12:
        return 0.0
    return float(np.dot(x, y) / denom)


class CollaborativeFiltering:
    """基于用户的协同过滤推荐器。"""

    def __init__(self, ratings, seed=42):
        """参数：
            ratings：形状 (num_users, num_items) 的评分矩阵，NaN 表示未评分。
        """
        self.ratings = np.asarray(ratings, dtype=float)
        self.num_users, self.num_items = self.ratings.shape
        self.rng = np.random.default_rng(seed)

    def global_mean(self):
        """全体评分的均值（兜底基准）。"""
        vals = self.ratings[~np.isnan(self.ratings)]
        return float(vals.mean()) if vals.size else 0.0

    def user_mean(self, user):
        """某个玩家已评分条目的均值。"""
        vals = self.ratings[user]
        vals = vals[~np.isnan(vals)]
        return self.global_mean() if vals.size == 0 else float(vals.mean())

    def item_mean(self, item):
        """某个条目（题目 / 章节）被评分的均值。"""
        vals = self.ratings[:, item]
        vals = vals[~np.isnan(vals)]
        return self.global_mean() if vals.size == 0 else float(vals.mean())

    def _similarity(self, a, b, method):
        if method == 'pearson':
            return pearson_similarity(a, b)
        return cosine_similarity(a, b)

    def _similarity_vector(self, user, method):
        """计算指定用户与所有其他用户的相似度向量（自己置 0）。"""
        sims = np.zeros(self.num_users)
        for v in range(self.num_users):
            if v == user:
                continue
            sims[v] = self._similarity(self.ratings[user], self.ratings[v], method)
        return sims

    def predict(self, user, item, k=10, method='cosine'):
        """预测某玩家对某条目（题目 / 章节）的评分。

        加权评分预测：以用户均值为基准，叠加邻居对目标条目的偏离。
        邻居只取相似度 > 0 且评过该条目的 top-k。
        """
        if not np.isnan(self.ratings[user, item]):
            return float(self.ratings[user, item])

        sims = self._similarity_vector(user, method)
        rated = ~np.isnan(self.ratings[:, item])
        rated[user] = False
        if not np.any(rated):
            return self.item_mean(item)

        pos = (sims > 0) & rated
        if not np.any(pos):
            return self.item_mean(item)

        neighbor_ids = np.where(pos)[0]
        cand_sims = sims[neighbor_ids]
        cand_vals = self.ratings[neighbor_ids, item]
        order = np.argsort(-cand_sims)
        if k is not None:
            order = order[:k]

        s = cand_sims[order]
        r = cand_vals[order]
        ids = neighbor_ids[order]
        neighbor_means = np.array([self.user_mean(int(n)) for n in ids])

        wsum = np.abs(s).sum()
        if wsum == 0:
            return self.item_mean(item)
        pred = self.user_mean(user) + float(np.sum(s * (r - neighbor_means)) / wsum)
        return float(np.clip(pred, 1.0, 5.0))

    def popular_items(self, top_n=5):
        """热门条目兜底：综合「评分人数」与「平均分」排序，供冷启动使用。"""
        counts = np.sum(~np.isnan(self.ratings), axis=0)
        means = np.array([self.item_mean(i) for i in range(self.num_items)])
        score = means * np.log1p(counts)
        order = np.argsort(-score)[:top_n]
        return [(int(i), float(score[i])) for i in order]

    def recommend(self, user, k=10, top_n=5, method='cosine'):
        """给玩家推荐 top_n 个未评分条目；无历史评分的玩家走热门兜底。"""
        unrated = [i for i in range(self.num_items) if np.isnan(self.ratings[user, i])]
        if not unrated:
            return []
        if np.sum(~np.isnan(self.ratings[user])) < 1:
            return self.popular_items(top_n)
        scored = [(i, self.predict(user, i, k, method)) for i in unrated]
        scored.sort(key=lambda kv: kv[1], reverse=True)
        return scored[:top_n]


if __name__ == '__main__':
    # 合成数据：4 个「主题簇」，玩家偏爱某个主题，对该主题的题目打高分。
    rng = np.random.default_rng(0)
    num_users, num_items, num_topics = 40, 24, 4
    item_topics = np.arange(num_items) % num_topics   # 每个主题题目数均衡
    user_prefs = rng.integers(0, num_topics, num_users)

    true_ratings = np.full((num_users, num_items), np.nan)
    for u in range(num_users):
        for i in range(num_items):
            base = 4.5 if item_topics[i] == user_prefs[u] else 2.0
            if rng.random() < 0.9:
                true_ratings[u, i] = float(np.clip(base + rng.normal(0, 0.3), 1, 5))

    # 隐藏四成评分作为留出集，模拟「还没做的题」。
    train = true_ratings.copy()
    hide = rng.random(train.shape) < 0.4
    train[hide] = np.nan

    cf = CollaborativeFiltering(train)
    hits = 0
    total = 0
    for u in range(num_users):
        if np.isnan(train[u]).all():
            continue
        for item, _pred in cf.recommend(u, k=8, top_n=5):
            if not np.isnan(true_ratings[u, item]):
                total += 1
                if true_ratings[u, item] >= 4.0:
                    hits += 1

    print('协同过滤自测：')
    print('  矩阵形状 =', true_ratings.shape)
    print('  余弦相似度推荐命中率 = %.3f (%d/%d)' % (hits / total if total else 0.0, hits, total))

    # 冷启动：一个全新玩家（没有任何评分）走热门兜底。
    cold = np.full((1, num_items), np.nan)
    cold_cf = CollaborativeFiltering(cold)
    print('  冷启动热门兜底 top3 =', [i for i, _ in cold_cf.recommend(0, top_n=3)])
