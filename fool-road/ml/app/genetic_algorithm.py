"""遗传算法（GA）—— 用于自动组卷等组合优化问题。

流程：种群初始化 → 适应度评估 → 轮盘赌选择 → 交叉 → 变异 → 精英保留。
以「自动组卷」为例：从题库中挑一个子集，使总分、难度尽量逼近目标，
适应度越高表示越贴近组卷要求。算法框架通用，替换 fitness_fn 即可求解其他组合优化。
"""
import numpy as np


class GeneticAlgorithm:
    """通用遗传算法框架（二进制编码）。"""

    def __init__(self, fitness_fn, gene_length, pop_size=60,
                 crossover_rate=0.8, mutation_rate=0.05, elite_size=2, seed=42):
        self.fitness_fn = fitness_fn
        self.gene_length = gene_length
        self.pop_size = pop_size
        self.crossover_rate = crossover_rate
        self.mutation_rate = mutation_rate
        self.elite_size = elite_size
        self.rng = np.random.default_rng(seed)
        self.population = self.rng.integers(0, 2, size=(pop_size, gene_length))

    def _fitness(self, population):
        return np.array([self.fitness_fn(ind) for ind in population])

    def _select_roulette(self, fitness):
        """轮盘赌选择：按适应度占比随机选一个个体下标。"""
        f = fitness - fitness.min()
        total = f.sum()
        if total <= 0:
            f = np.ones_like(fitness)
            total = f.sum()
        probs = f / total
        return int(self.rng.choice(len(fitness), p=probs))

    def _crossover(self, p1, p2):
        """单点交叉：随机切点，交换两父代片段产生两个子代。"""
        if self.rng.random() > self.crossover_rate:
            return p1.copy(), p2.copy()
        point = int(self.rng.integers(1, self.gene_length))
        c1 = np.concatenate([p1[:point], p2[point:]])
        c2 = np.concatenate([p2[:point], p1[point:]])
        return c1, c2

    def _mutate(self, gene):
        """逐位变异：以 mutation_rate 概率翻转每一位。"""
        mask = self.rng.random(self.gene_length) < self.mutation_rate
        mutated = gene.copy()
        mutated[mask] = 1 - mutated[mask]
        return mutated

    def run(self, generations):
        """运行遗传算法，返回 (最优个体, 最优适应度, 每代最优适应度历史)。"""
        history = []
        best_ind = None
        best_fit = -np.inf
        for _ in range(generations):
            fitness = self._fitness(self.population)
            order = np.argsort(-fitness)
            gen_best = float(fitness[order[0]])
            history.append(gen_best)
            if gen_best > best_fit:
                best_fit = gen_best
                best_ind = self.population[order[0]].copy()

            # 精英保留：直接保留最优个体进入下一代
            next_pop = [self.population[i].copy() for i in order[:self.elite_size]]
            while len(next_pop) < self.pop_size:
                i = self._select_roulette(fitness)
                j = self._select_roulette(fitness)
                c1, c2 = self._crossover(self.population[i], self.population[j])
                next_pop.append(self._mutate(c1))
                if len(next_pop) < self.pop_size:
                    next_pop.append(self._mutate(c2))
            self.population = np.array(next_pop)
        return best_ind, best_fit, history


class PaperComposer:
    """自动组卷问题定义：给定题库（每题分数与难度），选出目标总分、目标难度的子集。"""

    def __init__(self, scores, difficulties, target_score, target_difficulty,
                 diff_weight=1.0):
        self.scores = np.asarray(scores, dtype=float)
        self.difficulties = np.asarray(difficulties, dtype=float)
        self.target_score = float(target_score)
        self.target_difficulty = float(target_difficulty)
        self.diff_weight = diff_weight

    def fitness(self, genes):
        """适应度：负的偏差。分数差 + 难度差（按目标总分换算），越接近 0 越好。"""
        genes = np.asarray(genes)
        total_score = float(genes @ self.scores)
        if total_score <= 0:
            return -1e9
        # 难度按分数加权平均
        weighted_diff = float(genes @ (self.scores * self.difficulties)) / total_score
        score_dev = abs(total_score - self.target_score)
        diff_dev = abs(weighted_diff - self.target_difficulty)
        return -(score_dev + self.diff_weight * diff_dev * self.target_score)

    def summarize(self, genes):
        """返回所选子集的总分与加权平均难度，用于验收。"""
        genes = np.asarray(genes)
        total_score = float(genes @ self.scores)
        if total_score > 0:
            weighted_diff = float(genes @ (self.scores * self.difficulties)) / total_score
        else:
            weighted_diff = 0.0
        return total_score, weighted_diff


def _demo():
    print('== 遗传算法自动组卷演示 ==')
    rng = np.random.default_rng(42)
    num_questions = 120
    scores = rng.choice([10.0, 20.0, 50.0], size=num_questions)   # 简单/中档/难题
    difficulties = rng.uniform(0.1, 0.9, num_questions)           # 难度 0~1

    composer = PaperComposer(scores, difficulties, target_score=500.0, target_difficulty=0.5)
    ga = GeneticAlgorithm(composer.fitness, num_questions, pop_size=80,
                          crossover_rate=0.8, mutation_rate=0.02, elite_size=2, seed=42)
    best, best_fit, history = ga.run(generations=200)

    total, diff = composer.summarize(best)
    print(f'最优适应度 = {best_fit:.2f}（偏差 0 为完美）')
    print(f'组卷结果：总分 = {total:.0f}（目标 500），加权难度 = {diff:.3f}（目标 0.5）')
    print(f'入选题目数 = {int(best.sum())} / {num_questions}')
    print(f'适应度历史（前 5 代）: {[round(v, 1) for v in history[:5]]}')
    print(f'适应度历史（末 5 代）: {[round(v, 1) for v in history[-5:]]}')


if __name__ == '__main__':
    _demo()
