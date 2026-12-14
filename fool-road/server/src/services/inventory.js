import { httpError } from './errors.js'

// 物品库存服务：数量由服务端增减，前端只读渲染。
// 每次增减同时写 item_ledger（复式），保证「用户侧流水 = 库存 + 托管」可对账。

async function insertItemLedger(client, txnId, account, itemId, delta, reason, refId) {
  await client.query(
    `INSERT INTO item_ledger (txn_id, account, item_id, delta, reason, ref_id)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [txnId, account, itemId, delta, reason, refId === undefined ? null : refId]
  )
}

export async function grantItem(client, userId, itemId, qty, txnId = null, reason = 'grant', counterAccount = 'system:shop') {
  await client.query(
    `INSERT INTO inventory (user_id, item_id, quantity) VALUES ($1, $2, $3)
     ON CONFLICT (user_id, item_id)
     DO UPDATE SET quantity = inventory.quantity + EXCLUDED.quantity`,
    [userId, itemId, qty]
  )
  await insertItemLedger(client, txnId, `user:${userId}`, itemId, qty, reason, null)
  await insertItemLedger(client, txnId, counterAccount, itemId, -qty, reason, null)
}

// 消耗物品：锁定库存行，不足则报错
export async function consumeItem(client, userId, itemId, qty, txnId = null, reason = 'consume', counterAccount = 'system:shop') {
  const r = await client.query(
    'SELECT quantity FROM inventory WHERE user_id = $1 AND item_id = $2 FOR UPDATE',
    [userId, itemId]
  )
  const cur = r.rowCount ? Number(r.rows[0].quantity) : 0
  if (cur < qty) throw httpError('物品数量不足', 'ITEM_NOT_AVAILABLE', 400)
  const left = cur - qty
  if (left === 0) {
    await client.query('DELETE FROM inventory WHERE user_id = $1 AND item_id = $2', [userId, itemId])
  } else {
    await client.query('UPDATE inventory SET quantity = $3 WHERE user_id = $1 AND item_id = $2', [userId, itemId, left])
  }
  await insertItemLedger(client, txnId, `user:${userId}`, itemId, -qty, reason, null)
  await insertItemLedger(client, txnId, counterAccount, itemId, qty, reason, null)
  return left
}

// 托管物品：背包 → escrow（内部转移，不写 item_ledger）
export async function escrowItem(client, userId, itemId, qty, refType, refId) {
  const r = await client.query(
    'SELECT quantity FROM inventory WHERE user_id = $1 AND item_id = $2 FOR UPDATE',
    [userId, itemId]
  )
  const cur = r.rowCount ? Number(r.rows[0].quantity) : 0
  if (cur < qty) throw httpError('物品数量不足', 'ITEM_NOT_AVAILABLE', 400)
  const left = cur - qty
  if (left === 0) {
    await client.query('DELETE FROM inventory WHERE user_id = $1 AND item_id = $2', [userId, itemId])
  } else {
    await client.query('UPDATE inventory SET quantity = $3 WHERE user_id = $1 AND item_id = $2', [userId, itemId, left])
  }
  await client.query(
    'INSERT INTO escrow_items (user_id, item_id, quantity, ref_type, ref_id) VALUES ($1, $2, $3, $4, $5)',
    [userId, itemId, qty, refType, refId]
  )
}

// 解除托管：escrow → 背包（内部转移，不写 item_ledger）
export async function unescrowItem(client, refType, refId) {
  const r = await client.query(
    'SELECT user_id, item_id, quantity FROM escrow_items WHERE ref_type = $1 AND ref_id = $2 FOR UPDATE',
    [refType, refId]
  )
  if (!r.rowCount) return null
  const e = r.rows[0]
  await client.query(
    `INSERT INTO inventory (user_id, item_id, quantity) VALUES ($1, $2, $3)
     ON CONFLICT (user_id, item_id) DO UPDATE SET quantity = inventory.quantity + EXCLUDED.quantity`,
    [e.user_id, e.item_id, e.quantity]
  )
  await client.query('DELETE FROM escrow_items WHERE ref_type = $1 AND ref_id = $2', [refType, refId])
  return e
}

// 结算托管给买家：物品从卖家转给买家，写物品流水（user:seller -qty, user:buyer +qty）
export async function settleEscrow(client, refType, refId, buyerId, txnId, reason) {
  const r = await client.query(
    'SELECT user_id AS seller, item_id, quantity FROM escrow_items WHERE ref_type = $1 AND ref_id = $2 FOR UPDATE',
    [refType, refId]
  )
  if (!r.rowCount) throw httpError('托管物品不存在', 'ESCROW_NOT_FOUND', 404)
  const e = r.rows[0]
  await client.query('DELETE FROM escrow_items WHERE ref_type = $1 AND ref_id = $2', [refType, refId])
  await insertItemLedger(client, txnId, `user:${e.seller}`, e.item_id, -e.quantity, reason, null)
  await insertItemLedger(client, txnId, `user:${buyerId}`, e.item_id, e.quantity, reason, null)
  await client.query(
    `INSERT INTO inventory (user_id, item_id, quantity) VALUES ($1, $2, $3)
     ON CONFLICT (user_id, item_id) DO UPDATE SET quantity = inventory.quantity + EXCLUDED.quantity`,
    [buyerId, e.item_id, e.quantity]
  )
  return e
}
