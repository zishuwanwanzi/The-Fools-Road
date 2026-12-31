import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { query } from './db.js'

// 物品种子数据来源：优先 server/data/（生产部署时随包上传，目录自包含），
// 回退到仓库内 ../src/data/（本地开发）。
// 注意：不能用静态 import，否则生产机上 /root/src/data 不存在会直接崩溃。
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const COMPENDIUM_CANDIDATES = [
  path.join(__dirname, '..', 'data', 'compendium.js'),
  path.join(__dirname, '..', '..', 'src', 'data', 'compendium.js')
]

async function loadCompendium() {
  for (const p of COMPENDIUM_CANDIDATES) {
    if (existsSync(p)) return import(pathToFileURL(p).href)
  }
  throw new Error(
    `未找到 compendium.js，已尝试：${COMPENDIUM_CANDIDATES.join(' , ')}`
  )
}

const { pathways, sealedArtifacts, rarityOf } = await loadCompendium()

// 物品种子：从《八职业晋升路径与材料全表》生成 items + shop_items。
// 与前端 src/data/ascension.js 的 splitMaterials 完全一致，保证物品名 == 晋升校验所需名称。

const FILLED_TAG = /[（(][^（）()]*游戏补全[^（）()]*[）)]/g

// 拆分材料文本：先清理「（游戏补全…）」标注，再按中文顿号切分。
// 与前端 src/data/ascension.js 的同名函数必须完全一致——物品名即晋升校验依据。
export function splitMaterials(text) {
  if (!text) return []
  return String(text)
    .replace(FILLED_TAG, '')
    .split('、')
    .map((s) => s.trim())
    .filter(Boolean)
}

// 按稀有度定价（单位：金币/份）
const PRICE = {
  common: { main: 80, aux: 30, potion: 150 },
  rare: { main: 300, aux: 110, potion: 500 },
  epic: { main: 1200, aux: 400, potion: 2000 }
}

// 任务定义（静态配置）：event 为触发事件，param 为可选参数（章节/序列等），target 为目标次数。
const TASKS = [
  { id: 'main_clear_ch1', type: 'main', title: '初醒之路', description: '首次通关第一章', event: 'clear_chapter', param: 'chapter1', target: 1, reward_coins: 200, reward_items: [], sort_order: 1 },
  { id: 'main_ascend_8', type: 'main', title: '晋升·小丑', description: '首次晋升至序列 8', event: 'ascend', param: '8', target: 1, reward_coins: 500, reward_items: [], sort_order: 2 },
  { id: 'side_answer_50', type: 'side', title: '博学之人', description: '累计答对 50 题', event: 'answer_correct', param: null, target: 50, reward_coins: 300, reward_items: [], sort_order: 3 },
  { id: 'side_combo_5', type: 'side', title: '气运加身', description: '达成一次 5 连击', event: 'combo', param: '5', target: 1, reward_coins: 100, reward_items: [], sort_order: 4 },
  { id: 'side_buy_1', type: 'side', title: '古灵阁常客', description: '在商店购买 1 件物品', event: 'shop_buy', param: null, target: 1, reward_coins: 100, reward_items: [], sort_order: 5 },
  { id: 'side_answer_200', type: 'side', title: '知识的深渊', description: '累计答对 200 题', event: 'answer_correct', param: null, target: 200, reward_coins: 1000, reward_items: [], sort_order: 6 },
  { id: 'side_clear_3', type: 'side', title: '深入迷雾', description: '累计通关 3 个章节', event: 'clear_chapter', param: null, target: 3, reward_coins: 600, reward_items: [], sort_order: 7 }
]

export async function runSeed() {
  const items = [] // { item_id, name, category, career, seq, rarity, base_price }

  for (const p of pathways) {
    for (const s of p.sequences) {
      // 序列 0（真神唯一性）与序列 9（初始位阶）不进入商店
      if (s.seq === 0 || s.seq === 9) continue
      const r = rarityOf(s.seq).key
      const price = PRICE[r] || PRICE.common

      items.push({
        item_id: `${p.career}:${s.seq}:potion`,
        name: `${s.potion}魔药`,
        category: 'potion',
        career: p.career,
        seq: s.seq,
        rarity: r,
        base_price: price.potion
      })
      splitMaterials(s.main).forEach((m, i) => {
        items.push({
          item_id: `${p.career}:${s.seq}:main:${i}`,
          name: m,
          category: 'material',
          career: p.career,
          seq: s.seq,
          rarity: r,
          base_price: price.main
        })
      })
      splitMaterials(s.aux).forEach((m, i) => {
        items.push({
          item_id: `${p.career}:${s.seq}:aux:${i}`,
          name: m,
          category: 'material',
          career: p.career,
          seq: s.seq,
          rarity: r,
          base_price: price.aux
        })
      })
    }
  }

  // 封印物：进物品字典，但不进商店（限量/活动限定，另行机制）
  for (const a of sealedArtifacts) {
    items.push({
      item_id: `artifact:${a.no || a.name}`,
      name: a.name,
      category: 'artifact',
      career: null,
      seq: null,
      rarity: 'legend',
      base_price: 5000
    })
  }

  for (const it of items) {
    await query(
      `INSERT INTO items (item_id, name, category, career, seq, rarity, base_price)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (item_id) DO UPDATE SET
         name = EXCLUDED.name,
         category = EXCLUDED.category,
         career = EXCLUDED.career,
         seq = EXCLUDED.seq,
         rarity = EXCLUDED.rarity,
         base_price = EXCLUDED.base_price`,
      [it.item_id, it.name, it.category, it.career, it.seq, it.rarity, it.base_price]
    )
  }

  // 商店上架：所有材料与魔药，售价 = 底价；按稀有度设每日限购（封印物不在此列）
  // 序列门槛暂不启用（unlock_seq = 9 表示全员可买），价格是主要门槛；交易所（L3）再上序列门槛防小号。
  const dailyLimitOf = (r) => (r === 'epic' ? 1 : r === 'rare' ? 5 : null)
  const shop = items.filter((it) => it.category !== 'artifact')
  for (const it of shop) {
    await query(
      `INSERT INTO shop_items (item_id, price, daily_limit, sold_today, unlock_seq, active)
       VALUES ($1, $2, $3, 0, 9, TRUE)
       ON CONFLICT (item_id) DO UPDATE SET
         price = EXCLUDED.price,
         daily_limit = EXCLUDED.daily_limit,
         unlock_seq = EXCLUDED.unlock_seq`,
      [it.item_id, it.base_price, dailyLimitOf(it.rarity)]
    )
  }

  // 清理已不在当前配方中的旧商品：compendium 调整后残留的旧物品（含旧晋升材料）会混入
  // 晋升配方与商店，导致服务端要求消耗玩家永远买不到的旧材料。
  const shopIds = shop.map((it) => it.item_id)
  if (shopIds.length) {
    await query('DELETE FROM shop_items WHERE NOT (item_id = ANY($1::text[]))', [shopIds])
  }

  // 风控配置默认值（交易所序列门槛 / 单日限额 / 价格偏离 / 暴涨阈值）
  await query(
    `INSERT INTO admin_config (key, value) VALUES
     ('market_risk', '{"minSequence":9,"dailyTradeLimit":100,"dailyAmountLimit":100000,"priceDeviation":5,"ledgerSpikeThreshold":100000}')
     ON CONFLICT (key) DO NOTHING`
  )

  // 任务定义（幂等）
  for (const t of TASKS) {
    await query(
      `INSERT INTO tasks (id, type, title, description, event, param, target, reward_coins, reward_items, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT (id) DO UPDATE SET
         type = EXCLUDED.type, title = EXCLUDED.title, description = EXCLUDED.description,
         event = EXCLUDED.event, param = EXCLUDED.param, target = EXCLUDED.target,
         reward_coins = EXCLUDED.reward_coins, reward_items = EXCLUDED.reward_items, sort_order = EXCLUDED.sort_order`,
      [t.id, t.type, t.title, t.description, t.event, t.param, t.target, t.reward_coins, JSON.stringify(t.reward_items), t.sort_order]
    )
  }

  return { items: items.length, shop: shop.length, tasks: TASKS.length }
}
