"""基于内容的推荐（Content-Based Recommendation）—— 基于 NumPy 手写。

学习游戏语境：每道题 / 每个章节都有特征向量（知识点、难度、章节、题型等）。
给玩家推荐时，先看他做过的题（或错过的题），再按特征余弦相似度找「相似的题 /
复习章节」，实现「同类题强化」或「相似题去重」。

核心：物品特征向量 + 余弦相似度 + 基于物品的推荐（Item-Based）。
只依赖 NumPy + 标准库。
"""
import numpy as np


def cosine_similarity(a, b, eps=1e-12):
    """两个向量的余弦相似度。"""
    a = np.asarray(a, dtype=float)
    b = np.asarray(b, dtype=float)
    denom = np.linalg.norm(a) * np.linalg.norm(b)
    if denom < eps:
        return 0.0
    return float(np.dot(a, b) / denom)


class ContentBasedRecommender:
    """基于物品特征的推荐器。"""

    def __init__(self, item_ids, features):
        """参数：
            item_ids：条目 id 列表，长度 num_items。
            features：形状 (num_items, dim) 的特征矩阵，行对应 item_ids。
        """
        self.item_ids = list(item_ids)
        self.features = np.asarray(features, dtype=float)
        self.id_to_idx = {item: idx for idx, item in enumerate(self.item_ids)}

    def similarity(self, item_a, item_b):
        """两个条目的特征余弦相似度。"""
        a = self.id_to_idx[item_a]
        b = self.id_to_idx[item_b]
        return cosine_similarity(self.features[a], self.features[b])

    def similarity_matrix(self):
        """条目两两相似度矩阵（L2 归一化后点积）。"""
        norms = np.linalg.norm(self.features, axis=1, keepdims=True)
        norms[norms == 0] = 1.0
        normed = self.features / norms
        return normed @ normed.T

    def similar_items(self, item_id, top_n=5):
        """基于物品推荐：返回与给定条目最相似的 top_n 个条目（不含自身）。"""
        idx = self.id_to_idx[item_id]
        sims = self.similarity_matrix()[idx]
        order = np.argsort(-sims)
        result = []
        for j in order:
            if j == idx:
                continue
            result.append((self.item_ids[j], float(sims[j])))
            if len(result) >= top_n:
                break
        return result

    def recommend(self, liked_items, top_n=5, exclude=None):
        """基于物品推荐：汇总玩家做过 / 喜欢的条目，推荐最相似的新条目。

        对每个 liked_item，累加它与候选条目的相似度作为候选得分，
        排除已交互（liked_items 与 exclude），返回 top_n。
        """
        liked_idx = [self.id_to_idx[i] for i in liked_items if i in self.id_to_idx]
        if not liked_idx:
            return []
        sim_mat = self.similarity_matrix()
        # 候选得分 = 各 liked 条目与候选相似度之和
        scores = sim_mat[liked_idx].sum(axis=0)
        blocked = set(liked_idx)
        if exclude:
            blocked.update(self.id_to_idx[i] for i in exclude if i in self.id_to_idx)
        for b in blocked:
            scores[b] = -np.inf
        order = np.argsort(-scores)
        result = []
        for j in order:
            if j in blocked:
                continue
            result.append((self.item_ids[j], float(scores[j])))
            if len(result) >= top_n:
                break
        return result


if __name__ == '__main__':
    # 合成数据：4 个主题簇，簇内条目特征相近（用于「同类题强化」）。
    rng = np.random.default_rng(0)
    num_items, dim, num_topics = 24, 6, 4
    item_ids = [i for i in range(num_items)]
    topic_of_item = np.arange(num_items) % num_topics   # 每个主题题目数均衡
    # 每个主题一个中心，条目特征 = 中心 + 噪声
    centers = rng.normal(0, 1.0, (num_topics, dim))
    features = np.array([centers[topic_of_item[i]] + rng.normal(0, 0.3, dim)
                         for i in range(num_items)])

    rec = ContentBasedRecommender(item_ids, features)

    # 玩家做过主题 1 的若干题，看推荐是否命中同主题的其他题。
    liked = [i for i in item_ids if topic_of_item[i] == 1][:3]
    recs = rec.recommend(liked, top_n=5)
    hits = sum(1 for i, _ in recs if topic_of_item[i] == 1)

    print('内容推荐自测：')
    print('  条目数 = %d，特征维度 = %d，主题簇 = %d' % (num_items, dim, num_topics))
    print('  玩家已做 %d 道主题 1 的题，推荐命中同主题 %d/5' % (len(liked), hits))
    print('  相似题 top3（题 id, 相似度）:', rec.similar_items(liked[0], top_n=3))
