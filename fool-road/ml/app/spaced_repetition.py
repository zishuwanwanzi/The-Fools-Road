"""间隔重复记忆算法 —— 错题 / 知识点的复习调度（类 SM-2 与莱特纳盒）。

用于《愚者之路》的错题复习与知识点巩固：根据玩家每次作答的「复习质量」，
动态更新下次复习间隔、熟练度（易度因子）与复习次数，并给出下次复习时间建议。

SM-2 更新规则：
  - 质量 q ∈ [0, 5]；q ≥ 3 视为「答对 / 记住」，否则「答错 / 遗忘」。
  - 答对：复习次数 +1；间隔按 1 → 6 → round(interval × ease) 递增。
  - 答错：复习次数清零，间隔回到 1 天。
  - 易度因子 ease 依据 q 微调，并设下限 1.3，避免间隔无限膨胀。

莱特纳盒（Leitner）：5 个盒子，新卡在 0 号盒；答对升盒、答错回 0 号盒，
复习间隔 = 2^盒号 天，直观实现「越熟越久、越生越勤」。
"""
from datetime import date, timedelta

import numpy as np


def sm2_update(repetitions, ease_factor, interval, quality):
    """SM-2 单次复习更新。

    参数：
        repetitions：当前复习次数（连续答对次数）。
        ease_factor：当前易度因子（熟练度，越大间隔增长越快）。
        interval：当前复习间隔（天）。
        quality：本次复习质量 0~5（≥3 表示答对）。
    返回：
        (repetitions, ease_factor, interval)：更新后的三元组。
    """
    quality = float(quality)
    if quality < 3:
        repetitions = 0
        interval = 1
    else:
        repetitions += 1
        if repetitions == 1:
            interval = 1
        elif repetitions == 2:
            interval = 6
        else:
            interval = round(interval * ease_factor)

    # 易度因子更新：答对越好越容易保留，答错越差扣得越多
    ease_factor = ease_factor + 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)
    ease_factor = max(1.3, ease_factor)
    return repetitions, ease_factor, interval


class SM2:
    """SM-2 间隔重复调度器（管理单个知识点或错题的记忆状态）。"""

    def __init__(self, initial_ease=2.5, min_ease=1.3):
        self.initial_ease = initial_ease
        self.min_ease = min_ease

    def new_state(self):
        """新建一条记忆状态：复习次数 0、易度因子初始值、间隔 0 天。"""
        return {
            'repetitions': 0,
            'ease_factor': self.initial_ease,
            'interval': 0,
        }

    def review(self, state, quality):
        """对一条记忆状态执行一次复习，原地更新并返回状态。"""
        reps, ease, interval = sm2_update(
            state['repetitions'], state['ease_factor'], state['interval'], quality,
        )
        state['repetitions'] = reps
        state['ease_factor'] = ease
        state['interval'] = interval
        return state

    def next_review_date(self, state, from_date=None):
        """给出下次复习日期建议（from_date 之后 interval 天）。"""
        base = from_date or date.today()
        return base + timedelta(days=state['interval'])


class LeitnerBox:
    """莱特纳盒：按「盒子编号」分层，答对升盒、答错回 0 号盒。"""

    def __init__(self, num_boxes=5):
        self.num_boxes = num_boxes

    def new_card(self):
        """新卡片从 0 号盒开始。"""
        return {'box': 0}

    def review(self, card, correct):
        """答对升盒（封顶 num_boxes-1），答错回 0 号盒。"""
        if correct:
            card['box'] = min(self.num_boxes - 1, card['box'] + 1)
        else:
            card['box'] = 0
        return card

    def interval_days(self, card):
        """当前卡片建议复习间隔 = 2^盒号 天。"""
        return 2 ** card['box']


def _demo():
    print('== 间隔重复（SM-2）演示 ==')
    sm2 = SM2()
    state = sm2.new_state()
    print('初始状态：', state)
    for i, q in enumerate([5, 4, 5, 5, 4, 2, 5, 5], start=1):
        sm2.review(state, q)
        print(f'第 {i} 次复习（质量 q={q}）：'
              f'复习次数={state["repetitions"]}, 间隔={state["interval"]} 天, '
              f'易度={state["ease_factor"]:.3f}, '
              f'下次复习={sm2.next_review_date(state)}')

    print('\n== 莱特纳盒演示 ==')
    lb = LeitnerBox(num_boxes=5)
    card = lb.new_card()
    for i, ok in enumerate([True, True, True, False, True], start=1):
        lb.review(card, ok)
        print(f'第 {i} 次复习（{"答对" if ok else "答错"}）：'
              f'盒号={card["box"]}, 间隔={lb.interval_days(card)} 天')


if __name__ == '__main__':
    _demo()
