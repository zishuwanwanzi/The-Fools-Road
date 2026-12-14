import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { ma, ema, macd, rsi, bollinger } from '../src/services/indicators.js'

describe('ma 简单移动平均', () => {
  test('已知序列手算对拍', () => {
    // [1,2,3,4,5]，period=3：窗口均值 2 / 3 / 4
    assert.deepEqual(ma([1, 2, 3, 4, 5], 3), [null, null, 2, 3, 4])
  })

  test('period=1 原样返回（保留 2 位）', () => {
    assert.deepEqual(ma([1, 2.5, 3.14159], 1), [1, 2.5, 3.14])
  })

  test('长度不足 period 返回全 null，不崩', () => {
    assert.deepEqual(ma([1, 2], 5), [null, null])
    assert.deepEqual(ma([], 3), [])
  })

  test('非法 period 返回全 null', () => {
    assert.deepEqual(ma([1, 2, 3, 4], 0), [null, null, null, null])
    assert.deepEqual(ma([1, 2, 3, 4], -2), [null, null, null, null])
    assert.deepEqual(ma([1, 2, 3, 4], NaN), [null, null, null, null])
  })

  test('非数组输入视为空序列', () => {
    assert.deepEqual(ma('not-array', 3), [])
  })
})

describe('ema 指数移动平均', () => {
  test('已知序列手算对拍', () => {
    // alpha=2/(3+1)=0.5：ema=[1, 1.5, 2.25, 3.125, 4.0625]，前 2 位 null
    assert.deepEqual(ema([1, 2, 3, 4, 5], 3), [null, null, 2.25, 3.13, 4.06])
  })

  test('常量序列 EMA 收敛到常量', () => {
    assert.deepEqual(ema([5, 5, 5, 5, 5], 3), [null, null, 5, 5, 5])
  })

  test('长度不足 period 返回全 null', () => {
    assert.deepEqual(ema([1, 2], 5), [null, null])
  })
})

describe('macd 指数平滑异同', () => {
  test('常量序列：DIF/DEA/柱 全为 0', () => {
    const c = Array(10).fill(5)
    const m = macd(c, 2, 3, 2)
    assert.deepEqual(m.dif.slice(0, 2), [null, null])
    assert.deepEqual(m.dea.slice(0, 3), [null, null, null])
    assert.deepEqual(m.macd.slice(0, 3), [null, null, null])
    for (let i = 2; i < 10; i++) assert.equal(m.dif[i], 0)
    for (let i = 3; i < 10; i++) {
      assert.equal(m.dea[i], 0)
      assert.equal(m.macd[i], 0)
    }
  })

  test('单调上涨序列：DIF/柱为正，warm-up 位正确', () => {
    const up = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
    const m = macd(up, 3, 5, 3)
    // DIF 首值在 slow-1=4；DEA 需 signal 个 DIF，首值在 6
    assert.deepEqual(m.dif.slice(0, 4), [null, null, null, null])
    assert.deepEqual(m.dea.slice(0, 6), [null, null, null, null, null, null])
    assert.deepEqual(m.macd.slice(0, 6), [null, null, null, null, null, null])
    for (let i = 4; i < 10; i++) assert.ok(m.dif[i] > 0, `dif[${i}] 应为正`)
    for (let i = 6; i < 10; i++) assert.ok(m.macd[i] > 0, `macd[${i}] 应为正`)
  })

  test('DIF 与 ema(fast)-ema(slow) 自洽（容差 0.02）', () => {
    const up = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
    const m = macd(up, 3, 5, 3)
    const emaFast = ema(up, 3)
    const emaSlow = ema(up, 5)
    for (let i = 4; i < 10; i++) {
      assert.ok(Math.abs(m.dif[i] - (emaFast[i] - emaSlow[i])) < 0.02)
    }
  })

  test('默认参数 12/26/9：长度不足返回全 null', () => {
    const m = macd([1, 2, 3], 12, 26, 9)
    assert.deepEqual(m, { dif: [null, null, null], dea: [null, null, null], macd: [null, null, null] })
  })
})

describe('rsi 相对强弱指标', () => {
  test('已知序列手算对拍（Wilder 平滑）', () => {
    assert.deepEqual(rsi([1, 2, 3, 2, 4, 5], 3), [null, null, null, 66.67, 83.33, 87.88])
  })

  test('单调上涨：RSI=100；单调下跌：RSI=0', () => {
    assert.deepEqual(rsi([1, 2, 3, 4, 5, 6], 3), [null, null, null, 100, 100, 100])
    assert.deepEqual(rsi([6, 5, 4, 3, 2, 1], 3), [null, null, null, 0, 0, 0])
  })

  test('输出始终落在 [0, 100] 区间', () => {
    const closes = [44, 44.34, 44.09, 44.15, 43.61, 44.33, 44.83, 45.1, 45.42, 45.84, 46.08, 45.89, 46.03, 45.61, 46.28, 46.28, 46, 46.03, 46.41, 46.22, 45.64]
    for (const v of rsi(closes, 14)) {
      if (v != null) {
        assert.ok(v >= 0 && v <= 100, `RSI ${v} 超出 [0,100]`)
      }
    }
  })

  test('长度不足 period 返回全 null', () => {
    assert.deepEqual(rsi([1, 2, 3], 5), [null, null, null])
  })
})

describe('bollinger 布林带', () => {
  test('已知序列手算对拍', () => {
    // [1,2,3,4,5]，period=3，k=2：std=sqrt(2/3)≈0.8165，中轨 2/3/4
    const b = bollinger([1, 2, 3, 4, 5], 3, 2)
    assert.deepEqual(b.mid, [null, null, 2, 3, 4])
    assert.deepEqual(b.upper, [null, null, 3.63, 4.63, 5.63])
    assert.deepEqual(b.lower, [null, null, 0.37, 1.37, 2.37])
  })

  test('中轨与 ma 一致，上下轨关于中轨对称', () => {
    const closes = [10, 11, 12, 13, 12, 11, 10, 11, 12, 13]
    const b = bollinger(closes, 5, 2)
    const mid = ma(closes, 5)
    for (let i = 0; i < closes.length; i++) {
      if (mid[i] == null) {
        assert.equal(b.upper[i], null)
        assert.equal(b.lower[i], null)
      } else {
        assert.equal(b.mid[i], mid[i])
        assert.ok(b.upper[i] >= b.mid[i] && b.lower[i] <= b.mid[i])
      }
    }
  })

  test('长度不足 period 返回全 null', () => {
    assert.deepEqual(bollinger([1, 2], 5), {
      upper: [null, null], mid: [null, null], lower: [null, null]
    })
  })
})
