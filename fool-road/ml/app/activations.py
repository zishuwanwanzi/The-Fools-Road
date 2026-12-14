"""激活函数 —— 神经网络前向 / 反向传播共用的非线性层。"""
import numpy as np


def sigmoid(x):
    """Sigmoid 激活：1 / (1 + e^-x)，输出 (0, 1)，用作二分类概率。"""
    return 1.0 / (1.0 + np.exp(-x))


def tanh(x):
    """双曲正切激活：输出 (-1, 1)。"""
    return np.tanh(x)
