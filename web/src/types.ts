/** 题目类型：单选 / 多选 / 判断（首版以单选为主，结构已兼容多选与判断） */
export type QuestionType = 'single' | 'multiple' | 'judge'

export interface QuestionOption {
  /** 选项标号，如 A / B / C / D */
  key: string
  /** 选项内容 */
  text: string
}

export interface Question {
  /** 全局唯一 ID，建议：试卷id-题号，如 demo-real-01-q1 */
  id: string
  type: QuestionType
  /** 题干；需要换行时直接写 \n，页面会保留换行 */
  stem: string
  /** 材料（资料分析给定资料等），没有则省略 */
  material?: string
  options: QuestionOption[]
  /** 正确答案标号数组：单选长度为 1（如 ['B']），多选可为多个（如 ['A','C']） */
  answer: string[]
  /** 答案解析（可选，悬停答案浮层中一并展示） */
  analysis?: string
  /** 知识点，如「资料分析 · 基期量计算」 */
  knowledgePoint?: string
  /** 难度：1 简单 / 2 中等 / 3 较难 */
  difficulty?: 1 | 2 | 3
  /** 题源，如「2024 国考行测（行政执法卷）」；示例数据请明确标注 */
  source?: string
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
