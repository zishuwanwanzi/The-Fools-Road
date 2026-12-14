// AI 模型服务 HTTP 客户端：Node 后端通过内网 HTTP 调用独立部署的 Python 模型服务（FastAPI）。
// Python 服务是模型训练 / 推理的唯一实现，这里只做协议封装，便于测试 mock 与超时控制。

const DEFAULT_TIMEOUT_MS = 5000

// 带超时的 fetch：Node 18+ 有全局 fetch，这里手动拼 AbortController 兼容更早版本
async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, { ...options, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

// 预测掌握度：给定答题交互序列，返回各知识点掌握度数组（0~1）。
// interactions: [{ skill: number, correct: boolean }, ...]，skill 为知识点编号（0~numSkills-1）。
export async function predictMastery(baseUrl, interactions, numSkills) {
  let res
  try {
    res = await fetchWithTimeout(`${baseUrl}/dkt/predict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ interactions })
    }, DEFAULT_TIMEOUT_MS)
  } catch (e) {
    const err = new Error(`AI 模型服务不可达：${e && e.message}`)
    err.code = 'ML_SERVICE_UNAVAILABLE'
    err.status = 502
    throw err
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    const err = new Error(body.detail || `AI 模型服务返回 ${res.status}`)
    err.code = 'ML_SERVICE_ERROR'
    err.status = 502
    throw err
  }

  const data = await res.json()
  if (!data.ok || !Array.isArray(data.mastery) || data.mastery.length !== numSkills) {
    const err = new Error('AI 模型服务响应格式错误')
    err.code = 'ML_SERVICE_ERROR'
    err.status = 502
    throw err
  }
  return data.mastery
}
