// 推荐服务：根据玩家历史答题记录，推荐「薄弱学科」与「值得练的题」。
// 思路：内容推荐（玩家各学科正确率 + 全服每题难度统计）为主，辅以「未做过的题」排除，
// 玩家只感觉系统推的题正好是想练的，看不到任何推荐算法。
//
// 学科（subject）统一用 8 门学科的中文名（来自 ai/mastery.js 的 KNOWLEDGE_POINTS），
// 与 user_question_attempts.subject / question_stats.subject 保持一致。
import { query as dbQuery } from '../db.js'
import { KNOWLEDGE_POINTS } from './ai/mastery.js'

// 8 门学科规范中文名（顺序固定，用于补齐「未接触」学科）
const SUBJECTS = KNOWLEDGE_POINTS.map((k) => k.name)

// 默认 db：包装全局 query，统一返回 { rows, rowCount }，与注入的 mock-client 形状一致
const defaultDb = {
  async query(text, params) {
    const rows = await dbQuery(text, params)
    return { rows, rowCount: rows.length }
  }
}

// 数据库行 → 作答记录对象（snake_case → camelCase）
function toAttempt(row) {
  return {
    id: Number(row.id),
    chapterId: row.chapter_id,
    quizKey: row.quiz_key,
    mode: row.mode,
    subject: row.subject,
    correctCount: Number(row.correct_count),
    wrongCount: Number(row.wrong_count)
  }
}

// 记录一次答题：首次建档，重复作答累加 correct_count / wrong_count。
// 每次作答只落一条（UNIQUE 按 user/chapter/quiz/mode），计数随作答累加。
export async function recordAttempt(db = defaultDb, { userId, chapterId, quizKey, mode, subject, correct }) {
  const ok = !!correct
  const r = await db.query(
    `INSERT INTO user_question_attempts (user_id, chapter_id, quiz_key, mode, subject, correct_count, wrong_count)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (user_id, chapter_id, quiz_key, mode)
     DO UPDATE SET
       correct_count = user_question_attempts.correct_count + EXCLUDED.correct_count,
       wrong_count = user_question_attempts.wrong_count + EXCLUDED.wrong_count,
       subject = EXCLUDED.subject,
       updated_at = now()
     RETURNING id, chapter_id, quiz_key, mode, subject, correct_count, wrong_count`,
    [userId, chapterId, quizKey, mode, subject, ok ? 1 : 0, ok ? 0 : 1]
  )
  return toAttempt(r.rows[0])
}

// 统计玩家各学科正确率：rate = correct / (correct + wrong)。
// 返回 8 门学科各一条；无答题记录的学科 rate=null（表示未接触）。
export async function getSubjectStats(db = defaultDb, { userId }) {
  const r = await db.query(
    `SELECT subject,
            SUM(correct_count) AS correct,
            SUM(wrong_count) AS wrong
     FROM user_question_attempts
     WHERE user_id = $1
     GROUP BY subject`,
    [userId]
  )
  const map = {}
  for (const row of r.rows) {
    map[row.subject] = {
      correct: Number(row.correct) || 0,
      wrong: Number(row.wrong) || 0
    }
  }
  return SUBJECTS.map((subject) => {
    const s = map[subject]
    if (!s) return { subject, correct: 0, wrong: 0, rate: null }
    const total = s.correct + s.wrong
    return { subject, correct: s.correct, wrong: s.wrong, rate: total > 0 ? s.correct / total : null }
  })
}

// 推荐最该练的学科：正确率低者优先，未接触（rate=null）的学科视为待学习、排最前。
// 返回 [{ subject, name, rate }]（subject 与 name 均为学科中文名，rate=null 表示未接触）。
export async function recommendWeakSubjects(db = defaultDb, { userId, limit = 3 }) {
  const stats = await getSubjectStats(db, { userId })
  const rank = new Map(SUBJECTS.map((name, i) => [name, i]))
  const n = Math.max(0, Math.floor(Number(limit) || 0))
  return stats
    .slice()
    .sort((a, b) => {
      const ka = a.rate === null ? -1 : a.rate
      const kb = b.rate === null ? -1 : b.rate
      if (ka !== kb) return ka - kb
      // 同档（同为未接触或正确率相同）按学科固定顺序，保证结果稳定
      return (rank.get(a.subject) ?? 0) - (rank.get(b.subject) ?? 0)
    })
    .slice(0, n)
    .map((s) => ({ subject: s.subject, name: s.subject, rate: s.rate }))
}

// 推荐某学科下的题：全服正确率低（难）且玩家没做过的题，难者优先。
// 返回 [{ chapterId, quizKey, mode }] 定位三元组（quiz_key 仅在章节内唯一，需带 chapterId）。
export async function recommendQuestions(db = defaultDb, { userId, subject, limit = 5 }) {
  const n = Math.max(0, Math.floor(Number(limit) || 0))
  const r = await db.query(
    `SELECT qs.chapter_id, qs.quiz_key, qs.mode, qs.subject
     FROM question_stats qs
     WHERE qs.subject = $1
       AND NOT EXISTS (
         SELECT 1 FROM user_question_attempts ua
         WHERE ua.user_id = $2
           AND ua.chapter_id = qs.chapter_id
           AND ua.quiz_key = qs.quiz_key
           AND ua.mode = qs.mode
       )
     ORDER BY (qs.correct::float / NULLIF(qs.attempts, 0)) ASC NULLS LAST, qs.attempts DESC
     LIMIT $3`,
    [subject, userId, n]
  )
  return r.rows.map((row) => ({ chapterId: row.chapter_id, quizKey: row.quiz_key, mode: row.mode }))
}
