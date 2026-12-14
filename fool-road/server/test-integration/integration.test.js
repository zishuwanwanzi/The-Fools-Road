// 集成测试：连接真实 PostgreSQL，端到端跑通核心业务链路。
//
// 与 test/ 目录下的 mock 白盒单测不同，本文件全部走真实连接池 src/db.js，不 mock：
//   - 注册/登录：真实 bcrypt 哈希 + JWT 签发/校验，落真实 users 表
//   - 钱包 credit/debit：复式记账真落 coin_ledger
//   - 库存 grant/consume：真落 inventory + item_ledger
//   - 交易所挂单/成交：托管 → 转账 → 手续费 → 物品过户
//   - 公会创建/贡献：复式扣款 + 贡献累计
//   - 章节奖励幂等：重复发放返回 alreadyGranted
//   - 复式记账全服对账：coin_ledger 全服 SUM(delta) 恒为 0
//
// 环境守卫：本机未配 .env 或 PostgreSQL 未启动时整体 skip，不报错、不失败，
// 保证 CI / 无库环境照常通过。默认不参与 `npm test`，用 `npm run test:integration` 跑。

import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'

import { pool, query, queryOne, withTransaction } from '../src/db.js'
import { config } from '../src/config.js'
import { runMigrations } from '../src/migrate.js'
import { signUser } from '../src/middleware/auth.js'
import { credit, debit, SYSTEM_ACCOUNTS } from '../src/services/wallet.js'
import { grantItem, consumeItem } from '../src/services/inventory.js'
import { createListing, buyListing } from '../src/services/market.js'
import { createGuild, contribute, GUILD_CONTRIBUTE_ACCOUNT } from '../src/services/guild.js'
import { grantChapterReward } from '../src/services/ascension.js'

// ===== 环境守卫：连不上 PG 就整体 skip =====
let dbOk = false
let skipReason = ''
try {
  await pool.query('SELECT 1')
  dbOk = true
} catch (e) {
  skipReason = e && e.message ? e.message : String(e)
}

// node:test 的 skip 选项：false 运行，字符串则跳过并展示原因
const skip = dbOk ? false : `PostgreSQL 不可用，跳过集成测试：${skipReason}`

// 测试用物品（自包含，不依赖 compendium 全量种子）
const ITEM_A = 'itest:material:alpha'
const ITEM_B = 'itest:material:beta'

let seq = 0
const createdUserIds = []

// 生成唯一测试账号（符合账号格式：6-20 位字母数字下划线）
function uniq(prefix) {
  seq += 1
  return `${prefix}${Date.now().toString(36)}${seq}`
}

// 造测试账号：真实 bcrypt 哈希落 users 表
async function createUser() {
  const account = uniq('it_')
  const password = 'itPass123'
  const hash = await bcrypt.hash(password, 10)
  const row = await queryOne(
    'INSERT INTO users (account, password_hash) VALUES ($1, $2) RETURNING id, account',
    [account, hash]
  )
  createdUserIds.push(Number(row.id))
  return { id: Number(row.id), account, password }
}

// 新建一条 txns 流水，返回 txnId（供 coin_ledger / item_ledger 关联）
async function newTxn(client, type) {
  const r = await client.query(
    "INSERT INTO txns (type, status) VALUES ($1, 'done') RETURNING id",
    [type]
  )
  return r.rows[0].id
}

// 复式记账全服对账：用户侧与系统侧 SUM(delta) 互为相反数（总账恒为 0）
async function ledgerTotals() {
  const r = await queryOne(
    `SELECT
       COALESCE(SUM(delta), 0)::bigint AS total,
       COALESCE(SUM(CASE WHEN account NOT LIKE 'system:%' THEN delta ELSE 0 END), 0)::bigint AS user_side,
       COALESCE(SUM(CASE WHEN account LIKE 'system:%' THEN delta ELSE 0 END), 0)::bigint AS system_side
     FROM coin_ledger`
  )
  return {
    total: Number(r.total),
    userSide: Number(r.user_side),
    systemSide: Number(r.system_side)
  }
}

function assertBalanced(totals, label = 'coin_ledger') {
  assert.equal(totals.total, 0, `${label} 全服 SUM(delta) 应为 0（复式记账平衡）`)
  assert.equal(totals.userSide + totals.systemSide, 0, `${label} 用户侧与系统侧应互为相反数`)
}

before(async () => {
  if (!dbOk) return
  // 幂等迁移：确保 guilds / coin_ledger / market_* 等表存在（与服务器启动一致，失败仅告警不阻断）
  await runMigrations()
  // 测试物品自包含种子
  for (const [itemId, name] of [[ITEM_A, '集成测试材料甲'], [ITEM_B, '集成测试材料乙']]) {
    await query(
      `INSERT INTO items (item_id, name, category, rarity, base_price)
       VALUES ($1, $2, 'material', 'common', 100)
       ON CONFLICT (item_id) DO NOTHING`,
      [itemId, name]
    )
  }
})

after(async () => {
  if (dbOk) {
    try {
      if (createdUserIds.length) {
        // market_trades.buyer_id/seller_id 引用 users 无级联，先删成交记录再删用户（其余关联表均 ON DELETE CASCADE）
        await query(
          'DELETE FROM market_trades WHERE buyer_id = ANY($1::bigint[]) OR seller_id = ANY($1::bigint[])',
          [createdUserIds]
        )
        await query('DELETE FROM users WHERE id = ANY($1::bigint[])', [createdUserIds])
      }
    } catch (e) {
      // 清理失败不阻断（测试本身已结束），仅记录，保证可重复跑
      console.warn('[集成测试] 清理失败：', e && e.message)
    }
  }
  try { await pool.end() } catch { /* 连接池已关闭或从未建立，忽略 */ }
})

test('注册 → 登录 → 签发 token，落真实 users 表', { skip }, async () => {
  const u = await createUser()

  // 登录：真实 bcrypt 校验 + 真实 JWT 签发
  const user = await queryOne('SELECT * FROM users WHERE account = $1', [u.account])
  const ok = await bcrypt.compare(u.password, user.password_hash)
  assert.equal(ok, true, '登录密码校验应通过')

  const token = signUser(user)
  assert.ok(token.length > 20, 'token 应已签发')

  const payload = jwt.verify(token, config.jwtSecret)
  // pg 把 BIGINT 主键作为字符串返回，signUser 因此签发 string 型 sub；路由里统一用 Number(req.user.sub) 还原
  assert.equal(Number(payload.sub), u.id)
  assert.equal(payload.account, u.account)
  assert.equal(payload.role, 'user')
})

test('钱包 credit/debit 复式记账真落 coin_ledger', { skip }, async () => {
  const u = await createUser()
  let txnId
  await withTransaction(async (client) => {
    txnId = await newTxn(client, 'integration_wallet')
    const afterCredit = await credit(client, u.id, txnId, 100, 'itest_credit', SYSTEM_ACCOUNTS.faucet)
    assert.equal(afterCredit, 100)
    const afterDebit = await debit(client, u.id, txnId, 30, 'itest_debit', SYSTEM_ACCOUNTS.shop)
    assert.equal(afterDebit, 70)
  })

  // 断言真实数据库状态：余额守恒
  const userRow = await queryOne('SELECT coins FROM users WHERE id = $1', [u.id])
  assert.equal(Number(userRow.coins), 70, '钱包余额应为 100 - 30 = 70')

  // 用户侧流水：+100、-30，且第二次入账余额快照为 70
  const userLedger = await query(
    'SELECT delta, balance_after FROM coin_ledger WHERE account = $1 AND txn_id = $2 ORDER BY id',
    [`user:${u.id}`, txnId]
  )
  assert.deepEqual(userLedger.map((r) => Number(r.delta)), [100, -30])
  assert.equal(Number(userLedger[1].balance_after), 70)

  // 系统侧流水：faucet -100、shop +30
  const sysLedger = await query(
    'SELECT account, delta FROM coin_ledger WHERE txn_id = $1 AND account LIKE $2 ORDER BY id',
    [txnId, 'system:%']
  )
  const sysDelta = {}
  for (const r of sysLedger) sysDelta[r.account] = Number(r.delta)
  assert.equal(sysDelta[SYSTEM_ACCOUNTS.faucet], -100)
  assert.equal(sysDelta[SYSTEM_ACCOUNTS.shop], 30)
})

test('库存 grant/consume 守恒 + 不足回滚', { skip }, async () => {
  const u = await createUser()
  let txnId
  await withTransaction(async (client) => {
    txnId = await newTxn(client, 'integration_inventory')
    await grantItem(client, u.id, ITEM_A, 5, txnId, 'itest_grant')
    await consumeItem(client, u.id, ITEM_A, 2, txnId, 'itest_consume')
  })

  const inv = await queryOne(
    'SELECT quantity FROM inventory WHERE user_id = $1 AND item_id = $2',
    [u.id, ITEM_A]
  )
  assert.equal(Number(inv.quantity), 3, '背包应为 5 - 2 = 3')

  // item_ledger 复式：用户 +5、-2，系统反向 -5、+2
  const ledger = await query('SELECT account, delta FROM item_ledger WHERE txn_id = $1 ORDER BY id', [txnId])
  const userDeltas = ledger.filter((r) => r.account === `user:${u.id}`).map((r) => Number(r.delta))
  assert.deepEqual(userDeltas, [5, -2])
  const sysSum = ledger.filter((r) => r.account.startsWith('system:')).reduce((s, r) => s + Number(r.delta), 0)
  assert.equal(sysSum, -3, '系统侧应与用户侧 +3 相反')

  // 消耗超过持有量：抛 ITEM_NOT_AVAILABLE，事务回滚，数量不变
  await assert.rejects(
    () => withTransaction((client) => consumeItem(client, u.id, ITEM_A, 99)),
    (e) => e.code === 'ITEM_NOT_AVAILABLE'
  )
  const inv2 = await queryOne(
    'SELECT quantity FROM inventory WHERE user_id = $1 AND item_id = $2',
    [u.id, ITEM_A]
  )
  assert.equal(Number(inv2.quantity), 3, '回滚后数量应保持不变')
})

test('交易所挂单成交：托管 → 转账 → 手续费 → 物品过户', { skip }, async () => {
  const seller = await createUser()
  const buyer = await createUser()
  let listingId
  let txnId
  let trade

  await withTransaction(async (client) => {
    txnId = await newTxn(client, 'integration_market')
    await grantItem(client, seller.id, ITEM_A, 10, txnId, 'itest_grant')
    await credit(client, buyer.id, txnId, 1000, 'itest_credit', SYSTEM_ACCOUNTS.faucet)
    const l = await createListing(client, { userId: seller.id, itemId: ITEM_A, quantity: 2, price: 100, txnId })
    listingId = l.listingId
    trade = await buyListing(client, { buyerId: buyer.id, listingId, txnId })
  })

  assert.equal(trade.total, 200)
  assert.equal(trade.fee, 10, '手续费应为 200 × 5% = 10（向下取整）')

  // 挂单已成交
  const listing = await queryOne('SELECT status FROM market_listings WHERE id = $1', [listingId])
  assert.equal(listing.status, 'sold')

  // 物品过户：卖家 10 - 2 = 8，买家 2
  const sellerInv = await queryOne(
    'SELECT quantity FROM inventory WHERE user_id = $1 AND item_id = $2',
    [seller.id, ITEM_A]
  )
  const buyerInv = await queryOne(
    'SELECT quantity FROM inventory WHERE user_id = $1 AND item_id = $2',
    [buyer.id, ITEM_A]
  )
  assert.equal(Number(sellerInv.quantity), 8)
  assert.equal(Number(buyerInv.quantity), 2)

  // 金币守恒：买家 1000 - 200 = 800，卖家 +190（扣 10 手续费）
  const buyerRow = await queryOne('SELECT coins FROM users WHERE id = $1', [buyer.id])
  const sellerRow = await queryOne('SELECT coins FROM users WHERE id = $1', [seller.id])
  assert.equal(Number(buyerRow.coins), 800)
  assert.equal(Number(sellerRow.coins), 190)

  // 成交记录
  const t = await queryOne(
    'SELECT quantity, price, fee, buyer_id, seller_id FROM market_trades WHERE listing_id = $1',
    [listingId]
  )
  assert.equal(Number(t.quantity), 2)
  assert.equal(Number(t.price), 200)
  assert.equal(Number(t.fee), 10)
  assert.equal(Number(t.buyer_id), buyer.id)
  assert.equal(Number(t.seller_id), seller.id)

  // 手续费落 system:fee
  const feeRow = await queryOne(
    'SELECT delta FROM coin_ledger WHERE account = $1 AND txn_id = $2',
    [SYSTEM_ACCOUNTS.fee, txnId]
  )
  assert.equal(Number(feeRow.delta), 10)

  // 物品流水复式：user:seller -2、user:buyer +2
  const itemRows = await query(
    'SELECT account, delta FROM item_ledger WHERE txn_id = $1 AND reason = $2 ORDER BY id',
    [txnId, 'market_buy']
  )
  const itemDelta = {}
  for (const r of itemRows) itemDelta[r.account] = (itemDelta[r.account] || 0) + Number(r.delta)
  assert.equal(itemDelta[`user:${seller.id}`], -2)
  assert.equal(itemDelta[`user:${buyer.id}`], 2)
})

test('公会创建 + 贡献：复式扣款与贡献累计', { skip }, async () => {
  const leader = await createUser()
  const guildName = uniq('灰雾_')
  let guildId

  await withTransaction(async (client) => {
    const txnId = await newTxn(client, 'integration_guild')
    await credit(client, leader.id, txnId, 500, 'itest_credit', SYSTEM_ACCOUNTS.faucet)
    const g = await createGuild(client, { userId: leader.id, name: guildName, motto: '灰雾之上的愚者' })
    guildId = g.guildId
    await contribute(client, { userId: leader.id, amount: 150 })
  })

  // 公会已落库，创建者即会长
  const guild = await queryOne('SELECT leader_id, total_contribution FROM guilds WHERE id = $1', [guildId])
  assert.equal(Number(guild.leader_id), leader.id)
  assert.equal(Number(guild.total_contribution), 150)

  const member = await queryOne(
    'SELECT role, contribution FROM guild_members WHERE guild_id = $1 AND user_id = $2',
    [guildId, leader.id]
  )
  assert.equal(member.role, 'leader')
  assert.equal(Number(member.contribution), 150)

  // 余额守恒：500 - 150 = 350
  const leaderRow = await queryOne('SELECT coins FROM users WHERE id = $1', [leader.id])
  assert.equal(Number(leaderRow.coins), 350)

  // 复式记账：user -150、system:guild +150（contribute 自建流水号）
  const userLedger = await queryOne(
    "SELECT delta FROM coin_ledger WHERE account = $1 AND reason = 'guild_contribute'",
    [`user:${leader.id}`]
  )
  const sysLedger = await queryOne(
    "SELECT delta FROM coin_ledger WHERE account = $1 AND reason = 'guild_contribute' ORDER BY id DESC LIMIT 1",
    [GUILD_CONTRIBUTE_ACCOUNT]
  )
  assert.equal(Number(userLedger.delta), -150)
  assert.equal(Number(sysLedger.delta), 150)
})

test('章节奖励幂等：重复发放返回 alreadyGranted 且只发一次', { skip }, async () => {
  const u = await createUser()

  const first = await withTransaction(async (client) => {
    const txnId = await newTxn(client, 'integration_reward')
    return grantChapterReward(client, { userId: u.id, chapterId: 'chapter1', txnId })
  })
  assert.equal(first.alreadyGranted, false)
  assert.equal(first.amount, 200)

  const second = await withTransaction(async (client) => {
    const txnId = await newTxn(client, 'integration_reward')
    return grantChapterReward(client, { userId: u.id, chapterId: 'chapter1', txnId })
  })
  assert.equal(second.alreadyGranted, true, '第二次发放应命中幂等')
  assert.equal(second.amount, 0)

  const coins = await queryOne('SELECT coins FROM users WHERE id = $1', [u.id])
  assert.equal(Number(coins.coins), 200, '重复发放不应重复入账')

  const cnt = await queryOne('SELECT count(*)::int AS c FROM chapter_rewards WHERE user_id = $1', [u.id])
  assert.equal(cnt.c, 1, 'chapter_rewards 应只有一条记录')
})

test('复式记账全服对账：coin_ledger 总账平衡', { skip }, async () => {
  const totals = await ledgerTotals()
  assertBalanced(totals)
})
