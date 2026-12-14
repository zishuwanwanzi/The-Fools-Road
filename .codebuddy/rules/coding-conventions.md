# 代码约定规则

## 语言与格式

- 2 空格缩进，**不写分号**，单引号，ESM（`"type": "module"`）。
- 注释与 UI 文案一律中文，贴合世界观用语（封印物/灵性/失控/晋升）。
- 不写内联大段样式；颜色/字体用 `src/styles/main.css` 的 CSS 变量。

## 前端（fool-road/src/）

- 状态管理只用 `store/game.js` 的 `useGame()`（reactive 单例），**不引入 Pinia**。
- 新增存档字段：先加 `defaultState`，再在 `load()` 写老档兜底，最后改逻辑。
- 页面命名 `XxxView.vue`；接口统一走 `api/index.js`，页面禁止裸写 `fetch`。
- 路由用 hash（`createWebHashHistory`），静态资源用 `import` 相对路径（不用 `public/`）。
- 所有文字由代码渲染，AI 生成图里禁止出现文字；缺图用「渐变 + 场景名」占位。
- 同人声明保留在开篇页。

## 后端（fool-road/server/）

- 业务逻辑放 `services/`，`routes/` 只做鉴权与参数透传。
- 数据库访问只用 `db.js` 的 `query` / `queryOne` / `withTransaction`。
- 统一错误 `{ error: '中文提示', code? }`，路由 `try/catch → next(e)`。
- JWT 玩家/管理员两套 token 分开存、分开校验。
- 给 `users` 表加字段：`migrate.js` 与 `deploy.sh` **两处都写**。

## 禁止事项

- 不擅自引入新依赖（UI 框架、状态库、ORM、TypeScript、测试框架）。
- 不删除隐藏目录（`.codebuddy/` 等），不提交 `node_modules/`、`dist/`、`.DS_Store`。
- 不改 `deploy.sh` 里的服务器地址和 pm2 进程名。
- 不动排行榜排序口径与 `firstScore` 语义（有意设计）。
