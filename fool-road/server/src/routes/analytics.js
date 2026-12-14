import { Router } from 'express'
import { authAdmin } from '../middleware/auth.js'
import * as analytics from '../services/analytics.js'

// 运营分析看板路由。挂载到 /api/admin/analytics，全部接口需管理员权限。
const router = Router()
router.use(authAdmin)

// 解析 ?days= 查询参数：正整数才生效，否则回退服务层默认值
function daysOf(req) {
  const d = Number(req.query.days)
  if (!Number.isFinite(d) || d <= 0) return undefined
  return { days: Math.floor(d) }
}

// 看板总览：总用户 / 今日新增 / 今日活跃 / 总成交额 / 总答题数 / 当前赛季
router.get('/overview', async (req, res, next) => {
  try {
    res.json(await analytics.overview())
  } catch (e) { next(e) }
})

// 近 N 天每日活跃用户数
router.get('/dau', async (req, res, next) => {
  try {
    res.json(await analytics.dailyActiveUsers(undefined, daysOf(req)))
  } catch (e) { next(e) }
})

// 近 N 天每日新注册用户数
router.get('/registrations', async (req, res, next) => {
  try {
    res.json(await analytics.registrationTrend(undefined, daysOf(req)))
  } catch (e) { next(e) }
})

// 按注册日分组的 D1/D3/D7 留存
router.get('/retention', async (req, res, next) => {
  try {
    res.json(await analytics.retention(undefined, daysOf(req)))
  } catch (e) { next(e) }
})

// 转化漏斗：注册 → 已选职业 → 通关第一章 → 已晋升
router.get('/funnel', async (req, res, next) => {
  try {
    res.json(await analytics.funnel())
  } catch (e) { next(e) }
})

// 近 N 天每日成交额 / 成交量
router.get('/trade-trend', async (req, res, next) => {
  try {
    res.json(await analytics.tradeTrend(undefined, daysOf(req)))
  } catch (e) { next(e) }
})

// 近 N 天每日答题数
router.get('/question-trend', async (req, res, next) => {
  try {
    res.json(await analytics.questionTrend(undefined, daysOf(req)))
  } catch (e) { next(e) }
})

export default router
