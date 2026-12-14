// 通用图片上传：base64 dataURL 解码、类型/大小校验、落盘 uploads 目录。
// 与头像上传（routes/auth.js）共用同一套落盘约定，供头像/帖子配图/公告配图等场景复用。
// 纯逻辑、不依赖数据库，方便白盒单测。

import { randomBytes } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { httpError } from './errors.js'

// 允许的图片类型 → 归一化后的扩展名（jpeg 统一为 jpg）
const IMAGE_EXT = {
  png: 'png',
  jpg: 'jpg',
  jpeg: 'jpg',
  webp: 'webp',
  gif: 'gif'
}

// 解码后图片大小上限：2MB
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024

const __dirname = path.dirname(fileURLToPath(import.meta.url))
// 上传目录：server/uploads（services -> src -> server，与 routes/auth.js 定位一致）
export const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads')

// 默认 fs 实现（可被测试注入替换）
const defaultFs = { mkdir, writeFile }

// 文件名前缀清洗：只保留字母数字、下划线、连字符，防路径穿越，空则回退 img
function safePrefix(prefix) {
  const clean = String(prefix || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32)
  return clean || 'img'
}

// 解析 base64 图片 dataURL，返回 { ext, buffer }。
// 仅接受 data:image/(png|jpeg|jpg|webp|gif);base64,...，其余抛 BAD_IMAGE；
// 解码后超过 2MB 抛 IMAGE_TOO_LARGE。
export function parseImageDataUrl(dataUrl) {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
    throw httpError('仅支持 PNG/JPG/WebP/GIF 图片', 'BAD_IMAGE', 400)
  }
  const m = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,(.+)$/)
  if (!m) {
    throw httpError('仅支持 PNG/JPG/WebP/GIF 图片', 'BAD_IMAGE', 400)
  }
  const ext = IMAGE_EXT[m[1]]
  const buffer = Buffer.from(m[2], 'base64')
  if (buffer.length > MAX_IMAGE_BYTES) {
    throw httpError('图片过大，上限 2MB', 'IMAGE_TOO_LARGE', 400)
  }
  return { ext, buffer }
}

// 保存图片：生成随机文件名写入 uploads 目录，返回可访问 URL /uploads/{filename}。
// deps 可注入 { fs, uploadDir } 便于测试；默认写 server/uploads。
export async function saveImage(dataUrl, prefix = 'img', deps = {}) {
  const { ext, buffer } = parseImageDataUrl(dataUrl)
  const filename = `${safePrefix(prefix)}-${Date.now()}-${randomBytes(4).toString('hex')}.${ext}`
  const fsx = deps.fs || defaultFs
  const dir = deps.uploadDir || UPLOAD_DIR
  await fsx.mkdir(dir, { recursive: true })
  await fsx.writeFile(path.join(dir, filename), buffer)
  return `/uploads/${filename}`
}
