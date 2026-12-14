"""《愚者之路》AI 模型服务 —— FastAPI 入口。

独立于 Node 后端部署（默认端口 8001），通过内网 HTTP 提供模型训练与推理：

    GET  /health        健康检查
    POST /dkt/train     训练 DKT 知识追踪模型（合成数据），返回损失曲线与 AUC
    POST /dkt/predict   给定答题交互序列，预测各知识点掌握度

模型为内存单例：训练后更新，predict 使用最新模型；生产可替换为持久化权重文件。
启动方式：uvicorn app.main:app --host 0.0.0.0 --port 8001
"""
import os

from fastapi import FastAPI, HTTPException

from .dkt import DKT
from .data_gen import generate_students, prediction_samples
from .metrics import auc_score
from .schemas import PredictRequest, PredictResponse, TrainRequest, TrainResponse

app = FastAPI(title='愚者之路 AI 模型服务', version='0.1.0')

# 默认模型（8 门学科），惰性训练
_model: DKT | None = None
_default_num_skills = int(os.environ.get('ML_NUM_SKILLS', '8'))
_default_hidden_size = int(os.environ.get('ML_HIDDEN_SIZE', '16'))


def get_model(num_skills: int, hidden_size: int) -> DKT:
    """获取（必要时重建）内存单例模型。"""
    global _model
    if _model is None or _model.num_skills != num_skills or _model.hidden_size != hidden_size:
        _model = DKT(num_skills, hidden_size)
    return _model


@app.get('/health')
def health():
    return {
        'ok': True,
        'service': 'ml',
        'model': {'num_skills': _model.num_skills, 'hidden_size': _model.hidden_size} if _model else None,
    }


@app.post('/dkt/train', response_model=TrainResponse)
def train(req: TrainRequest):
    """训练 DKT 模型：用合成数据训练，再用同分布新数据评估 AUC。"""
    model = get_model(req.num_skills, req.hidden_size)
    sequences, _, _ = generate_students(
        num_skills=req.num_skills,
        seq_len=req.seq_len,
        num_students=req.num_students,
        seed=req.seed,
    )
    loss_history = model.train(sequences, epochs=req.epochs, lr=req.lr)

    # 评估：换一个种子生成新数据，计算预测 AUC
    eval_seq, _, _ = generate_students(
        num_skills=req.num_skills,
        seq_len=req.seq_len,
        num_students=min(200, max(50, req.num_students)),
        seed=req.seed + 999,
    )
    samples = prediction_samples(eval_seq)
    y_true = [s['target_correct'] for s in samples]
    y_prob = [model.predict_next(s['history'], s['target_skill']) for s in samples]
    a = auc_score(y_true, y_prob)

    return {
        'ok': True,
        'num_skills': req.num_skills,
        'hidden_size': req.hidden_size,
        'epochs': req.epochs,
        'final_loss': round(loss_history[-1], 6),
        'loss_history': [round(v, 6) for v in loss_history],
        'auc': round(float(a), 6),
    }


@app.post('/dkt/predict', response_model=PredictResponse)
def predict(req: PredictRequest):
    """预测各知识点掌握度。若模型未训练，先以默认快速参数训练。"""
    model = _model
    if model is None:
        model = get_model(_default_num_skills, _default_hidden_size)
        sequences, _, _ = generate_students(
            num_skills=model.num_skills, seq_len=15, num_students=100, seed=42,
        )
        model.train(sequences, epochs=30, lr=0.1)

    interactions = [{'skill': it.skill, 'correct': it.correct} for it in req.interactions]
    for it in interactions:
        if it['skill'] >= model.num_skills or it['skill'] < 0:
            raise HTTPException(
                status_code=400,
                detail=f'知识点编号越界：{it["skill"]}（模型支持 0~{model.num_skills - 1}）',
            )

    mastery = model.predict_mastery(interactions)
    return {
        'ok': True,
        'num_skills': model.num_skills,
        'mastery': [round(float(v), 4) for v in mastery],
    }
