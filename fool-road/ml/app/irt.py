"""项目反应理论（IRT）—— 自适应难度与玩家能力估计。

用于《愚者之路》的「自适应出题」：把每道题抽象为难度 b、区分度 a、猜测参数 c，
把玩家抽象为能力 θ，用三参数逻辑斯蒂模型描述答对概率：

    P(θ) = c + (1 - c) / (1 + exp(-a(θ - b)))

- 二参数模型（2PL）：c = 0；若再固定 a = 1 则退化为 Rasch 模型。
- 估计能力：给定题目参数与作答结果，用最大似然（梯度上升）估计玩家能力 θ。
- 估计题目参数：给定一批能力已知的作答样本，估计单题的区分度 a 与难度 b。
"""
import numpy as np

from .activations import sigmoid


def irt_probability(theta, a, b, c=0.0):
    """三参数逻辑斯蒂模型答对概率。

    支持标量或数组 theta（a、b、c 可为标量或与 theta 同形的数组），
    返回与 theta 同形的概率值。
    """
    z = np.clip(a * (theta - b), -60, 60)
    return c + (1 - c) * sigmoid(z)


def irt_log_likelihood(theta, a, b, c, responses):
    """给定题目参数与作答结果，计算能力 θ 的对数似然。"""
    p = np.clip(irt_probability(theta, a, b, c), 1e-9, 1 - 1e-9)
    r = np.asarray(responses, dtype=float)
    return float(np.sum(r * np.log(p) + (1 - r) * np.log(1 - p)))


def estimate_ability(responses, a, b, c, theta0=0.0, lr=0.1, iters=2000, tol=1e-7):
    """用最大似然（梯度上升）估计玩家能力 θ。

    对数似然对 θ 的梯度：
        dL/dθ = Σ (r - P) / (P(1-P)) · dP/dθ
    其中 dP/dθ = (1-c)·Q(1-Q)·a，Q = sigmoid(a(θ-b))。
    """
    a = np.asarray(a, dtype=float)
    b = np.asarray(b, dtype=float)
    c = np.asarray(c, dtype=float)
    r = np.asarray(responses, dtype=float)
    theta = float(theta0)
    for _ in range(iters):
        z = a * (theta - b)
        q = sigmoid(z)
        p = np.clip(c + (1 - c) * q, 1e-9, 1 - 1e-9)
        dp = (1 - c) * q * (1 - q) * a
        grad = float(np.sum((r - p) / (p * (1 - p)) * dp))
        theta += lr * grad
        if abs(grad) < tol:
            break
    return theta


def estimate_item(responses, thetas, a0, b0, c0=0.0, lr=0.5, iters=5000, tol=1e-7):
    """给定一批能力已知的作答样本，用最大似然估计单个题目的区分度 a 与难度 b。

    参数：
        responses：与 thetas 逐一对齐的作答结果（0/1）。
        thetas：作答者的能力值（向量）。
        a0 / b0 / c0：参数初值；c（猜测参数）通常由题型先验给定，默认固定不估计。
    梯度：dP/da = (1-c)·Q(1-Q)·(θ-b)，dP/db = -(1-c)·Q(1-Q)·a，再乘 (r-P)/(P(1-P))。
    梯度按样本数平均后再更新，避免大批量样本时步长过大发散。
    """
    thetas = np.asarray(thetas, dtype=float)
    r = np.asarray(responses, dtype=float)
    n = len(thetas)
    a = float(a0)
    b = float(b0)
    c = float(c0)
    for _ in range(iters):
        z = np.clip(a * (thetas - b), -60, 60)
        q = sigmoid(z)
        p = np.clip(c + (1 - c) * q, 1e-9, 1 - 1e-9)
        factor = (r - p) / (p * (1 - p))
        dp_da = (1 - c) * q * (1 - q) * (thetas - b)
        dp_db = -(1 - c) * q * (1 - q) * a
        grad_a = float(np.sum(factor * dp_da)) / n
        grad_b = float(np.sum(factor * dp_db)) / n
        a += lr * grad_a
        b += lr * grad_b
        if abs(grad_a) < tol and abs(grad_b) < tol:
            break
    return a, b


class IRT:
    """IRT 便捷封装：持有一组题目的参数，用于估计玩家能力。"""

    def __init__(self, difficulties, discriminations, guesses):
        self.b = np.asarray(difficulties, dtype=float)
        self.a = np.asarray(discriminations, dtype=float)
        self.c = np.asarray(guesses, dtype=float)

    def probability(self, theta):
        """给定能力 θ，返回每道题的答对概率向量。"""
        return irt_probability(theta, self.a, self.b, self.c)

    def fit_ability(self, responses, theta0=0.0, **kwargs):
        """根据作答结果估计能力 θ。"""
        return estimate_ability(responses, self.a, self.b, self.c, theta0=theta0, **kwargs)


def online_theta_update(theta, responses, lr=0.1, epochs=20):
    """在线能力更新（梯度上升），与服务端 JS 的 estimateTheta 口径一致。

    参数：
        theta：当前能力估计值。
        responses：作答记录列表，每项含 b（难度）以及可选 a（区分度，默认 1）、
                   c（猜测参数，默认 0）、correct（是否答对）。
        lr / epochs：学习率与迭代轮数。
    返回：更新后的能力 θ。
    """
    t = float(theta)
    if not responses:
        return t
    for _ in range(max(0, int(epochs))):
        grad = 0.0
        for r in responses:
            a = float(r.get('a', 1.0))
            b = float(r.get('b', r.get('difficulty', 0.0)))
            g = float(r.get('c', 0.0))
            exp_term = float(np.exp(-a * (t - b)))
            p = g + (1.0 - g) / (1.0 + exp_term)
            p = min(max(p, 1e-9), 1.0 - 1e-9)
            dp = (1.0 - g) * a * exp_term / ((1.0 + exp_term) ** 2)
            correct = bool(r.get('correct', False))
            grad += dp / p if correct else -dp / (1.0 - p)
        t += lr * grad / len(responses)
    return float(t)


def select_next_difficulty(theta, difficulties, target_prob=0.7):
    """从难度列表里选出「答对概率最接近 target_prob」的难度。"""
    if not difficulties:
        return None, None
    best = difficulties[0]
    best_gap = float('inf')
    best_p = 0.0
    for d in difficulties:
        p = float(irt_probability(theta, 1.0, d, 0.0))
        gap = abs(p - target_prob)
        if gap < best_gap:
            best_gap = gap
            best = d
            best_p = p
    return best, best_p


def _demo():
    print('== IRT 能力估计演示 ==')
    rng = np.random.default_rng(42)
    true_theta = 1.0
    num_items = 40
    a = rng.uniform(0.8, 2.0, num_items)          # 区分度
    b = rng.uniform(-2.0, 2.0, num_items)          # 难度
    c = np.full(num_items, 0.25)                   # 四选一蒙对概率
    p = irt_probability(true_theta, a, b, c)
    responses = (rng.random(num_items) < p).astype(float)
    theta_hat = estimate_ability(responses, a, b, c)
    print(f'真实能力 θ={true_theta}，估计能力 θ̂={theta_hat:.4f}，误差={abs(theta_hat - true_theta):.4f}')

    # 单题参数估计：用一批能力已知的「学生」作答，估计该题的 a、b
    item_a, item_b, item_c = 1.6, -0.4, 0.25
    rng2 = np.random.default_rng(7)
    thetas = rng2.normal(0.0, 1.0, 2000)
    p_item = irt_probability(
        thetas,
        np.full_like(thetas, item_a),
        np.full_like(thetas, item_b),
        np.full_like(thetas, item_c),
    )
    resp_item = (rng2.random(len(thetas)) < p_item).astype(float)
    a_hat, b_hat = estimate_item(resp_item, thetas, a0=1.0, b0=0.0, c0=item_c)
    print(f'真实参数 a={item_a}, b={item_b}；估计 â={a_hat:.3f}, b̂={b_hat:.3f}')

    # 二参数模型：c=0，θ=b 时答对概率恰为 0.5
    p2 = irt_probability(0.0, np.array([1.0]), np.array([0.0]), np.array([0.0]))
    print(f'二参数模型 θ=0, b=0, a=1 时答对概率 P={p2[0]:.3f}（应为 0.5）')


if __name__ == '__main__':
    _demo()
