// 参数校验：轻量 schema 校验中间件，替代零散的手写 if。
// schema 形如：{ amount: 'int+', itemId: 'string+', tags: 'array' }
// 支持：int / int+ / string / string+ / array / bool
// 校验失败返回 400 并带 code。

const HELPERS = {
  'int': (v) => Number.isInteger(Number(v)),
  'int+': (v) => Number.isInteger(Number(v)) && Number(v) > 0,
  'string': (v) => typeof v === 'string',
  'string+': (v) => typeof v === 'string' && v.trim().length > 0,
  'array': (v) => Array.isArray(v),
  'bool': (v) => typeof v === 'boolean'
}

export function validate(schema, source = 'body') {
  return (req, res, next) => {
    const input = req[source] || {}
    for (const [field, rule] of Object.entries(schema)) {
      const v = input[field]
      const check = HELPERS[rule]
      if (!check || !check(v)) {
        return res.status(400).json({ error: `参数 ${field} 无效`, code: `BAD_${field.toUpperCase()}` })
      }
    }
    next()
  }
}
