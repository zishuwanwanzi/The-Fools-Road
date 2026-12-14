import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

// 微服务编排：启动网关 + 三个业务服务（各为独立进程）。
// 每个进程都可独立重启、独立扩容、独立部署，是微服务架构的基础形态。

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const SERVICES = [
  { name: 'gateway', file: 'gateway.js' },
  { name: 'core', file: 'apps/core.js' },
  { name: 'market', file: 'apps/market.js' },
  { name: 'community', file: 'apps/community.js' }
]

const children = []

for (const s of SERVICES) {
  const child = spawn(process.execPath, [path.join(__dirname, s.file)], {
    stdio: 'inherit'
  })
  child.on('exit', (code) => {
    console.error(`[编排] 服务 ${s.name} 退出，code=${code}`)
  })
  children.push(child)
}

function shutdown() {
  console.log('[编排] 收到退出信号，停止所有服务…')
  for (const c of children) c.kill('SIGTERM')
  process.exit(0)
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)

console.log('[编排] 已启动 网关 + 3 个微服务')
