"""深度知识追踪（Deep Knowledge Tracing, DKT）—— 基于 NumPy 手写 LSTM 的经典序列模型。

输入：玩家答题交互序列（每个交互 = 知识点编号 + 是否答对）。
输出：预测玩家在每个知识点上「下一题答对」的概率，即掌握度。
训练：LSTM 逐步处理交互，每一步用隐状态预测「下一交互的知识点」的正确率，交叉熵优化。

编码约定（经典 DKT）：每个交互编码为 2 * num_skills 维 one-hot——
答对用 skill + num_skills 位，答错用 skill 位。
"""
import numpy as np

from .activations import sigmoid
from .lstm import LSTM


class DKT:
    def __init__(self, num_skills, hidden_size, init_scale=0.1, seed=42):
        self.num_skills = num_skills
        self.hidden_size = hidden_size
        self.lstm = LSTM(num_skills * 2, hidden_size, init_scale, seed)
        rng = np.random.default_rng(seed + 1)
        self.Wy = rng.uniform(-init_scale, init_scale, (num_skills, hidden_size))
        self.by = np.zeros((num_skills, 1))

    def encode(self, skill, correct):
        """交互编码：one-hot，答对用 skill + num_skills 位，答错用 skill 位。"""
        v = np.zeros((self.num_skills * 2, 1))
        idx = skill + self.num_skills if correct else skill
        v[idx, 0] = 1.0
        return v

    def forward(self, interactions):
        """给定交互序列，返回每个时刻（含初始）对所有技能的预测概率。"""
        xs = [self.encode(it['skill'], 1 if it['correct'] else 0) for it in interactions]
        hs, caches = self.lstm.forward(xs)
        probs = [sigmoid(self.Wy @ h + self.by).ravel() for h in hs]
        return probs, caches

    def predict_mastery(self, interactions):
        """给定历史交互，返回当前各知识点掌握度（下一题答对概率）。"""
        if not interactions:
            return sigmoid(self.by).ravel()
        probs, _ = self.forward(interactions)
        return probs[-1]

    def predict_next(self, interactions, target_skill):
        """预测目标知识点「下一题答对」的概率。"""
        return float(self.predict_mastery(interactions)[target_skill])

    def train(self, sequences, epochs=100, lr=0.1, on_epoch=None):
        """训练模型。

        参数：
            sequences：交互序列列表，每个元素为 [{'skill': int, 'correct': bool}, ...]。
            epochs：训练轮数。
            lr：学习率。
            on_epoch：可选回调 on_epoch(epoch, avg_loss)。
        返回：
            每个 epoch 的平均交叉熵损失列表。
        """
        hidden = self.hidden_size
        num_skills = self.num_skills
        loss_history = []

        for e in range(epochs):
            d_wx = np.zeros_like(self.lstm.Wx)
            d_wh = np.zeros_like(self.lstm.Wh)
            d_b = np.zeros_like(self.lstm.b)
            d_wy = np.zeros_like(self.Wy)
            d_by = np.zeros_like(self.by)
            total_loss = 0.0
            total_steps = 0

            for seq in sequences:
                t_len = len(seq)
                if t_len < 2:
                    continue
                xs = [self.encode(it['skill'], 1 if it['correct'] else 0) for it in seq]
                hs, caches = self.lstm.forward(xs)
                dhs = [np.zeros((hidden, 1)) for _ in range(t_len)]

                for t in range(t_len - 1):
                    h = hs[t + 1]  # 处理完第 t 个交互后的隐状态
                    s = seq[t + 1]['skill']
                    c = 1.0 if seq[t + 1]['correct'] else 0.0

                    logit = self.Wy @ h + self.by
                    p = sigmoid(logit)
                    pred = float(p[s, 0])
                    total_loss += -c * np.log(pred + 1e-12) - (1 - c) * np.log(1 - pred + 1e-12)
                    total_steps += 1

                    d_logit = pred - c
                    # dL/dh_t = Wy[s]^T * d_logit
                    dhs[t] = dhs[t] + self.Wy[s:s + 1].T * d_logit
                    d_wy[s] += d_logit * h.ravel()
                    d_by[s, 0] += d_logit

                g = self.lstm.backward(caches, dhs)
                d_wx += g['dWx']
                d_wh += g['dWh']
                d_b += g['db']

            n = total_steps or 1
            self.lstm.Wx -= lr / n * d_wx
            self.lstm.Wh -= lr / n * d_wh
            self.lstm.b -= lr / n * d_b
            self.Wy -= lr / n * d_wy
            self.by -= lr / n * d_by

            avg = total_loss / n
            loss_history.append(avg)
            if on_epoch:
                on_epoch(e, avg)

        return loss_history
