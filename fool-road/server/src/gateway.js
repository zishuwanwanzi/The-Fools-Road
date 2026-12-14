import http from 'node:http'
import { config } from './config.js'

// API 网关：对外 3000，按路径前缀反向代理到下游微服务。
// 无第三方依赖，纯 Node http 转发（生产可换 Nginx / Kong / Envoy）。

const ROUTES = [
  { prefix: '/api/gulingge', port: config.marketPort, name: 'market' },
  { prefix: '/api/market', port: config.marketPort, name: 'market' },
  { prefix: '/api/posts', port: config.communityPort, name: 'community' },
  { prefix: '/api/announcements', port: config.communityPort, name: 'community' },
  { prefix: '/api/notifications', port: config.communityPort, name: 'community' }
]

function routeTo(path) {
  for (const r of ROUTES) {
    if (path.startsWith(r.prefix)) return r
  }
  return { prefix: '*', port: config.corePort, name: 'core' }
}

const server = http.createServer((req, res) => {
  const target = routeTo(req.url.split('?')[0])

  const proxyReq = http.request(
    { host: '127.0.0.1', port: target.port, path: req.url, method: req.method, headers: req.headers },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode, proxyRes.headers)
      proxyRes.pipe(res)
    }
  )

  proxyReq.on('error', () => {
    res.writeHead(502, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ error: `服务 ${target.name} 不可用`, code: 'BAD_GATEWAY' }))
  })

  req.pipe(proxyReq)
})

server.listen(config.gatewayPort, () => {
  console.log(`[网关] API 网关已启动 http://127.0.0.1:${config.gatewayPort}`)
  console.log(`[网关] /api/gulingge* -> market:${config.marketPort}`)
  console.log(`[网关] /api/posts|announcements|notifications -> community:${config.communityPort}`)
  console.log(`[网关] 其余 -> core:${config.corePort}`)
})
