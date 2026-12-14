// Node ESM 自定义 loader：让 Vite 风格的源码能在 node:test 下被直接 import。
// 处理两类 Vite/打包器才支持、而 Node 原生不支持的情况：
//   1) 无扩展名的相对导入（`import x from './compendium'`）→ 尝试补 .js / index.js
//   2) 图片资源导入（`import img from '../assets/xx.png'`）→ 重定向到 assets-stub.js
// 通过 setup.mjs 里的 module.register() 注册；运行 `npm test` 时自动生效。

const ASSET_RE = /\.(png|jpe?g|gif|webp|svg|ico)$/i
const HAS_EXT_RE = /\.[a-zA-Z0-9]+$/
const STUB_URL = new URL('./assets-stub.js', import.meta.url).href

export async function resolve(specifier, context, nextResolve) {
  // 图片资源：重定向到真实存在的桩文件（必须是绝对 URL）
  if (ASSET_RE.test(specifier)) {
    return { url: STUB_URL, shortCircuit: true }
  }
  // 无扩展名的相对导入：依次尝试 .js / index.js
  if ((specifier.startsWith('./') || specifier.startsWith('../')) && !HAS_EXT_RE.test(specifier)) {
    for (const suffix of ['.js', '/index.js']) {
      try {
        return await nextResolve(specifier + suffix, context)
      } catch {
        /* 尝试下一个后缀 */
      }
    }
  }
  return nextResolve(specifier, context)
}
