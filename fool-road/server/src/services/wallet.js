import { queryOne } from '../db.js'
import { httpError } from './errors.js'

// 金币钱包服务：唯一真相源是 users 表的 coins / coins_frozen / coins_bank。
// 复式记账：每笔价值变动写用户行 + system 反向行，保证全服 SUM(delta) = 0。
// 内部流转（存/取/冻结）不写流水，因为账户总额不变。

export const SYSTEM_ACCOUNTS = {
  faucet: 'system:faucet', // 关卡产出
  shop: 'system:shop',     // 商店（购买扣款 / 回收付款）
  fee: 'system:fee',       // 手续费
  bank: 'system:bank'      // 保管费
}

export async function getWallet(userId) {
  const row = await queryOne(
    'SELECT coins, coins_frozen, coins_bank FROM users WHERE id = $1',
    [userId]
  )
  if (!row) throw httpError('账号不存在', 'USER_NOT_FOUND', 404)
  return {
    coins: Number(row.coins),
    coinsFrozen: Number(row.coins_frozen),
    coinsBank: Number(row.coins_bank)
  }
}

// 事务内锁定用户行，返回当前余额；不存在返回 null
export async function lockUser(client, userId) {
  const r = await client.query(
    'SELECT coins, coins_frozen, coins_bank, sequence FROM users WHERE id = $1 FOR UPDATE',
    [userId]
  )
  if (r.rowCount === 0) return null
  const u = r.rows[0]
  return {
    coins: Number(u.coins),
    coinsFrozen: Number(u.coins_frozen),
    coinsBank: Number(u.coins_bank),
    sequence: Number(u.sequence)
  }
}

async function insertLedger(client, txnId, account, delta, reason, refId, balanceAfter) {
  await client.query(
    `INSERT INTO coin_ledger (txn_id, account, delta, reason, ref_id, balance_after)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [txnId, account, delta, reason, refId, balanceAfter === undefined ? null : balanceAfter]
  )
}

// 金额必须为正整数，防负数/NaN 导致扣款变入账
function assertPositiveAmount(amount) {
  const n = Number(amount)
  if (!Number.isFinite(n) || n <= 0) throw httpError('金额必须为正整数', 'BAD_AMOUNT', 400)
}

// 扣款（假设用户行已锁定）：user -amount，system +amount
export async function debitLocked(client, userId, txnId, amount, reason, sysAccount = SYSTEM_ACCOUNTS.shop, refId = null) {
  assertPositiveAmount(amount)
  const row = await lockUser(client, userId)
  if (!row) throw httpError('账号不存在', 'USER_NOT_FOUND', 404)
  if (row.coins < amount) throw httpError('金币不足', 'INSUFFICIENT_COINS', 400)
  const after = row.coins - amount
  await client.query('UPDATE users SET coins = coins - $2 WHERE id = $1', [userId, amount])
  await insertLedger(client, txnId, `user:${userId}`, -amount, reason, refId, after)
  await insertLedger(client, txnId, sysAccount, amount, reason, refId)
  return after
}

// 入账（假设用户行已锁定）：user +amount，system -amount
export async function creditLocked(client, userId, txnId, amount, reason, sysAccount = SYSTEM_ACCOUNTS.faucet, refId = null) {
  assertPositiveAmount(amount)
  const row = await lockUser(client, userId)
  if (!row) throw httpError('账号不存在', 'USER_NOT_FOUND', 404)
  const after = row.coins + amount
  await client.query('UPDATE users SET coins = coins + $2 WHERE id = $1', [userId, amount])
  await insertLedger(client, txnId, `user:${userId}`, amount, reason, refId, after)
  await insertLedger(client, txnId, sysAccount, -amount, reason, refId)
  return after
}

// 便捷封装：自带行锁（用于无需自定义锁顺序的场合）
export async function debit(client, userId, txnId, amount, reason, sysAccount, refId) {
  return debitLocked(client, userId, txnId, amount, reason, sysAccount, refId)
}
export async function credit(client, userId, txnId, amount, reason, sysAccount, refId) {
  return creditLocked(client, userId, txnId, amount, reason, sysAccount, refId)
}

// 金库存取：钱包与金库之间的内部流转，总额不变，不写流水
export async function deposit(client, userId, amount) {
  assertPositiveAmount(amount)
  const row = await lockUser(client, userId)
  if (!row) throw httpError('账号不存在', 'USER_NOT_FOUND', 404)
  if (row.coins < amount) throw httpError('金币不足', 'INSUFFICIENT_COINS', 400)
  await client.query('UPDATE users SET coins = coins - $2, coins_bank = coins_bank + $2 WHERE id = $1', [userId, amount])
  return { coins: row.coins - amount, coinsBank: row.coinsBank + amount }
}

export async function withdraw(client, userId, amount) {
  assertPositiveAmount(amount)
  const row = await lockUser(client, userId)
  if (!row) throw httpError('账号不存在', 'USER_NOT_FOUND', 404)
  if (row.coinsBank < amount) throw httpError('金库余额不足', 'INSUFFICIENT_BANK', 400)
  await client.query('UPDATE users SET coins = coins + $2, coins_bank = coins_bank - $2 WHERE id = $1', [userId, amount])
  return { coins: row.coins + amount, coinsBank: row.coinsBank - amount }
}

// 转账（带手续费）：买家扣 amount，卖家得 amount-fee，系统收 fee。
// 固定锁顺序：user_id 升序，防死锁。
export async function transferWithFee(client, fromUser, toUser, amount, fee, txnId, reason, refId = null) {
  assertPositiveAmount(amount)
  if (Number(fee) < 0) throw httpError('手续费不能为负', 'BAD_FEE', 400)
  const first = Math.min(fromUser, toUser)
  const second = Math.max(fromUser, toUser)
  const a = await lockUser(client, first)
  const b = first === second ? a : await lockUser(client, second)
  const from = fromUser === first ? a : b
  const to = toUser === first ? a : b
  if (from.coins < amount) throw httpError('金币不足', 'INSUFFICIENT_COINS', 400)

  const net = amount - fee
  const buyerAfter = from.coins - amount
  const sellerAfter = to.coins + net
  await client.query('UPDATE users SET coins = coins - $2 WHERE id = $1', [fromUser, amount])
  await client.query('UPDATE users SET coins = coins + $2 WHERE id = $1', [toUser, net])
  await insertLedger(client, txnId, `user:${fromUser}`, -amount, reason, refId, buyerAfter)
  await insertLedger(client, txnId, `user:${toUser}`, net, reason, refId, sellerAfter)
  if (fee > 0) await insertLedger(client, txnId, SYSTEM_ACCOUNTS.fee, fee, reason, refId)
  return { amount, fee, net, buyerAfter, sellerAfter }
}

// 冻结金币：钱包 → 托管（内部流转，不写流水）
export async function freezeCoins(client, userId, amount) {
  assertPositiveAmount(amount)
  const row = await lockUser(client, userId)
  if (!row) throw httpError('账号不存在', 'USER_NOT_FOUND', 404)
  if (row.coins < amount) throw httpError('金币不足', 'INSUFFICIENT_COINS', 400)
  await client.query('UPDATE users SET coins = coins - $2, coins_frozen = coins_frozen + $2 WHERE id = $1', [userId, amount])
  return { coins: row.coins - amount, coinsFrozen: row.coinsFrozen + amount }
}

// 解冻金币：托管 → 钱包（内部流转，不写流水）
export async function unfreezeCoins(client, userId, amount) {
  assertPositiveAmount(amount)
  const row = await lockUser(client, userId)
  if (!row) throw httpError('账号不存在', 'USER_NOT_FOUND', 404)
  if (row.coinsFrozen < amount) throw httpError('托管金币不足', 'INSUFFICIENT_FROZEN', 400)
  await client.query('UPDATE users SET coins = coins + $2, coins_frozen = coins_frozen - $2 WHERE id = $1', [userId, amount])
  return { coins: row.coins + amount, coinsFrozen: row.coinsFrozen - amount }
}

// 结算托管金币：买家冻结金 → 卖家（净额）+ 系统手续费。
// 买家金币不变、托管减少；卖家金币增加。总账仍平衡。
// 开户礼：注册即到账的启动金，所有入口共用同一份幂等补发逻辑。
export const WELCOME_BONUS = 2000

// 事务内调用：给未领过开户礼的玩家补发，幂等。
// 先 FOR UPDATE 锁用户行再判定，杜绝并发重复发放；领过则返回 false。
export async function ensureWelcomeBonus(client, userId) {
  await lockUser(client, userId)
  const got = await client.query(
    "SELECT 1 FROM coin_ledger WHERE account = $1 AND reason = 'welcome_bonus' LIMIT 1",
    [`user:${userId}`]
  )
  if (got.rowCount > 0) return false
  const txn = await client.query(
    "INSERT INTO txns (type, status) VALUES ('welcome_bonus', 'done') RETURNING id"
  )
  await creditLocked(client, userId, txn.rows[0].id, WELCOME_BONUS, 'welcome_bonus', SYSTEM_ACCOUNTS.faucet, null)
  return true
}

export async function settleFrozenToSeller(client, buyerId, sellerId, amount, fee, txnId, reason, refId = null) {
  assertPositiveAmount(amount)
  if (Number(fee) < 0) throw httpError('手续费不能为负', 'BAD_FEE', 400)
  const first = Math.min(buyerId, sellerId)
  const second = Math.max(buyerId, sellerId)
  const a = await lockUser(client, first)
  const b = first === second ? a : await lockUser(client, second)
  const buyer = buyerId === first ? a : b
  const seller = sellerId === first ? a : b
  if (buyer.coinsFrozen < amount) throw httpError('托管金币不足', 'INSUFFICIENT_FROZEN', 400)

  const net = amount - fee
  const sellerAfter = seller.coins + net
  await client.query('UPDATE users SET coins_frozen = coins_frozen - $2 WHERE id = $1', [buyerId, amount])
  await client.query('UPDATE users SET coins = coins + $2 WHERE id = $1', [sellerId, net])
  await insertLedger(client, txnId, `user:${buyerId}`, -amount, reason, refId, buyer.coins)
  await insertLedger(client, txnId, `user:${sellerId}`, net, reason, refId, sellerAfter)
  if (fee > 0) await insertLedger(client, txnId, SYSTEM_ACCOUNTS.fee, fee, reason, refId)
  return { amount, fee, net, sellerAfter }
}
