import type { Paper, PaperKind } from '../types'

export { kinds, subjects } from './meta'

/**
 * 题库数据入口
 *
 * 自动加载 web/src/data/papers/ 下所有 JSON 试卷文件，
 * 新增或修改 JSON 后保存即可，无需改动本文件与渲染代码。
 *
 * 使用 Vite 的 import.meta.glob 静态打包，不依赖运行时 fetch：
 * 因此本地开发与 GitHub Pages 子路径部署都能正常加载，不会出现 404。
 */
const modules = import.meta.glob<{ default: Paper }>('./papers/*.json', {
  eager: true,
})

/** 按类别排序：真题在前，模考题在后；同类按 id 升序 */
function comparePapers(a: Paper, b: Paper): number {
  if (a.kind !== b.kind) return a.kind === 'real' ? -1 : 1
  return a.id.localeCompare(b.id)
}

export const papers: Paper[] = Object.values(modules)
  .map((mod) => mod.default)
  .filter((paper): paper is Paper => Boolean(paper && paper.id))
  .sort(comparePapers)

export function getPaper(id: string): Paper | undefined {
  return papers.find((paper) => paper.id === id)
}

export function papersOf(subjectId: string, kind: PaperKind): Paper[] {
  return papers.filter((paper) => paper.subject === subjectId && paper.kind === kind)
}

/** 试卷的实际题目数：材料题按小问数量计算 */
export function questionCountOf(paper: Paper): number {
  return paper.questions.reduce((sum, question) => sum + (question.subs?.length ?? 1), 0)
}

export const totalQuestionCount = papers.reduce(
  (sum, paper) => sum + questionCountOf(paper),
  0,
)
