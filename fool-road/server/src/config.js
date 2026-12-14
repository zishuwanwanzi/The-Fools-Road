import 'dotenv/config'

export const config = {
  // 单进程形态（node src/index.js）：对外端口，供 pm2 旧启动方式兼容
  port: Number(process.env.PORT) || Number(process.env.GATEWAY_PORT) || 3000,
  // 微服务端口：网关对外 3000，各服务内部 3001~3003
  gatewayPort: Number(process.env.GATEWAY_PORT) || 3000,
  corePort: Number(process.env.CORE_PORT) || 3001,
  marketPort: Number(process.env.MARKET_PORT) || 3002,
  communityPort: Number(process.env.COMMUNITY_PORT) || 3003,

  databaseUrl: process.env.DATABASE_URL,
  // AI 模型服务（Python FastAPI）地址，供 Node 后端内网调用
  mlUrl: process.env.ML_URL || 'http://127.0.0.1:8001',
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-me',
  jwtExpiresIn: '30d',
  adminAccount: process.env.ADMIN_ACCOUNT || 'zishuwanwanzi'
}
