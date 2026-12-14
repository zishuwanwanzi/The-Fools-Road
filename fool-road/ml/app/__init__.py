"""《愚者之路》AI 模型服务包。

子模块：
  activations  激活函数（sigmoid / tanh）
  lstm         NumPy 手写长短时记忆网络（前向 + BPTT）
  dkt          深度知识追踪模型（DKT）
  data_gen     合成玩家答题序列生成器
  metrics      评估指标（AUC）
  knn          K 近邻分类器
  naive_bayes  高斯朴素贝叶斯分类器
  decision_tree  决策树分类器（CART + 基尼系数）
  logistic_regression  逻辑回归（梯度下降）
  linear_regression    线性回归（正规方程）
  collaborative_filtering  协同过滤推荐（用户相似度 + 冷启动兜底）
  matrix_factorization     矩阵分解推荐（SGD 隐语义模型）
  content_based            内容推荐（物品特征向量 + 余弦相似度）
  tfidf                    TF-IDF 文本向量化（文档-词矩阵 + 关键词）
  spaced_repetition  间隔重复记忆算法（SM-2 / 莱特纳盒）
  irt          项目反应理论（IRT，能力与题目参数估计）
  graph        图算法（Dijkstra / A* / 拓扑排序）
  genetic_algorithm  遗传算法（自动组卷）
  elo          Elo 评分系统（巅峰对决匹配）
  schemas      FastAPI 请求 / 响应模型
  main         FastAPI 入口
"""
