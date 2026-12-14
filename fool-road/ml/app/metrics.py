"""评估指标。"""
import numpy as np


def auc_score(y_true, y_prob):
    """ROC 曲线下面积（AUC），用于评估二分类预测质量（DKT 预测答对 / 答错）。

    采用基于秩的精确计算：AUC = (正样本秩和 - 正样本数 * (正样本数 + 1) / 2) / (正样本数 * 负样本数)。
    """
    y_true = np.asarray(y_true, dtype=float)
    y_prob = np.asarray(y_prob, dtype=float)

    pos = int(np.sum(y_true == 1))
    neg = int(np.sum(y_true == 0))
    if pos == 0 or neg == 0:
        return 0.5

    # 用平均秩处理并列预测值（更稳健）
    order = np.argsort(y_prob, kind='mergesort')
    sorted_prob = y_prob[order]
    ranks = np.empty(len(y_prob), dtype=float)
    i = 0
    n = len(y_prob)
    while i < n:
        j = i
        while j + 1 < n and sorted_prob[j + 1] == sorted_prob[i]:
            j += 1
        avg_rank = (i + 1 + j + 1) / 2.0  # 1-based 平均秩
        ranks[order[i:j + 1]] = avg_rank
        i = j + 1

    sum_rank = float(np.sum(ranks[y_true == 1]))
    return (sum_rank - pos * (pos + 1) / 2.0) / (pos * neg)
