// 统一业务错误：携带 code 与 http status，由全局错误处理器按 status 返回
export function httpError(message, code, status = 400) {
  const e = new Error(message)
  e.code = code
  e.status = status
  return e
}
