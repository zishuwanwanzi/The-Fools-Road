// 相似题推荐器（纯 JS）——基于 TF-IDF + 余弦相似度。
// 输入题目列表 [{ id, text, subject }]，构建向量后可按题目 id 或自由文本推荐 top-K 相似题。
// 游戏化用途：封印室错题本的「相似封印物」——答错一题，推荐同类题目补练。
import { buildTfIdf } from './text.js'
import { cosineSimilarity } from './similarity.js'

export class QuestionRecommender {
  constructor(questions) {
    this.questions = questions
    // 文档 = 题干 + 学科标签，学科词权重放大同类归组
    this.documents = questions.map((q) => `${q.text || ''} ${q.subject || ''} ${q.subject || ''}`)
    this.vectors = buildTfIdf(this.documents).vectors
  }

  // 按题目 id 推荐相似题（排除自身）
  recommend(questionId, k = 5) {
    const idx = this.questions.findIndex((q) => q.id === questionId)
    if (idx < 0) return []
    return this._rank(this.vectors[idx], idx, k)
  }

  // 按自由文本推荐相似题（不排除任何题）
  recommendByText(text, k = 5) {
    const queryVec = buildTfIdf([text]).vectors[0]
    return this._rank(queryVec, -1, k)
  }

  _rank(vec, excludeIdx, k) {
    return this.questions
      .map((q, i) => ({ ...q, score: cosineSimilarity(vec, this.vectors[i]) }))
      .filter((_, i) => i !== excludeIdx)
      .sort((a, b) => b.score - a.score)
      .slice(0, k)
  }
}
