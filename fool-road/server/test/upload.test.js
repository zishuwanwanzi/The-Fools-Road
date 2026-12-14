import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { parseImageDataUrl, saveImage, MAX_IMAGE_BYTES } from '../src/services/upload.js'

// 构造合法图片 dataURL
function dataUrl(ext, bytes) {
  return `data:image/${ext};base64,${Buffer.from(bytes).toString('base64')}`
}

test('parseImageDataUrl 解析 png/jpg/jpeg/webp/gif 扩展名与大小', () => {
  const bytes = Buffer.from([0x89, 0x50, 0x4e, 0x47])
  const cases = [
    ['png', 'png'],
    ['jpg', 'jpg'],
    ['jpeg', 'jpg'],
    ['webp', 'webp'],
    ['gif', 'gif']
  ]
  for (const [type, ext] of cases) {
    const r = parseImageDataUrl(dataUrl(type, bytes))
    assert.equal(r.ext, ext, `${type} 扩展名应为 ${ext}`)
    assert.deepEqual(r.buffer, bytes)
    assert.equal(r.buffer.length, bytes.length)
  }
})

test('parseImageDataUrl 拒绝非图片 dataURL（抛 BAD_IMAGE）', () => {
  assert.throws(
    () => parseImageDataUrl('data:text/plain;base64,aGVsbG8='),
    (e) => e.code === 'BAD_IMAGE' && e.status === 400
  )
  assert.throws(
    () => parseImageDataUrl('data:image/svg+xml;base64,PHN2Zz4='),
    (e) => e.code === 'BAD_IMAGE'
  )
  assert.throws(
    () => parseImageDataUrl('not a data url'),
    (e) => e.code === 'BAD_IMAGE'
  )
  assert.throws(
    () => parseImageDataUrl(12345),
    (e) => e.code === 'BAD_IMAGE'
  )
})

test('parseImageDataUrl 拒绝超过 2MB 的图片（抛 IMAGE_TOO_LARGE）', () => {
  const big = Buffer.alloc(MAX_IMAGE_BYTES + 1, 1)
  assert.throws(
    () => parseImageDataUrl(dataUrl('png', big)),
    (e) => e.code === 'IMAGE_TOO_LARGE' && e.status === 400 && /2MB/.test(e.message)
  )
})

test('saveImage 写入临时目录并返回 /uploads/{filename}', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'foolroad-upload-'))
  try {
    const bytes = Buffer.from([1, 2, 3, 4, 5])
    const url = await saveImage(dataUrl('png', bytes), 'img', { uploadDir: dir })
    assert.match(url, /^\/uploads\/img-\d+-[0-9a-f]{8}\.png$/)
    const filename = path.basename(url)
    const written = await readFile(path.join(dir, filename))
    assert.deepEqual(written, bytes)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('saveImage 支持自定义前缀并清洗非法字符', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'foolroad-upload-'))
  try {
    const url = await saveImage(dataUrl('jpeg', Buffer.from([9])), 'post ../bad', { uploadDir: dir })
    assert.match(url, /^\/uploads\/postbad-\d+-[0-9a-f]{8}\.jpg$/)
    const filename = path.basename(url)
    assert.equal(path.dirname(filename), '.')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('saveImage 支持注入 fs（mock 验证写入调用）', async () => {
  const calls = []
  const fakeFs = {
    async mkdir(dir, opts) { calls.push(['mkdir', dir, opts]) },
    async writeFile(file, buf) { calls.push(['writeFile', file, buf]) }
  }
  const bytes = Buffer.from([7, 8])
  const url = await saveImage(dataUrl('gif', bytes), 'img', { fs: fakeFs, uploadDir: '/fake/uploads' })
  assert.match(url, /^\/uploads\/img-\d+-[0-9a-f]{8}\.gif$/)
  assert.equal(calls[0][0], 'mkdir')
  assert.equal(calls[0][1], '/fake/uploads')
  assert.equal(calls[1][0], 'writeFile')
  assert.deepEqual(calls[1][2], bytes)
})
