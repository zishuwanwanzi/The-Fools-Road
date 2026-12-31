// 兼容入口（生产 pm2 的 foolroad-api 进程启动命令是 node src/index.js）。
// 历史遗留：这里曾是「旧单体」，只挂了 auth / admin / leaderboard / gulingge 等少数路由，
// 导致 /api/shop、/api/cart、/api/ticker、/api/watchlist 等接口全部 404 Not Found。
// 现在统一转入微服务编排，与 `npm start`（node src/start.js）行为完全一致：
// 网关 :3000 + core :3001 + market :3002 + community :3003。
import './start.js'
