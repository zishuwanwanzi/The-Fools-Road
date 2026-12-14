// 服务层白盒测试用的轻量 mock 数据库 client。
// 不依赖真实 PostgreSQL：通过 enqueue() 按调用顺序预置返回值，并记录全部 SQL 调用供断言。
// 设计目标：让 wallet / inventory / market / shop / ascension 等「只依赖传入 client」的业务逻辑
// 在无数据库环境下也能跑单元测试，验证扣款、入账、物品增减、事务调用顺序与参数。

export function mockClient() {
  const calls = []
  const queue = []

  const client = {
    calls,
    // 预置下一次 query 的返回值：{ rows, rowCount } 或 { error }（抛错）
    enqueue(result) {
      queue.push(result)
      return client
    },
    async query(text, params) {
      calls.push({ text, params })
      const next = queue.length ? queue.shift() : { rows: [], rowCount: 0 }
      if (next && next.error) throw next.error
      const rows = (next && next.rows) || []
      return { rows, rowCount: next && next.rowCount != null ? next.rowCount : rows.length }
    },
    release() {}
  }
  return client
}

// 快捷构造返回结果：rowCount 按 rows 长度
export function row(rows) {
  return { rows, rowCount: rows.length }
}

// 断言：调用记录中是否存在包含某 SQL 子串的语句
export function calledWith(calls, substr) {
  return calls.some((c) => c.text.includes(substr))
}
