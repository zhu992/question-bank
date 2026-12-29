import { defineConfig } from 'vite'

// 默认按 GitHub Pages 的仓库子路径构建（https://<user>.github.io/question-bank/）。
// 绑定自定义域名后由域名根目录提供服务时，用 VITE_BASE=/ 构建即可。
export default defineConfig({
  base: process.env.VITE_BASE ?? '/question-bank/',
})
