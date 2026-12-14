// 实时对决：两名玩家实时配对、同题抢答、实时比分、赛后更新 Elo。
// 设计要点：
// 1. 对局状态存内存（模块级 Map），重启即丢——实时对局是短生命周期，可接受；
// 2. 题目答案只存服务端，任何下发（match / getRoom / matched / question / answer）一律剔除 answer；
// 3. 抢答判分：两人中第一个答对得 2 分、第二个答对得 1 分、答错 0 分，
//    可重复作答直到答对或两人都答对；两人都答对或都答错一轮后推进下一题；
// 4. 结算复用 ai/elo.js 的 newRatings，不重写公式；duel_ratings 读写复用 duelRating.js。
// 5. SSE 事件语义化：matched（配对）/ question（新题，不含答案）/ opponent-answered（对手已答当前题）/
//    answer（保留，含房间快照供对账）/ result（结算）/ cancel（退出）。
// store 与 db 均可注入（测试用），缺省分别退回模块级内存与全局 query。

import { query } from '../db.js'
import { newRatings } from './ai/elo.js'
import { getRating, upsertRating, K_FACTOR } from './duelRating.js'
import { httpError } from './errors.js'
import { pickQuestions } from '../data/duelPool.js'

// 每局题数
export const DUEL_QUESTION_COUNT = 5

// 模块级内存 store：匹配队列、进行中的房间、SSE 连接
// sse: roomId -> Map<userId, Set<res>>（房间事件）；userSse: userId -> Set<res>（排队匹配事件）
const memoryStore = { queue: [], rooms: new Map(), sse: new Map(), userSse: new Map() }

function normalize(s) {
  return String(s == null ? '' : s).trim().toUpperCase()
}

// 剔除答案，保证 match / getRoom 绝不下发 answer
function publicQuestion(q) {
  return { id: q.id, question: q.question, options: q.options }
}

function stripAnswers(questions) {
  return questions.map(publicQuestion)
}

// 对外可见的房间快照（不含答案）
function publicRoom(room) {
  return {
    roomId: room.id,
    players: room.players.map((p) => ({ id: p.id, name: p.name, score: p.score })),
    index: room.index,
    total: room.questions.length,
    question: room.index < room.questions.length ? publicQuestion(room.questions[room.index]) : null,
    status: room.status,
    winnerId: room.winnerId,
    draw: !!room.draw
  }
}

export function createDuelLive(store = memoryStore, db = { query }) {
  let roomSeq = 0

  function findRoomByUser(userId) {
    for (const room of store.rooms.values()) {
      if (room.players.some((p) => p.id === userId)) return room
    }
    return null
  }

  // 结算：按总分判胜负，复用 newRatings 更新双方 Elo（无记录按 1500，upsert 写回）
  async function settleRoom(room) {
    const [a, b] = room.players
    let winnerId = null
    let loserId = null
    let draw = false
    if (a.score === b.score) {
      draw = true
    } else if (a.score > b.score) {
      winnerId = a.id
      loserId = b.id
    } else {
      winnerId = b.id
      loserId = a.id
    }

    const ra = await getRating(db, a.id)
    const rb = await getRating(db, b.id)
    // winnerId 视角：胜=1、平=0.5、负=0（与 duelRating 口径一致）
    const scoreA = draw ? 0.5 : winnerId === a.id ? 1 : 0
    const { ratingA, ratingB } = newRatings(ra, rb, scoreA, K_FACTOR)

    await upsertRating(db, { userId: a.id, rating: ratingA })
    await upsertRating(db, { userId: b.id, rating: ratingB })

    room.winnerId = winnerId
    room.draw = draw

    return {
      winnerId,
      loserId,
      draw,
      scores: { [a.id]: a.score, [b.id]: b.score },
      ratings: {
        [a.id]: { before: ra, after: ratingA },
        [b.id]: { before: rb, after: ratingB }
      }
    }
  }

  const live = {}

  // 进入匹配。已在房间返回 already；队列有等待者则配对；否则入队。
  live.match = function match(userId, name) {
    const id = Number(userId)
    const existing = findRoomByUser(id)
    if (existing) {
      const opp = existing.players.find((p) => p.id !== id)
      return {
        roomId: existing.id,
        already: true,
        opponent: opp ? { id: opp.id, name: opp.name } : null,
        questions: stripAnswers(existing.questions)
      }
    }

    const wi = store.queue.findIndex((e) => e.id !== id)
    if (wi >= 0) {
      const [waiter] = store.queue.splice(wi, 1)
      // 顺带清掉当前用户可能残留的排队项（重复进入匹配时的兜底）
      const remain = store.queue.filter((e) => e.id !== id)
      store.queue.length = 0
      store.queue.push(...remain)
      const room = {
        id: `dl-${++roomSeq}`,
        players: [
          { id: waiter.id, name: waiter.name, score: 0 },
          { id, name, score: 0 }
        ],
        questions: pickQuestions(DUEL_QUESTION_COUNT),
        index: 0,
        status: 'playing',
        qCorrect: [],
        qAttempted: new Set(),
        winnerId: null,
        draw: false,
        result: null
      }
      store.rooms.set(room.id, room)
      // 主动广播 matched 给排队中的 waiter（若已开排队 SSE），不再依赖其轮询 match
      live.broadcastUser(waiter.id, 'matched', live.matchedPayload(room.id, waiter.id))
      return {
        roomId: room.id,
        matched: true,
        opponent: { id: waiter.id, name: waiter.name },
        questions: stripAnswers(room.questions)
      }
    }

    if (!store.queue.some((e) => e.id === id)) {
      store.queue.push({ id, name })
    }
    return { queued: true }
  }

  // 判当前题（抢答）。答完 5 题自动触发结算。
  live.answer = async function answer(userId, roomId, answer) {
    const room = store.rooms.get(roomId)
    if (!room) throw httpError('对局不存在', 'ROOM_NOT_FOUND', 404)
    if (room.status !== 'playing') throw httpError('对局已结束', 'DUEL_FINISHED', 400)
    const player = room.players.find((p) => p.id === Number(userId))
    if (!player) throw httpError('你不在该对局中', 'NOT_IN_ROOM', 403)

    const q = room.questions[room.index]
    const correct = normalize(answer) === normalize(q.answer)
    room.qAttempted.add(player.id)

    let score = 0
    if (correct && !room.qCorrect.includes(player.id)) {
      room.qCorrect.push(player.id)
      score = room.qCorrect.length === 1 ? 2 : 1
      player.score += score
    }
    const answered = room.qCorrect.includes(player.id)

    // 推进：两人都答对，或两人都尝试过且无人答对（都答错一轮）
    const bothCorrect = room.qCorrect.length === room.players.length
    const bothMissed = room.qAttempted.size === room.players.length && room.qCorrect.length === 0
    let settled = null
    let advanced = false
    if (bothCorrect || bothMissed) {
      if (room.index + 1 >= room.questions.length) {
        room.status = 'finished'
        settled = await settleRoom(room)
        room.result = settled
      } else {
        room.index += 1
        room.qCorrect = []
        room.qAttempted = new Set()
        advanced = true
      }
    }

    // 广播语义化事件（业务逻辑归属 service，route 只做参数透传）
    const snap = publicRoom(room)
    live.broadcast(roomId, 'answer', { userId: Number(userId), correct, score, settled: settled || null, room: snap })
    if (!settled) {
      live.broadcastToOpponent(roomId, Number(userId), 'opponent-answered', { userId: Number(userId), correct, score })
    }
    if (advanced) {
      live.broadcast(roomId, 'question', {
        index: room.index,
        total: room.questions.length,
        question: publicQuestion(room.questions[room.index])
      })
    }
    if (settled) {
      live.broadcast(roomId, 'result', settled)
    }

    return { correct, score, answered, settled, advanced }
  }

  // 结算（幂等：已结算直接返回缓存）
  live.settle = async function settle(roomId) {
    const room = store.rooms.get(roomId)
    if (!room) throw httpError('对局不存在', 'ROOM_NOT_FOUND', 404)
    if (room.result) return room.result
    room.status = 'finished'
    room.result = await settleRoom(room)
    return room.result
  }

  // 向一组 SSE 连接写一帧事件（返回成功写入的连接数）
  function emit(set, event, data) {
    if (!set) return 0
    const payload = `data: ${JSON.stringify({ event, data })}\n\n`
    let n = 0
    for (const res of set) {
      try {
        res.write(payload)
        n += 1
      } catch {
        // 连接已断，交给 close 事件清理
      }
    }
    return n
  }

  // 房间事件：广播给房间所有 SSE 连接（sse: roomId -> Map<userId, Set<res>>）
  live.broadcast = function broadcast(roomId, event, data) {
    const byUser = store.sse.get(roomId)
    if (!byUser) return 0
    let n = 0
    for (const set of byUser.values()) n += emit(set, event, data)
    return n
  }

  // 只发给房间内某个玩家
  live.broadcastToPlayer = function broadcastToPlayer(roomId, userId, event, data) {
    const byUser = store.sse.get(roomId)
    if (!byUser) return 0
    return emit(byUser.get(Number(userId)), event, data)
  }

  // 只发给房间内「对手」
  live.broadcastToOpponent = function broadcastToOpponent(roomId, userId, event, data) {
    const room = store.rooms.get(roomId)
    if (!room) return 0
    const opp = room.players.find((p) => p.id !== Number(userId))
    if (!opp) return 0
    return live.broadcastToPlayer(roomId, opp.id, event, data)
  }

  // 排队事件：发给某个排队玩家的 SSE 连接（userSse: userId -> Set<res>）
  live.broadcastUser = function broadcastUser(userId, event, data) {
    return emit(store.userSse.get(Number(userId)), event, data)
  }

  // 登记一个房间 SSE 连接
  live.subscribe = function subscribe(roomId, userId, res) {
    let byUser = store.sse.get(roomId)
    if (!byUser) {
      byUser = new Map()
      store.sse.set(roomId, byUser)
    }
    let set = byUser.get(Number(userId))
    if (!set) {
      set = new Set()
      byUser.set(Number(userId), set)
    }
    set.add(res)
    res.on('close', () => {
      set.delete(res)
      if (set.size === 0) byUser.delete(Number(userId))
      if (byUser.size === 0) store.sse.delete(roomId)
    })
  }

  // 登记一个排队 SSE 连接（未配对时订阅匹配事件）
  live.subscribeUser = function subscribeUser(userId, res) {
    let set = store.userSse.get(Number(userId))
    if (!set) {
      set = new Set()
      store.userSse.set(Number(userId), set)
    }
    set.add(res)
    res.on('close', () => {
      set.delete(res)
      if (set.size === 0) store.userSse.delete(Number(userId))
    })
  }

  // 查玩家当前所在房间 id（未在房间返回 null）
  live.getRoomByUser = function getRoomByUser(userId) {
    const room = findRoomByUser(Number(userId))
    return room ? room.id : null
  }

  // matched 事件数据（配对/重连补发用，题目一律不含答案）
  live.matchedPayload = function matchedPayload(roomId, userId) {
    const room = store.rooms.get(roomId)
    if (!room) return null
    const opp = room.players.find((p) => p.id !== Number(userId))
    return {
      roomId: room.id,
      opponent: opp ? { id: opp.id, name: opp.name } : null,
      questions: stripAnswers(room.questions),
      index: room.index,
      total: room.questions.length,
      question: room.index < room.questions.length ? publicQuestion(room.questions[room.index]) : null
    }
  }

  // 退出匹配队列或对局（指定房间则只退出该房间）
  live.cancelMatch = function cancelMatch(userId, roomId = null) {
    const id = Number(userId)
    if (roomId != null) {
      const room = store.rooms.get(roomId)
      if (!room) throw httpError('对局不存在', 'ROOM_NOT_FOUND', 404)
      if (!room.players.some((p) => p.id === id)) throw httpError('你不在该对局中', 'NOT_IN_ROOM', 403)
      const opp = room.players.find((p) => p.id !== id)
      live.broadcast(roomId, 'cancel', { userId: id, roomId })
      store.rooms.delete(roomId)
      store.sse.delete(roomId)
      return { cancelled: true, roomId, opponentId: opp ? opp.id : null }
    }

    const qi = store.queue.findIndex((e) => e.id === id)
    if (qi >= 0) {
      store.queue.splice(qi, 1)
      return { cancelled: true, queued: true }
    }

    const room = findRoomByUser(id)
    if (room) {
      const opp = room.players.find((p) => p.id !== id)
      live.broadcast(room.id, 'cancel', { userId: id, roomId: room.id })
      store.rooms.delete(room.id)
      store.sse.delete(room.id)
      return { cancelled: true, roomId: room.id, opponentId: opp ? opp.id : null }
    }
    return { cancelled: false }
  }

  // 查房间（不含答案），不存在返回 null
  live.getRoom = function getRoom(roomId) {
    const room = store.rooms.get(roomId)
    return room ? publicRoom(room) : null
  }

  return live
}

// 生产环境使用的单例
export const duelLive = createDuelLive()
