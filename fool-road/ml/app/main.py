"""《愚者之路》AI 模型服务 —— FastAPI 入口。

独立于 Node 后端部署（默认端口 8001），通过内网 HTTP 提供模型训练与推理：

    GET  /health        健康检查
    POST /dkt/train     训练 DKT 知识追踪模型（合成数据），返回损失曲线与 AUC
    POST /dkt/predict   给定答题交互序列，预测各知识点掌握度

模型为内存单例：训练后更新，predict 使用最新模型；生产可替换为持久化权重文件。
启动方式：uvicorn app.main:app --host 0.0.0.0 --port 8001
"""
import os

import numpy as np
from fastapi import FastAPI, HTTPException

from .dkt import DKT
from .data_gen import generate_students, prediction_samples
from .metrics import auc_score
from .irt import online_theta_update, select_next_difficulty
from .isolation_forest import IsolationForest
from .lof import LOF
from .tfidf import TfidfVectorizer
from .matrix_factorization import MatrixFactorization
from .genetic_algorithm import GeneticAlgorithm, PaperComposer
from .kmeans import KMeans
from .pca import PCA
from .schemas import (
    PredictRequest, PredictResponse, TrainRequest, TrainResponse,
    IrtUpdateRequest, IrtUpdateResponse, IrtNextRequest, IrtNextResponse,
    AnomalyRequest, AnomalyResponse,
    SimilarRequest, SimilarResponse,
    MfRequest, MfResponse,
    PaperRequest, PaperResponse,
    KmeansRequest, KmeansResponse, PcaRequest, PcaResponse,
)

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


# ===== IRT 自适应（本次接入） =====

@app.post('/irt/update', response_model=IrtUpdateResponse)
def irt_update(req: IrtUpdateRequest):
    """在线更新能力 θ：按作答梯度上升，与服务端 JS 口径一致。"""
    theta = online_theta_update(
        req.theta,
        [{'b': r.b, 'a': r.a, 'c': r.c, 'correct': r.correct} for r in req.responses],
        lr=req.lr,
        epochs=req.epochs,
    )
    return {'ok': True, 'theta': round(float(theta), 6)}


@app.post('/irt/next', response_model=IrtNextResponse)
def irt_next(req: IrtNextRequest):
    """按当前能力挑选答对概率最接近目标值的难度。"""
    difficulty, probability = select_next_difficulty(req.theta, req.difficulties, target_prob=req.targetProb)
    return {
        'ok': True,
        'difficulty': None if difficulty is None else float(difficulty),
        'probability': None if probability is None else round(float(probability), 4),
    }


# ===== 异常检测（隔离森林 / LOF） =====

@app.post('/anomaly/detect', response_model=AnomalyResponse)
def anomaly_detect(req: AnomalyRequest):
    """异常检测：isolation 用隔离森林，lof 用局部离群因子。"""
    X = np.asarray(req.points, dtype=float)
    if X.ndim != 2 or X.shape[0] == 0:
        raise HTTPException(status_code=400, detail='points 必须是非空二维数组')
    n = X.shape[0]
    method = (req.method or 'isolation').lower()
    if method not in ('isolation', 'lof'):
        raise HTTPException(status_code=400, detail='method 只支持 isolation / lof')

    if n < 2 or X.shape[1] == 0:
        return {'ok': True, 'method': method, 'scores': [0.0] * n, 'labels': [0] * n}

    if method == 'lof':
        if n < 3:
            return {'ok': True, 'method': method, 'scores': [1.0] * n, 'labels': [0] * n}
        # 邻居数不能取到 n-1（会把所有点都当邻居导致 LOF 退化），最多取样本数的一半
        k = max(2, min(req.nNeighbors, n - 1, max(2, n // 2)))
        model = LOF(n_neighbors=k).fit(X)
        scores = np.asarray(model.predict(), dtype=float)
        threshold = 1.5 if req.threshold is None else float(req.threshold)
        labels = (scores > threshold).astype(int)
    else:
        model = IsolationForest(
            n_estimators=req.nEstimators,
            max_samples=min(req.maxSamples, n),
            contamination=req.contamination,
            random_state=req.seed,
        ).fit(X)
        scores = np.asarray(model.score_samples(X), dtype=float)
        if req.threshold is not None:
            labels = (scores > float(req.threshold)).astype(int)
        else:
            labels = np.asarray(model.predict(X), dtype=int)

    return {
        'ok': True,
        'method': method,
        'scores': [round(float(v), 4) for v in scores],
        'labels': [int(v) for v in labels],
    }


# ===== TF-IDF 相似推荐 =====

@app.post('/recommend/similar', response_model=SimilarResponse)
def recommend_similar(req: SimilarRequest):
    """按 TF-IDF 向量余弦相似度，返回与 targetId 最相似的 topN 条目。"""
    ids = [it.id for it in req.items]
    if req.targetId not in ids:
        return {'ok': True, 'list': []}
    docs = [it.tokens for it in req.items]
    if len(docs) < 2:
        return {'ok': True, 'list': []}

    vec = TfidfVectorizer().fit_transform(docs)
    norms = np.linalg.norm(vec, axis=1, keepdims=True)
    norms[norms == 0] = 1.0
    normed = vec / norms
    target_idx = ids.index(req.targetId)
    sims = normed @ normed[target_idx]

    order = np.argsort(-sims)
    out = []
    for j in order:
        if int(j) == target_idx:
            continue
        score = float(sims[j])
        if score <= 0:
            continue
        out.append({'id': ids[int(j)], 'score': round(score, 4)})
        if len(out) >= req.topN:
            break
    return {'ok': True, 'list': out}


# ===== 矩阵分解推荐 =====

@app.post('/recommend/mf', response_model=MfResponse)
def recommend_mf(req: MfRequest):
    """Funk-SVD 矩阵分解：用交互数据训练后给目标用户推荐未交互条目。"""
    if req.targetUser < 0 or req.targetUser >= req.numUsers:
        raise HTTPException(status_code=400, detail='targetUser 越界')
    model = MatrixFactorization(
        req.numUsers, req.numItems, latent_dim=req.latentDim, seed=req.seed
    )
    train = [(int(u), int(i), float(r)) for u, i, r in req.ratings if 0 <= int(u) < req.numUsers and 0 <= int(i) < req.numItems]
    if train:
        model.fit(train, epochs=req.epochs)
    exclude = [int(i) for i in req.exclude if 0 <= int(i) < req.numItems]
    recs = model.recommend(req.targetUser, top_n=req.topN, exclude=exclude)
    return {
        'ok': True,
        'list': [{'index': int(i), 'score': round(float(s), 4)} for i, s in recs],
    }


# ===== 遗传算法自动组卷 =====

@app.post('/paper/compose', response_model=PaperResponse)
def paper_compose(req: PaperRequest):
    """遗传算法自动组卷：从题库中选子集逼近目标总分与目标难度。"""
    n = len(req.scores)
    if n == 0:
        raise HTTPException(status_code=400, detail='scores 不能为空')
    if len(req.difficulties) != n:
        raise HTTPException(status_code=400, detail='scores 与 difficulties 长度必须一致')

    composer = PaperComposer(
        req.scores, req.difficulties, req.targetScore, req.targetDifficulty,
        diff_weight=req.diffWeight,
    )
    ga = GeneticAlgorithm(
        composer.fitness, n,
        pop_size=min(req.popSize, max(4, n)),
        crossover_rate=0.8, mutation_rate=0.05, elite_size=2, seed=req.seed,
    )
    best, _, _ = ga.run(req.generations)
    selected = [i for i, g in enumerate(best) if int(g) == 1]
    total, weighted = composer.summarize(best)
    return {
        'ok': True,
        'selected': selected,
        'totalScore': round(float(total), 2),
        'weightedDifficulty': round(float(weighted), 4),
    }


# ===== KMeans 聚类 / PCA 降维 =====

@app.post('/cluster/kmeans', response_model=KmeansResponse)
def cluster_kmeans(req: KmeansRequest):
    """KMeans 聚类：返回样本簇标签、质心与簇内平方和。"""
    X = np.asarray(req.points, dtype=float)
    if X.ndim != 2 or X.shape[0] == 0:
        raise HTTPException(status_code=400, detail='points 必须是非空二维数组')
    k = min(req.k, X.shape[0])
    if k < 1:
        raise HTTPException(status_code=400, detail='k 必须为正整数')
    model = KMeans(n_clusters=k, max_iter=req.maxIter, random_state=req.seed).fit(X)
    return {
        'ok': True,
        'labels': [int(v) for v in model.labels_],
        'centroids': [[round(float(v), 4) for v in row] for row in model.cluster_centers_],
        'inertia': round(float(model.inertia_), 4),
    }


@app.post('/analysis/pca', response_model=PcaResponse)
def analysis_pca(req: PcaRequest):
    """PCA 降维：返回前 k 个主成分坐标与各方差解释率。"""
    X = np.asarray(req.points, dtype=float)
    if X.ndim != 2 or X.shape[0] < 2:
        raise HTTPException(status_code=400, detail='points 至少需要 2 个样本')
    d = X.shape[1]
    if d == 0:
        raise HTTPException(status_code=400, detail='points 维度不能为空')
    k = max(1, min(req.components, d))
    model = PCA().fit(X)
    coords = model.transform(X, n_components=k)
    ratios = model.explained_variance_ratio_[:k]
    return {
        'ok': True,
        'coordinates': [[round(float(v), 4) for v in row] for row in coords],
        'explainedVarianceRatio': [round(float(v), 4) for v in ratios],
    }
