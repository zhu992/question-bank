import { defineConfig } from 'vite'

// GitHub Pages 项目站点地址为：https://zhu992.github.io/question-bank/
// 因此 base 必须与仓库名一致（末尾带 /）。
// 本地开发时访问：http://localhost:5173/question-bank/
// 若以后绑定自定义域名，或部署到 <user>.github.io 根仓库，把 base 改为 '/'。
export default defineConfig({
  base: '/question-bank/',
})
