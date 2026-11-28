import 'dotenv/config'

export const config = {
  port: Number(process.env.PORT) || 3000,
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-me',
  jwtExpiresIn: '30d',
  adminAccount: process.env.ADMIN_ACCOUNT || 'zishuwanwanzi'
}
