import { Router } from 'express'
import { query, queryOne } from '../db.js'
import { authUser } from '../middleware/auth.js'

const router = Router()

// 排序规则：第一次作答总分降序 -> 积分降序 -> 序列高者(值小)靠前 -> 达分时间早者 -> 注册早者
const SORT = 'first_score DESC, score DESC, sequence ASC, score_updated_at ASC NULLS LAST, created_at ASC'

// 排行榜列表：type = overall / career / duel；career 仅职业分榜时传
router.get('/', async (req, res, next) => {
  try {
    const type = req.query.type || 'overall'
    const career = req.query.career || ''

    if (type === 'duel') {
      // 巅峰对决成绩表后续在 PeakDuel 功能接入时补充，暂返回空
      return res.json({ list: [] })
    }

    const params = []
    let sql = `
      SELECT id, COALESCE(nickname, account) AS nickname, tarot_identity AS "tarotIdentity", profession, sequence, first_score AS "firstScore", score, created_at AS "createdAt"
      FROM users
      WHERE banned = FALSE
    `
    if (type === 'career' && career) {
      params.push(career)
      sql += ` AND profession = $${params.length}`
    }
    sql += ` ORDER BY ${SORT} LIMIT 100`
    const list = await query(sql, params)
    res.json({ list })
  } catch (e) { next(e) }
})

// 我的排名
router.get('/me', authUser, async (req, res, next) => {
  try {
    const type = req.query.type || 'overall'
    const career = req.query.career || ''
    if (type === 'duel') return res.json({ rank: null })

    const params = []
    let where = 'banned = FALSE'
    if (type === 'career' && career) {
      params.push(career)
      where += ` AND profession = $${params.length}`
    }
    params.push(req.user.sub)
    const row = await queryOne(
      `SELECT rank, id, COALESCE(nickname, account) AS nickname, tarot_identity AS "tarotIdentity", profession, sequence, first_score AS "firstScore", score FROM (
         SELECT id, nickname, account, tarot_identity, profession, sequence, first_score, score, ROW_NUMBER() OVER (ORDER BY ${SORT}) AS rank
         FROM users WHERE ${where}
       ) t WHERE id = $${params.length}`,
      params
    )
    if (!row) return res.json({ rank: null, entry: null })
    const { rank, ...entry } = row
    res.json({ rank: Number(rank), entry })
  } catch (e) { next(e) }
})

export default router
