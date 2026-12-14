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
