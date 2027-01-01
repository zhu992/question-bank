import './style.css'
import type { AnalysisBlock, DataTable, Paper, Question, QuestionOption, QuestionType, SubQuestion } from './types'
import { getPaper, kinds, papers, questionCountOf, subjects, totalQuestionCount } from './data/index'

const BASE = import.meta.env.BASE_URL
const HASH_PREFIX = '#/paper/'
const GITHUB_URL = 'https://github.com/zhu992/question-bank'
const FAV_KEY = 'qb:favorites'
const NAV_KEY = 'qb:nav-open'

const TYPE_LABEL: Record<QuestionType, string> = {
  single: '单选题',
  multiple: '多选题',
  judge: '判断题',
  essay: '主观题',
}

/** 图标：线性 15px，颜色跟随文字 */
const ICON = {
  star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.7l2.55 5.2 5.7.82-4.13 4 .98 5.68L12 16.72l-5.1 2.68.98-5.68-4.13-4 5.7-.82z"/></svg>',
  starOn: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3.7l2.55 5.2 5.7.82-4.13 4 .98 5.68L12 16.72l-5.1 2.68.98-5.68-4.13-4 5.7-.82z"/></svg>',
  copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2.2"/><path d="M15 5.5A1.5 1.5 0 0 0 13.5 4H6.2A2.2 2.2 0 0 0 4 6.2v7.3A1.5 1.5 0 0 0 5.5 15"/></svg>',
  help: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.3"/><path d="M9.7 9.5a2.35 2.35 0 1 1 3.3 2.15c-.72.35-1.1.82-1.1 1.6v.2"/><circle cx="12" cy="16.5" r="0.85" fill="currentColor" stroke="none"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10"/></svg>',
  chevron: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9.5l6 6 6-6"/></svg>',
}

/** 全部按纯文本渲染，避免题干中的 <、& 等字符破坏页面结构 */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** DOM id 只允许安全字符，避免 data 里的特殊字符破坏属性 */
function domId(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, '-')
}

function readHashId(): string | null {
  const hash = window.location.hash
  if (!hash.startsWith(HASH_PREFIX)) return null
  const id = decodeURIComponent(hash.slice(HASH_PREFIX.length))
  return getPaper(id) ? id : null
}

/* ---------- 收藏（localStorage） ---------- */

function loadFavorites(): Set<string> {
  try {
    const raw = window.localStorage.getItem(FAV_KEY)
    if (!raw) return new Set()
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return new Set()
    return new Set(parsed.filter((item): item is string => typeof item === 'string'))
  } catch {
    return new Set()
  }
}

function saveFavorites(set: Set<string>): void {
  try {
    window.localStorage.setItem(FAV_KEY, JSON.stringify([...set]))
  } catch {
    // 隐私模式下写入失败时静默降级，不影响浏览
  }
}

let favorites = loadFavorites()

function loadNavOpen(): boolean {
  try {
    const raw = window.localStorage.getItem(NAV_KEY)
    if (raw === '1') return true
    if (raw === '0') return false
  } catch {
    // 忽略无法读取的情况，走默认值
  }
  return window.innerWidth > 920
}

function saveNavOpen(open: boolean): void {
  try {
    window.localStorage.setItem(NAV_KEY, open ? '1' : '0')
  } catch {
    // 隐私模式写入失败时忽略
  }
}

let navOpen = loadNavOpen()

function favKey(paperId: string, questionId: string): string {
  return `${paperId}:${questionId}`
}

/* ---------- 小提示 ---------- */

function toast(message: string): void {
  const node = document.createElement('div')
  node.className = 'toast'
  node.textContent = message
  document.body.append(node)
  window.requestAnimationFrame(() => node.classList.add('is-show'))
  window.setTimeout(() => {
    node.classList.remove('is-show')
    window.setTimeout(() => node.remove(), 220)
  }, 1500)
}

/* ---------- 渲染片段 ---------- */

/* ---------- 渲染：解析（文字 / 行内公式 / 块级插图，按原顺序） ---------- */

function renderAnalysisBlocks(blocks: AnalysisBlock[]): string {
  const parts: string[] = []
  let flow: string[] = []
  // 行内公式和文字属于同一段，攒到一段里一起输出；块级插图则单独成图
  const flush = (): void => {
    if (flow.length === 0) return
    parts.push(`<p class="answer__analysis">${flow.join('')}</p>`)
    flow = []
  }
  for (const block of blocks) {
    if ('text' in block) {
      if (block.text) flow.push(escapeHtml(block.text).replace(/\n/g, '<br>'))
    } else if (block.inline) {
      flow.push(
        `<img class="answer__formula" src="${BASE}${escapeHtml(block.image)}" alt="公式" loading="lazy">`,
      )
    } else {
      flush()
      parts.push(
        `<img class="answer__fig" src="${BASE}${escapeHtml(block.image)}" alt="解析配图" loading="lazy">`,
      )
    }
  }
  flush()
  return parts.join('')
}

/** 每题 / 每小问一个箭头按钮：点一下在题目下方展开答案与解析，再点收起 */
function renderAnswerToggle(hintId: string): string {
  return `
      <button
        type="button"
        class="icon-btn icon-btn--answer"
        data-answer
        aria-label="展开答案与解析"
        aria-expanded="false"
        aria-controls="${hintId}"
        title="展开答案与解析"
      >${ICON.chevron}</button>`
}

/** 答案与解析的内联块，默认隐藏，由上方箭头按钮控制 */
const ANALYSIS_HEAD = /^(参考答案(?:[一二三四五六七八九十]+|说明)|范文[一二三四五六七八九十]+(?:（[^）]{1,16}）)?)\s*[：:]?$/

/** 把「参考答案一： / 参考答案二： / 范文三（杨天明）：」这类小标题拆成独立小节，长解析更好定位 */
function renderAnalysisSections(analysis: string): string {
  const lines = analysis.split('\n')
  const sections: { head: string; body: string[] }[] = []
  for (const line of lines) {
    const trimmed = line.trim()
    if (ANALYSIS_HEAD.test(trimmed)) {
      sections.push({ head: trimmed.replace(/[：:]$/, ''), body: [] })
      continue
    }
    if (sections.length === 0) sections.push({ head: '', body: [] })
    sections[sections.length - 1].body.push(line)
  }

  const filled = sections.filter((section) => section.head || section.body.join('').trim())
  const hasHead = filled.some((section) => section.head)
  if (!hasHead) {
    return `<p class="answer__analysis">${escapeHtml(analysis)}</p>`
  }

  return filled
    .map((section) => {
      const head = section.head ? `<h4 class="answer__sub">${escapeHtml(section.head)}</h4>` : ''
      const body = section.body.join('\n').replace(/^\s*\n+/, '').trimEnd()
      const text = body.trim() ? `<p class="answer__analysis">${escapeHtml(body)}</p>` : ''
      return `<section class="answer__section">${head}${text}</section>`
    })
    .join('')
}

function renderAnswerBlock(
  hintId: string,
  answer: string[],
  analysis?: string,
  blocks?: AnalysisBlock[],
  figures?: string[],
): string {
  // 申论等主观题没有选项答案，只有参考答案正文，这时不显示「暂无」
  const answerText = answer.length > 0 ? answer.join('、') : ''
  const figuresHtml = figures && figures.length > 0 ? renderFigure(figures, 'q__figs--answer') : ''
  // 有了图文片段就按原顺序排（公式 / 示意图插在原位），否则退回整段纯文本
  const analysisHtml = blocks && blocks.length > 0
    ? renderAnalysisBlocks(blocks)
    : (analysis ? renderAnalysisSections(analysis) : '')
  return `
      <div class="answer-block" id="${hintId}" hidden>
        <div class="answer-block__head">
          <span class="answer-block__label">参考答案</span>
          ${answerText ? `<span class="answer-block__value">${escapeHtml(answerText)}</span>` : ''}
        </div>
        <div class="answer-block__body">${analysisHtml}${figuresHtml}</div>
      </div>`
}

function renderOptions(
  options: QuestionOption[],
  answer: string[] = [],
  multi = false,
): string {
  if (options.length === 0) return ''
  const hasFigure = options.some((option) => !!option.image)
  const items = options
    .map((option) => {
      const body = option.image
        ? `<span class="option__fig"><img src="${BASE}${escapeHtml(option.image)}" alt="选项 ${escapeHtml(option.key)}" loading="lazy"></span>`
        : `<span class="option__text">${escapeHtml(option.text)}</span>`
      return `
        <li class="option" data-option="${escapeHtml(option.key)}" role="button" tabindex="0">
          <span class="option__key">${escapeHtml(option.key)}</span>
          ${body}
        </li>`
    })
    .join('')
  // data-answers 存正确答案，选项点选后用它做对错比对；data-multi 决定单选还是多选
  const answers = escapeHtml(answer.join('|'))
  return `<ul class="q__options${hasFigure ? ' q__options--fig' : ''}" data-answers="${answers}"${
    multi ? ' data-multi="1"' : ''
  }>${items}</ul>`
}

/** 题目 / 材料配图：路径相对 public，拼上 vite base 才能在子路径下正常加载 */
function renderFigure(images: string[] | undefined, variant = ''): string {
  if (!images || images.length === 0) return ''
  // 每张图单独包一层，宽表/宽图超出容器时可以左右拖动看全（见 armFigureScroll）
  const list = images
    .map(
      (src) =>
        `<div class="fig-block"><div class="fig-scroll"><img src="${BASE}${escapeHtml(src)}" alt="题目配图" loading="lazy"></div><span class="fig-hint">图表较宽，可左右拖动查看</span></div>`,
    )
    .join('')
  return `<div class="q__figs${variant ? ' ' + variant : ''}">${list}</div>`
}

/* ---------- 渲染：独立题 ---------- */

function renderQuestion(question: Question, no: number, paperId: string): string {
  const isFav = favorites.has(favKey(paperId, question.id))
  const hintId = `answer-${domId(question.id)}`

  const material = question.material
    ? `<div class="q__material">${escapeHtml(question.material)}</div>`
    : ''

  return `
    <article class="q" id="${domId(question.id)}">
      <div class="q__head">
        <span class="q__no">${no}.</span>
        <span class="q__pill">${TYPE_LABEL[question.type]}</span>
        <div class="q__actions">
          <button
            type="button"
            class="icon-btn${isFav ? ' is-on' : ''}"
            data-fav="${escapeHtml(paperId)}|${escapeHtml(question.id)}"
            aria-pressed="${isFav}"
            title="${isFav ? '取消收藏' : '收藏此题'}"
            aria-label="${isFav ? '取消收藏' : '收藏此题'}"
          >${isFav ? ICON.starOn : ICON.star}</button>
          <button
            type="button"
            class="icon-btn"
            data-copy="${escapeHtml(paperId)}|${escapeHtml(question.id)}"
            title="复制题干"
            aria-label="复制题干"
          >${ICON.copy}</button>
          ${renderAnswerToggle(hintId)}
        </div>
      </div>
      ${material}
      ${renderFigure(question.materialImages, 'q__figs--material')}
      <p class="q__stem">${escapeHtml(question.stem ?? '')}</p>
      ${renderFigure(question.stemImages)}
      ${renderOptions(question.options ?? [], question.answer ?? [], question.type === 'multiple')}
      ${renderAnswerBlock(hintId, question.answer ?? [], question.analysis, question.analysisBlocks, question.answerFigures)}
    </article>`
}

/* ---------- 渲染：材料题（左材料 + 右侧小问标签页） ---------- */

function renderTable(table: DataTable): string {
  const head = table.headers
    .map((cell) => `<th scope="col">${escapeHtml(cell)}</th>`)
    .join('')
  const rows = table.rows
    .map(
      (row) =>
        `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`,
    )
    .join('')
  const caption = table.title ? `<caption>${escapeHtml(table.title)}</caption>` : ''

  return `
    <div class="table-wrap">
      <table class="data-table">
        ${caption}
        <thead><tr>${head}</tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`
}

function renderSub(
  sub: SubQuestion,
  no: number,
  type: QuestionType,
  paperId: string,
  active: boolean,
): string {
  const hintId = `answer-${domId(sub.id)}`
  const key = favKey(paperId, sub.id)
  const isFav = favorites.has(key)

  return `
    <div class="sub${active ? ' is-active' : ''}" id="${domId(sub.id)}" aria-hidden="${!active}">
      <div class="sub__head">
        <span class="q__no">${no}.</span>
        <span class="q__pill">${TYPE_LABEL[type]}</span>
        <div class="q__actions">
          <button
            type="button"
            class="icon-btn${isFav ? ' is-on' : ''}"
            data-fav="${escapeHtml(paperId)}|${escapeHtml(sub.id)}"
            aria-pressed="${isFav}"
            title="${isFav ? '取消收藏' : '收藏本问'}"
            aria-label="${isFav ? '取消收藏' : '收藏本问'}"
          >${isFav ? ICON.starOn : ICON.star}</button>
          ${renderAnswerToggle(hintId)}
        </div>
      </div>
      <p class="q__stem">${escapeHtml(sub.stem)}</p>
      ${renderFigure(sub.stemImages)}
      ${renderOptions(sub.options, sub.answer, type === 'multiple')}
      ${renderAnswerBlock(hintId, sub.answer, sub.analysis, sub.analysisBlocks)}
    </div>`
}

function renderGroup(question: Question, startNo: number, paperId: string): string {
  const subs = question.subs ?? []

  // 小问标签：126题 / 127题 ……
  const tabs = subs
    .map(
      (_sub, offset) => `
        <button
          type="button"
          class="sub-tab${offset === 0 ? ' is-active' : ''}"
          data-sub-tab="${offset}"
          role="tab"
          aria-selected="${offset === 0}"
        >${startNo + offset}题</button>`,
    )
    .join('')

  const body = subs
    .map((sub, offset) => renderSub(sub, startNo + offset, question.type, paperId, offset === 0))
    .join('')

  const materialHtml = question.material
    ? `<div class="q__material">${escapeHtml(question.material)}</div>`
    : ''
  const tableHtml = question.table ? renderTable(question.table) : ''

  return `
    <article class="q q--group" id="${domId(question.id)}">
      <div class="group-layout">
        <div class="group-material">
          <span class="q__pill q__pill--material">材料</span>
          ${materialHtml}
          ${renderFigure(question.materialImages, 'q__figs--material')}
          ${tableHtml}
        </div>
        <div class="group-questions">
          <div class="sub-tabs" role="tablist" aria-label="小问切换">${tabs}</div>
          <div class="sub-body">${body}</div>
        </div>
      </div>
    </article>`
}

/* ---------- 渲染：侧栏 ---------- */

function renderSidebar(activeId: string): string {
  const groups = subjects
    .map((subject) => {
      const kindGroups = kinds
        .map((kind) => {
          const list = papers.filter(
            (paper) => paper.subject === subject.id && paper.kind === kind.id,
          )
          if (list.length === 0) return ''

          const items = list
            .map(
              (paper) => `
                <li>
                  <button
                    type="button"
                    class="nav__item${paper.id === activeId ? ' is-active' : ''}"
                    data-paper-id="${escapeHtml(paper.id)}"
                    aria-current="${paper.id === activeId ? 'page' : 'false'}"
                    title="${escapeHtml(paper.title)}"
                  >
                    <span class="nav__name">${escapeHtml(paper.title)}</span>
                    <span class="nav__count">${questionCountOf(paper)} 题</span>
                  </button>
                </li>`,
            )
            .join('')

          return `
            <p class="nav__kind">${escapeHtml(kind.label)}</p>
            <ul class="nav__list">${items}</ul>`
        })
        .join('')

      // 该科目下没有任何试卷时不显示空分组
      if (!kindGroups) return ''

      return `
        <section class="nav__group">
          <p class="nav__title">${escapeHtml(subject.short)}${
            subject.label && subject.label !== subject.short
              ? `<span>${escapeHtml(subject.label)}</span>`
              : ''
          }</p>
          ${kindGroups}
        </section>`
    })
    .join('')

  return `
    <aside class="sidebar" id="paper-nav">
      <p class="sidebar__label">题库目录</p>
      <nav class="nav" aria-label="试卷分类">${groups}</nav>
      <button class="nav-resizer" type="button" data-nav-resizer aria-label="拖动调整目录宽度" title="拖动调整目录宽度"></button>
    </aside>`
}

/* ---------- 渲染：试卷 ---------- */

/** 申论：左栏给定资料（材料1 / 材料2……），右栏题目（1题 / 2题……），像纸质卷一样左右对读 */
function renderShenlunBody(paper: Paper): string {
  const mats = paper.materials ?? []
  const questions = paper.questions

  const matTabs = mats
    .map(
      (mat, i) =>
        `<button type="button" class="sl-tab${i === 0 ? ' is-active' : ''}" data-sl-mat="${i}">${escapeHtml(mat.title)}</button>`,
    )
    .join('')
  const matPanes = mats
    .map(
      (mat, i) => `
      <section class="sl-matpane" data-sl-matpane="${i}"${i === 0 ? '' : ' hidden'}>
        <div class="q__material">${escapeHtml(mat.text)}</div>
        ${renderFigure(mat.images)}
      </section>`,
    )
    .join('')

  const qTabs = questions
    .map(
      (_q, i) =>
        `<button type="button" class="sl-tab${i === 0 ? ' is-active' : ''}" data-sl-q="${i}">${i + 1}题</button>`,
    )
    .join('')
  const qPanes = questions
    .map(
      (question, i) => `
      <section class="sl-qpane" data-sl-qpane="${i}" data-matrefs="${(question.materialRefs ?? [])
        .map((ref) => ref - 1)
        .join(',')}"${i === 0 ? '' : ' hidden'}>
        ${renderQuestion(question, i + 1, paper.id)}
      </section>`,
    )
    .join('')

  return `
    <div class="sl-layout">
      <div class="sl-panel sl-panel--material">
        <nav class="sl-tabs" aria-label="给定资料">${matTabs}</nav>
        <div class="sl-body">${matPanes}</div>
      </div>
      <div class="sl-panel sl-panel--question">
        <nav class="sl-tabs" aria-label="题目">${qTabs}</nav>
        <div class="sl-body">${qPanes}</div>
      </div>
    </div>`
}

function activateShenlunMaterial(rawIndex: string | undefined): void {
  if (!rawIndex) return
  app.querySelectorAll<HTMLElement>('[data-sl-mat]').forEach((tab) => {
    tab.classList.toggle('is-active', tab.dataset.slMat === rawIndex)
  })
  app.querySelectorAll<HTMLElement>('[data-sl-matpane]').forEach((pane) => {
    pane.hidden = pane.dataset.slMatpane !== rawIndex
  })
  armFigureScroll()
}

function renderPaper(paper: Paper): string {
  const kindLabel = paper.kind === 'real' ? '真题' : '模考题'
  const total = questionCountOf(paper)

  const metaBits = [
    `<span class="paper__kind">${kindLabel}</span>`,
    paper.year ? `<span>${paper.year}</span>` : '',
    paper.region ? `<span>${escapeHtml(paper.region)}</span>` : '',
    `<span>共 ${total} 题</span>`,
  ]
    .filter(Boolean)
    .join('')

  const description = paper.description
    ? `<p class="paper__desc">${escapeHtml(paper.description)}</p>`
    : ''

  const hasMaterials = (paper.materials?.length ?? 0) > 0

  // 题号按「小问也算一题」连续编号，和真实试卷一致
  let no = 0
  const blocks = paper.questions
    .map((question) => {
      if (question.subs && question.subs.length > 0) {
        const startNo = no + 1
        no += question.subs.length
        return renderGroup(question, startNo, paper.id)
      }
      no += 1
      return renderQuestion(question, no, paper.id)
    })
    .join('')

  return `
    <section class="paper">
      <header class="paper__head">
        <div class="paper__meta">${metaBits}</div>
        <h1 class="paper__title">${escapeHtml(paper.title)}</h1>
        ${description}
      </header>
      ${hasMaterials ? renderShenlunBody(paper) : `<div class="q-list">${blocks}</div>`}
      ${hasMaterials ? '' : '<footer class="paper__foot">— 本卷结束 —</footer>'}
    </section>`
}

function renderShell(activePaper: Paper): string {
  // 顶栏居中显示当前套题名，侧栏收起也知道在看哪一套
  const kindLabel = activePaper.kind === 'real' ? '真题' : '模考题'
  return `
    <div class="shell${navOpen ? ' nav-open' : ''}">
    <header class="topbar">
      <div class="topbar__inner">
        <div class="topbar__left">
        <button
          type="button"
          class="nav-toggle"
          data-nav-toggle
          aria-expanded="${navOpen}"
          aria-controls="paper-nav"
          title="${navOpen ? '收起题库目录' : '展开题库目录'}"
          aria-label="${navOpen ? '收起题库目录' : '展开题库目录'}"
        >${ICON.menu}</button>
        <a class="brand" href="#/" data-home title="题库 · ${escapeHtml(kindLabel)}">
          <span class="brand__logo" aria-hidden="true">题</span>
          <span class="brand__text">
            <strong>题库</strong>
            <small>${escapeHtml(kindLabel)}</small>
          </span>
        </a>
        </div>
        <h2 class="topbar__title" title="${escapeHtml(activePaper.title)}">${escapeHtml(activePaper.title)}</h2>
        <div class="topbar__right">
          <span class="stat">${papers.length} 套试卷 · ${totalQuestionCount} 道题</span>
          <a class="github-link" href="${GITHUB_URL}" target="_blank" rel="noopener noreferrer">GitHub</a>
          <button
            type="button"
            class="topbar__fold"
            data-topbar-fold
            title="收起顶栏"
            aria-label="收起顶栏"
          >${ICON.chevron}</button>
        </div>
      </div>
    </header>
    <button
      type="button"
      class="topbar-peek"
      data-topbar-peek
      title="展开顶栏"
      aria-label="展开顶栏"
    >${ICON.chevron}</button>
    <div class="layout">
      ${renderSidebar(activePaper.id)}
      <main class="content">
        ${renderPaper(activePaper)}
      </main>
    </div>
    </div>`
}

/* ---------- 顶栏：只按右上角箭头手动收起，点顶部把手展开 ---------- */

let topbarHidden = false

function syncTopbar(): void {
  document.querySelector('.shell')?.classList.toggle('topbar-collapsed', topbarHidden)
}

function setTopbarHidden(next: boolean): void {
  if (topbarHidden === next) return
  topbarHidden = next
  syncTopbar()
}


/* ---------- 启动 ---------- */

const root = document.querySelector<HTMLDivElement>('#app')
if (!root) {
  throw new Error('index.html 中缺少 #app 挂载节点')
}
const app: HTMLDivElement = root

let activeId: string = readHashId() ?? papers[0]?.id ?? ''

/**
 * 宽图（资料分析统计表等）按原始像素摆放，容器可左右拖动；
 * 比容器窄的图照旧等比缩放，不会平白出现滚动条。
 */
function armFigureScroll(): void {
  app.querySelectorAll<HTMLElement>('.fig-block').forEach((block) => {
    const box = block.querySelector<HTMLElement>('.fig-scroll')
    const img = box?.querySelector<HTMLImageElement>('img')
    if (!box || !img) return
    const apply = (): void => {
      if (!img.naturalWidth || !box.clientWidth) return
      const wide = img.naturalWidth > box.clientWidth * 1.12
      box.classList.toggle('is-wide', wide)
      block.classList.toggle('is-scrollable', wide)
      img.style.width = wide ? `${img.naturalWidth}px` : ''
    }
    if (img.complete) apply()
    else img.addEventListener('load', apply, { once: true })
  })
}

// 鼠标按住拖动横向滚动，触摸屏本身就是原生滑动
let dragBox: HTMLElement | null = null
let dragStartX = 0
let dragStartLeft = 0
app.addEventListener('pointerdown', (event) => {
  const target = event.target as HTMLElement | null
  const box = target?.closest<HTMLElement>('.fig-scroll.is-wide')
  if (!box || event.button !== 0) return
  dragBox = box
  dragStartX = event.clientX
  dragStartLeft = box.scrollLeft
  box.classList.add('is-dragging')
  try {
    box.setPointerCapture(event.pointerId)
  } catch {
    /* 合成事件或已释放的 pointerId 会报错，拖拽本身不依赖它 */
  }
})

/* ---------- 左侧目录宽度可拖拽（记住宽度） ---------- */

const NAV_W_KEY = 'qb:nav-w'
const NAV_W_MIN = 200
const NAV_W_MAX = 480
const NAV_W_DEFAULT = 232

function savedNavWidth(): number {
  const raw = Number(localStorage.getItem(NAV_W_KEY))
  return Number.isFinite(raw) && raw >= NAV_W_MIN ? Math.min(raw, NAV_W_MAX) : 0
}

function applyNavWidth(width: number): void {
  if (width > 0) document.documentElement.style.setProperty('--nav-w', `${width}px`)
  else document.documentElement.style.removeProperty('--nav-w')
}

applyNavWidth(savedNavWidth())

let navDragging: HTMLElement | null = null
app.addEventListener('pointerdown', (event) => {
  const handle = (event.target as HTMLElement | null)?.closest<HTMLElement>('[data-nav-resizer]')
  if (!handle || event.button !== 0) return
  const sidebar = handle.closest<HTMLElement>('.sidebar')
  if (!sidebar) return
  event.preventDefault()
  navDragging = handle
  handle.classList.add('is-dragging')
  try {
    handle.setPointerCapture(event.pointerId)
  } catch {
    /* 合成事件或已释放的 pointerId 会报错，拖拽本身不依赖它 */
  }
  document.body.classList.add('is-narrow-dragging')
})

app.addEventListener('pointermove', (event) => {
  if (!navDragging) return
  const sidebar = navDragging.closest<HTMLElement>('.sidebar')
  if (!sidebar) return
  const width = Math.min(NAV_W_MAX, Math.max(NAV_W_MIN, event.clientX - sidebar.getBoundingClientRect().left))
  applyNavWidth(width)
})
const endNavDrag = (): void => {
  if (!navDragging) return
  navDragging.classList.remove('is-dragging')
  navDragging = null
  document.body.classList.remove('is-narrow-dragging')
  const width = Math.round(document.querySelector<HTMLElement>('.sidebar')?.getBoundingClientRect().width ?? 0)
  if (width >= NAV_W_MIN) localStorage.setItem(NAV_W_KEY, String(width))
}
app.addEventListener('pointerup', endNavDrag)
app.addEventListener('pointercancel', endNavDrag)
// 双击把目录宽度恢复默认
app.addEventListener('dblclick', (event) => {
  const handle = (event.target as HTMLElement | null)?.closest<HTMLElement>('[data-nav-resizer]')
  if (!handle) return
  localStorage.setItem(NAV_W_KEY, String(NAV_W_DEFAULT))
  applyNavWidth(NAV_W_DEFAULT)
})
app.addEventListener('pointermove', (event) => {
  if (!dragBox) return
  dragBox.scrollLeft = dragStartLeft - (event.clientX - dragStartX)
})
const endFigureDrag = (): void => {
  dragBox?.classList.remove('is-dragging')
  dragBox = null
}
app.addEventListener('pointerup', endFigureDrag)
app.addEventListener('pointercancel', endFigureDrag)
window.addEventListener('resize', () => armFigureScroll())


function render(): void {
  const paper = getPaper(activeId) ?? papers[0]
  if (!paper) {
    app.innerHTML =
      '<p class="empty">题库为空：请在 web/src/data/papers/ 下新建试卷 JSON 后刷新页面。</p>'
    return
  }
  activeId = paper.id
  app.innerHTML = renderShell(paper)
  syncTopbar()
  armFigureScroll()
}

function selectPaper(id: string): void {
  if (!getPaper(id)) return
  activeId = id
  const target = `${HASH_PREFIX}${encodeURIComponent(id)}`
  if (window.location.hash !== target) {
    window.history.replaceState(null, '', target)
  }
  render()
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

render()

// 首次进入且地址没有试卷 hash 时，把当前试卷写进地址，便于刷新与分享
if (!readHashId() && activeId) {
  window.history.replaceState(null, '', `${HASH_PREFIX}${encodeURIComponent(activeId)}`)
}

window.addEventListener('hashchange', () => {
  const id = readHashId()
  if (id && id !== activeId) {
    activeId = id
    render()
    window.scrollTo({ top: 0 })
  }
})

/** 从试卷里找出某道题（独立题或小问），用于复制题干 */
function findQuestion(paperId: string, questionId: string): Question | SubQuestion | undefined {
  const paper = getPaper(paperId)
  if (!paper) return undefined
  for (const question of paper.questions) {
    if (question.id === questionId) return question
    const sub = question.subs?.find((item) => item.id === questionId)
    if (sub) return sub
  }
  return undefined
}

/* ---------- 交互（事件委托） ---------- */

/** 键盘也能答题：选项聚焦后回车 / 空格等同于点击 */
document.addEventListener('keydown', (event: KeyboardEvent) => {
  if (event.key !== 'Enter' && event.key !== ' ') return
  const target = event.target
  if (!(target instanceof Element)) return
  const option = target.closest<HTMLElement>('.option')
  if (!option) return
  event.preventDefault()
  option.click()
})

document.addEventListener('click', (event: MouseEvent) => {
  const target = event.target
  // 图标按钮里是 <svg>，点击落点可能是 SVG 元素，必须按 Element 判断而不是 HTMLElement
  if (!(target instanceof Element)) return

  const foldBar = target.closest<HTMLElement>('[data-topbar-fold]')
  if (foldBar) {
    setTopbarHidden(true)
    return
  }

  const peek = target.closest<HTMLElement>('[data-topbar-peek]')
  if (peek) {
    setTopbarHidden(false)
    return
  }

  const navToggle = target.closest<HTMLElement>('[data-nav-toggle]')
  if (navToggle) {
    navOpen = !navOpen
    saveNavOpen(navOpen)
    const shell = document.querySelector('.shell')
    if (shell) shell.classList.toggle('nav-open', navOpen)
    navToggle.setAttribute('aria-expanded', String(navOpen))
    const label = navOpen ? '收起题库目录' : '展开题库目录'
    navToggle.setAttribute('title', label)
    navToggle.setAttribute('aria-label', label)
    return
  }

  const paperButton = target.closest<HTMLElement>('[data-paper-id]')
  if (paperButton) {
    const id = paperButton.dataset.paperId
    if (id) {
      selectPaper(id)
      // 手机上是抽屉式目录，选完自动收起
      if (window.innerWidth <= 920 && navOpen) {
        navOpen = false
        saveNavOpen(navOpen)
        render()
      }
    }
    return
  }

  const homeLink = target.closest<HTMLElement>('[data-home]')
  if (homeLink) {
    event.preventDefault()
    if (papers[0]) selectPaper(papers[0].id)
    return
  }

  // 申论：左栏材料 / 右栏题目标签切换
  const slMat = target.closest<HTMLElement>('[data-sl-mat]')
  if (slMat) {
    activateShenlunMaterial(slMat.dataset.slMat)
    return
  }
  const slQ = target.closest<HTMLElement>('[data-sl-q]')
  if (slQ) {
    const index = slQ.dataset.slQ
    app.querySelectorAll<HTMLElement>('[data-sl-q]').forEach((tab) => {
      tab.classList.toggle('is-active', tab === slQ)
    })
    app.querySelectorAll<HTMLElement>('[data-sl-qpane]').forEach((pane) => {
      pane.hidden = pane.dataset.slQpane !== index
    })
    // 切题目时自动跳到它引用的第一篇材料，和粉笔一致
    const pane = index === undefined ? null : app.querySelector<HTMLElement>(`[data-sl-qpane="${index}"]`)
    const firstRef = (pane?.dataset.matrefs ?? '').split(',')[0]
    if (firstRef) activateShenlunMaterial(firstRef)
    armFigureScroll()
    return
  }

  // 小问标签切换（材料题：126题 / 127题 ……）
  const subTab = target.closest<HTMLElement>('[data-sub-tab]')
  if (subTab) {
    const group = subTab.closest('.q--group')
    const index = subTab.dataset.subTab
    if (group && index !== undefined) {
      group.querySelectorAll<HTMLElement>('[data-sub-tab]').forEach((tab, i) => {
        const on = String(i) === index
        tab.classList.toggle('is-active', on)
        tab.setAttribute('aria-selected', String(on))
      })
      group.querySelectorAll<HTMLElement>('.sub').forEach((panel, i) => {
        const on = String(i) === index
        panel.classList.toggle('is-active', on)
        panel.setAttribute('aria-hidden', String(!on))
      })
    }
    return
  }

  // 答案：点箭头在题目下方展开 / 收起
  const answerBtn = target.closest<HTMLElement>('[data-answer]')
  if (answerBtn) {
    const blockId = answerBtn.getAttribute('aria-controls')
    const block = blockId ? document.getElementById(blockId) : null
    if (block) {
      const wasHidden = block.hasAttribute('hidden')
      if (wasHidden) block.removeAttribute('hidden')
      else block.setAttribute('hidden', '')
      const next = wasHidden
      block.classList.toggle('is-open', next)
      answerBtn.classList.toggle('is-active', next)
      answerBtn.setAttribute('aria-expanded', String(next))
      const label = next ? '收起答案与解析' : '展开答案与解析'
      answerBtn.setAttribute('title', label)
      answerBtn.setAttribute('aria-label', label)
    }
    return
  }

  // 选项：点选后与正确答案比对，正确变绿、错误变红，同时把正确项标绿
  const optionEl = target.closest<HTMLElement>('.option')
  if (optionEl) {
    const list = optionEl.closest<HTMLElement>('.q__options')
    const key = optionEl.dataset.option
    if (list && key) {
      const multi = list.dataset.multi === '1'
      const answers = (list.dataset.answers ?? '').split('|').filter(Boolean)
      if (!multi) {
        // 单选：再点已选的项则取消全部选择；否则只保留当前项
        const wasPicked = optionEl.classList.contains('is-picked')
        list.querySelectorAll<HTMLElement>('.option').forEach((item) => {
          item.classList.remove('is-picked', 'is-right', 'is-wrong')
          item.removeAttribute('aria-pressed')
        })
        if (!wasPicked) {
          optionEl.classList.add('is-picked')
          optionEl.setAttribute('aria-pressed', 'true')
        }
      } else {
        optionEl.classList.toggle('is-picked')
        optionEl.setAttribute('aria-pressed', String(optionEl.classList.contains('is-picked')))
      }

      // 重新比对：选中的项逐个判对错；选错时把正确项也标绿，方便对照
      const picked = [...list.querySelectorAll<HTMLElement>('.option.is-picked')]
      const missedRight = answers.length > 0 && picked.some((item) => !answers.includes(item.dataset.option ?? ''))
      list.querySelectorAll<HTMLElement>('.option').forEach((item) => {
        const itemKey = item.dataset.option ?? ''
        const isPicked = item.classList.contains('is-picked')
        item.classList.toggle('is-right', isPicked && answers.includes(itemKey))
        item.classList.toggle(
          'is-wrong',
          isPicked && answers.length > 0 && !answers.includes(itemKey),
        )
        if (missedRight && answers.includes(itemKey)) item.classList.add('is-right')
      })
    }
    return
  }

  // 收藏
  const favBtn = target.closest<HTMLElement>('[data-fav]')
  if (favBtn) {
    const [paperId, questionId] = (favBtn.dataset.fav ?? '').split('|')
    if (!paperId || !questionId) return
    const key = favKey(paperId, questionId)
    const had = favorites.has(key)
    if (had) {
      favorites.delete(key)
    } else {
      favorites.add(key)
    }
    saveFavorites(favorites)
    favBtn.classList.toggle('is-on', !had)
    favBtn.innerHTML = had ? ICON.star : ICON.starOn
    favBtn.setAttribute('aria-pressed', String(!had))
    favBtn.title = had ? '收藏此题' : '取消收藏'
    favBtn.setAttribute('aria-label', had ? '收藏此题' : '取消收藏')
    toast(had ? '已取消收藏' : '已收藏')
    return
  }

  // 复制题干
  const copyBtn = target.closest<HTMLElement>('[data-copy]')
  if (copyBtn) {
    const [paperId, questionId] = (copyBtn.dataset.copy ?? '').split('|')
    if (!paperId || !questionId) return
    const question = findQuestion(paperId, questionId)
    if (!question) return
    const text = [
      question.stem ?? '',
      ...(question.options ?? []).map((option) => `${option.key}. ${option.text}`),
    ].join('\n')
    navigator.clipboard
      .writeText(text)
      .then(() => toast('题干已复制'))
      .catch(() => toast('浏览器不允许自动复制，请手动选择'))
    return
  }
})
