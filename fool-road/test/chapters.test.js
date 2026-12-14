import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { chapters, chapterById } from '../src/data/chapters.js'

describe('八章主线元信息', () => {
  test('共八章，id 顺序对齐 chapter1~8', () => {
    assert.equal(chapters.length, 8)
    assert.deepEqual(chapters.map((c) => c.id), ['chapter1', 'chapter2', 'chapter3', 'chapter4', 'chapter5', 'chapter6', 'chapter7', 'chapter8'])
  })

  test('序列晋升链 9→8→…→0 连续', () => {
    for (let i = 0; i < chapters.length; i++) {
      const c = chapters[i]
      assert.equal(c.seqFrom, 9 - i, `${c.id} 起点序列错误`)
      // 第八章直达序列 0
      assert.equal(c.seqTo, i === 7 ? 0 : 8 - i, `${c.id} 终点序列错误`)
    }
  })

  test('每章都有标题、地区、学科与路由', () => {
    for (const c of chapters) {
      assert.ok(c.no && c.title && c.region && c.subject && c.route)
    }
  })

  test('chapterById 按 id 精确查找，未命中返回 undefined', () => {
    assert.equal(chapterById('chapter1').title, '初醒')
    assert.equal(chapterById('chapter8').title, '愚者')
    assert.equal(chapterById('chapter9'), undefined)
  })
})
