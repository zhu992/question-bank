import type { KindMeta, SubjectMeta } from '../types'

/**
 * 科目与试卷类别配置
 *
 * 新增科目（例如申论）时：
 * 1. 在 subjects 里加一项，如 { id: 'shenlun', label: '申论', short: '申论' }；
 * 2. 新建的试卷 JSON 里把 subject 填成 'shenlun'；
 * 3. 左侧导航会自动出现「申论」分组，无需改渲染代码。
 */
export const subjects: SubjectMeta[] = [
  { id: 'xingce', label: '行政职业能力测验', short: '行测' },
  { id: 'shenlun', label: '申论', short: '申论' },
]

/** 分组顺序即显示顺序：真题在上，模考题在下 */
export const kinds: KindMeta[] = [
  { id: 'real', label: '真题' },
  { id: 'mock', label: '模考题' },
]
