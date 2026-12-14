// 技术指标纯函数：输入收盘价数组，输出等长指标数组，前 warm-up 位用 null 占位（长度不足不崩）。
// 不依赖数据库 / 网络 / Python，全部用 JS 手写，便于单测。
//
// 数值约定：
// - MA / EMA / RSI / 布林带保留 2 位小数，MACD（DIF/DEA/柱）保留 4 位小数
// - EMA：alpha = 2 / (period + 1)，前 period-1 位 null
// - MACD 采用国内行情软件口径：DIF = EMA(fast) - EMA(slow)，DEA = EMA(DIF, signal)，柱 = 2 × (DIF - DEA)
// - RSI 采用 Wilder 平滑，输出 0-100；无下跌时取 100
// - 布林带：中轨为 SMA，上下轨 = 中轨 ± k × 总体标准差（除以 period）

// 四舍五入到指定小数位，并把 -0 归一为 0（避免 strict 比较时 -0 !== 0）
function round(n, digits = 2) {
  const k = 10 ** digits
  const r = Math.round(n * k) / k
  return r === 0 ? 0 : r
}

// 统一入口校验：非数组视为空序列，保证后续操作不崩
function ensureSeries(closes) {
  return Array.isArray(closes) ? closes : []
}

// 校验窗口为正整数
function validPeriod(period) {
  const p = Math.floor(Number(period))
  return Number.isFinite(p) && p >= 1 ? p : null
}

// 简单移动平均：前 period-1 位 null
export function ma(closes, period) {
  const arr = ensureSeries(closes)
  const p = validPeriod(period)
  const out = new Array(arr.length).fill(null)
  if (p == null) return out
  let sum = 0
  for (let i = 0; i < arr.length; i++) {
    sum += arr[i]
    if (i >= p) sum -= arr[i - p]
    if (i >= p - 1) out[i] = round(sum / p, 2)
  }
  return out
}

// EMA 递推（内部，不取整）：前 period-1 位 null；输入含 null 时跳过空位、prev 不变。
// 供 ema() 与 macd() 复用（macd 的 DIF 序列带前导 null）。
function emaSeries(values, period) {
  const alpha = 2 / (period + 1)
  const out = new Array(values.length).fill(null)
  let prev = null
  let count = 0
  for (let i = 0; i < values.length; i++) {
    const v = values[i]
    if (v == null || Number.isNaN(v)) continue
    prev = prev == null ? v : prev + alpha * (v - prev)
    count++
    if (count >= period) out[i] = prev
  }
  return out
}

// 指数移动平均
export function ema(closes, period) {
  const arr = ensureSeries(closes)
  const p = validPeriod(period)
  if (p == null) return new Array(arr.length).fill(null)
  return emaSeries(arr, p).map((v) => (v == null ? null : round(v, 2)))
}

// MACD：返回 { dif, dea, macd } 三条等长序列，macd 即柱状值
export function macd(closes, fast = 12, slow = 26, signal = 9) {
  const arr = ensureSeries(closes)
  const n = arr.length
  const empty = new Array(n).fill(null)
  const f = validPeriod(fast)
  const s = validPeriod(slow)
  const g = validPeriod(signal)
  if (f == null || s == null || g == null) return { dif: empty, dea: empty, macd: empty }

  const emaFast = emaSeries(arr, f)
  const emaSlow = emaSeries(arr, s)
  const dif = new Array(n).fill(null)
  for (let i = 0; i < n; i++) {
    if (emaFast[i] != null && emaSlow[i] != null) dif[i] = emaFast[i] - emaSlow[i]
  }
  const dea = emaSeries(dif, g)
  const hist = new Array(n).fill(null)
  for (let i = 0; i < n; i++) {
    if (dif[i] != null && dea[i] != null) hist[i] = 2 * (dif[i] - dea[i])
  }
  const r4 = (x) => (x == null ? null : round(x, 4))
  return { dif: dif.map(r4), dea: dea.map(r4), macd: hist.map(r4) }
}

// RSI（Wilder 平滑）：需要 period 个涨跌差值，前 period 位 null，输出 0-100
export function rsi(closes, period = 14) {
  const arr = ensureSeries(closes)
  const p = validPeriod(period)
  const n = arr.length
  const out = new Array(n).fill(null)
  if (p == null || n <= p) return out

  let avgGain = 0
  let avgLoss = 0
  for (let i = 1; i <= p; i++) {
    const diff = arr[i] - arr[i - 1]
    avgGain += Math.max(diff, 0)
    avgLoss += Math.max(-diff, 0)
  }
  avgGain /= p
  avgLoss /= p
  const toRsi = () => (avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss))
  out[p] = round(toRsi(), 2)
  for (let i = p + 1; i < n; i++) {
    const diff = arr[i] - arr[i - 1]
    avgGain = (avgGain * (p - 1) + Math.max(diff, 0)) / p
    avgLoss = (avgLoss * (p - 1) + Math.max(-diff, 0)) / p
    out[i] = round(toRsi(), 2)
  }
  return out
}

// 布林带：返回 { upper, mid, lower } 三条等长序列，前 period-1 位 null
export function bollinger(closes, period = 20, k = 2) {
  const arr = ensureSeries(closes)
  const p = validPeriod(period)
  const n = arr.length
  const mid = new Array(n).fill(null)
  const upper = new Array(n).fill(null)
  const lower = new Array(n).fill(null)
  const kk = Number(k)
  if (p == null || !Number.isFinite(kk)) return { upper, mid, lower }

  for (let i = p - 1; i < n; i++) {
    let sum = 0
    for (let j = i - p + 1; j <= i; j++) sum += arr[j]
    const mean = sum / p
    let sq = 0
    for (let j = i - p + 1; j <= i; j++) sq += (arr[j] - mean) ** 2
    const std = Math.sqrt(sq / p)
    mid[i] = round(mean, 2)
    upper[i] = round(mean + kk * std, 2)
    lower[i] = round(mean - kk * std, 2)
  }
  return { upper, mid, lower }
}
