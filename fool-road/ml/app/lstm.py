"""长短时记忆网络（LSTM）—— NumPy 手写，含前向传播与沿时间反向传播（BPTT）。

这是「深度知识追踪（DKT）」的核心：DKT 用 LSTM 对玩家答题序列建模，
预测下一题的正确率。门控公式（经典 LSTM，四门合并为一个仿射变换）：

    gates = Wx @ x + Wh @ h + b              # 形状 (4H, 1)
    i = sigmoid(gates[0:H])   遗忘门 f = sigmoid(gates[H:2H])
    o = sigmoid(gates[2H:3H]) 候选值 g = tanh(gates[3H:4H])
    c_t = f ⊙ c_{t-1} + i ⊙ g
    h_t = o ⊙ tanh(c_t)

本模块不依赖任何深度学习框架，仅用 NumPy，便于教学与复现。
"""
import numpy as np

from .activations import sigmoid


class LSTM:
    def __init__(self, input_size, hidden_size, init_scale=0.1, seed=42):
        self.input_size = input_size
        self.hidden_size = hidden_size
        rng = np.random.default_rng(seed)
        self.Wx = rng.uniform(-init_scale, init_scale, (4 * hidden_size, input_size))
        self.Wh = rng.uniform(-init_scale, init_scale, (4 * hidden_size, hidden_size))
        self.b = np.zeros((4 * hidden_size, 1))

    def forward(self, xs):
        """前向传播。

        参数：
            xs：输入列向量数组，每个形状 (input_size, 1)。
        返回：
            hs：各时刻隐状态（含初始零状态），长度 = len(xs) + 1。
            caches：每个时间步的门控与状态缓存，供反向传播使用。
        """
        h = np.zeros((self.hidden_size, 1))
        c = np.zeros((self.hidden_size, 1))
        hs = [h.copy()]
        caches = []

        for x in xs:
            gates = self.Wx @ x + self.Wh @ h + self.b
            i = sigmoid(gates[0:self.hidden_size])
            f = sigmoid(gates[self.hidden_size:2 * self.hidden_size])
            o = sigmoid(gates[2 * self.hidden_size:3 * self.hidden_size])
            g = np.tanh(gates[3 * self.hidden_size:4 * self.hidden_size])

            c_new = f * c + i * g
            h_new = o * np.tanh(c_new)

            caches.append({
                'x': x.copy(),
                'hPrev': h.copy(),
                'cPrev': c.copy(),
                'i': i.copy(),
                'f': f.copy(),
                'o': o.copy(),
                'g': g.copy(),
                'c': c_new.copy(),
            })
            h = h_new
            c = c_new
            hs.append(h.copy())

        return hs, caches

    def backward(self, caches, dhs):
        """沿时间反向传播（BPTT）。

        参数：
            caches：forward 返回的门控缓存。
            dhs：各时刻隐状态的输出梯度，长度 = len(caches)。
        返回：
            {'dWx', 'dWh', 'db', 'dxs'} —— 参数梯度与输入梯度。
        """
        dWx = np.zeros_like(self.Wx)
        dWh = np.zeros_like(self.Wh)
        db = np.zeros_like(self.b)
        dxs = []
        d_h_next = np.zeros((self.hidden_size, 1))
        d_c_next = np.zeros((self.hidden_size, 1))

        for t in range(len(caches) - 1, -1, -1):
            cc = caches[t]
            d_h = dhs[t] + d_h_next
            tanh_c = np.tanh(cc['c'])

            # 输出门梯度：h_t = o ⊙ tanh(c_t)
            d_o = d_h * tanh_c * cc['o'] * (1 - cc['o'])
            # 细胞状态梯度
            d_c = d_c_next + d_h * cc['o'] * (1 - tanh_c ** 2)
            # 三个门 + 候选值梯度
            d_i = d_c * cc['g'] * cc['i'] * (1 - cc['i'])
            d_f = d_c * cc['cPrev'] * cc['f'] * (1 - cc['f'])
            d_g = d_c * cc['i'] * (1 - cc['g'] ** 2)
            d_gates = np.vstack([d_i, d_f, d_o, d_g])

            dWx += d_gates @ cc['x'].T
            dWh += d_gates @ cc['hPrev'].T
            db += d_gates

            d_h_next = self.Wh.T @ d_gates
            d_c_next = d_c * cc['f']
            dxs.insert(0, self.Wx.T @ d_gates)

        return {'dWx': dWx, 'dWh': dWh, 'db': db, 'dxs': dxs}

    def step(self, x, h_prev, c_prev):
        """单步推理（用于预测，不复用缓存）。"""
        gates = self.Wx @ x + self.Wh @ h_prev + self.b
        i = sigmoid(gates[0:self.hidden_size])
        f = sigmoid(gates[self.hidden_size:2 * self.hidden_size])
        o = sigmoid(gates[2 * self.hidden_size:3 * self.hidden_size])
        g = np.tanh(gates[3 * self.hidden_size:4 * self.hidden_size])
        c_new = f * c_prev + i * g
        h_new = o * np.tanh(c_new)
        return h_new, c_new
