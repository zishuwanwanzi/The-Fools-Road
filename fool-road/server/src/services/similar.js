// 相似题推荐服务（TF-IDF + 余弦相似度）：
// 从玩家自己的错题本里找出与当前错题最相似的其它错题，用于「同类题强化」。
// 模型推理优先调用 Python 模型服务（/recommend/similar），
// Python 不可用时降级到 JS 词频余弦相似度；中文按二元切词。
import { query as dbQuery } from '../db.js'
import { config } from '../config.js'
import { callMl } from './ai/client.js'
import { loadQuestionBank } from './questionBank.js'

// 默认 db：包装全局 query，统一返回 { rows, rowCount }，与测试注入的 mock-client 形状一致
const defaultDb = {
  async query(text, params) {
    const rows = await dbQuery(text, params)
    return { rows, rowCount: rows.length }
  }
}

function round4(n) {
  return Math.round((Number(n) || 0) * 10000) / 10000
}

// 中文题目分词：英文/数字按连续词，连续汉字切二元组（单字保留自身）。
export function tokenize(text) {
  const s = String(text || '').toLowerCase()
  const tokens = []
  const re = /[a-z0-9]+|[\u4e00-\u9fff]+/g
  let m
  while ((m = re.exec(s))) {
    const seg = m[0]
    if (/^[a-z0-9]+$/.test(seg) || seg.length === 1) {
      tokens.push(seg)
      continue
    }
    for (let i = 0; i < seg.length - 1; i++) tokens.push(seg.slice(i, i + 2))
  }
  return tokens
}

// JS 降级用：两个词袋的余弦相似度（按词频）
export function textSimilarity(tokensA, tokensB) {
  const a = tokensA || []
  const b = tokensB || []
  if (!a.length || !b.length) return 0
  const fa = new Map()
  for (const t of a) fa.set(t, (fa.get(t) || 0) + 1)
  const fb = new Map()
  for (const t of b) fb.set(t, (fb.get(t) || 0) + 1)
  let dot = 0
  let na = 0
  let nb = 0
  for (const [t, v] of fa) {
    na += v * v
    if (fb.has(t)) dot += v * fb.get(t)
  }
  for (const v of fb.values()) nb += v * v
  const denom = Math.sqrt(na) * Math.sqrt(nb)
  return denom > 0 ? dot / denom : 0
}

// 调 Python /recommend/similar；返回 [{id, score}]
async function mlSimilar(items, targetId, topN) {
  const data = await callMl(config.mlUrl, '/recommend/similar', { items, targetId, topN }, 2500)
  const list = Array.isArray(data.list) ? data.list : []
  return list.map((x) => ({ id: String(x.id), score: Number(x.score) || 0 }))
}

function cardKey(row) {
  return `${row.chapterId}||${row.quizKey}||${row.mode}`
}

// 选项统一为 [{ key, text }]：兼容题库字符串数组与错题本对象数组
function normalizeOptions(options) {
  if (!Array.isArray(options)) return []
  return options
    .map((o, i) => {
      if (o && typeof o === 'object') {
        return { key: String(o.key != null ? o.key : String.fromCharCode(65 + i)), text: String(o.text != null ? o.text : '') }
      }
      return { key: String.fromCharCode(65 + i), text: String(o == null ? '' : o) }
    })
    .filter((o) => o.text)
}

// 题库题目 → 可作答的统一结构
function bankToItem(q, score) {
  const options = normalizeOptions(q.options)
  const answer = typeof q.answer === 'number'
    ? String.fromCharCode(65 + q.answer)
    : (q.answer == null ? '' : String(q.answer))
  return {
    key: `bank:${q.id}`,
    source: 'bank',
    chapterId: 'bank',
    quizKey: q.id,
    mode: 'bank',
    subject: q.subject || '408题库',
    question: q.question || '',
    options,
    answer,
    explain: q.explain || '',
    type: 'choice',
    score: round4(score)
  }
}

// 错题本行 → 可作答/可跳转的统一结构。
// 仅四选一题内联作答（排序/填空返回空 options，由前端回退为「打开原错题」）。
function wrongToItem(row, score) {
  const type = row.type || 'choice'
  const isChoice = type === 'choice'
  const answer = isChoice
    ? (row.answer && typeof row.answer === 'object' && !Array.isArray(row.answer)
      ? String(row.answer.key != null ? row.answer.key : '')
      : (row.answer == null ? '' : String(row.answer)))
    : ''
  return {
    key: cardKey(row),
    source: 'wrong',
    chapterId: row.chapterId,
    quizKey: row.quizKey,
    mode: row.mode,
    subject: row.subject || '未分类',
    question: row.question || '',
    options: isChoice ? normalizeOptions(row.options) : [],
    answer,
    explain: row.explain || '',
    type,
    score: round4(score)
  }
}

// 相似错题推荐：返回与指定错题最相似的其它错题（基于该玩家的错题本）。
// remote / tokenizeFn 可注入（测试用）。
export async function similarQuestions(
  db = defaultDb,
  { userId, chapterId, quizKey, mode, limit = 5, remote = mlSimilar, tokenizeFn = tokenize, includeBank = true } = {}
) {
  const n = Math.min(10, Math.max(1, Number(limit) || 5))
  const targetKey = `${chapterId}||${quizKey}||${mode}`

  const r = await db.query(
    `SELECT chapter_id, quiz_key, mode, subject, question, options, answer, explain, type
     FROM wrong_book
     WHERE user_id = $1
     ORDER BY id DESC`,
    [userId]
  )
  const rows = (r.rows || []).map((row) => ({
    chapterId: row.chapter_id,
    quizKey: row.quiz_key,
    mode: row.mode,
    subject: row.subject || '未分类',
    question: row.question || '',
    options: row.options || [],
    answer: row.answer,
    explain: row.explain || '',
    type: row.type || 'choice'
  }))
  // 目标题必须在这名玩家的错题本中，否则无法按题面计算相似度
  const target = rows.find((row) => cardKey(row) === targetKey)
  if (!target) return []

  const out = []
  const visited = new Set([targetKey])

  // ① 先找「错题本内」的相似错题（玩家真的错过，优先显示）
  if (rows.length >= 2) {
    const items = rows.map((row) => ({ id: cardKey(row), tokens: tokenizeFn(row.question) }))
    let ranked
    try {
      ranked = await remote(items, targetKey, n)
    } catch {
      // 降级 JS：词频余弦相似度
      const targetTokens = tokenizeFn(target.question)
      ranked = rows
        .filter((row) => cardKey(row) !== targetKey)
        .map((row) => ({ id: cardKey(row), score: round4(textSimilarity(targetTokens, tokenizeFn(row.question))) }))
        .sort((a, b) => b.score - a.score)
        .slice(0, n)
    }
    const byKey = new Map(rows.map((row) => [cardKey(row), row]))
    for (const hit of ranked) {
      if (!hit || visited.has(hit.id)) continue
      const row = byKey.get(hit.id)
      if (!row) continue
      const score = Number(hit.score) || 0
      if (score <= 0) continue
      out.push(wrongToItem(row, score))
      visited.add(hit.id)
      if (out.length >= n) break
    }
  }

  // ② 错题本内相似题不足时，从 408 题库中推荐相似题补足（可直接作答）
  if (out.length < n && includeBank) {
    const bank = await loadQuestionBank()
    const targetTokens = tokenizeFn(target.question)
    const scored = []
    for (const q of bank) {
      if (!q || q.question === target.question) continue
      const s = textSimilarity(targetTokens, tokenizeFn(q.question))
      if (s <= 0) continue
      // 同科目前置加权，再按题面相似度排序
      scored.push({ q, s, bonus: q.subject === target.subject ? 1 : 0 })
    }
    scored.sort((a, b) => (b.bonus - a.bonus) || (b.s - a.s))
    for (const { q, s } of scored) {
      if (out.length >= n) break
      if (visited.has(`bank:${q.id}`)) continue
      out.push(bankToItem(q, s))
      visited.add(`bank:${q.id}`)
    }
  }

  return out
}
