// 图片资源桩：Node 下不真正加载 PNG 等二进制，统一返回一个占位字符串。
// 由 assets-loader.mjs 把 .png/.jpg/.svg 等导入重定向到本文件。
export default '/stub-asset'
