import { defineConfig } from 'vite'

// 站点绑定自定义域名后由域名根目录提供服务，因此 base 为 '/'。
// 若要在本地模拟 GitHub 默认地址（https://zhu992.github.io/question-bank/），
// 用 VITE_BASE=/question-bank/ 构建即可。
export default defineConfig({
  base: process.env.VITE_BASE ?? '/',
})
