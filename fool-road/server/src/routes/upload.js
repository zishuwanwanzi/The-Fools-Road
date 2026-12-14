import { Router } from 'express'
import { authUser } from '../middleware/auth.js'
import { saveImage } from '../services/upload.js'

const router = Router()

// 通用图片上传：body { data: base64 dataURL, prefix?: 文件名前缀 }
// 返回 { ok: true, url }，url 形如 /uploads/xxx，由静态服务（或 Nginx）对外提供
router.post('/', authUser, async (req, res, next) => {
  try {
    const { data, prefix } = req.body || {}
    const url = await saveImage(data, prefix)
    res.json({ ok: true, url })
  } catch (e) { next(e) }
})

export default router
