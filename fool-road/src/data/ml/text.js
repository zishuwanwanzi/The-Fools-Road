// 中文文本向量化（纯 JS，零依赖）——「相似题推荐」的底层。
// 无分词器：用「中文字符 unigram + 字符 bigram + ASCII 词」作为 token，再计算 TF-IDF。
// 这是中文相似度/检索的经典无词典方案，避免引入 jieba 等外部依赖。

// 是否为中文字符
function isCjk(c) {
  return c >= '\u4e00' && c <= '\u9fff'
}

// 是否为 ASCII 字母/数字（英文、公式、符号）
function isWord(c) {
  return /[a-z0-9]/.test(c)
}

// 分词：中文字符取单字 + 相邻双字（bigram），连续 ASCII 取整词，标点空格跳过
export function tokenize(text) {
  const s = String(text || '').toLowerCase()
  const tokens = []
  let i = 0
  while (i < s.length) {
    const ch = s[i]
    if (isWord(ch)) {
      let j = i
      while (j < s.length && isWord(s[j])) j++
      tokens.push(s.slice(i, j))
      i = j
    } else if (isCjk(ch)) {
      tokens.push(ch)
      if (i + 1 < s.length && isCjk(s[i + 1])) tokens.push(s.slice(i, i + 2))
      i++
    } else {
      i++
    }
  }
  return tokens
}

// 构建 TF-IDF 稀疏向量：documents 可为文本数组或已分词的 token 数组
export function buildTfIdf(documents) {
  const docs = documents.map((d) => (Array.isArray(d) ? d : tokenize(d)))
  const N = docs.length

  // 文档频率 df：出现该 token 的文档数
  const df = new Map()
  for (const tokens of docs) {
    for (const t of new Set(tokens)) df.set(t, (df.get(t) || 0) + 1)
  }

  // 平滑 IDF：idf = log(N / (1 + df)) + 1
  const idf = new Map()
  for (const [t, d] of df) idf.set(t, Math.log(N / (1 + d)) + 1)

  // 每个文档的稀疏向量：Map<term, tf * idf>
  const vectors = docs.map((tokens) => {
    const tf = new Map()
    for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1)
    const vec = new Map()
    for (const [t, f] of tf) vec.set(t, f * idf.get(t))
    return vec
  })

  return { vectors, idf, vocabulary: [...df.keys()] }
}
