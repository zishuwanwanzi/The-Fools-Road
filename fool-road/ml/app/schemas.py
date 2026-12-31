"""FastAPI 请求 / 响应模型（Pydantic v2）。"""
from pydantic import BaseModel, Field


class Interaction(BaseModel):
    """一次答题交互。"""
    skill: int = Field(..., ge=0, description='知识点编号')
    correct: bool = Field(..., description='是否答对')


class PredictRequest(BaseModel):
    """预测请求：给定历史交互序列，预测各知识点掌握度。"""
    interactions: list[Interaction] = Field(default_factory=list, description='历史答题交互序列')


class PredictResponse(BaseModel):
    """预测响应：各知识点掌握度（0~1，下一题答对概率）。"""
    ok: bool
    num_skills: int
    mastery: list[float]


class TrainRequest(BaseModel):
    """训练请求参数。"""
    num_skills: int = Field(8, ge=1, le=64, description='知识点数量')
    hidden_size: int = Field(16, ge=4, le=256, description='LSTM 隐层维度')
    num_students: int = Field(200, ge=1, le=100000, description='合成学生数')
    seq_len: int = Field(20, ge=2, le=200, description='每个学生的答题序列长度')
    epochs: int = Field(100, ge=1, le=1000, description='训练轮数')
    lr: float = Field(0.1, gt=0, le=10.0, description='学习率')
    seed: int = Field(42, description='随机种子')


class TrainResponse(BaseModel):
    """训练响应：损失曲线与 AUC。"""
    ok: bool
    num_skills: int
    hidden_size: int
    epochs: int
    final_loss: float
    loss_history: list[float]
    auc: float


# ===== IRT 自适应（本次接入） =====

class IrtResponse(BaseModel):
    """一次作答：难度 b（必填），区分度 a、猜测 c 可选。"""
    b: float = Field(..., description='题目难度')
    a: float = Field(1.0, gt=0, description='区分度')
    c: float = Field(0.0, ge=0, lt=1, description='猜测参数')
    correct: bool = Field(..., description='是否答对')


class IrtUpdateRequest(BaseModel):
    theta: float = Field(0.0, description='当前能力估计')
    responses: list[IrtResponse] = Field(default_factory=list, description='作答记录')
    lr: float = Field(0.1, gt=0, le=1.0, description='学习率')
    epochs: int = Field(20, ge=1, le=500, description='迭代轮数')


class IrtUpdateResponse(BaseModel):
    ok: bool
    theta: float


class IrtNextRequest(BaseModel):
    theta: float = Field(0.0, description='当前能力估计')
    difficulties: list[float] = Field(..., min_length=1, description='可选难度列表')
    targetProb: float = Field(0.7, gt=0, lt=1, description='目标答对概率')


class IrtNextResponse(BaseModel):
    ok: bool
    difficulty: float | None
    probability: float | None


# ===== 异常检测（隔离森林 / LOF） =====

class AnomalyRequest(BaseModel):
    points: list[list[float]] = Field(..., min_length=1, description='样本特征矩阵')
    method: str = Field('isolation', description='isolation | lof')
    nNeighbors: int = Field(20, ge=1, le=200, description='LOF 邻居数')
    nEstimators: int = Field(100, ge=1, le=500, description='隔离森林树数')
    maxSamples: int = Field(256, ge=1, le=4096, description='每棵树子采样数')
    contamination: float = Field(0.1, gt=0, lt=1, description='预期异常比例')
    threshold: float | None = Field(None, description='判定阈值（为空则用模型默认）')
    seed: int = Field(42, description='随机种子')


class AnomalyResponse(BaseModel):
    ok: bool
    method: str
    scores: list[float]
    labels: list[int]


# ===== TF-IDF 相似推荐 =====

class SimilarItem(BaseModel):
    id: str
    tokens: list[str] = Field(default_factory=list)


class SimilarRequest(BaseModel):
    items: list[SimilarItem] = Field(default_factory=list)
    targetId: str
    topN: int = Field(5, ge=1, le=50)


class SimilarResult(BaseModel):
    id: str
    score: float


class SimilarResponse(BaseModel):
    ok: bool
    list: list[SimilarResult]


# ===== 矩阵分解推荐 =====

class MfRequest(BaseModel):
    ratings: list[list[float]] = Field(default_factory=list, description='[userIndex, itemIndex, rating]')
    numUsers: int = Field(..., ge=1)
    numItems: int = Field(..., ge=1)
    targetUser: int = Field(..., ge=0)
    topN: int = Field(5, ge=1, le=50)
    exclude: list[int] = Field(default_factory=list)
    epochs: int = Field(40, ge=1, le=300)
    latentDim: int = Field(8, ge=1, le=64)
    seed: int = Field(42)


class MfResult(BaseModel):
    index: int
    score: float


class MfResponse(BaseModel):
    ok: bool
    list: list[MfResult]


# ===== 遗传算法自动组卷 =====

class PaperRequest(BaseModel):
    scores: list[float] = Field(..., min_length=1)
    difficulties: list[float] = Field(..., min_length=1)
    targetScore: float = Field(..., gt=0)
    targetDifficulty: float = Field(..., ge=0, le=1)
    popSize: int = Field(50, ge=4, le=300)
    generations: int = Field(80, ge=1, le=500)
    seed: int = Field(42)
    diffWeight: float = Field(1.0, ge=0)


class PaperResponse(BaseModel):
    ok: bool
    selected: list[int]
    totalScore: float
    weightedDifficulty: float


# ===== KMeans 聚类 / PCA 降维 =====

class KmeansRequest(BaseModel):
    points: list[list[float]] = Field(..., min_length=1)
    k: int = Field(3, ge=1, le=20)
    maxIter: int = Field(200, ge=1, le=1000)
    seed: int = Field(42)


class KmeansResponse(BaseModel):
    ok: bool
    labels: list[int]
    centroids: list[list[float]]
    inertia: float


class PcaRequest(BaseModel):
    points: list[list[float]] = Field(..., min_length=2)
    components: int = Field(2, ge=1, le=20)


class PcaResponse(BaseModel):
    ok: bool
    coordinates: list[list[float]]
    explainedVarianceRatio: list[float]
