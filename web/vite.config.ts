import { defineConfig } from 'vite'

// 站点由自定义域名根目录提供服务，base 用 '/'。
// 若只想看 GitHub 默认子路径（https://<user>.github.io/question-bank/），
// 用 VITE_BASE=/question-bank/ 构建。
export default defineConfig({
  base: process.env.VITE_BASE ?? '/',
})
