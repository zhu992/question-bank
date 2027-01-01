/** 题目类型：单选 / 多选 / 判断（首版以单选为主，结构已兼容多选与判断） */
export type QuestionType = 'single' | 'multiple' | 'judge' | 'essay'

export interface QuestionOption {
  /** 选项标号，如 A / B / C / D */
  key: string
  /** 选项内容 */
  text: string
  /** 选项配图（相对 public 的路径，如 img/xxx/q65-opt-A.png），图形推理题常用 */
  image?: string
}

/** 解析里的图文片段：文字或图片（公式、示意图），按原顺序排布 */
export type AnalysisBlock =
  | { text: string }
  /** inline：行内公式（粉笔把 LaTeX 渲成小图），跟文字排在同一行 */
  | { image: string; inline?: boolean }

/** 材料里的数据表格（资料分析常用） */
export interface DataTable {
  /** 表标题，如「2023 年某市服务业主要指标」 */
  title?: string
  /** 表头单元格 */
  headers: string[]
  /** 数据行，每行单元格数量与表头一致 */
  rows: string[][]
}

/** 材料题下的小问：一个材料可以挂多问，每问各有自己的答案与解析 */
export interface SubQuestion {
  /** 全局唯一 ID，建议：试卷id-大题号-小题号，如 xingce-real-demo-q6-1 */
  id: string
  /** 小问题干；需要换行时直接写 \n，页面会保留换行 */
  stem: string
  /** 题干配图（相对 public 的路径） */
  stemImages?: string[]
  options: QuestionOption[]
  /** 正确答案标号数组：单选长度为 1（如 ['B']），多选可为多个（如 ['A','C']） */
  answer: string[]
  /** 答案解析（可选，悬停/点击该问的 ? 时一并展示） */
  analysis?: string
  /** 解析里的图片（公式 / 示意图），有则按片段渲染 */
  analysisBlocks?: AnalysisBlock[]
  /** 知识点，如「资料分析 · 基期量计算」 */
  knowledgePoint?: string
  /** 难度：1 简单 / 2 中等 / 3 较难 */
  difficulty?: 1 | 2 | 3
}

/**
 * 一道题 / 一个大题。
 *
 * 两种写法：
 * 1. 独立题：填 stem + options + answer。
 * 2. 材料题：填 material + subs（多个小问），此时 stem/options/answer 可省略，
 *    页面会渲染成「一段材料 + 若干小问」，每个小问单独有 ? 查看答案与解析。
 */
export interface Question {
  /** 全局唯一 ID，建议：试卷id-题号，如 demo-real-01-q1 */
  id: string
  type: QuestionType
  /** 独立题题干（材料题可省略） */
  stem?: string
  /** 题干配图（相对 public 的路径，如 img/xxx/q65-1.png） */
  stemImages?: string[]
  /** 材料（资料分析给定资料等），没有则省略 */
  material?: string
  /** 申论题引用的整卷材料序号（1 起，对应 paper.materials 的下标 +1） */
  materialRefs?: number[]
  /** 材料配图（资料分析的材料表格常以图片给出） */
  materialImages?: string[]
  /** 材料里的数据表格（可选），与 material 一起显示在左栏 */
  table?: DataTable
  /** 独立题选项（材料题可省略） */
  options?: QuestionOption[]
  /** 独立题答案（材料题可省略） */
  answer?: string[]
  /** 材料题的小问列表 */
  subs?: SubQuestion[]
  /** 解析（独立题使用；材料题的解析写在小问里；申论题放参考答案全文） */
  analysis?: string
  /** 参考答案的逻辑图 / 思维导图（申论题常用） */
  answerFigures?: string[]
  /** 解析里的图片（公式 / 示意图），有则按片段渲染 */
  analysisBlocks?: AnalysisBlock[]
  /** 知识点，如「资料分析 · 基期量计算」 */
  knowledgePoint?: string
  /** 难度：1 简单 / 2 中等 / 3 较难 */
  difficulty?: 1 | 2 | 3
  /** 题源，如「2024 国考行测（行政执法卷）」；示例数据请明确标注 */
  source?: string
}

/** 申论等整卷共用的一套给定资料 */
export interface PaperMaterial {
  /** 材料标题，如「材料1」 */
  title: string
  /** 材料正文 */
  text: string
  /** 材料配图 */
  images?: string[]
}

export type PaperKind = 'real' | 'mock'

export interface Paper {
  /** 全局唯一 ID，建议：年份-考试/模考-地区-卷别，如 2024-guokao-xingzheng */
  id: string
  /** 试卷名称 */
  title: string
  /** 所属科目 id，对应 subjects 中的 id，如 xingce / shenlun */
  subject: string
  /** 试卷类别：real 真题 / mock 模考题 */
  kind: PaperKind
  /** 年份，真题填写，模考可省略 */
  year?: number
  /** 地区 / 考试类型，如 国考、天津、湖北 */
  region?: string
  /** 试卷说明 */
  description?: string
  /** 整卷共用的材料（申论按「材料1 / 材料2……」切换），行测无此字段 */
  materials?: PaperMaterial[]
  questions: Question[]
}

export interface SubjectMeta {
  id: string
  /** 完整名称，如「行政职业能力测验」 */
  label: string
  /** 短名称，如「行测」 */
  short: string
}

export interface KindMeta {
  id: PaperKind
  label: string
}
