# 从粉笔解析页导入一套卷

把粉笔（fenbi）的「解析页」导出成项目里的试卷 JSON + 题目图片。**只处理你自己有权使用的题目；粉笔原创的模考卷题目受版权保护，公开仓库等于公开转载，请在导入前想清楚是否推送。**

## 1. 用 agent-browser 打开解析页（复用已登录的 profile）

```bash
AB=~/.nvm/versions/node/v22.21.1/bin/agent-browser

$AB --profile ~/.local/state/agent-browser/profiles/fenbi --session fenbi \
  open "https://spa.fenbi.com/ti/exam/solution/1_1_43mbi6i?routecs=xingce&examcatid=1000222"
```

## 2. 在页面里跑提取脚本，把结果存成 JSON

```bash
$AB --session fenbi eval "$(cat scripts/fenbi-import/extract-in-page.js)"      # 返回 {count, len}
# 分块取回，避免单次输出过大
for off in 0 30000 60000 90000 120000 150000; do
  $AB --session fenbi eval "window.__QB.slice($off, $off+30000)" > /tmp/chunk_$off.txt
done
python3 - <<'PY'
import json, glob, os
parts = [json.loads(open(p, encoding='utf-8').read().strip())
         for p in sorted(glob.glob('/tmp/chunk_*.txt'), key=lambda x: int(os.path.basename(x).split('_')[1].split('.')[0]))]
json.dump(json.loads(''.join(parts)), open('/tmp/fenbi_raw.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
PY
```

## 3. 转成本项目的 JSON（同时下载题目图片）

```bash
PAPER_ID=xingce-mock-43-xyz PAPER_TITLE="某某卷" python3 scripts/fenbi-import/convert.py
```

- 输出 `web/src/data/papers/<PAPER_ID>.json`
- 图片下载到 `web/public/img/<PAPER_ID>/`
- 解析不再只留纯文本：按出现顺序拆成 `analysisBlocks`（`{text}` / `{image}`），公式（`accessories/formulas` 那种 LaTeX 小图）标 `inline: true`，跟文字排同一行；示意图 / 表格图仍是块级插图

## 4. 校验有没有漏内容（强烈建议每次导入后跑）

```bash
python3 scripts/fenbi-import/verify.py /tmp/fenbi_raw.json web/src/data/papers/<PAPER_ID>.json
```

逐题对比原始抓取与 JSON 的题干图 / 选项图 / 材料图 / 解析图数量、解析文字长度，并检查每个引用的图片文件是否存在、文件头是不是真图片；全部通过时退出码为 0。

## 字段映射

| 粉笔页面 | 项目字段 |
| --- | --- |
| 题号 / 题型 | 渲染时自动编号，`type` 目前统一 `single` |
| 题干（app-format-html） | `stem`（含换行） |
| 题干里的图片 / 公式 | `stemImages`（相对 `public` 路径） |
| 选项 | `options[{ key, text, image? }]`，字母按顺序补 A–D |
| 正确答案 | `answer: ["A"]` |
| 解析区块 | `analysis` |
| 考点 | `knowledgePoint`（多个用「 · 」连接） |
| 来源 | `source` |
| 全站正确率 | 换算成 `difficulty`：≥70% → 1，≥45% → 2，其余 → 3 |
| 材料（app-materials） | 一组小问合成一个 `material` 题块，`subs` 为各小问 |

## 已知限制

- 材料块与小问的归属靠「文档顺序」推断：材料后面的连续小问都算这组，遇到新材料就换组。
- 粉笔把部分表格、图形、公式做成 `<img>`，项目里按图片原样保存（不还原成 HTML 表格 / LaTeX）。行内公式图只有一二百字节，早期按「小于 200 字节判废」会把它们全丢掉（第 105 题解析里的 → 就因此缺失），现在改成按文件头判断。
- 判断题、多选题在本卷里没有出现，脚本按单选题处理；遇到时要手工补 `type`。
