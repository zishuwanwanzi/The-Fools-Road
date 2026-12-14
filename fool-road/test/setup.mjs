// 前端测试全局预置：通过 `node --import ./test/setup.mjs` 在加载任何测试/源码前执行。
// 1) 注册 assets-loader，使 Vite 风格源码可被 Node 直接 import；
// 2) 提供 localStorage polyfill（游戏存档依赖浏览器 localStorage）。

import { register } from 'node:module'

register('./assets-loader.mjs', import.meta.url)

if (typeof globalThis.localStorage === 'undefined') {
  const store = new Map()
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(String(k), String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
    key: (i) => [...store.keys()][i] ?? null,
    get length() {
      return store.size
    }
  }
}
