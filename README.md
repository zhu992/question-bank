# 公考题库 Question Bank

用 **Vite + TypeScript** 搭建的静态题库站点：按「科目 → 真题 / 模考题 → 试卷」浏览行测 / 申论题目，每道题右上角有一个**展开箭头**，点一下就在题目下方展开**参考答案与解析**，再点收起。纯静态构建，自动部署到 GitHub Pages。

线上地址（部署完成后）：<https://zhu992.github.io/question-bank/>

## 功能

- 左侧目录：行政职业能力测验 / 申论 → 真题 / 模考题 → 具体试卷；目录右边缘可拖动改宽度，双击恢复默认；切换试卷会写入地址 `#/paper/试卷id`，可刷新、可分享。
- 阅读型排版：白底、细分隔线、题号 + 题型标签、圆形字母选项，长材料按段落排版。
- 独立题与**材料题**两种形态：材料题按资料分析的真实阅读方式**左右分栏**——左栏材料（可带统计数据表），右栏「126题 / 127题……」标签页切换小问，题号在整卷内连续编号。
- **申论卷**：整卷共用一套给定资料，存在试卷的 `materials`（`title` + `text` + 可选 `images`）；`type: "essay"` 的主观题没有选项，用 `materialRefs`（1 起，对应 `materials` 下标 +1）声明它引用哪几篇材料。页面按纸质卷的方式左右分栏：左栏「材料1 / 材料2……」标签页切换给定资料，右栏「1题 / 2题……」标签页切换题目，切题时自动跳到该题引用的第一篇材料；展开箭头里给出**参考答案全文 + 答案逻辑图**（`answerFigures`）。
- **作答判定**：点选项即可作答，选中项与标准答案比对——**答对整行变绿并打 ✓，答错变红并打 ✕，同时把正确项标绿**；再点一次可取消，换选其他项会重新判定。
- 答题辅助：每道题 / 每个小问右上角各有自己的**展开箭头**，点击后在**题目下方**展开该题的参考答案与解析，再点收起（不用悬停，触屏、鼠标都一致）。
- 收藏与复制：星标收藏（存 localStorage，刷新不丢）、一键复制题干与选项。
- 全站只读一份数据：`web/src/data/papers/*.json`，新增试卷无需改任何代码。
- **支持题目配图**：题干图 `stemImages`、材料图 `materialImages`、选项图 `option.image`（图形推理的四个选项、资料分析的材料表格都能还原）。图片放在 `web/public/img/<试卷id>/`，JSON 里写相对 `public` 的路径即可。
- **全宽布局**：正文随窗口宽度铺满（仅留 24px 内边距），不再居中留白。
- **目录可折叠**：顶栏最左侧的 ☰ 按钮收起 / 展开左侧目录，选择状态记在 `localStorage['qb:nav-open']`；窗口宽度 ≤ 920px 时默认收起，选完试卷也会自动收起。
- **左右分栏在窄屏也保留**：资料分析的两栏布局只在宽度 ≤ 640px（手机竖屏）时才堆叠成单列。

## 目录结构

```text
question-bank/
├── .github/workflows/deploy.yml   # 推到 main 自动构建并部署 Pages
├── web/                          # Vite + TypeScript 前端
│   ├── index.html
│   ├── vite.config.ts            # base 默认 '/'，可用 VITE_BASE 覆盖
│   └── src/
│       ├── main.ts               # 渲染与交互
│       ├── style.css             # 全部样式
│       ├── types.ts              # 题目 / 试卷类型定义
│       └── data/
│           ├── meta.ts           # 科目（行测 / 申论）与分组（真题 / 模考题）配置
│           ├── index.ts          # 自动汇总 papers/ 下所有 JSON
│           └── papers/           # ★ 题库数据：一份试卷一个 JSON
│               ├── xingce-real-demo.json
│               └── xingce-mock-demo.json
├── .gitignore
└── README.md
```

## 本地开发

需要 Node.js 20.19+（推荐 22）。

```bash
cd web
npm install     # 首次
npm run dev
```

浏览器打开：<http://localhost:5173/>。

```bash
npm run build     # 类型检查 + 生产构建，产物在 web/dist
npm run preview   # 预览生产构建
```

## 如何添加题目

**加题只改 JSON，不用碰代码。** 在 `web/src/data/papers/` 新建一个文件，例如 `2024-guokao-xingzheng.json`：

```json
{
  "id": "2024-guokao-xingzheng",
  "title": "2024 国考行测（行政执法卷）",
  "subject": "xingce",
  "kind": "real",
  "year": 2024,
  "region": "国考",
  "description": "试卷说明，可省略",
  "questions": [
    {
      "id": "2024-guokao-xingzheng-q1",
      "type": "single",
      "knowledgePoint": "资料分析 · 基期量计算",
      "difficulty": 2,
      "material": "资料分析的给定材料，没有就省略这个字段",
      "stem": "题干文字，需要换行就写 \\n",
      "options": [
        { "key": "A", "text": "选项 A" },
        { "key": "B", "text": "选项 B" },
        { "key": "C", "text": "选项 C" },
        { "key": "D", "text": "选项 D" }
      ],
      "answer": ["B"],
      "analysis": "解析文字，可省略",
      "source": "2024 国考行测（行政执法卷）"
    }
  ]
}
```

字段说明：

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `id` | 是 | 试卷唯一 id；题目 id 建议「试卷id-题号」，也必须唯一 |
| `title` | 是 | 试卷名，显示在左侧目录 |
| `subject` | 是 | 科目 id，目前只有 `xingce`（行测） |
| `kind` | 是 | `real` = 真题，`mock` = 模考题；决定左侧分组 |
| `year` / `region` | 否 | 年份、地区或考试类型，显示为标签 |
| `type` | 是 | `single` 单选 / `multiple` 多选 / `judge` 判断 |
| `options` | 是 | 选项数组，`key` 用 A/B/C/D |
| `answer` | 是 | 答案数组：单选写 `["B"]`，多选写 `["A","C"]` |
| `difficulty` | 否 | 1 简单 / 2 中等 / 3 较难 |
| `material` / `analysis` / `knowledgePoint` / `source` | 否 | 材料、解析、知识点、题源 |
| `subs` | 否 | **材料题专用**：小问数组，见下方示例 |

### 材料题：一段材料 + 多个小问

资料分析、判断推理常出「一拖五」。这种题不要拆成 5 个独立题，而是写成**一个题目块 + `subs` 小问数组**：页面会渲染成「材料 + 第 6–10 题」的整块，每个小问各自带一个 `?`，悬停显示该小问的答案与解析。

```json
{
  "id": "2024-guokao-xingzheng-q6",
  "type": "single",
  "material": "2023 年某市服务业实现增加值 4800 亿元，同比增长 20%……\n全年社会消费品零售总额 3600 亿元，比上年增长 5%。",
  "table": {
    "title": "2023 年某市服务业主要指标",
    "headers": ["指标", "2023 年（亿元）", "同比增长（%）"],
    "rows": [
      ["服务业增加值", "4800", "20.0"],
      ["现代服务业增加值", "2880", "25.0"]
    ]
  },
  "source": "2024 国考行测（行政执法卷）",
  "subs": [
    {
      "id": "2024-guokao-xingzheng-q6-1",
      "stem": "2023 年该市服务业增加值比 2022 年约增加多少亿元？",
      "options": [
        { "key": "A", "text": "600" },
        { "key": "B", "text": "800" },
        { "key": "C", "text": "960" },
        { "key": "D", "text": "1000" }
      ],
      "answer": ["B"],
      "analysis": "增长量 = 4800 − 4800 ÷ 1.2 = 800（亿元）。",
      "knowledgePoint": "资料分析 · 增长量计算",
      "difficulty": 2
    },
    {
      "id": "2024-guokao-xingzheng-q6-2",
      "stem": "2023 年该市现代服务业增加值占服务业增加值的比重约为：",
      "options": [
        { "key": "A", "text": "50%" },
        { "key": "B", "text": "55%" },
        { "key": "C", "text": "60%" },
        { "key": "D", "text": "65%" }
      ],
      "answer": ["C"],
      "analysis": "2880 ÷ 4800 = 60%。"
    }
  ]
}
```

小问字段：`id`（必填、全局唯一）、`stem`、`options`、`answer` 必填；`analysis` / `knowledgePoint` / `difficulty` 可选。

材料字段：`material`（纯文本，`\n` 换行，会按段落显示在左栏）、`table`（可选，`title` + `headers` + `rows`，每行单元格数与表头一致，渲染成带边框的数据表）、`source`（可选，题源）。

注意：

- 答案 `answer` 里的字母必须和 `options` 的 `key` 一一对应；
- 题干按**纯文本**渲染，不要写 HTML 标签，换行用 `\n`；
- **题号自动连续编号**：材料题的每个小问各占一个题号（上例中就是 6、7……），也不用写「6.」，右栏标签页会自动生成「6题 / 7题……」；
- 新增科目（例如申论）：在 `web/src/data/meta.ts` 的 `subjects` 里加一项，试卷里 `subject` 填对应 id，左侧导航自动出现新分组。

## 部署到 GitHub Pages

1. 仓库需为 **Public**（免费账号的 Pages 要求公开仓库）：Settings → General → Danger Zone → Change repository visibility。
2. 提交并推送：

   ```bash
   cd ~/develop-projects/question-bank
   git add .
   git commit -m "feat: 题库站点与自动部署"
   git push
   ```

3. 打开仓库 **Settings → Pages**，把 **Build and deployment → Source** 选为 **GitHub Actions**（不要选 “Deploy from a branch”）。
4. 进 **Actions** 标签，等 `Deploy web to GitHub Pages` 跑完；站点地址见 **Settings → Pages** 顶部。
5. 之后每次 `git push` 到 `main` 都会自动重新部署，一般 1–2 分钟生效。

### 常见问题

- **页面只有标题、没有题目**：这是旧版用 `fetch('/data/...')` 的问题，当前版本已改为构建期静态导入（`import.meta.glob`），不会再出现；若仍异常，按 `Cmd + Shift + R` 清缓存刷新。
- **资源 404 / 白屏**：确认 `web/vite.config.ts` 的 `base` 与站点实际部署路径一致（默认 `/`；部署在仓库子路径下时用 `VITE_BASE=/question-bank/` 构建），且 Pages 的 Source 是 GitHub Actions。
- **本地预览**：`npm run preview` 后访问 `http://localhost:4173/`。

## 版权声明

- 本仓库为**个人学习用途的题库整理**，不用于任何商业目的，不提供付费、广告或其他营利服务。
- `web/src/data/papers/` 中的题目、解析、原文配图，版权归原权利人（如粉笔、各出版社、命题机构）所有；本仓库未获得任何授权。
- 如题目内容仅用于个人复习与检索，请勿二次分发、批量转载或用于培训、出版等商业场景。
- 权利人如认为内容不宜公开，请通过仓库 Issue 联系，收到通知后会立即删除对应试卷与图片。
