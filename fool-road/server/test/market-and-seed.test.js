import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { calcFee } from '../src/services/market.js'
import { splitMaterials } from '../src/seed.js'

describe('交易手续费', () => {
  test('成交额 5% 向下取整', () => {
    assert.equal(calcFee(100), 5)
    assert.equal(calcFee(1000), 50)
  })

  test('不足整数部分时归零，不产生分币', () => {
    assert.equal(calcFee(19), 0)   // 0.95 -> 0
    assert.equal(calcFee(20), 1)
    assert.equal(calcFee(99), 4)   // 4.95 -> 4
  })

  test('异常输入按 0 处理，不抛错也不为负', () => {
    assert.equal(calcFee(0), 0)
    assert.equal(calcFee(-100), 0)
    assert.equal(calcFee('abc'), 0)
    assert.equal(calcFee(null), 0)
    assert.equal(calcFee(undefined), 0)
  })

  test('浮点成交额先取整再算手续费', () => {
    assert.equal(calcFee(100.9), 5)
  })
})

describe('晋升材料解析（服务端种子与前端校验必须一致）', () => {
  test('按顿号切分并去除空白', () => {
    assert.deepEqual(splitMaterials('拉瓦章鱼血液10毫升、星水晶50克'), ['拉瓦章鱼血液10毫升', '星水晶50克'])
  })

  test('去掉「（游戏补全…）」标注，保留材料本体', () => {
    const got = splitMaterials('星陨铁核、星象巨眼（游戏补全）')
    assert.deepEqual(got, ['星陨铁核', '星象巨眼'])
  })

  test('半角括号包裹的补全标注同样清理', () => {
    assert.deepEqual(splitMaterials('智慧果1颗(游戏补全)'), ['智慧果1颗'])
  })

  test('空串 / null 返回空数组', () => {
    assert.deepEqual(splitMaterials(''), [])
    assert.deepEqual(splitMaterials(null), [])
    assert.deepEqual(splitMaterials(undefined), [])
  })

  test('过滤空项（连续顿号、首尾顿号）', () => {
    assert.deepEqual(splitMaterials('甲、、乙、'), ['甲', '乙'])
  })
})
