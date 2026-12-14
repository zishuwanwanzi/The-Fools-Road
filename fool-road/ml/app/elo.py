"""Elo 评分系统 —— 巅峰对决 / 竞技匹配的胜负评分。

根据对阵双方的当前评分与比赛结果，更新双方评分：
  - 预期胜率 E = 1 / (1 + 10^((Rb - Ra) / 400))
  - 新评分 = 旧评分 + K × (实际得分 - 预期得分)
高分者赢低分者变化小（符合预期），低分者爆冷则变化大（信息量大），
因此适合用于《愚者之路》巅峰对决的段位匹配与升降分。
"""
import numpy as np


def expected_score(rating_a, rating_b):
    """A 对 B 的预期得分（0~1，1 表示必赢）。"""
    return 1.0 / (1.0 + 10.0 ** ((rating_b - rating_a) / 400.0))


def update_elo(rating_a, rating_b, score_a, k=32):
    """按一场对局更新双方评分。

    参数：
        rating_a / rating_b：双方当前评分。
        score_a：A 的实际得分（1 胜、0 负、0.5 平）。
        k：K 因子，越大波动越大（新手/匹配赛可用更大的 K）。
    返回：
        (new_a, new_b)：更新后的双方评分。
    """
    ea = expected_score(rating_a, rating_b)
    score_b = 1.0 - score_a
    eb = 1.0 - ea
    new_a = rating_a + k * (score_a - ea)
    new_b = rating_b + k * (score_b - eb)
    return new_a, new_b


class EloSystem:
    """Elo 评分系统封装：管理多名玩家的评分表。"""

    def __init__(self, initial=1500, k=32):
        self.initial = initial
        self.k = k
        self.ratings = {}

    def add_player(self, player_id, rating=None):
        """登记一名玩家（默认初始评分），返回其评分。"""
        self.ratings[player_id] = self.initial if rating is None else float(rating)
        return self.ratings[player_id]

    def game(self, winner, loser, draw=False):
        """登记一场对局并更新评分；返回 (胜者新分, 负者新分)。"""
        ra = self.ratings.get(winner, self.initial)
        rb = self.ratings.get(loser, self.initial)
        score = 0.5 if draw else 1.0
        na, nb = update_elo(ra, rb, score, self.k)
        self.ratings[winner] = na
        self.ratings[loser] = nb
        return na, nb


def _demo():
    print('== Elo 评分演示 ==')
    ra, rb = 1500, 1500
    print(f'初始：A={ra}, B={rb}，A 预期胜率 = {expected_score(ra, rb):.3f}')
    ra, rb = update_elo(ra, rb, 1.0)   # A 胜
    print(f'A 胜后：A={ra:.1f}, B={rb:.1f}（平分选手，各 ±16）')

    # 高分胜低分：变化小
    hi, lo = 1800, 1200
    print(f'高分 {hi} 对低分 {lo}：预期胜率 = {expected_score(hi, lo):.3f}')
    h2, l2 = update_elo(hi, lo, 1.0)
    print(f'高分胜后：{h2:.1f} / {l2:.1f}（变化很小）')
    # 低分爆冷：变化大
    h3, l3 = update_elo(hi, lo, 0.0)
    print(f'低分爆冷胜后：{h3:.1f} / {l3:.1f}（变化很大）')

    print('\n== 多玩家匹配演示 ==')
    sys_ = EloSystem(k=32)
    sys_.add_player('克莱恩')
    sys_.add_player('阿蒙')
    sys_.add_player('梅迪奇')
    a, b = sys_.game('克莱恩', '阿蒙')
    print(f'克莱恩胜阿蒙：克莱恩={a:.1f}, 阿蒙={b:.1f}')
    a, b = sys_.game('克莱恩', '梅迪奇', draw=True)
    print(f'克莱恩平梅迪奇：克莱恩={a:.1f}, 梅迪奇={b:.1f}')
    print('最终评分表：', {k: round(v, 1) for k, v in sys_.ratings.items()})


if __name__ == '__main__':
    _demo()
