<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useGame, pushToast } from '../store/game'
import { api } from '../api'
import { professions } from '../data/professions'
import gulinggeImg from '../assets/古灵阁-对称居中.png'

const router = useRouter()
const route = useRoute()
const game = useGame()

// 支持从仪式室「一键打包」跳转：/gulingge?tab=cart&pack=ascension&career=...&seq=...
const GULINGGE_TABS = ['shop', 'cart', 'bank', 'bag', 'market', 'ticker', 'watchlist']
const initialTab = GULINGGE_TABS.includes(String(route.query.tab || '')) ? String(route.query.tab) : 'shop'
const tab = ref(initialTab) // shop / cart / bank / bag / market / ticker / watchlist
const packInfo = computed(() => {
  if (route.query.pack !== 'ascension') return null
  return { career: String(route.query.career || ''), seq: String(route.query.seq || '') }
})
const wallet = ref({ coins: 0, coinsFrozen: 0, coinsBank: 0 })
const inventory = ref([])
const ledger = ref([])
const marketList = ref([])
const loading = ref(false)
const error = ref('')
// 统一防重复提交：同一时刻只允许一个花钱/发请求的操作进行，防止连点重复扣款/重复下单
const acting = ref('')
function isActing(key) { return acting.value === key }

// 柜台：后端筛选目录（职业/稀有度/排序/关键词）
const shopCatalogItems = ref([])
const recommendList = ref([])
const careers = ref([])
const rarities = ref([])
const careerFilter = ref('')
const rarityFilter = ref('')
const sortFilter = ref('seq_desc')
const keyword = ref('')

// 购物车 + 订单
const cartItems = ref([])
const cartSummary = ref({ itemCount: 0, totalAmount: 0 })
const orders = ref([])

// 行情
const tickers = ref([])
const expandedItem = ref('')
const klineData = ref([])
const orderBookData = ref({ bids: [], asks: [] })

// 我的交易
const myListings = ref([])
const myTrades = ref([])

// 收藏 + 名称映射（ticker 列表不返回 name，用映射兜底显示）
const watchlistItems = ref([])
const watchSet = ref(new Set())
const watchLoaded = ref(false)
const nameMap = ref({})

const marketType = ref('listing') // listing / buy_order / barter / auction

// 行情：K线周期与技术指标
const klinePeriod = ref('1h')
const KLINE_PERIODS = ['5m', '1h', '1d', '1w']
const indicatorName = ref('') // '' / ma / macd / rsi / boll
const indicatorData = ref(null)
const INDICATOR_META = {
  ma: { label: 'MA', period: 5 },
  macd: { label: 'MACD', period: 0 },
  rsi: { label: 'RSI', period: 14 },
  boll: { label: '布林', period: 20 }
}

// 柜台：贵宾 / 灰雾券 / 限时献礼
const vipInfo = ref({ level: 0, name: '普通', discount: 1 })
const coupons = ref([])
const myCoupons = ref([])
const flashSales = ref([])

// 交易评价：本会话已提交口碑的成交 id（本地标记，避免重复提交）
const reviewedTrades = ref(new Set())

// 止损单 + 做空仓位
const myStops = ref([])
const myShorts = ref([])

const prof = computed(() => professions.find((p) => p.name === game.profession) || professions[0])

function uuid() {
  return 'gk-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10)
}

// 把 { itemId, name } 集合登记进名称映射，供行情表显示物品名
function registerNames(list) {
  const m = { ...nameMap.value }
  let changed = false
  for (const it of list || []) {
    if (it && it.itemId && it.name && m[it.itemId] !== it.name) {
      m[it.itemId] = it.name
      changed = true
    }
  }
  if (changed) nameMap.value = m
}
function itemName(id) {
  return nameMap.value[id] || id
}

function fmtTime(t) {
  if (!t) return ''
  const d = new Date(t)
  return isNaN(d.getTime()) ? String(t) : d.toLocaleString()
}

async function loadWallet() {
  const r = await api.gulingge.wallet()
  wallet.value = r.data
}
async function loadShopCatalog() {
  const params = { sort: sortFilter.value || 'seq_desc', limit: 90 }
  if (careerFilter.value) params.career = careerFilter.value
  if (rarityFilter.value) params.rarity = rarityFilter.value
  if (keyword.value.trim()) params.search = keyword.value.trim()
  try {
    const r = await api.shopCatalog.items(params)
    shopCatalogItems.value = r.data.list || []
    registerNames(shopCatalogItems.value)
  } catch (e) {
    pushToast((e && e.message) || '商品加载失败', 'error')
  }
}
async function loadRecommend() {
  try {
    const r = await api.gulingge.recommendItems(4)
    recommendList.value = (r && r.data && r.data.list) || []
  } catch {
    recommendList.value = []
  }
}
async function loadCatalogMeta() {
  // 筛选枚举失败不打断主流程，仅下拉为空
  try {
    const r = await api.shopCatalog.categories()
    careers.value = r.data.careers || []
    rarities.value = r.data.rarities || []
  } catch (e) { /* 忽略 */ }
}
async function loadInventory() {
  const r = await api.gulingge.inventory()
  inventory.value = r.data.list || []
  registerNames(inventory.value)
}
async function loadLedger() {
  const r = await api.gulingge.bankLedger(null, 30)
  ledger.value = r.data.list || []
}
async function loadMarket() {
  const r = await api.gulingge.marketListings(marketType.value)
  marketList.value = r.data.list || []
  registerNames(marketList.value)
}

async function loadCart() {
  try {
    const [c, s] = await Promise.all([api.cart.list(), api.cart.summary()])
    cartItems.value = c.data.list || []
    cartSummary.value = s.data || { itemCount: 0, totalAmount: 0 }
    registerNames(cartItems.value)
  } catch (e) {
    pushToast((e && e.message) || '购物车加载失败', 'error')
  }
}
async function loadOrders() {
  try {
    const r = await api.cart.orders()
    orders.value = r.data.list || []
  } catch (e) {
    pushToast((e && e.message) || '订单加载失败', 'error')
  }
}

async function loadTicker() {
  try {
    const r = await api.ticker.list()
    tickers.value = r.data.list || []
  } catch (e) {
    pushToast((e && e.message) || '行情加载失败', 'error')
  }
}
async function loadOrderBook(itemId) {
  try {
    const o = await api.orderBook.orderbook(itemId, 5)
    orderBookData.value = o.data || { bids: [], asks: [] }
  } catch (e) {
    pushToast((e && e.message) || '盘口加载失败', 'error')
  }
}
async function loadKline(itemId) {
  try {
    const k = await api.ticker.kline(itemId, klinePeriod.value, 30)
    klineData.value = k.data.list || []
  } catch (e) {
    pushToast((e && e.message) || 'K线加载失败', 'error')
  }
}
async function openTickerDetail(itemId) {
  if (expandedItem.value === itemId) {
    expandedItem.value = ''
    indicatorName.value = ''
    indicatorData.value = null
    return
  }
  expandedItem.value = itemId
  klineData.value = []
  orderBookData.value = { bids: [], asks: [] }
  indicatorName.value = ''
  indicatorData.value = null
  klinePeriod.value = '1h'
  await Promise.all([loadKline(itemId), loadOrderBook(itemId)])
}

async function loadPortfolio() {
  try {
    const [l, t] = await Promise.all([api.portfolio.listings(), api.portfolio.trades(50)])
    myListings.value = l.data.list || []
    myTrades.value = t.data.list || []
    registerNames([...myListings.value, ...myTrades.value])
  } catch (e) {
    pushToast((e && e.message) || '我的交易加载失败', 'error')
  }
}

async function loadWatchlist() {
  try {
    const r = await api.watchlist.list()
    watchlistItems.value = r.data.items || []
    registerNames(watchlistItems.value)
    watchSet.value = new Set(watchlistItems.value.map((w) => w.itemId))
    watchLoaded.value = true
  } catch (e) {
    pushToast((e && e.message) || '收藏加载失败', 'error')
  }
}
function isWatched(id) {
  return watchSet.value.has(id)
}
async function toggleWatch(item) {
  if (acting.value) return
  const id = item.itemId
  const name = item.name || itemName(id)
  acting.value = 'watch:' + id
  try {
    if (watchSet.value.has(id)) {
      await api.watchlist.remove(id)
      const s = new Set(watchSet.value)
      s.delete(id)
      watchSet.value = s
      pushToast(`已取消收藏 ${name}`, 'info')
    } else {
      await api.watchlist.add(id)
      const s = new Set(watchSet.value)
      s.add(id)
      watchSet.value = s
      pushToast(`已收藏 ${name}`, 'loot')
    }
    if (tab.value === 'watchlist') await loadWatchlist()
  } catch (e) {
    pushToast((e && e.message) || '收藏操作失败', 'error')
  } finally {
    acting.value = ''
  }
}

// ---- 柜台：贵宾 / 灰雾券 / 限时献礼 ----
async function loadVip() {
  try {
    const r = await api.shopExt.vip()
    vipInfo.value = r.data || { level: 0, name: '普通', discount: 1 }
  } catch (e) {
    pushToast((e && e.message) || '贵宾信息加载失败', 'error')
  }
}
async function loadCoupons() {
  try {
    const [a, b] = await Promise.all([api.shopExt.coupons(), api.shopExt.myCoupons()])
    coupons.value = a.data.list || []
    myCoupons.value = b.data.list || []
  } catch (e) {
    pushToast((e && e.message) || '灰雾券加载失败', 'error')
  }
}
async function loadFlashSales() {
  try {
    const r = await api.shopExt.flashSales()
    flashSales.value = r.data.list || []
    registerNames(flashSales.value)
  } catch (e) {
    pushToast((e && e.message) || '限时献礼加载失败', 'error')
  }
}
// 券面额文案：reduce 满减 / discount 折扣
function fmtCouponValue(c) {
  if (!c) return ''
  if (c.type === 'reduce') return `减 ${c.value}`
  if (c.type === 'discount') return `${(c.value / 10).toFixed(1).replace(/\.0$/, '')} 折`
  return String(c.value)
}
const vipDiscountLabel = computed(() => {
  const d = Number(vipInfo.value.discount)
  if (!d || d >= 1) return ''
  return `${(d * 10).toFixed(1).replace(/\.0$/, '')} 折`
})
async function claimCoupon(c) {
  if (acting.value) return
  acting.value = 'claim:' + c.id
  try {
    await api.shopExt.claimCoupon(c.id, uuid())
    await loadCoupons()
    pushToast(`已领取灰雾券「${c.name}」`, 'loot')
  } catch (e) {
    pushToast((e && e.message) || '领取失败', 'error')
  } finally {
    acting.value = ''
  }
}
async function buyFlash(f) {
  if (acting.value) return
  const q = Number(window.prompt(`抢购「${f.name || itemName(f.itemId)}」@ ${f.flashPrice} 金币，数量`) || 0)
  if (!q || q <= 0) return
  acting.value = 'flash:' + f.id
  try {
    const r = await api.shopExt.flashBuy(f.id, q, uuid())
    const d = r.data || {}
    await Promise.all([loadFlashSales(), loadWallet(), loadInventory()])
    pushToast(`献礼入手 ${itemName(f.itemId)} ×${d.quantity ?? q} · 花费 ${d.total ?? 0} 金币`, 'loot')
  } catch (e) {
    pushToast((e && e.message) || '抢购失败', 'error')
  } finally {
    acting.value = ''
  }
}

// ---- 行情：技术指标 ----
async function loadIndicator(itemId) {
  indicatorData.value = null
  if (!indicatorName.value) return
  const meta = INDICATOR_META[indicatorName.value] || {}
  try {
    const r = await api.indicator.get(itemId, indicatorName.value, meta.period || '', klinePeriod.value)
    indicatorData.value = r.data
  } catch (e) {
    pushToast((e && e.message) || '指标加载失败', 'error')
  }
}
async function setKlinePeriod(p) {
  if (klinePeriod.value === p || !expandedItem.value) return
  klinePeriod.value = p
  await loadKline(expandedItem.value)
  if (indicatorName.value) await loadIndicator(expandedItem.value)
}
async function setIndicator(name) {
  if (!expandedItem.value) return
  indicatorName.value = indicatorName.value === name ? '' : name
  if (indicatorName.value) await loadIndicator(expandedItem.value)
  else indicatorData.value = null
}
// 指标数值序列 → 展示结构（数组单序列 / macd、布林带多序列）
const indicatorSeries = computed(() => {
  const d = indicatorData.value
  if (!d) return []
  const series = Array.isArray(d)
    ? [{ label: indicatorName.value.toUpperCase(), arr: d }]
    : Object.keys(d).map((k) => ({ label: k.toUpperCase(), arr: d[k] || [] }))
  return series
    .map((s) => {
      const vals = s.arr.filter((v) => v != null)
      return {
        label: s.label,
        latest: vals.length ? vals[vals.length - 1] : '—',
        values: vals.slice(-12)
      }
    })
    .filter((s) => s.values.length)
})

// ---- 限价单（限价买入 / 限价卖出）----
async function limitBuy(itemId) {
  if (acting.value) return
  const price = Number(window.prompt(`限价买入「${itemName(itemId)}」，输入单价（金币）`) || 0)
  if (!price || price <= 0) return
  const q = Number(window.prompt(`限价买入「${itemName(itemId)}」，数量`) || 0)
  if (!q || q <= 0) return
  acting.value = 'lbuy:' + itemId
  try {
    const r = await api.orderBook.limitBuy(itemId, q, price, uuid())
    const d = r.data || {}
    await Promise.all([loadTicker(), loadWallet(), loadInventory(), loadOrderBook(itemId)])
    pushToast(`限价买入 成交 ${d.filled ?? 0} · 余 ${d.remaining ?? 0} 挂单${d.avgPrice != null ? ` · 均价 ${d.avgPrice}` : ''}`, 'loot')
  } catch (e) {
    pushToast((e && e.message) || '限价买入失败', 'error')
  } finally {
    acting.value = ''
  }
}
async function limitSell(itemId) {
  if (acting.value) return
  const price = Number(window.prompt(`限价卖出「${itemName(itemId)}」，输入单价（金币）`) || 0)
  if (!price || price <= 0) return
  const q = Number(window.prompt(`限价卖出「${itemName(itemId)}」，数量`) || 0)
  if (!q || q <= 0) return
  acting.value = 'lsell:' + itemId
  try {
    const r = await api.orderBook.limitSell(itemId, q, price, uuid())
    const d = r.data || {}
    await Promise.all([loadTicker(), loadWallet(), loadInventory(), loadOrderBook(itemId)])
    pushToast(`限价卖出 成交 ${d.filled ?? 0} · 余 ${d.remaining ?? 0} 挂单${d.avgPrice != null ? ` · 均价 ${d.avgPrice}` : ''}`, 'loot')
  } catch (e) {
    pushToast((e && e.message) || '限价卖出失败', 'error')
  } finally {
    acting.value = ''
  }
}

// ---- 止损单 + 做空 ----
async function loadRiskOrders() {
  try {
    const [s, h] = await Promise.all([api.riskOrder.stops(), api.riskOrder.shorts()])
    myStops.value = s.data?.list || []
    myShorts.value = h.data?.list || []
  } catch (e) { /* 未登录或后端不可用忽略 */ }
}
async function stopSell(itemId) {
  if (acting.value) return
  const price = Number(window.prompt(`为「${itemName(itemId)}」挂止损单，输入触发价（金币，跌到此价自动卖出）`) || 0)
  if (!price || price <= 0) return
  const q = Number(window.prompt('止损数量') || 0)
  if (!q || q <= 0) return
  acting.value = 'stop:' + itemId
  try {
    await api.riskOrder.stop(itemId, q, price, uuid())
    await loadRiskOrders()
    await loadInventory()
    pushToast(`止损单已挂 · ${itemName(itemId)} ×${q} @ ${price}`, 'loot')
  } catch (e) {
    pushToast((e && e.message) || '止损单挂单失败', 'error')
  } finally {
    acting.value = ''
  }
}
async function cancelStop(o) {
  if (acting.value) return
  acting.value = 'stopCancel:' + o.id
  try {
    await api.riskOrder.stopCancel(o.id)
    await loadRiskOrders()
    await loadInventory()
    pushToast('止损单已撤，物品退回背包', 'loot')
  } catch (e) {
    pushToast((e && e.message) || '撤单失败', 'error')
  } finally {
    acting.value = ''
  }
}
async function shortOpen(itemId) {
  if (acting.value) return
  const q = Number(window.prompt(`做空「${itemName(itemId)}」，数量（赌它下跌）`) || 0)
  if (!q || q <= 0) return
  if (!window.confirm(`确认做空「${itemName(itemId)}」×${q}？做空需冻结 50% 保证金，跌了赚、涨了亏。`)) return
  acting.value = 'short:' + itemId
  try {
    const r = await api.riskOrder.shortOpen(itemId, q, uuid())
    const d = r.data || {}
    await Promise.all([loadRiskOrders(), loadWallet()])
    pushToast(`做空开仓 · 入场价 ${d.entryPrice ?? '—'} · 保证金 ${d.margin ?? '—'}`, 'loot')
  } catch (e) {
    pushToast((e && e.message) || '做空开仓失败', 'error')
  } finally {
    acting.value = ''
  }
}
async function shortClose(p) {
  if (acting.value) return
  acting.value = 'shortClose:' + p.id
  try {
    const r = await api.riskOrder.shortClose(p.id, uuid())
    const d = r.data || {}
    await Promise.all([loadRiskOrders(), loadWallet()])
    pushToast(d.profit != null ? `平仓 · 盈亏 ${d.profit > 0 ? '+' : ''}${d.profit} 金币` : '已平仓', d.profit >= 0 ? 'loot' : 'error')
  } catch (e) {
    pushToast((e && e.message) || '平仓失败', 'error')
  } finally {
    acting.value = ''
  }
}

// ---- 交易评价（口碑）----
async function reviewTrade(t) {
  if (acting.value) return
  const rating = Number(window.prompt(`为「${t.name}」这笔成交留下口碑（评分 1-5）`) || 0)
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return
  const comment = window.prompt('评语（可留空）') || ''
  acting.value = 'review:' + t.id
  try {
    await api.review.create(t.id, rating, comment)
    const s = new Set(reviewedTrades.value)
    s.add(t.id)
    reviewedTrades.value = s
    pushToast(`口碑已提交 · ${rating} 分`, 'loot')
  } catch (e) {
    pushToast((e && e.message) || '评价失败', 'error')
  } finally {
    acting.value = ''
  }
}

async function refresh() {
  loading.value = true
  error.value = ''
  try {
    await Promise.all([loadWallet(), loadInventory(), loadLedger(), loadMarket(), loadShopCatalog(), loadCatalogMeta(), loadRecommend()])
  } catch (e) {
    error.value = (e && e.message) || '加载失败，请确认已登录'
  } finally {
    loading.value = false
  }
}

// 切到新 Tab 时按需加载对应数据，避免一次性拉全部
watch(tab, (t) => {
  if (t === 'cart') {
    loadCart()
    loadOrders()
  } else if (t === 'ticker') {
    loadTicker()
    loadRiskOrders()
  } else if (t === 'watchlist') {
    loadWatchlist()
  } else if (t === 'market') {
    loadPortfolio()
  } else if (t === 'shop') {
    loadVip()
    loadCoupons()
    loadFlashSales()
    if (!watchLoaded.value) loadWatchlist()
  } else if (t === 'bag' && !watchLoaded.value) {
    loadWatchlist()
  }
}, { immediate: true })

async function buy(item) {
  if (acting.value) return
  acting.value = 'buy:' + item.itemId
  try {
    const r = await api.gulingge.shopBuy(item.itemId, 1, uuid())
    await refresh()
    pushToast(`购入 ${item.name} · 花费 ${r.data.total} 金币`, 'loot')
  } catch (e) {
    pushToast((e && e.message) || '购买失败', 'error')
  } finally {
    acting.value = ''
  }
}

async function addToCart(item) {
  if (acting.value) return
  acting.value = 'cart:' + item.itemId
  try {
    await api.cart.add(item.itemId, 1)
    pushToast(`已加入购物车 ${item.name}`, 'loot')
  } catch (e) {
    pushToast((e && e.message) || '加入购物车失败', 'error')
  } finally {
    acting.value = ''
  }
}

async function changeQty(c, delta) {
  if (acting.value) return
  const q = (c.quantity || 0) + delta
  acting.value = 'qty:' + c.itemId
  try {
    await api.cart.update(c.itemId, q)
    await loadCart()
  } catch (e) {
    pushToast((e && e.message) || '修改数量失败', 'error')
  } finally {
    acting.value = ''
  }
}
async function removeFromCart(c) {
  if (acting.value) return
  acting.value = 'rm:' + c.itemId
  try {
    await api.cart.remove(c.itemId)
    await loadCart()
    pushToast(`已移除 ${c.name}`, 'info')
  } catch (e) {
    pushToast((e && e.message) || '移除失败', 'error')
  } finally {
    acting.value = ''
  }
}
async function checkout() {
  if (acting.value) return
  acting.value = 'checkout'
  try {
    const r = await api.cart.createOrder(uuid())
    await Promise.all([loadCart(), loadOrders()])
    pushToast(`已下单 #${r.data.orderId} · 合计 ${r.data.totalAmount} 金币`, 'loot')
  } catch (e) {
    pushToast((e && e.message) || '下单失败', 'error')
  } finally {
    acting.value = ''
  }
}
async function payOrder(o) {
  if (acting.value) return
  acting.value = 'pay:' + o.id
  try {
    const r = await api.cart.payOrder(o.id, uuid())
    await Promise.all([loadCart(), loadOrders(), loadWallet(), loadInventory()])
    pushToast(`订单 #${o.id} 支付成功 · 花费 ${r.data.totalAmount} 金币`, 'loot')
  } catch (e) {
    pushToast((e && e.message) || '支付失败', 'error')
  } finally {
    acting.value = ''
  }
}
async function cancelOrder(o) {
  if (acting.value) return
  acting.value = 'cancelOrder:' + o.id
  try {
    await api.cart.cancelOrder(o.id)
    await loadOrders()
    pushToast(`订单 #${o.id} 已取消`, 'info')
  } catch (e) {
    pushToast((e && e.message) || '取消失败', 'error')
  } finally {
    acting.value = ''
  }
}

async function marketBuy(itemId) {
  if (acting.value) return
  const q = Number(window.prompt(`市价买入「${itemName(itemId)}」，数量`) || 0)
  if (!q || q <= 0) return
  acting.value = 'mbuy:' + itemId
  try {
    const r = await api.orderBook.marketBuy(itemId, q, uuid())
    await Promise.all([loadTicker(), loadWallet(), loadInventory()])
    pushToast(`市价买入 ${itemName(itemId)} ×${r.data.filled} · 花费 ${r.data.totalCost} 金币`, 'loot')
  } catch (e) {
    pushToast((e && e.message) || '买入失败', 'error')
  } finally {
    acting.value = ''
  }
}
async function marketSell(itemId) {
  if (acting.value) return
  const q = Number(window.prompt(`市价卖出「${itemName(itemId)}」，数量`) || 0)
  if (!q || q <= 0) return
  acting.value = 'msell:' + itemId
  try {
    const r = await api.orderBook.marketSell(itemId, q, uuid())
    await Promise.all([loadTicker(), loadWallet(), loadInventory()])
    pushToast(`市价卖出 ${itemName(itemId)} ×${r.data.filled} · 得 ${r.data.totalProceeds} 金币`, 'loot')
  } catch (e) {
    pushToast((e && e.message) || '卖出失败', 'error')
  } finally {
    acting.value = ''
  }
}

async function sell(item) {
  if (acting.value) return
  acting.value = 'sell:' + item.itemId
  try {
    const r = await api.gulingge.shopSell(item.itemId, 1, uuid())
    await refresh()
    pushToast(`售出 ${item.name} · 得 ${r.data.proceeds} 金币`, 'loot')
  } catch (e) {
    pushToast((e && e.message) || '出售失败', 'error')
  } finally {
    acting.value = ''
  }
}

async function bankDeposit() {
  if (acting.value) return
  const amount = Number(window.prompt('存入金额（金币）') || 0)
  if (!amount || amount <= 0) return
  acting.value = 'deposit'
  try {
    await api.gulingge.bankDeposit(amount)
    await refresh()
    pushToast(`已存入 ${amount} 金币`, 'loot')
  } catch (e) { pushToast((e && e.message) || '存入失败', 'error') } finally { acting.value = '' }
}
async function bankWithdraw() {
  if (acting.value) return
  const amount = Number(window.prompt('取出金额（金币）') || 0)
  if (!amount || amount <= 0) return
  acting.value = 'withdraw'
  try {
    await api.gulingge.bankWithdraw(amount)
    await refresh()
    pushToast(`已取出 ${amount} 金币`, 'loot')
  } catch (e) { pushToast((e && e.message) || '取出失败', 'error') } finally { acting.value = '' }
}

async function buyListing(l) {
  if (acting.value) return
  acting.value = 'buyListing:' + l.id
  try {
    const r = await api.gulingge.marketBuy(l.id, uuid())
    await refresh()
    pushToast(`购得 ${l.name} ×${l.quantity} · 成交价 ${r.data.total}`, 'loot')
  } catch (e) { pushToast((e && e.message) || '购买失败', 'error') } finally { acting.value = '' }
}
async function listItem(it) {
  if (acting.value) return
  const price = Number(window.prompt(`为「${it.name}」挂单，单价（金币）`) || 0)
  if (!price || price <= 0) return
  acting.value = 'list:' + it.itemId
  try {
    await api.gulingge.marketList(it.itemId, 1, price, uuid())
    await refresh()
    pushToast(`已挂单 ${it.name} · 单价 ${price}`, 'loot')
  } catch (e) { pushToast((e && e.message) || '挂单失败', 'error') } finally { acting.value = '' }
}
async function cancelListing(l) {
  if (acting.value) return
  if (!window.confirm(`确定撤下「${l.name}」的挂单？物品将退回背包，已成交部分不变。`)) return
  acting.value = 'cancelList:' + l.id
  try {
    await api.gulingge.marketCancel(l.id)
    await refresh()
    pushToast(`已撤单 ${l.name}，物品退回背包`, 'loot')
  } catch (e) { pushToast((e && e.message) || '撤单失败', 'error') } finally { acting.value = '' }
}

async function fillBuyOrder(l) {
  if (acting.value) return
  acting.value = 'fill:' + l.id
  try {
    const r = await api.gulingge.buyOrderFill(l.id, uuid())
    await refresh()
    pushToast(`供货完成 · 得 ${r.data.total - r.data.fee} 金币`, 'loot')
  } catch (e) { pushToast((e && e.message) || '供货失败', 'error') } finally { acting.value = '' }
}
async function acceptBarter(l) {
  if (acting.value) return
  acting.value = 'barter:' + l.id
  try {
    await api.gulingge.barterAccept(l.id, uuid())
    await refresh()
    pushToast(`易物成交 · 你获得 ${l.name}`, 'loot')
  } catch (e) { pushToast((e && e.message) || '易物失败', 'error') } finally { acting.value = '' }
}
async function bidAuction(l) {
  if (acting.value) return
  const price = Number(window.prompt(`当前最高 ${l.topBid || l.price}，输入你的出价`) || 0)
  if (!price || price <= 0) return
  acting.value = 'bid:' + l.id
  try {
    await api.gulingge.auctionBid(l.id, price, uuid())
    await refresh()
    pushToast(`已出价 ${price} 金币`, 'loot')
  } catch (e) { pushToast((e && e.message) || '出价失败', 'error') } finally { acting.value = '' }
}
async function createBuyOrder() {
  if (acting.value) return
  const itemId = window.prompt('求购的物品名（请输入物品名）')
  const price = Number(window.prompt('出价（金币）') || 0)
  if (!itemId || !price || price <= 0) return
  acting.value = 'createBuyOrder'
  try {
    await api.gulingge.buyOrder(itemId, 1, price, uuid())
    await refresh()
    pushToast(`已发布求购 ${itemId} @ ${price}`, 'loot')
  } catch (e) { pushToast((e && e.message) || '求购失败', 'error') } finally { acting.value = '' }
}
async function createBarter() {
  if (acting.value) return
  const itemId = window.prompt('你愿意交出的物品名')
  const wantItemId = window.prompt('你想换取的物品名')
  if (!itemId || !wantItemId) return
  acting.value = 'createBarter'
  try {
    await api.gulingge.barter(itemId, wantItemId, 1, uuid())
    await refresh()
    pushToast(`已发起易物`, 'loot')
  } catch (e) { pushToast((e && e.message) || '易物失败', 'error') } finally { acting.value = '' }
}
async function switchMarket(type) {
  marketType.value = type
  await loadMarket()
}

const doors = [
  { key: 'shop', name: '柜台', sub: '买材料 · 卖回收', icon: '❖' },
  { key: 'cart', name: '购物车', sub: '加购 · 下单', icon: '⌖' },
  { key: 'bank', name: '金库', sub: '存取 · 流水', icon: '◈' },
  { key: 'bag', name: '背包', sub: '材料 · 魔药', icon: '✦' },
  { key: 'market', name: '交易厅', sub: '挂单 · 5% 手续费', icon: '✧' },
  { key: 'ticker', name: '行情', sub: '涨跌 · K线', icon: '↗' },
  { key: 'watchlist', name: '收藏', sub: '自选 · 盯盘', icon: '★' }
]

const reasonLabel = {
  shop_buy: '柜台购买', shop_sell: '回收出售', chapter_reward: '章节奖励',
  market_buy: '交易成交', market_list: '挂单', ascension: '晋升消耗',
  service_buy: '晋升仪式VIP服务', test_fixture: '测试', bank_fee: '保管费'
}
const orderStatusLabel = { pending: '待付款', paid: '已完成', cancelled: '已取消' }
const listingStatusLabel = { active: '进行中', sold: '已成交', cancelled: '已取消', expired: '已过期' }
const listingTypeLabel = { listing: '挂单', buy_order: '求购', barter: '易物', auction: '拍卖' }
const recentLedger = computed(() => ledger.value.slice(0, 9))

onMounted(refresh)
</script>

<template>
  <div class="page sb">
    <div class="fog-bg"></div>

    <!-- 顶部横条 -->
    <header class="topbar">
      <div class="topbar-left">
        <span class="sigil">◈</span>
        <div class="topbar-titles">
          <div class="topbar-title">古灵阁 · 灰雾之下的金库</div>
          <div class="topbar-sub">柜台 · 购物车 · 金库 · 交易厅 · 行情</div>
        </div>
      </div>
      <div class="topbar-right">
        <button class="ctl back" @click="router.push('/sourceburg')">← 返回源堡</button>
        <span class="coins-pill">金币 <b>{{ wallet.coins }}</b></span>
      </div>
    </header>

    <!-- 三栏主体 -->
    <div class="main-grid">
      <!-- 左栏：账户余额 -->
      <aside class="col left">
        <h3 class="col-title">账户</h3>
        <dl class="archive">
          <div class="a-row"><dt>金币</dt><dd class="gold">{{ wallet.coins }}</dd></div>
          <div class="a-row"><dt>金库</dt><dd>{{ wallet.coinsBank }}</dd></div>
          <div class="a-row"><dt>托管</dt><dd>{{ wallet.coinsFrozen }}</dd></div>
          <div class="a-row"><dt>职业</dt><dd>{{ game.profession || '未选择' }}</dd></div>
          <div class="a-row"><dt>序列</dt><dd>{{ game.sequence }}</dd></div>
        </dl>
        <p class="note">金币不可直接交易，只用于购买与兑换材料；成交收取 5% 手续费，作为灰雾回收。</p>
      </aside>

      <!-- 中栏：场景图 + 门 -->
      <section class="col center">
        <div class="concept">
          <img class="concept-img" :src="gulinggeImg" alt="古灵阁" />
        </div>
        <div class="doors">
          <button v-for="d in doors" :key="d.key" class="door" :class="{ active: tab === d.key }" @click="tab = d.key">
            <span class="door-icon">{{ d.icon }}</span>
            <span class="door-name">{{ d.name }}</span>
            <span class="door-sub">{{ d.sub }}</span>
          </button>
        </div>

        <p v-if="error" class="gk-error">{{ error }}</p>
        <p v-if="loading" class="gk-loading">灰雾翻涌，正在读取账本……</p>

        <!-- 柜台 -->
        <div v-if="tab === 'shop'" class="gk-panel">
          <div class="filter">
            <input v-model="keyword" placeholder="搜索材料名" @keyup.enter="loadShopCatalog" />
            <select v-model="careerFilter" @change="loadShopCatalog">
              <option value="">全部途径</option>
              <option v-for="c in careers" :key="c" :value="c">{{ c }}</option>
            </select>
            <select v-model="rarityFilter" @change="loadShopCatalog">
              <option value="">全部稀有度</option>
              <option v-for="r in rarities" :key="r" :value="r">{{ r }}</option>
            </select>
            <select v-model="sortFilter" @change="loadShopCatalog">
              <option value="seq_desc">序列降序</option>
              <option value="price_asc">价格升序</option>
              <option value="price_desc">价格降序</option>
              <option value="newest">最新上架</option>
            </select>
            <button class="ctl" @click="loadShopCatalog">搜索</button>
          </div>

          <!-- 贵宾 · 灰雾券 · 限时献礼 -->
          <div class="ext-banner">
            <span class="ext-vip">贵宾 · {{ vipInfo.name || '普通' }} Lv.{{ vipInfo.level }}<template v-if="vipDiscountLabel"> · {{ vipDiscountLabel }}</template></span>
            <span class="ext-hint">灰雾券结算时抵扣 · 限时献礼手快有</span>
          </div>
          <div class="ext-section">
            <h4 class="sub-title">灰雾券（可领取）</h4>
            <div class="coupon-row">
              <div v-for="c in coupons" :key="c.id" class="coupon-card">
                <div class="coupon-name">{{ c.name }}</div>
                <div class="coupon-value">{{ fmtCouponValue(c) }}</div>
                <div class="coupon-meta" v-if="c.minSpend > 0">满 {{ c.minSpend }} 金币可用 · 余 {{ c.remaining }}</div>
                <div class="coupon-meta" v-else>余 {{ c.remaining }}</div>
                <button class="sc-buy" :disabled="acting !== ''" @click="claimCoupon(c)">{{ isActing('claim:' + c.id) ? '处理中…' : '领取' }}</button>
              </div>
              <p v-if="!coupons.length" class="gk-empty">暂无可领取的灰雾券。</p>
            </div>

            <h4 class="sub-title">我的灰雾券</h4>
            <div class="coupon-row">
              <div v-for="c in myCoupons" :key="'my' + c.id" class="coupon-card" :class="{ used: c.used }">
                <div class="coupon-name">{{ c.name }}</div>
                <div class="coupon-value">{{ fmtCouponValue(c) }}</div>
                <div class="coupon-meta" v-if="c.minSpend > 0">满 {{ c.minSpend }} 金币可用</div>
                <div class="coupon-meta">{{ c.used ? '已使用' : '未使用' }}</div>
              </div>
              <p v-if="!myCoupons.length" class="gk-empty">还没有灰雾券，快去领取。</p>
            </div>

            <h4 class="sub-title">限时献礼</h4>
            <div class="coupon-row">
              <div v-for="f in flashSales" :key="'f' + f.id" class="coupon-card flash">
                <div class="coupon-name">{{ f.name || itemName(f.itemId) }}</div>
                <div class="coupon-value hot">{{ f.flashPrice }} 金币</div>
                <div class="coupon-meta">余 {{ f.remaining }} · 已抢 {{ f.sold }}</div>
                <button class="sc-buy" :disabled="acting !== ''" @click="buyFlash(f)">{{ isActing('flash:' + f.id) ? '抢购中…' : '抢购' }}</button>
              </div>
              <p v-if="!flashSales.length" class="gk-empty">暂无进行中的限时献礼。</p>
            </div>
          </div>

          <!-- 猜你喜欢：矩阵分解推荐（模型不可用时按职业规则降级） -->
          <div v-if="recommendList.length" class="recommend-box">
            <div class="recommend-head">
              <h4 class="sub-title" style="margin: 0">猜你喜欢 · 智能推荐</h4>
              <span class="recommend-sub">基于全服购买记录与你当前途径的智能预测</span>
            </div>
            <div class="recommend-row">
              <div v-for="it in recommendList" :key="'rec-' + it.itemId" class="shop-card rec-card">
                <div class="sc-head"><span class="sc-name">{{ it.name }}</span><span class="sc-price">{{ it.price }} 金币</span></div>
                <div class="sc-meta">
                  <span>{{ it.career || '通用' }} · 序列{{ it.seq }}</span>
                  <span v-if="it.source === 'fallback'" class="limited">同途推荐</span>
                </div>
                <div class="sc-actions">
                  <button class="sc-buy" :disabled="acting !== ''" @click="buy(it)">{{ isActing('buy:' + it.itemId) ? '处理中…' : '购买' }}</button>
                  <button class="sc-list" :disabled="acting !== ''" @click="addToCart(it)">{{ isActing('cart:' + it.itemId) ? '处理中…' : '加入购物车' }}</button>
                </div>
              </div>
            </div>
          </div>

          <div class="shop-grid">
            <div v-for="it in shopCatalogItems" :key="it.itemId" class="shop-card">
              <div class="sc-head"><span class="sc-name">{{ it.name }}</span></div>
              <div class="sc-price-row">
                <span v-if="it.isDiscounted" class="sc-price old">{{ it.price }}</span>
                <span class="sc-price" :class="{ hot: it.isDiscounted }">{{ it.currentPrice }} 金币</span>
                <span v-if="it.isDiscounted" class="limited">限时</span>
              </div>
              <div class="sc-meta"><span>{{ it.career || '通用' }} · 序列{{ it.seq }}</span><span v-if="it.remaining != null" class="limited">限购余 {{ it.remaining }}</span></div>
              <div class="sc-actions">
                <button class="sc-buy" :disabled="acting !== ''" @click="buy(it)">{{ isActing('buy:' + it.itemId) ? '处理中…' : '购买' }}</button>
                <button class="sc-list" :disabled="acting !== ''" @click="addToCart(it)">{{ isActing('cart:' + it.itemId) ? '处理中…' : '加入购物车' }}</button>
                <button class="sc-watch" :disabled="acting !== ''" :class="{ on: isWatched(it.itemId) }" @click="toggleWatch(it)">{{ isActing('watch:' + it.itemId) ? '处理中…' : (isWatched(it.itemId) ? '已收藏' : '收藏') }}</button>
              </div>
            </div>
          </div>
          <p v-if="!shopCatalogItems.length" class="gk-empty">没有匹配的商品。</p>
        </div>

        <!-- 购物车 -->
        <div v-if="tab === 'cart'" class="gk-panel">
          <!-- 仪式室一键打包提示：对应晋升材料已加入购物车 -->
          <div v-if="packInfo" class="pack-banner">
            <span>✦ 晋升打包：{{ packInfo.career }} · 序列 {{ packInfo.seq }} 所需且未持有的材料已加入购物车，结算下单并支付后即可返回仪式室晋升。</span>
            <button class="sc-list" @click="router.push('/ritual-room')">返回仪式室 →</button>
          </div>
          <div class="cart-summary">
            <span>共 {{ cartSummary.itemCount }} 件</span>
            <span class="gold">合计 {{ cartSummary.totalAmount }} 金币</span>
            <button class="btn-gold" :disabled="acting !== ''" @click="checkout">{{ isActing('checkout') ? '处理中…' : '结算下单' }}</button>
          </div>
          <div class="shop-grid">
            <div v-for="c in cartItems" :key="c.itemId" class="shop-card">
              <div class="sc-head"><span class="sc-name">{{ c.name }}</span><span class="sc-price">{{ c.unitPrice }} 金币</span></div>
              <div class="sc-meta"><span>{{ c.career || '通用' }} · 序列{{ c.seq }}</span><span>小计 {{ c.unitPrice * c.quantity }}</span></div>
              <div class="qty-row">
                <button class="qty-btn" :disabled="acting !== ''" @click="changeQty(c, -1)">−</button>
                <span class="qty">{{ c.quantity }}</span>
                <button class="qty-btn" :disabled="acting !== ''" @click="changeQty(c, 1)">＋</button>
                <button class="sc-list" :disabled="acting !== ''" @click="removeFromCart(c)">{{ isActing('rm:' + c.itemId) ? '处理中…' : '移除' }}</button>
              </div>
            </div>
          </div>
          <p v-if="!cartItems.length" class="gk-empty">购物车空空如也。去柜台挑选材料，加入购物车后一并结算。</p>

          <h4 class="sub-title">我的订单</h4>
          <div v-for="o in orders" :key="o.id" class="order-row">
            <span class="or-id">#{{ o.id }}</span>
            <span class="or-status" :class="'st-' + o.status">{{ orderStatusLabel[o.status] || o.status }}</span>
            <span class="or-meta">{{ o.itemCount }} 件 · {{ o.totalAmount }} 金币</span>
            <span class="or-time">{{ fmtTime(o.createdAt) }}</span>
            <button v-if="o.status === 'pending'" class="sc-buy" :disabled="acting !== ''" @click="payOrder(o)">{{ isActing('pay:' + o.id) ? '处理中…' : '立即支付' }}</button>
            <button v-if="o.status === 'pending'" class="sc-list" :disabled="acting !== ''" @click="cancelOrder(o)">{{ isActing('cancelOrder:' + o.id) ? '处理中…' : '取消' }}</button>
          </div>
          <p v-if="!orders.length" class="gk-empty">暂无订单。</p>
        </div>

        <!-- 金库 -->
        <div v-if="tab === 'bank'" class="gk-panel">
          <div class="bank-actions">
            <button class="btn-gold" :disabled="acting !== ''" @click="bankDeposit">{{ isActing('deposit') ? '处理中…' : '存入金币' }}</button>
            <button class="btn-gold" :disabled="acting !== ''" @click="bankWithdraw">{{ isActing('withdraw') ? '处理中…' : '取出金币' }}</button>
          </div>
          <table class="ledger">
            <thead><tr><th>时间</th><th>事由</th><th>变动</th><th>余额</th></tr></thead>
            <tbody>
              <tr v-for="l in ledger" :key="l.id">
                <td>{{ new Date(l.createdAt).toLocaleString() }}</td>
                <td>{{ reasonLabel[l.reason] || l.reason }}</td>
                <td :class="{ plus: l.delta > 0, minus: l.delta < 0 }">{{ l.delta > 0 ? '+' : '' }}{{ l.delta }}</td>
                <td>{{ l.balanceAfter }}</td>
              </tr>
            </tbody>
          </table>
          <p v-if="!ledger.length" class="gk-empty">暂无流水。</p>
        </div>

        <!-- 背包 -->
        <div v-if="tab === 'bag'" class="gk-panel">
          <div class="shop-grid">
            <div v-for="it in inventory" :key="it.itemId" class="shop-card">
              <div class="sc-head"><span class="sc-name">{{ it.name }}</span><span class="sc-price">×{{ it.quantity }}</span></div>
              <div class="sc-meta"><span>{{ it.career || '封印物' }} · {{ it.category === 'potion' ? '魔药' : it.category === 'artifact' ? '封印物' : '材料' }}</span></div>
              <div class="sc-actions">
                <button class="sc-buy" :disabled="acting !== ''" @click="sell(it)">{{ isActing('sell:' + it.itemId) ? '处理中…' : '卖给柜台' }}</button>
                <button class="sc-list" :disabled="acting !== ''" @click="listItem(it)">{{ isActing('list:' + it.itemId) ? '处理中…' : '挂单出售' }}</button>
                <button class="sc-watch" :disabled="acting !== ''" :class="{ on: isWatched(it.itemId) }" @click="toggleWatch(it)">{{ isActing('watch:' + it.itemId) ? '处理中…' : (isWatched(it.itemId) ? '已收藏' : '收藏') }}</button>
              </div>
            </div>
          </div>
          <p v-if="!inventory.length" class="gk-empty">背包空空如也。通关章节获得金币后，来柜台购买晋升材料。</p>
        </div>

        <!-- 交易厅 -->
        <div v-if="tab === 'market'" class="gk-panel">
          <div class="market-head">成交统一收取 5% 手续费 · 挂单期间物品/金币锁定，撤单原路退回</div>
          <div class="market-tabs">
            <button :class="{ on: marketType === 'listing' }" @click="switchMarket('listing')">挂单</button>
            <button :class="{ on: marketType === 'buy_order' }" @click="switchMarket('buy_order')">求购</button>
            <button :class="{ on: marketType === 'barter' }" @click="switchMarket('barter')">易物</button>
            <button :class="{ on: marketType === 'auction' }" @click="switchMarket('auction')">拍卖</button>
          </div>

          <div class="shop-grid">
            <div v-for="l in marketList" :key="l.id" class="shop-card">
              <div class="sc-head">
                <span class="sc-name">{{ l.name }} ×{{ l.quantity }}</span>
                <span class="sc-price" v-if="marketType !== 'barter'">{{ l.price }} 金币</span>
              </div>
              <div class="sc-meta">
                <span v-if="marketType === 'buy_order'">买家 {{ l.seller }} 求购</span>
                <span v-else-if="marketType === 'barter'">卖家 {{ l.seller }} 想换 {{ l.wantItemName }}</span>
                <span v-else-if="marketType === 'auction'">卖家 {{ l.seller }} · 最高 {{ l.topBid || l.price }} · {{ l.bidCount }} 次出价</span>
                <span v-else>卖家 {{ l.seller }}</span>
              </div>
              <button v-if="marketType === 'listing'" class="sc-buy" :disabled="acting !== ''" @click="buyListing(l)">{{ isActing('buyListing:' + l.id) ? '处理中…' : '购买' }}</button>
              <button v-else-if="marketType === 'buy_order'" class="sc-buy" :disabled="acting !== ''" @click="fillBuyOrder(l)">{{ isActing('fill:' + l.id) ? '处理中…' : '供货' }}</button>
              <button v-else-if="marketType === 'barter'" class="sc-buy" :disabled="acting !== ''" @click="acceptBarter(l)">{{ isActing('barter:' + l.id) ? '处理中…' : '接受' }}</button>
              <button v-else class="sc-buy" :disabled="acting !== ''" @click="bidAuction(l)">{{ isActing('bid:' + l.id) ? '处理中…' : '出价' }}</button>
            </div>
          </div>
          <p v-if="!marketList.length" class="gk-empty">该栏目暂无单据。可从背包「挂单出售」发起挂单。</p>

          <div class="my-trade-sec">
            <h4 class="sub-title">我的交易</h4>
            <h5 class="sub-title">我的挂单</h5>
            <div v-for="l in myListings" :key="l.id" class="order-row">
              <span class="or-id">{{ listingTypeLabel[l.type] || l.type }}</span>
              <span class="sc-name">{{ l.name }} ×{{ l.quantity }}</span>
              <span class="or-status">{{ listingStatusLabel[l.status] || l.status }}</span>
              <span class="or-meta">@{{ l.price }} · 已成交 {{ l.filledQty }}</span>
              <button v-if="l.status === 'active'" class="sc-list" :disabled="acting !== ''" @click="cancelListing(l)">{{ isActing('cancelList:' + l.id) ? '处理中…' : '撤单' }}</button>
            </div>
            <p v-if="!myListings.length" class="gk-empty">暂无我的挂单。</p>

            <h5 class="sub-title">我的成交</h5>
            <div v-for="t in myTrades" :key="t.id" class="order-row">
              <span class="or-id" :class="t.side === 'buy' ? 'plus' : 'minus'">{{ t.side === 'buy' ? '买入' : '卖出' }}</span>
              <span class="sc-name">{{ t.name }} ×{{ t.quantity }}</span>
              <span class="or-meta">@{{ t.price }} · 手续费 {{ t.fee }}</span>
              <span class="or-meta">对手 {{ t.counterparty }}</span>
              <button class="sc-list" :disabled="acting !== '' || reviewedTrades.has(t.id)" @click="reviewTrade(t)">{{ reviewedTrades.has(t.id) ? '已评价' : (isActing('review:' + t.id) ? '提交中…' : '口碑') }}</button>
            </div>
            <p v-if="!myTrades.length" class="gk-empty">暂无成交记录。</p>
          </div>
        </div>

        <!-- 行情 -->
        <div v-if="tab === 'ticker'" class="gk-panel">
          <table class="ticker-table">
            <thead><tr><th>名称</th><th>最新价</th><th>涨跌幅</th><th>24h量</th><th>成交额</th></tr></thead>
            <tbody>
              <tr v-for="t in tickers" :key="t.itemId" class="ticker-row" :class="{ open: expandedItem === t.itemId }" @click="openTickerDetail(t.itemId)">
                <td>{{ t.name || itemName(t.itemId) }}</td>
                <td>{{ t.lastPrice }}</td>
                <td :class="t.changePercent >= 0 ? 'plus' : 'minus'">{{ t.changePercent >= 0 ? '+' : '' }}{{ t.changePercent }}%</td>
                <td>{{ t.volume }}</td>
                <td>{{ t.amount }}</td>
              </tr>
            </tbody>
          </table>
          <p v-if="!tickers.length" class="gk-empty">暂无行情。完成交易后这里会汇聚各物品的成交涨跌。</p>

          <div v-if="expandedItem" class="ticker-detail">
            <div class="detail-head">
              <span class="sc-name">{{ itemName(expandedItem) }}</span>
              <div class="sc-actions">
                <button class="sc-buy" :disabled="acting !== ''" @click="marketBuy(expandedItem)">{{ isActing('mbuy:' + expandedItem) ? '处理中…' : '市价买入' }}</button>
                <button class="sc-list" :disabled="acting !== ''" @click="marketSell(expandedItem)">{{ isActing('msell:' + expandedItem) ? '处理中…' : '市价卖出' }}</button>
                <button class="sc-list" :disabled="acting !== ''" @click="limitBuy(expandedItem)">{{ isActing('lbuy:' + expandedItem) ? '处理中…' : '限价买入' }}</button>
                <button class="sc-list" :disabled="acting !== ''" @click="limitSell(expandedItem)">{{ isActing('lsell:' + expandedItem) ? '处理中…' : '限价卖出' }}</button>
                <button class="sc-list" :disabled="acting !== ''" @click="stopSell(expandedItem)">{{ isActing('stop:' + expandedItem) ? '处理中…' : '止损卖出' }}</button>
                <button class="sc-list" :disabled="acting !== ''" @click="shortOpen(expandedItem)">{{ isActing('short:' + expandedItem) ? '处理中…' : '做空' }}</button>
              </div>
            </div>
            <div class="depth-cols">
              <div class="depth-col">
                <h5 class="sub-title">买盘（求购）</h5>
                <div v-for="b in orderBookData.bids" :key="'b' + b.price" class="depth-row"><span>{{ b.price }}</span><span>{{ b.quantity }}</span></div>
                <p v-if="!orderBookData.bids.length" class="gk-empty">无买盘</p>
              </div>
              <div class="depth-col">
                <h5 class="sub-title">卖盘（挂单）</h5>
                <div v-for="a in orderBookData.asks" :key="'a' + a.price" class="depth-row"><span>{{ a.price }}</span><span>{{ a.quantity }}</span></div>
                <p v-if="!orderBookData.asks.length" class="gk-empty">无卖盘</p>
              </div>
            </div>
            <div class="kline-controls">
              <div class="period-btns">
                <span class="ctl-label">周期</span>
                <button v-for="p in KLINE_PERIODS" :key="p" class="ind-btn" :class="{ on: klinePeriod === p }" @click="setKlinePeriod(p)">{{ p }}</button>
              </div>
              <div class="indicator-btns">
                <span class="ctl-label">指标</span>
                <button v-for="(m, k) in INDICATOR_META" :key="k" class="ind-btn" :class="{ on: indicatorName === k }" @click="setIndicator(k)">{{ m.label }}</button>
              </div>
            </div>
            <table class="ledger">
              <thead><tr><th>时间</th><th>开</th><th>高</th><th>低</th><th>收</th><th>量</th></tr></thead>
              <tbody>
                <tr v-for="k in klineData" :key="k.time">
                  <td>{{ fmtTime(k.time) }}</td>
                  <td>{{ k.open }}</td>
                  <td>{{ k.high }}</td>
                  <td>{{ k.low }}</td>
                  <td>{{ k.close }}</td>
                  <td>{{ k.volume }}</td>
                </tr>
              </tbody>
            </table>
            <p v-if="!klineData.length" class="gk-empty">暂无K线。</p>
            <div v-if="indicatorName" class="indicator-box">
              <div v-for="s in indicatorSeries" :key="s.label" class="ind-row">
                <span class="ind-label">{{ s.label }}</span>
                <span class="ind-latest">{{ s.latest }}</span>
                <span class="ind-vals">{{ s.values.join(' · ') }}</span>
              </div>
              <p v-if="!indicatorSeries.length" class="gk-empty">暂无指标数据。</p>
            </div>
            <div class="risk-orders">
              <h5 class="sub-title">我的止损单</h5>
              <div v-for="s in myStops" :key="s.id" class="order-row">
                <span class="sc-name">{{ itemName(s.itemId) }} ×{{ s.quantity }}</span>
                <span class="or-meta">触发价 {{ s.stopPrice }} · {{ s.status === 'active' ? '待触发' : s.status }}</span>
                <button v-if="s.status === 'active'" class="sc-list" :disabled="acting !== ''" @click="cancelStop(s)">{{ isActing('stopCancel:' + s.id) ? '处理中…' : '撤单' }}</button>
              </div>
              <p v-if="!myStops.length" class="gk-empty">暂无止损单。价格跌到触发价会自动市价卖出。</p>
              <h5 class="sub-title">我的做空仓位</h5>
              <div v-for="p in myShorts" :key="p.id" class="order-row">
                <span class="sc-name">{{ itemName(p.itemId) }} ×{{ p.quantity }}</span>
                <span class="or-meta">入场 {{ p.entryPrice }} · 保证金 {{ p.margin }} · {{ p.status === 'open' ? '持仓中' : p.status }}</span>
                <button v-if="p.status === 'open'" class="sc-list" :disabled="acting !== ''" @click="shortClose(p)">{{ isActing('shortClose:' + p.id) ? '处理中…' : '平仓' }}</button>
              </div>
              <p v-if="!myShorts.length" class="gk-empty">暂无做空仓位。做空 = 赌跌，跌了赚、涨了亏。</p>
            </div>
          </div>
        </div>

        <!-- 收藏 -->
        <div v-if="tab === 'watchlist'" class="gk-panel">
          <div class="shop-grid">
            <div v-for="w in watchlistItems" :key="w.itemId" class="shop-card">
              <div class="sc-head"><span class="sc-name">{{ w.name }}</span></div>
              <div class="sc-meta"><span>{{ w.category || '物品' }} · {{ w.career || '通用' }} · 序列{{ w.seq }}</span></div>
              <div class="sc-meta"><span v-if="w.avgPrice != null">最近均价 {{ w.avgPrice }} 金币</span><span v-else>暂无行情</span></div>
              <button class="sc-list" :disabled="acting !== ''" @click="toggleWatch(w)">{{ isActing('watch:' + w.itemId) ? '处理中…' : '取消收藏' }}</button>
            </div>
          </div>
          <p v-if="!watchlistItems.length" class="gk-empty">还没有收藏。在柜台或背包点「收藏」，即可把中意的材料加入自选。</p>
        </div>
      </section>

      <!-- 右栏：最近流水 -->
      <aside class="col right">
        <h3 class="col-title">最近账目</h3>
        <div class="ledger-mini">
          <div v-for="l in recentLedger" :key="l.id" class="lm-row">
            <span class="lm-reason">{{ reasonLabel[l.reason] || l.reason }}</span>
            <b :class="l.delta > 0 ? 'plus' : 'minus'">{{ l.delta > 0 ? '+' : '' }}{{ l.delta }}</b>
          </div>
        </div>
        <p v-if="!recentLedger.length" class="gk-empty">暂无账目。</p>
        <h3 class="col-title">途径</h3>
        <div class="s-row"><span>本命学科</span><b>{{ prof.subject }}</b></div>
        <div class="s-row"><span>途径</span><b>{{ prof.pathway }}</b></div>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.sb { display: flex; flex-direction: column; }

.topbar {
  position: relative; z-index: 2; display: flex; align-items: center; justify-content: space-between;
  gap: 12px; padding: 12px 16px; flex-wrap: wrap;
  border-bottom: 1px solid rgba(201,164,92,0.2); background: rgba(20,20,26,0.5);
}
.topbar-left { display: flex; align-items: center; gap: 10px; }
.sigil { font-size: 26px; color: var(--gold); text-shadow: 0 0 16px rgba(201,164,92,0.7); }
.topbar-title { font-size: 17px; color: var(--gold-bright); letter-spacing: 2px; }
.topbar-sub { font-size: 11px; color: var(--muted); letter-spacing: 1px; }
.topbar-right { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.ctl { padding: 6px 12px; font-size: 13px; color: var(--muted-light); border: 1px solid rgba(138,138,146,0.3); border-radius: 7px; transition: transform .18s, border-color .18s, color .18s; }
.ctl.back:hover { transform: translateY(-2px); border-color: rgba(201,164,92,.5); color: var(--gold-bright); }
.coins-pill { padding: 6px 14px; font-size: 13px; letter-spacing: 1px; color: var(--muted-light); border: 1px solid rgba(201,164,92,.5); border-radius: 20px; background: rgba(201,164,92,.1); }
.coins-pill b { color: var(--gold-bright); font-size: 16px; }

.main-grid {
  position: relative; z-index: 2; flex: 1; min-height: 0;
  display: grid; grid-template-columns: 20% 60% 20%; gap: 12px; padding: 12px;
}
.col { min-height: 0; display: flex; flex-direction: column; overflow-y: auto; padding: 14px; border-radius: 12px; }
.col-title { font-size: 16px; color: var(--gold); letter-spacing: 3px; margin-bottom: 12px; border-bottom: 1px dashed rgba(201,164,92,0.3); padding-bottom: 8px; }

/* 左栏：古籍纸 */
.col.left { background: var(--paper); }
.col.left .col-title { color: #7a6a3a; border-color: rgba(122,106,58,0.3); }
.archive { display: flex; flex-direction: column; }
.a-row { display: flex; gap: 10px; padding: 9px 0; border-bottom: 1px dashed rgba(122,106,58,0.25); font-size: 14px; }
.a-row dt { flex-shrink: 0; width: 56px; color: #8a7a4a; }
.a-row dd { color: #2b2b2b; }
.a-row dd.gold { color: #8a6f3a; font-weight: 700; }
.note { margin-top: 14px; font-size: 12px; color: #7a6a3a; line-height: 1.9; }

/* 中栏 */
.col.center { padding: 0; overflow-y: auto; }
.concept { border: 1px solid rgba(201,164,92,0.4); border-radius: 12px; overflow: hidden; background: #14141a; flex: none; }
.concept-img { width: 100%; display: block; aspect-ratio: 16/9; object-fit: cover; }

.doors { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; margin-top: 6px; flex-shrink: 0; }
.door {
  display: flex; flex-direction: column; align-items: center; gap: 0; padding: 8px 6px;
  border: 1px solid rgba(201,164,92,0.3); border-radius: 9px;
  background: linear-gradient(180deg, rgba(35,32,39,0.9), rgba(27,26,32,0.9));
  transition: transform .18s, box-shadow .18s, border-color .18s;
}
.door:hover { transform: translateY(-3px); box-shadow: 0 8px 18px rgba(0,0,0,.45); border-color: rgba(201,164,92,.65); }
.door.active { border-color: var(--gold); background: rgba(201,164,92,.18); box-shadow: 0 0 16px rgba(201,164,92,.3); }
.door-icon { font-size: 15px; color: var(--gold); }
.door-name { font-size: 13px; color: var(--gold-bright); letter-spacing: 2px; margin-top: 2px; }
.door-sub { font-size: 10px; color: var(--muted); }

/* 内容面板 */
.gk-panel { margin: 10px 6px 6px; padding: 14px; border-radius: 12px; background: rgba(26,24,32,.72); border: 1px solid rgba(138,138,146,.25); }
.pack-banner { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; margin-bottom: 12px; padding: 10px 14px; border: 1px solid rgba(201,164,92,.5); border-radius: 10px; background: rgba(201,164,92,.1); font-size: 12px; color: var(--gold-bright); line-height: 1.6; }
.gk-error { text-align: center; color: #e09090; font-size: 13px; margin: 8px; }
.gk-loading { text-align: center; color: var(--muted); font-size: 13px; margin: 8px; }
.gk-empty { text-align: center; color: var(--muted); font-size: 13px; padding: 14px; }

.filter { display: flex; gap: 10px; margin-bottom: 12px; flex-wrap: wrap; }
.filter input { flex: 1; min-width: 120px; padding: 8px 12px; border-radius: 8px; border: 1px solid rgba(138,138,146,.35); background: rgba(138,138,146,.08); color: var(--paper); font-family: var(--sans); }
.filter select { padding: 8px 12px; border-radius: 8px; border: 1px solid rgba(138,138,146,.35); background: #1b1a20; color: var(--paper); }

.shop-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 8px; }
.shop-card { padding: 11px 13px; border: 1px solid rgba(138,138,146,.28); border-radius: 9px; background: rgba(138,138,146,.04); display: flex; flex-direction: column; gap: 7px; }
.sc-head { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
.sc-name { font-size: 12px; color: var(--paper); line-height: 1.5; }
.sc-price { font-size: 13px; color: var(--gold-bright); white-space: nowrap; }
.sc-meta { display: flex; justify-content: space-between; font-size: 11px; color: var(--muted); gap: 6px; }
.sc-meta .limited { color: #d0a06a; }
.sc-buy { padding: 6px 14px; border-radius: 15px; font-size: 12px; letter-spacing: 2px; color: #1a1a1a; background: var(--gold); transition: filter .18s; }
.sc-buy:hover { filter: brightness(1.12); }
.sc-list { padding: 5px 14px; border-radius: 15px; font-size: 12px; letter-spacing: 1px; color: var(--gold-bright); border: 1px solid var(--gold-dim); background: transparent; transition: border-color .18s, background .18s; }
.sc-list:hover { border-color: var(--gold); background: rgba(201,164,92,.12); }

/* 柜台折扣与操作行 */
.sc-price-row { display: flex; align-items: baseline; gap: 6px; flex-wrap: wrap; }
.sc-price.old { text-decoration: line-through; color: var(--muted); font-size: 12px; }
.sc-price.hot { color: #e0a06a; }
.sc-actions { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 2px; }
.sc-watch { padding: 5px 12px; border-radius: 15px; font-size: 11px; letter-spacing: 1px; color: var(--muted-light); border: 1px solid rgba(138,138,146,.3); background: transparent; transition: border-color .18s, color .18s; }
.sc-watch:hover { border-color: var(--gold); color: var(--gold-bright); }
.sc-watch.on { color: var(--gold-bright); border-color: var(--gold); background: rgba(201,164,92,.12); }
.sc-buy:disabled, .sc-list:disabled, .sc-watch:disabled, .btn-gold:disabled, .qty-btn:disabled { opacity: .5; cursor: not-allowed; }

/* 购物车 */
.cart-summary { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; padding: 10px 14px; margin-bottom: 12px; border: 1px solid rgba(201,164,92,.3); border-radius: 9px; background: rgba(201,164,92,.06); font-size: 13px; color: var(--muted-light); }
.cart-summary .gold { color: var(--gold-bright); font-size: 15px; font-weight: 700; }
.qty-row { display: flex; align-items: center; gap: 8px; }
.qty-btn { width: 24px; height: 24px; line-height: 1; border-radius: 6px; font-size: 15px; color: var(--gold-bright); border: 1px solid rgba(138,138,146,.35); background: rgba(138,138,146,.08); transition: border-color .18s; }
.qty-btn:hover { border-color: var(--gold); }
.qty { min-width: 24px; text-align: center; color: var(--paper); font-size: 14px; }

/* 小标题 */
.sub-title { font-size: 13px; color: var(--gold); letter-spacing: 2px; margin: 14px 0 8px; padding-bottom: 6px; border-bottom: 1px dashed rgba(201,164,92,.3); }
.recommend-box { margin: 14px 0 4px; padding: 12px 12px 10px; border: 1px solid rgba(201,164,92,.35); border-radius: 12px; background: linear-gradient(180deg, rgba(201,164,92,.1), rgba(201,164,92,.02)); }
.recommend-head { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; }
.recommend-sub { font-size: 11px; color: var(--muted); letter-spacing: 1px; }
.recommend-row { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 8px; }
.rec-card { border-color: rgba(201,164,92,.32); background: rgba(201,164,92,.05); }

/* 订单 / 我的交易行 */
.order-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding: 9px 11px; margin-bottom: 6px; border: 1px solid rgba(138,138,146,.22); border-radius: 8px; background: rgba(138,138,146,.04); font-size: 12px; }
.or-id { color: var(--muted); letter-spacing: 1px; }
.or-status { padding: 2px 10px; border-radius: 12px; font-size: 11px; border: 1px solid rgba(138,138,146,.3); color: var(--muted-light); }
.or-status.st-pending { color: #e0a06a; border-color: rgba(224,160,106,.4); }
.or-status.st-paid { color: #8fc78f; border-color: rgba(143,199,143,.4); }
.or-status.st-cancelled { color: var(--muted); border-color: rgba(138,138,146,.3); }
.or-meta { color: var(--muted-light); }
.or-time { color: var(--muted); font-size: 11px; }

/* 止损单 + 做空仓位 */
.risk-orders { margin-top: 12px; padding: 12px 14px; border: 1px solid rgba(201,164,92,.15); border-radius: 8px; background: rgba(20,20,26,.5); }
.risk-orders .sub-title { margin-top: 4px; }

/* 行情 */
.ticker-table { width: 100%; border-collapse: collapse; font-size: 12px; }
.ticker-table th, .ticker-table td { padding: 8px 9px; border-bottom: 1px solid rgba(138,138,146,.18); text-align: left; color: var(--muted-light); }
.ticker-table th { color: var(--muted); letter-spacing: 1px; }
.ticker-row { cursor: pointer; transition: background .15s; }
.ticker-row:hover { background: rgba(201,164,92,.06); }
.ticker-row.open { background: rgba(201,164,92,.1); }
.ticker-detail { margin-top: 12px; padding: 12px; border: 1px solid rgba(201,164,92,.25); border-radius: 9px; background: rgba(201,164,92,.04); }
.detail-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; }
.depth-cols { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px; }
.depth-col { display: flex; flex-direction: column; }
.depth-col h5 { margin: 0 0 6px; }
.depth-row { display: flex; justify-content: space-between; padding: 4px 8px; font-size: 12px; color: var(--muted-light); border-bottom: 1px dashed rgba(138,138,146,.15); }

/* 行情：周期与指标切换 */
.kline-controls { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; margin: 12px 0 10px; }
.period-btns, .indicator-btns { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.ctl-label { font-size: 12px; color: var(--muted); letter-spacing: 1px; }
.ind-btn { padding: 4px 12px; border-radius: 13px; font-size: 12px; letter-spacing: 1px; color: var(--muted-light); border: 1px solid rgba(138,138,146,.3); background: transparent; transition: color .18s, border-color .18s, background .18s; }
.ind-btn:hover { color: var(--gold-bright); border-color: var(--gold); }
.ind-btn.on { color: var(--gold-bright); border-color: var(--gold); background: rgba(201,164,92,.16); }

/* 指标数值序列 */
.indicator-box { margin-top: 12px; padding: 10px 12px; border: 1px solid rgba(138,138,146,.22); border-radius: 8px; background: rgba(138,138,146,.04); display: flex; flex-direction: column; gap: 6px; }
.ind-row { display: flex; align-items: baseline; gap: 10px; font-size: 12px; }
.ind-label { flex-shrink: 0; min-width: 40px; color: var(--muted); letter-spacing: 1px; }
.ind-latest { color: var(--gold-bright); font-weight: 700; min-width: 64px; }
.ind-vals { color: var(--muted-light); line-height: 1.6; word-break: break-all; }

/* 柜台：贵宾 · 灰雾券 · 限时献礼 */
.ext-banner { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; padding: 9px 13px; margin-bottom: 12px; border: 1px solid rgba(201,164,92,.3); border-radius: 9px; background: rgba(201,164,92,.07); font-size: 13px; }
.ext-vip { color: var(--gold-bright); letter-spacing: 1px; }
.ext-hint { color: var(--muted); font-size: 12px; }
.ext-section { margin-top: 6px; }
.coupon-row { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 8px; margin-bottom: 6px; }
.coupon-card { display: flex; flex-direction: column; gap: 5px; padding: 10px 12px; border: 1px dashed rgba(201,164,92,.35); border-radius: 9px; background: rgba(201,164,92,.05); }
.coupon-card.used { opacity: .55; }
.coupon-card.flash { border-style: solid; border-color: rgba(224,160,106,.4); }
.coupon-name { font-size: 12px; color: var(--paper); }
.coupon-value { font-size: 15px; color: var(--gold-bright); font-weight: 700; }
.coupon-value.hot { color: #e0a06a; }
.coupon-meta { font-size: 11px; color: var(--muted); }

/* 我的交易区 */
.my-trade-sec { margin-top: 14px; }

.market-head { text-align: center; font-size: 12px; color: var(--muted); letter-spacing: 1px; margin-bottom: 10px; }
.market-tabs { display: flex; gap: 6px; justify-content: center; margin-bottom: 12px; flex-wrap: wrap; }
.market-tabs button { padding: 6px 16px; font-size: 13px; letter-spacing: 2px; color: var(--muted-light); border: 1px solid rgba(138,138,146,.3); border-radius: 16px; transition: color .18s, border-color .18s, background .18s; }
.market-tabs button:hover { color: var(--gold-bright); border-color: var(--gold); }
.market-tabs button.on { color: var(--gold-bright); border-color: var(--gold); background: rgba(201,164,92,.16); }

.bank-actions { display: flex; gap: 12px; justify-content: center; margin-bottom: 14px; }
.btn-gold { padding: 9px 24px; border-radius: 18px; cursor: pointer; font-size: 14px; letter-spacing: 2px; color: #1a1a1a; background: var(--gold); border: none; transition: filter .18s; }
.btn-gold:hover { filter: brightness(1.1); }
.ledger { width: 100%; border-collapse: collapse; font-size: 12px; }
.ledger th, .ledger td { padding: 7px 9px; border-bottom: 1px solid rgba(138,138,146,.18); text-align: left; color: var(--muted-light); }
.ledger th { color: var(--muted); letter-spacing: 1px; }
.plus { color: #8fc78f; }
.minus { color: #e09090; }

/* 右栏 */
.col.right { background: rgba(35,32,39,0.5); border: 1px solid var(--line); }
.ledger-mini { display: flex; flex-direction: column; gap: 6px; margin-bottom: 12px; }
.lm-row { display: flex; justify-content: space-between; align-items: center; padding: 7px 10px; background: rgba(201,164,92,.06); border-radius: 6px; font-size: 12px; }
.lm-reason { color: var(--muted-light); }
.lm-row b { font-size: 13px; }
.s-row { display: flex; justify-content: space-between; font-size: 14px; color: var(--muted-light); padding: 4px 0; }
.s-row b { color: var(--paper); font-weight: 500; }

@media (max-width: 900px) {
  .main-grid { grid-template-columns: 1fr; }
  .col { overflow: visible; }
}
</style>
