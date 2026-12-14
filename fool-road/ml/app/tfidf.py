"""TF-IDF 文本向量化 —— 基于 NumPy 手写。

学习游戏语境：把题面、章节文案、玩家笔记等文本变成向量，
用于「相似题去重」「错题归因」「关键词提取」。

公式：
    TF(t, d)   = 词 t 在文档 d 中的出现次数
    IDF(t)     = log((1 + N) / (1 + DF(t))) + 1   （平滑版）
    TF-IDF     = TF * IDF，再对每个文档做 L2 归一化

只依赖 NumPy + 标准库。
"""
import numpy as np


class TfidfVectorizer:
    """把文档集合转成 TF-IDF 文档-词矩阵。"""

    def __init__(self, smooth=True):
        self.smooth = smooth
        self.vocab = {}     # 词 -> 列下标
        self.idf_ = None

    @staticmethod
    def _tokenize(doc):
        """分词：字符串按空白切分；也可直接传已分好的词列表。"""
        if isinstance(doc, str):
            return doc.split()
        return list(doc)

    def fit(self, docs):
        """建立词表并计算 IDF。"""
        vocab = {}
        for doc in docs:
            for token in self._tokenize(doc):
                if token not in vocab:
                    vocab[token] = len(vocab)
        self.vocab = vocab
        self._compute_idf(docs)
        return self

    def _compute_idf(self, docs):
        """计算每个词的逆文档频率 IDF。"""
        n = len(docs)
        df = np.zeros(len(self.vocab))
        for doc in docs:
            for token in set(self._tokenize(doc)):
                if token in self.vocab:
                    df[self.vocab[token]] += 1
        if self.smooth:
            self.idf_ = np.log((1 + n) / (1 + df)) + 1.0
        else:
            self.idf_ = np.log(n / (df + 1e-12))
        return self.idf_

    def transform(self, docs):
        """把文档转成 TF-IDF 矩阵（每行 L2 归一化）。"""
        n = len(docs)
        v = len(self.vocab)
        mat = np.zeros((n, v))
        for i, doc in enumerate(docs):
            tokens = self._tokenize(doc)
            if not tokens:
                continue
            tf = {}
            for t in tokens:
                if t in self.vocab:
                    tf[t] = tf.get(t, 0) + 1
            for t, count in tf.items():
                mat[i, self.vocab[t]] = count * self.idf_[self.vocab[t]]
            norm = np.linalg.norm(mat[i])
            if norm > 0:
                mat[i] = mat[i] / norm
        return mat

    def fit_transform(self, docs):
        """fit 后直接 transform，返回 TF-IDF 矩阵。"""
        return self.fit(docs).transform(docs)

    def get_feature_names(self):
        """按列顺序返回词表。"""
        return [w for w, _ in sorted(self.vocab.items(), key=lambda kv: kv[1])]


def cosine_similarity(a, b, eps=1e-12):
    """两个向量的余弦相似度。"""
    a = np.asarray(a, dtype=float)
    b = np.asarray(b, dtype=float)
    denom = np.linalg.norm(a) * np.linalg.norm(b)
    if denom < eps:
        return 0.0
    return float(np.dot(a, b) / denom)


def cosine_similarity_matrix(mat):
    """矩阵行两两余弦相似度。"""
    mat = np.asarray(mat, dtype=float)
    norms = np.linalg.norm(mat, axis=1, keepdims=True)
    norms[norms == 0] = 1.0
    normed = mat / norms
    return normed @ normed.T


def extract_keywords(vectorizer, doc, top_n=5):
    """关键词提取：返回单篇文档中 TF-IDF 权重最高的 top_n 个词及其权重。"""
    vec = vectorizer.transform([doc])[0]
    names = vectorizer.get_feature_names()
    order = np.argsort(-vec)
    return [(names[i], float(vec[i])) for i in order[:top_n] if vec[i] > 0]


if __name__ == '__main__':
    # 合成数据：三篇关于「序列」「晋升」「仪式」的题面文本（空格分词）。
    docs = [
        '序列 晋升 材料 灵性 仪式',
        '序列 材料 仪式 失控 灵性',
        '占卜 塔罗 命运 灵性 灰雾',
    ]

    vec = TfidfVectorizer()
    mat = vec.fit_transform(docs)
    sim = cosine_similarity_matrix(mat)

    print('TF-IDF 自测：')
    print('  词表大小 = %d，文档-词矩阵形状 = %s' % (len(vec.get_feature_names()), mat.shape))
    print('  文档 0 与文档 1 相似度 = %.3f（应较高）' % sim[0, 1])
    print('  文档 0 与文档 2 相似度 = %.3f（应较低）' % sim[0, 2])
    print('  文档 0 关键词 =', extract_keywords(vec, docs[0], top_n=3))
