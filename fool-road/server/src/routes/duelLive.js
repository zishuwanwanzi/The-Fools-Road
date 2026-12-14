import { Router } from 'express'
import { authUser } from '../middleware/auth.js'
import { duelLive } from '../services/duelLive.js'

// 实时对决 SSE。挂载于 /api/duel-live，全部子路由需登录。
// 注意：SSE 用纯 HTTP 长连接，能穿过现有网关；端点禁用代理缓冲。
const router = Router()
router.use(authUser)

const uid = (req) => Number(req.user.sub)

const SSE_HEADERS = {
  'Content-Type': 'text/event-stream',
  'Cache-Control': 'no-cache',
  'Connection': 'keep-alive',
  'X-Accel-Buffering': 'no'
}

// 开一个 SSE 长连接：登记订阅（房间或排队），可选补发 matched，25 秒心跳 keep-alive
function openStream(req, res, subscribe, replayPayload = null) {
  res.writeHead(200, SSE_HEADERS)
  res.write(': connected\n\n')
  subscribe()
  if (replayPayload) {
    res.write(`data: ${JSON.stringify({ event: 'matched', data: replayPayload })}\n\n`)
  }
  const timer = setInterval(() => {
    try { res.write(': ping\n\n') } catch { /* 连接已断 */ }
  }, 25000)
  req.on('close', () => clearInterval(timer))
}

// 进入匹配
router.post('/match', (req, res, next) => {
  try {
    const name = String((req.body || {}).name || '').trim().slice(0, 64) || '无名者'
    const r = duelLive.match(uid(req), name)
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

// SSE 长连接：支持「房间订阅」与「排队订阅」两种形态。
//  ?roomId= 订阅房间事件；?userId= 排队订阅匹配事件（身份以 JWT 为准，收到 matched 后再进房间）。
router.get('/stream', (req, res, next) => {
  try {
    const me = uid(req)
    const { roomId, userId } = req.query
    if (roomId != null && roomId !== '') {
      const room = duelLive.getRoom(roomId)
      if (!room) return res.status(404).json({ error: '对局不存在', code: 'ROOM_NOT_FOUND' })
      if (!room.players.some((p) => p.id === me)) {
        return res.status(403).json({ error: '你不在该对局中', code: 'NOT_IN_ROOM' })
      }
      openStream(req, res, () => duelLive.subscribe(roomId, me, res))
    } else if (userId != null) {
      // 排队订阅：身份取 JWT（查询参数里的 userId 仅作模式标记，不信任其值）
      const existing = duelLive.getRoomByUser(me)
      if (existing) {
        // 已配对但还没走房间订阅（如排队 SSE 掉线重连）：直接进房间并补发 matched
        openStream(req, res, () => duelLive.subscribe(existing, me, res), duelLive.matchedPayload(existing, me))
      } else {
        openStream(req, res, () => duelLive.subscribeUser(me, res))
      }
    } else {
      return res.status(400).json({ error: '缺少 roomId 或 userId', code: 'BAD_ROOM' })
    }
  } catch (e) { next(e) }
})

// 提交当前题答案：判分与事件广播都在 service 内完成，这里只透传结果
router.post('/answer', async (req, res, next) => {
  try {
    const { roomId, answer } = req.body || {}
    const r = await duelLive.answer(uid(req), roomId, answer)
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

// 取消匹配 / 退出对局
router.post('/cancel', (req, res, next) => {
  try {
    const { roomId } = req.body || {}
    const r = duelLive.cancelMatch(uid(req), roomId == null ? null : roomId)
    res.json({ ok: true, data: r })
  } catch (e) { next(e) }
})

export default router
