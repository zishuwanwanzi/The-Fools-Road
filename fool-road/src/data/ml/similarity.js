// 相似度计算（纯 JS）——稀疏向量上的余弦相似度，供「相似题推荐」与后续「相似封印物」复用。
// 输入为 Map<term, weight> 形式的稀疏向量，避免对高维稀疏向量做密集矩阵运算。

// 余弦相似度：cos = a·b / (||a|| · ||b||)，值域 [0, 1]（TF-IDF 权重非负）
export function cosineSimilarity(a, b) {
  let dot = 0
  let na = 0
  let nb = 0
  for (const [t, w] of a) {
    na += w * w
    if (b.has(t)) dot += w * b.get(t)
  }
  for (const [, w] of b) nb += w * w
  const denom = Math.sqrt(na) * Math.sqrt(nb)
  return denom === 0 ? 0 : dot / denom
}

// 余弦距离：1 - 相似度（供聚类等需要「距离」的场景）
export function cosineDistance(a, b) {
  return 1 - cosineSimilarity(a, b)
}
