// 封印室（错题本）服务：把前端 localStorage 里的错题后端化，
// 并用间隔重复算法（SM-2）决定每道错题什么时候该复习。
// 「AI 幕后服务玩家」——玩家看不到算法，只感觉错题总在快忘的时候出现。
//
// 卡片状态用 SM-2 的四元组 { ease, interval, repetitions, dueAt } 表示：
//   ease       熟练度因子（2.5 起步，答对上浮、答错下调，下限 1.3）
//   interval   复习间隔（天）
//   repetitions 连续答对次数
//   dueAt      下次到期时间（毫秒时间戳，落到 due_at 列）
// 另用 mastery（0~3）记录掌握次数，满 3 标记 mastered，之后不再安排复习。
import { query as dbQuery } from '../db.js'
import { httpError } from './errors.js'
import { sm2Review } from './ai/spacedRepetition.js'

// 首次建档的初始状态（与 wrong_book 表默认值一致）
const INITIAL = { ease: 2.5, interval: 0, repetitions: 0, wrongCount: 1, mastery: 0 }

// 答对订正次数达到该值即视为「订正完成」（2 次即可）
export const MASTERED_AT = 2

// 默认 db：包装全局 query，统一返回 { rows, rowCount }。
// 全局 query 返回的是 rows 数组，而业务层 / 注入的 mock-client 都按
// pg client 的 { rows, rowCount } 形状消费，这里做一次桥接，保证「默认走全局
// query」与「测试注入 mock-client」两种路径行为一致。
const defaultDb = {
  async query(text, params) {
    const rows = await dbQuery(text, params)
    return { rows, rowCount: rows.length }
  }
}

// 数据库行 → 对外卡片对象（snake_case → camelCase，时间列转毫秒时间戳）
function toCard(row) {
  return {
    id: row.id,
    chapterId: row.chapter_id,
    quizKey: row.quiz_key,
    mode: row.mode,
    subject: row.subject,
    question: row.question,
    options: row.options || [],
    answer: row.answer,
    explain: row.explain || '',
    type: row.type || 'choice',
    wrongCount: Number(row.wrong_count),
    mastery: Number(row.mastery),
    mastered: !!row.mastered,
    ease: Number(row.ease),
    interval: Number(row.interval_days),
    repetitions: Number(row.repetitions),
    dueAt: row.due_at ? new Date(row.due_at).getTime() : null,
    createdAt: row.created_at ? new Date(row.created_at).getTime() : null
  }
}

// 返回卡片全部字段（供 RETURNING / SELECT * 使用）
const CARD_COLS = 'id, chapter_id, quiz_key, mode, subject, question, options, answer, explain, type, wrong_count, mastery, mastered, ease, interval_days, repetitions, due_at, created_at'

// 记录/累加一次错题。
// 首次错建档（ease=2.5, interval=0, repetitions=0, wrongCount=1, mastery=0）；
// 重复错 wrongCount+1、mastery 归零、间隔重置。
export async function recordWrong(db = defaultDb, { userId, chapterId, quizKey, mode, subject, question, options = [], answer = null, explain = '', type = 'choice' }) {
  const r = await db.query(
    `INSERT INTO wrong_book (user_id, chapter_id, quiz_key, mode, subject, question, options, answer, explain, type, wrong_count, mastery, mastered, ease, interval_days, repetitions, due_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 1, 0, FALSE, 2.5, 0, 0, now())
     ON CONFLICT (user_id, chapter_id, quiz_key, mode)
     DO UPDATE SET
       wrong_count = wrong_book.wrong_count + 1,
       mastery = 0,
       mastered = FALSE,
       ease = 2.5,
       interval_days = 0,
       repetitions = 0,
       due_at = now(),
       subject = EXCLUDED.subject,
       question = EXCLUDED.question,
       options = EXCLUDED.options,
       answer = EXCLUDED.answer,
       explain = EXCLUDED.explain,
       type = EXCLUDED.type
     RETURNING ${CARD_COLS}`,
    [userId, chapterId, quizKey, mode, subject, question, JSON.stringify(options), JSON.stringify(answer), explain, type]
  )
  return toCard(r.rows[0])
}

// 复习一次错题。
// 答对：用 SM-2 推进间隔/熟练度，mastery+1（满 MASTERED_AT 标记 mastered）；
// 答错：wrongCount+1、间隔重置、mastery 归零。返回更新后的卡片。
export async function review(db = defaultDb, { userId, chapterId, quizKey, mode, correct, now = Date.now() }) {
  const cur = await db.query(
    'SELECT * FROM wrong_book WHERE user_id = $1 AND chapter_id = $2 AND quiz_key = $3 AND mode = $4',
    [userId, chapterId, quizKey, mode]
  )
  if (!cur.rowCount) throw httpError('错题不存在', 'WRONG_BOOK_NOT_FOUND', 404)

  const card = cur.rows[0]

  if (correct) {
    // SM-2 满分（quality=5）答对：间隔递增、ease 上浮
    const s = sm2Review(
      { interval: Number(card.interval_days), repetitions: Number(card.repetitions), ease: Number(card.ease) },
      5,
      now
    )
    const mastery = Math.min(MASTERED_AT, Number(card.mastery) + 1)
    const mastered = mastery >= MASTERED_AT
    const r = await db.query(
      `UPDATE wrong_book
       SET ease = $5, interval_days = $6, repetitions = $7, due_at = $8, mastery = $9, mastered = $10
       WHERE user_id = $1 AND chapter_id = $2 AND quiz_key = $3 AND mode = $4
       RETURNING ${CARD_COLS}`,
      [userId, chapterId, quizKey, mode, s.ease, s.interval, s.repetitions, new Date(s.dueAt).toISOString(), mastery, mastered]
    )
    return toCard(r.rows[0])
  }

  // 答错：回到短期复习，掌握进度清零
  const r = await db.query(
    `UPDATE wrong_book
     SET wrong_count = wrong_count + 1, mastery = 0, mastered = FALSE, ease = 2.5, interval_days = 0, repetitions = 0, due_at = now()
     WHERE user_id = $1 AND chapter_id = $2 AND quiz_key = $3 AND mode = $4
     RETURNING ${CARD_COLS}`,
    [userId, chapterId, quizKey, mode]
  )
  return toCard(r.rows[0])
}

// 列出到期需复习的错题（due_at <= now 且未 mastered），按到期时间升序。
export async function dueCards(db = defaultDb, { userId, now = Date.now() }) {
  const r = await db.query(
    `SELECT ${CARD_COLS} FROM wrong_book
     WHERE user_id = $1 AND mastered = FALSE AND due_at <= $2
     ORDER BY due_at ASC`,
    [userId, new Date(now).toISOString()]
  )
  return r.rows.map(toCard)
}

// 手动标记掌握（mastery 拉满到 MASTERED_AT）。
export async function markMastered(db = defaultDb, { userId, chapterId, quizKey, mode }) {
  const r = await db.query(
    `UPDATE wrong_book SET mastered = TRUE, mastery = ${MASTERED_AT}
     WHERE user_id = $1 AND chapter_id = $2 AND quiz_key = $3 AND mode = $4
     RETURNING ${CARD_COLS}`,
    [userId, chapterId, quizKey, mode]
  )
  if (!r.rowCount) throw httpError('错题不存在', 'WRONG_BOOK_NOT_FOUND', 404)
  return toCard(r.rows[0])
}

// 我的错题列表（可按学科 subject 筛选），最近新增在前。
export async function list(db = defaultDb, { userId, subject }) {
  if (subject) {
    const r = await db.query(
      `SELECT ${CARD_COLS} FROM wrong_book WHERE user_id = $1 AND subject = $2 ORDER BY created_at DESC, id DESC`,
      [userId, subject]
    )
    return r.rows.map(toCard)
  }
  const r = await db.query(
    `SELECT ${CARD_COLS} FROM wrong_book WHERE user_id = $1 ORDER BY created_at DESC, id DESC`,
    [userId]
  )
  return r.rows.map(toCard)
}
