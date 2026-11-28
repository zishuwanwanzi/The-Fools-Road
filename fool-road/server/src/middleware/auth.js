import jwt from 'jsonwebtoken'
import { config } from '../config.js'

export function signUser(user) {
  return jwt.sign({ sub: user.id, account: user.account, role: 'user' }, config.jwtSecret, { expiresIn: config.jwtExpiresIn })
}

export function signAdmin(admin) {
  return jwt.sign({ sub: admin.id, account: admin.account, role: 'admin' }, config.jwtSecret, { expiresIn: config.jwtExpiresIn })
}

function extractToken(req) {
  return (req.headers.authorization || '').replace(/^Bearer\s+/i, '')
}

// 玩家鉴权
export function authUser(req, res, next) {
  const token = extractToken(req)
  if (!token) return res.status(401).json({ error: '未登录' })
  try {
    const p = jwt.verify(token, config.jwtSecret)
    if (p.role !== 'user') return res.status(401).json({ error: '无效凭证' })
    req.user = p
    next()
  } catch {
    return res.status(401).json({ error: '登录已过期，请重新登录' })
  }
}

// 管理员鉴权
export function authAdmin(req, res, next) {
  const token = extractToken(req)
  if (!token) return res.status(401).json({ error: '未登录' })
  try {
    const p = jwt.verify(token, config.jwtSecret)
    if (p.role !== 'admin') return res.status(401).json({ error: '无管理员权限' })
    req.admin = p
    next()
  } catch {
    return res.status(401).json({ error: '登录已过期，请重新登录' })
  }
}
