// 408 选择题题库加载器（服务端）：
// 题目数据与前端同源 src/data/questionBank.js；生产部署时由 deploy.sh 复制到 server/data/questionBank.js。
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const CANDIDATES = [
  path.join(__dirname, '..', '..', 'data', 'questionBank.js'), // server/data/questionBank.js（生产）
  path.join(__dirname, '..', '..', '..', 'src', 'data', 'questionBank.js') // 仓库内 src/data（开发）
]

let cache = null

export async function loadQuestionBank() {
  if (cache) return cache
  for (const p of CANDIDATES) {
    if (!existsSync(p)) continue
    try {
      const mod = await import(pathToFileURL(p).href)
      cache = Array.isArray(mod.questionBank) ? mod.questionBank : []
      return cache
    } catch (e) {
      console.warn('[questionBank] 加载失败：', p, e && e.message)
    }
  }
  cache = []
  return cache
}
