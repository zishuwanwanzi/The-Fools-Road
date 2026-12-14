import { Router } from 'express'
import { query, queryOne } from '../db.js'
import { authUser } from '../middleware/auth.js'
import * as duel from '../services/duel.js'

const router = Router()

// 排序规则：第一次作答总分降序 -> 积分降序 -> 序列高者(值小)靠前 -> 达分时间早者 -> 注册早者
const SORT = 'first_score DESC, score DESC, sequence ASC, score_updated_at ASC NULLS LAST, created_at ASC'

// 排行榜列表：type = overall / career / duel；career 仅职业分榜时传
router.get('/', async (req, res, next) => {
  try {
    const type = req.query.type || 'overall'
    const career = req.query.career || ''

    if (type === 'duel') {
      const conf = await duel.getActiveConfig()
      if (!conf) return res.json({ list: [], configId: null })
      const rows = await duel.getDuelLeaderboard(conf.id, 100)
      const list = rows.map((r) => ({
        id: r.id,
        nickname: r.nickname,
        tarotIdentity: r.tarotIdentity,
        career: r.profession || '—',
        sequence: null,
        rank: Number(r.rank),
        score: Number(r.score),
        firstScore: Number(r.score),
        correct: Number(r.correct),
        total: Number(r.total),
        elapsedMs: Number(r.elapsedMs)
      }))
      return res.json({ list, configId: Number(conf.id) })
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
    if (type === 'duel') {
      const conf = await duel.getActiveConfig()
      if (!conf) return res.json({ rank: null, entry: null })
      const mine = await duel.getMyDuelRank(conf.id, Number(req.user.sub))
      if (!mine) return res.json({ rank: null, entry: null })
      const u = await queryOne(
        'SELECT COALESCE(nickname, account) AS nickname, tarot_identity AS "tarotIdentity", profession FROM users WHERE id = $1',
        [req.user.sub]
      )
      const entry = {
        id: Number(req.user.sub),
        nickname: u ? u.nickname : '',
        tarotIdentity: u ? u.tarotIdentity : '',
        career: u ? u.profession || '—' : '—',
        sequence: null,
        score: Number(mine.score),
        firstScore: Number(mine.score),
        correct: Number(mine.correct),
        total: Number(mine.total),
        elapsedMs: Number(mine.elapsedMs)
      }
      return res.json({ rank: Number(mine.rank), entry })
    }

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
