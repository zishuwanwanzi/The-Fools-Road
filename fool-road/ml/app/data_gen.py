"""合成玩家答题序列生成器 —— 为「知识追踪（DKT）」提供可学习的训练 / 测试数据。

模拟逻辑：每个玩家有一个潜在能力值，每个知识点有一个难度；
答对概率 = sigmoid(能力 + 知识点难度 + 噪声)。这样正确率「既取决于知识点、又取决于玩家能力」，
DKT 可以从中学会用历史答题预测未来表现。
"""
import numpy as np

from .activations import sigmoid


def generate_students(num_skills=5, seq_len=20, num_students=200,
                      difficulty_spread=1.0, ability_spread=1.2, noise=0.4, seed=42):
    """生成学生答题序列。

    返回：
        (sequences, difficulties, num_skills)
        sequences：[[{'skill': int, 'correct': int}, ...], ...]
    """
    rng = np.random.default_rng(seed)
    difficulties = (rng.random(num_skills) - 0.5) * difficulty_spread * 2
    sequences = []

    for _ in range(num_students):
        ability = (rng.random() - 0.5) * ability_spread * 2
        seq = []
        for _ in range(seq_len):
            skill = int(rng.integers(0, num_skills))
            p = sigmoid(ability + difficulties[skill] + (rng.random() - 0.5) * noise)
            correct = 1 if rng.random() < p else 0
            seq.append({'skill': skill, 'correct': correct})
        sequences.append(seq)

    return sequences, difficulties, num_skills


def prediction_samples(sequences):
    """从序列中抽取「(历史, 下一题)」预测样本，用于评估预测质量。

    对每个序列，以每一步为界：历史 = 之前的交互，目标 = 当前交互。
    """
    samples = []
    for seq in sequences:
        for t in range(1, len(seq)):
            samples.append({
                'history': seq[:t],
                'target_skill': seq[t]['skill'],
                'target_correct': seq[t]['correct'],
            })
    return samples
