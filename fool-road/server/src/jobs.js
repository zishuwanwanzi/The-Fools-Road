import { pool } from './db.js'
import { withTransaction } from './db.js'
import { unescrowItem } from './services/inventory.js'
import { unfreezeCoins } from './services/wallet.js'
import { settleAuction, snapshotPrices } from './services/market.js'
import { checkStopOrders } from './services/stopOrder.js'
import { liquidateShort } from './services/shortSell.js'

// 定时任务：进程内 setInterval + PostgreSQL advisory lock，保证多实例不会重复执行。
// 项目规则禁止擅自引入 node-cron，故用内置定时器，每日类任务用 admin_config 记录最后执行日期。

const LOCK_KEYS = { expire: 91001, custody: 91002, snapshot: 91003, refresh: 91004, discount: 91005, staleOrder: 91006, stopOrder: 91007, shortLiquidate: 91008 }

async function dailyGuard(key) {
  const client = await pool.connect()
  try {
    const r = await client.query("SELECT value->>'day' AS day FROM admin_config WHERE key = $1", [key])
    const last = r.rowCount ? r.rows[0].day : null
    const today = new Date().toISOString().slice(0, 10)
    if (last === today) return false
    await client.query(
      `INSERT INTO admin_config (key, value) VALUES ($1, jsonb_build_object('day', $2))
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [key, today]
    )
    return true
  } finally {
    client.release()
  }
}

async function runJob(name, lockKey, fn) {
  const client = await pool.connect()
  try {
    await client.query('SELECT pg_advisory_lock($1)', [lockKey])
    await client.query('BEGIN')
    await fn(client)
    await client.query('COMMIT')
    console.log(`[定时任务] ${name} 完成`)
  } catch (e) {
    await client.query('ROLLBACK')
    console.warn(`[定时任务] ${name} 失败：`, e && e.message)
  } finally {
    await client.query('SELECT pg_advisory_unlock($1)', [lockKey]).catch(() => {})
    client.release()
  }
}

// 过期单据退回 + 拍卖到点结算
async function expireAndSettle(client) {
  const expired = await client.query(
    `SELECT id, type FROM market_listings
     WHERE status = 'active' AND expire_at IS NOT NULL AND expire_at <= now()`,
    []
  )
  for (const l of expired.rows) {
    if (l.type === 'auction') {
      await settleAuction(client, l.id)
    } else if (l.type === 'buy_order') {
      const info = await client.query('SELECT seller_id, quantity, price FROM market_listings WHERE id = $1', [l.id])
      if (info.rowCount) {
        const i = info.rows[0]
        await unfreezeCoins(client, Number(i.seller_id), Number(i.price) * Number(i.quantity))
      }
      await client.query("UPDATE market_listings SET status = 'expired' WHERE id = $1", [l.id])
    } else {
      await unescrowItem(client, l.type, l.id)
      await client.query("UPDATE market_listings SET status = 'expired' WHERE id = $1", [l.id])
    }
  }
  return expired.rowCount
}

// 银行保管费：金库余额按日 0.1% 扣除
async function custodyFee(client) {
  const rows = await client.query(
    `UPDATE users SET coins_bank = coins_bank - fee
     FROM (SELECT id, FLOOR(coins_bank * 0.001) AS fee FROM users WHERE coins_bank >= 1000) f
     WHERE users.id = f.id
     RETURNING users.id, f.fee`
  )
  for (const r of rows.rows) {
    await client.query(
      `INSERT INTO coin_ledger (account, delta, reason) VALUES ($1, $2, 'bank_fee'), ('system:bank', $3, 'bank_fee')`,
      [`user:${r.id}`, -Number(r.fee), Number(r.fee)]
    )
  }
  return rows.rowCount
}

// 商店每日刷新
async function shopRefresh(client) {
  const r = await client.query('UPDATE shop_items SET sold_today = 0 WHERE sold_today > 0')
  return r.rowCount
}

// 限时折扣过期：到点的折扣商品恢复原价（清空 discount_price / discount_until）
async function discountExpire(client) {
  const r = await client.query(
    `UPDATE shop_items SET discount_price = NULL, discount_until = NULL
     WHERE discount_until IS NOT NULL AND discount_until <= now()`
  )
  return r.rowCount
}

// 订单超时自动取消：pending 订单超过 24 小时未支付则取消
async function cancelStaleOrders(client) {
  const r = await client.query(
    `UPDATE orders SET status = 'cancelled', cancelled_at = now()
     WHERE status = 'pending' AND created_at <= now() - interval '24 hours'`
  )
  return r.rowCount
}

// 止损单触发 + 做空爆仓检查（每 60 秒）
async function riskOrderSweep(client) {
  const triggered = await checkStopOrders(client)
  const opens = await client.query("SELECT id FROM short_positions WHERE status = 'open'")
  for (const p of opens.rows) {
    await liquidateShort(client, { positionId: p.id })
  }
  return { triggered, checked: opens.rowCount }
}

export async function startJobs() {
  // 过期 + 拍卖结算：每 60 秒
  setInterval(() => {
    runJob('过期与拍卖结算', LOCK_KEYS.expire, expireAndSettle)
  }, 60 * 1000)

  // 止损触发 + 做空爆仓：每 60 秒
  setInterval(() => {
    runJob('止损与爆仓检查', LOCK_KEYS.stopOrder, riskOrderSweep)
  }, 60 * 1000)

  // 每日：保管费 / 行情快照 / 商店刷新（每小时检查一次是否跨天）
  setInterval(async () => {
    if (await dailyGuard('last_custody_fee')) {
      await runJob('保管费', LOCK_KEYS.custody, custodyFee)
    }
    if (await dailyGuard('last_snapshot')) {
      await runJob('行情快照', LOCK_KEYS.snapshot, (client) => snapshotPrices(client))
    }
    if (await dailyGuard('last_shop_refresh')) {
      await runJob('商店刷新', LOCK_KEYS.refresh, shopRefresh)
    }
    if (await dailyGuard('last_discount_expire')) {
      await runJob('折扣过期', LOCK_KEYS.discount, discountExpire)
    }
    if (await dailyGuard('last_stale_order')) {
      await runJob('订单超时取消', LOCK_KEYS.staleOrder, cancelStaleOrders)
    }
  }, 60 * 60 * 1000)

  console.log('[定时任务] 已启动：过期/拍卖/止损/爆仓每 60s，保管费/行情/刷新/折扣/订单每日')
}
