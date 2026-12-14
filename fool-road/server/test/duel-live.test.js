import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { mockClient } from './helpers/mock-client.js'
import { createDuelLive } from '../src/services/duelLive.js'

// 白盒测试：注入全新内存 store 与 mock db，只验证纯逻辑（不测 SSE 网络层）。

function fresh() {
  const store = { queue: [], rooms: new Map(), sse: new Map(), userSse: new Map() }
  const db = mockClient()
  const live = createDuelLive(store, db)
  return { store, db, live }
}

// 假 SSE 响应对象：捕获 write 帧（不测真实网络层）
function fakeRes() {
  const writes = []
  const res = {
    writes,
    write(payload) { writes.push(payload); return true },
    on() {}
  }
  return res
}

// 解析 SSE 帧 'data: {...}\n\n' 为 { event, data }
function parseEventFrame(payload) {
  return JSON.parse(payload.replace(/^data: /, '').trim())
}

// 两名玩家完成配对，返回 roomId 与双方 id
function pair(live, aId = 1, bId = 2) {
  const a = live.match(aId, `甲${aId}`)
  assert.equal(a.queued, true)
  const b = live.match(bId, `乙${bId}`)
  assert.equal(b.matched, true)
  return { roomId: b.roomId, aId, bId }
}

// 让一名玩家答对当前题，返回 answer 结果
async function answerCorrect(live, store, userId, roomId) {
  const room = store.rooms.get(roomId)
  const ans = room.questions[room.index].answer
  return live.answer(userId, roomId, ans)
}

describe('实时对决：匹配', () => {
  test('单人进入匹配入队，第二人配对创建房间', () => {
    const { store, live } = fresh()
    const a = live.match(1, '甲')
    assert.deepEqual(a, { queued: true })
    assert.equal(store.queue.length, 1)

    const b = live.match(2, '乙')
    assert.equal(b.matched, true)
    assert.ok(b.roomId)
    assert.deepEqual(b.opponent, { id: 1, name: '甲' })
    assert.equal(store.queue.length, 0)
    assert.equal(store.rooms.size, 1)

    const room = store.rooms.get(b.roomId)
    assert.equal(room.players.length, 2)
    assert.ok(room.players.every((p) => p.score === 0))
    assert.equal(room.index, 0)
    assert.equal(room.questions.length, 5)
  })

  test('题目不含答案（match 与 getRoom 都不下发 answer）', () => {
    const { store, live } = fresh()
    live.match(1, '甲')
    const b = live.match(2, '乙')
    for (const q of b.questions) {
      assert.ok(!('answer' in q), '匹配返回的题目不得包含 answer')
      assert.ok(q.id && q.question && Array.isArray(q.options))
    }
    const pub = live.getRoom(b.roomId)
    assert.ok(!('answer' in pub.question), 'getRoom 的当前题不得包含 answer')
    assert.equal(pub.status, 'playing')
  })

  test('已在对局中的玩家再次匹配返回 already', () => {
    const { live } = fresh()
    live.match(1, '甲')
    const b = live.match(2, '乙')
    const again = live.match(1, '甲')
    assert.equal(again.already, true)
    assert.equal(again.roomId, b.roomId)
  })
})

describe('实时对决：抢答判分', () => {
  test('第一个答对得 2 分，第二个答对得 1 分', async () => {
    const { store, live } = fresh()
    const { roomId } = pair(live)

    const r1 = await answerCorrect(live, store, 1, roomId)
    assert.equal(r1.correct, true)
    assert.equal(r1.score, 2)
    assert.equal(r1.answered, true)

    const r2 = await answerCorrect(live, store, 2, roomId)
    assert.equal(r2.correct, true)
    assert.equal(r2.score, 1)
    assert.equal(r2.answered, true)

    const room = store.rooms.get(roomId)
    assert.equal(room.players[0].score, 2)
    assert.equal(room.players[1].score, 1)
  })

  test('答错 0 分，可重复作答', async () => {
    const { store, live } = fresh()
    const { roomId } = pair(live)
    const room = store.rooms.get(roomId)
    const q = room.questions[room.index]
    const wrong = q.options.find((o) => o.key !== q.answer).key

    const r = await live.answer(1, roomId, wrong)
    assert.equal(r.correct, false)
    assert.equal(r.score, 0)
    assert.equal(r.answered, false)
    assert.equal(room.players[0].score, 0)

    // 重复作答直到答对，仍按首个答对计 2 分
    const r2 = await answerCorrect(live, store, 1, roomId)
    assert.equal(r2.score, 2)
    assert.equal(room.players[0].score, 2)
  })

  test('两人都答错一轮后推进下一题', async () => {
    const { store, live } = fresh()
    const { roomId } = pair(live)
    const room = store.rooms.get(roomId)
    const q0 = room.questions[0]
    const wrongA = q0.options.find((o) => o.key !== q0.answer).key

    await live.answer(1, roomId, wrongA)
    await live.answer(2, roomId, wrongA)
    assert.equal(room.index, 1)
    assert.equal(room.status, 'playing')
  })
})

describe('实时对决：结算与 Elo', () => {
  test('5 题答完触发结算：胜负判定 + Elo 落库', async () => {
    const { store, db, live } = fresh()
    const { roomId } = pair(live)
    const room = store.rooms.get(roomId)

    let last = null
    for (let i = 0; i < room.questions.length; i++) {
      await answerCorrect(live, store, 1, roomId) // 甲先答对，每题 +2
      last = await answerCorrect(live, store, 2, roomId) // 乙后答对，每题 +1
    }

    // 甲 10 : 乙 5，甲胜
    assert.equal(room.status, 'finished')
    const settled = last.settled
    assert.ok(settled, '最后一题应触发结算')
    assert.equal(settled.winnerId, 1)
    assert.equal(settled.loserId, 2)
    assert.equal(settled.draw, false)
    assert.deepEqual(settled.scores, { 1: 10, 2: 5 })

    // 双方初始 1500，甲胜：1500+32*(1-0.5)=1516；乙负：1500+32*(0-0.5)=1484
    assert.equal(settled.ratings['1'].before, 1500)
    assert.equal(settled.ratings['2'].before, 1500)
    assert.equal(settled.ratings['1'].after, 1516)
    assert.equal(settled.ratings['2'].after, 1484)

    // Elo 落库：读两次 duel_ratings，写回两次（upsert 更新 rating）
    const selects = db.calls.filter((c) => /SELECT .*FROM duel_ratings WHERE user_id = \$1/.test(c.text))
    assert.equal(selects.length, 2)
    const upserts = db.calls.filter((c) => c.text.includes('duel_ratings') && /DO UPDATE SET rating/.test(c.text))
    assert.equal(upserts.length, 2, '双方 Elo 都应写回 duel_ratings')
  })

  test('平局按 0.5 结算，胜负双方为 null', async () => {
    const { store, db, live } = fresh()
    const { roomId } = pair(live)
    const room = store.rooms.get(roomId)

    // 2+1 抢答每题 3 分（奇数），5 题无法平分；改用 2 题双方答对（交替先答）+ 3 题双方答错，
    // 最终 3:3 平局。
    const total = room.questions.length
    for (let i = 0; i < total; i++) {
      const q = room.questions[room.index]
      if (i < 2) {
        if (i % 2 === 0) {
          await live.answer(1, roomId, q.answer) // 甲先对 +2
          await live.answer(2, roomId, q.answer) // 乙后对 +1
        } else {
          await live.answer(2, roomId, q.answer) // 乙先对 +2
          await live.answer(1, roomId, q.answer) // 甲后对 +1
        }
      } else {
        const wrong = q.options.find((o) => o.key !== q.answer).key
        await live.answer(1, roomId, wrong) // 双方答错推进，0 分
        await live.answer(2, roomId, wrong)
      }
    }

    const settled = await live.settle(roomId)
    assert.equal(settled.draw, true)
    assert.equal(settled.winnerId, null)
    assert.equal(settled.loserId, null)
    assert.equal(settled.scores['1'], 3)
    assert.equal(settled.scores['2'], 3)
    // 同分平局：双方 1500 不变
    assert.equal(settled.ratings['1'].after, 1500)
    assert.equal(settled.ratings['2'].after, 1500)
    assert.ok(db.calls.some((c) => c.text.includes('duel_ratings')))
  })

  test('settle 幂等：重复结算返回缓存，不重复落库', async () => {
    const { store, db, live } = fresh()
    const { roomId } = pair(live)
    const room = store.rooms.get(roomId)
    for (let i = 0; i < room.questions.length; i++) {
      await answerCorrect(live, store, 1, roomId)
      await answerCorrect(live, store, 2, roomId)
    }
    const writesBefore = db.calls.filter((c) => c.text.includes('duel_ratings') && /DO UPDATE/.test(c.text)).length
    const first = await live.settle(roomId)
    const second = await live.settle(roomId)
    assert.deepEqual(second, first)
    const writesAfter = db.calls.filter((c) => c.text.includes('duel_ratings') && /DO UPDATE/.test(c.text)).length
    assert.equal(writesAfter, writesBefore)
  })
})

describe('实时对决：广播事件', () => {
  test('配对成功向排队玩家主动广播 matched（含对手与不含答案题目）', () => {
    const { live } = fresh()
    const ra = fakeRes()
    live.subscribeUser(1, ra)
    live.match(1, '甲')
    assert.equal(ra.writes.length, 0, '排队阶段不应有事件')

    live.match(2, '乙')
    assert.equal(ra.writes.length, 1, '配对后应主动广播一次 matched')
    const { event, data } = parseEventFrame(ra.writes[0])
    assert.equal(event, 'matched')
    assert.ok(data.roomId)
    assert.deepEqual(data.opponent, { id: 2, name: '乙' })
    assert.equal(data.questions.length, 5)
    assert.ok(data.questions.every((q) => !('answer' in q)))
    assert.ok(!('answer' in data.question))
  })

  test('作答广播 answer 与 opponent-answered，推进新题广播 question', async () => {
    const { store, live } = fresh()
    const { roomId } = pair(live)
    const ra = fakeRes()
    const rb = fakeRes()
    live.subscribe(roomId, 1, ra)
    live.subscribe(roomId, 2, rb)
    const ans = store.rooms.get(roomId).questions[0].answer

    await live.answer(1, roomId, ans) // 甲先答对 +2，未推进
    const evA = ra.writes.map(parseEventFrame)
    const evB = rb.writes.map(parseEventFrame)
    assert.ok(evA.some((e) => e.event === 'answer' && e.data.userId === 1 && e.data.correct === true))
    assert.ok(evA.some((e) => e.event === 'answer' && e.data.room && !('answer' in e.data.room.question)))
    assert.ok(evB.some((e) => e.event === 'opponent-answered' && e.data.userId === 1 && e.data.correct === true))
    assert.ok(!evA.some((e) => e.event === 'opponent-answered'), 'opponent-answered 只发给对手')

    await live.answer(2, roomId, ans) // 乙后答对 +1，两人都答对 → 推进下一题
    const evA2 = ra.writes.map(parseEventFrame)
    const evB2 = rb.writes.map(parseEventFrame)
    assert.ok(evA2.some((e) => e.event === 'question' && e.data.index === 1 && !('answer' in e.data.question)))
    assert.ok(evB2.some((e) => e.event === 'question' && e.data.index === 1))
  })

  test('答满五题广播 result（含 scores/winnerId/draw/ratings）', async () => {
    const { store, live } = fresh()
    const { roomId } = pair(live)
    const ra = fakeRes()
    const rb = fakeRes()
    live.subscribe(roomId, 1, ra)
    live.subscribe(roomId, 2, rb)
    const room = store.rooms.get(roomId)

    for (let i = 0; i < room.questions.length; i++) {
      await answerCorrect(live, store, 1, roomId)
      await answerCorrect(live, store, 2, roomId)
    }
    const result = rb.writes.map(parseEventFrame).find((e) => e.event === 'result')
    assert.ok(result, '结束应广播 result 事件')
    assert.ok(result.data.scores)
    assert.equal(result.data.winnerId, 1)
    assert.equal(result.data.draw, false)
    assert.ok(result.data.ratings && result.data.ratings['1'] && result.data.ratings['2'])
  })
})

describe('实时对决：取消', () => {
  test('取消匹配移除队列', () => {
    const { store, live } = fresh()
    live.match(1, '甲')
    assert.equal(store.queue.length, 1)
    const r = live.cancelMatch(1)
    assert.equal(r.cancelled, true)
    assert.equal(r.queued, true)
    assert.equal(store.queue.length, 0)
  })

  test('退出对局移除房间并通知对手', () => {
    const { store, live } = fresh()
    const { roomId, aId, bId } = pair(live)
    assert.equal(store.rooms.size, 1)
    const r = live.cancelMatch(aId, roomId)
    assert.equal(r.cancelled, true)
    assert.equal(r.opponentId, bId)
    assert.equal(store.rooms.size, 0)
  })

  test('无匹配无对局时取消返回未取消', () => {
    const { live } = fresh()
    assert.deepEqual(live.cancelMatch(1), { cancelled: false })
  })
})
