import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { tarotList } from '../src/data/tarot.js'

describe('塔罗身份数据', () => {
  test('共 22 张大阿卡纳', () => {
    assert.equal(tarotList.length, 22)
  })

  test('每张牌都是对象且无重名', () => {
    const names = tarotList.map((t) => t.name)
    assert.equal(new Set(names).size, names.length)
    for (const t of tarotList) {
      assert.ok(t && typeof t === 'object')
    }
  })
})
