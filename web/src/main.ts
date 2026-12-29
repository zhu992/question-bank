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

/** 每个小问 / 独立题各自的答案浮层：鼠标悬停、键盘聚焦、点击都能展开 */
/* ---------- 解析浮层的折叠状态（记住上次选择） ---------- */

const ANALYSIS_OPEN_KEY = 'qb:ana-open'

let analysisOpen: boolean = localStorage.getItem(ANALYSIS_OPEN_KEY) !== '0'

function setAnalysisOpen(pop: HTMLElement, next: boolean): void {
  analysisOpen = next
  localStorage.setItem(ANALYSIS_OPEN_KEY, next ? '1' : '0')
  pop.classList.toggle('is-collapsed', !next)
  const fold = pop.querySelector<HTMLElement>('[data-ana-toggle]')
  if (fold) {
    fold.setAttribute('aria-expanded', String(next))
    fold.setAttribute('title', next ? '收起解析' : '展开解析')
  }
}

/* ---------- 渲染：解析（文字 / 行内公式 / 块级插图，按原顺序） ---------- */

function renderAnalysisBlocks(blocks: AnalysisBlock[]): string {
  const parts: string[] = []
  let flow: string[] = []
  // 行内公式和文字属于同一段，攒到一段里一起输出；块级插图则单独成图
  const flush = (): void => {
    if (flow.length === 0) return
    parts.push(`<p class="answer-pop__analysis">${flow.join('')}</p>`)
    flow = []
  }
  for (const block of blocks) {
    if ('text' in block) {
      if (block.text) flow.push(escapeHtml(block.text).replace(/\n/g, '<br>'))
    } else if (block.inline) {
      flow.push(
        `<img class="answer-pop__formula" src="${BASE}${escapeHtml(block.image)}" alt="公式" loading="lazy">`,
      )
    } else {
      flush()
      parts.push(
        `<img class="answer-pop__fig" src="${BASE}${escapeHtml(block.image)}" alt="解析配图" loading="lazy">`,
      )
    }
  }
  flush()
  return parts.join('')
}

function renderAnswerHint(
  hintId: string,
  answer: string[],
  analysis?: string,
  blocks?: AnalysisBlock[],
): string {
  const answerText = answer.length > 0 ? answer.join('、') : '暂无'
  // 有了图文片段就按原顺序排（公式 / 示意图插在原位），否则退回整段纯文本
  const analysisHtml = blocks && blocks.length > 0
    ? renderAnalysisBlocks(blocks)
    : (analysis ? `<p class="answer-pop__analysis">${escapeHtml(analysis)}</p>` : '')
  return `
    <div class="answer-hint">
      <button
        type="button"
        class="icon-btn icon-btn--answer"
        data-answer
        aria-label="查看答案与解析"
        aria-expanded="false"
        aria-describedby="${hintId}"
        title="答案与解析"
      >${ICON.help}</button>
      <span role="tooltip" id="${hintId}" class="answer-pop${analysisOpen ? '' : ' is-collapsed'}">
        <span class="answer-pop__head">
          <span class="answer-pop__label">参考答案</span>
          <button
            type="button"
            class="answer-pop__fold"
            data-ana-toggle
            aria-expanded="${analysisOpen}"
            aria-controls="${hintId}-body"
            title="${analysisOpen ? '收起解析' : '展开解析'}"
          ><span>解析</span>${ICON.chevron}</button>
        </span>
        <span class="answer-pop__answer">${escapeHtml(answerText)}</span>
        <span class="answer-pop__body" id="${hintId}-body">${analysisHtml}</span>
      </span>
    </div>`
}

function renderOptions(options: QuestionOption[]): string {
  if (options.length === 0) return ''
  const hasFigure = options.some((option) => !!option.image)
  const items = options
    .map((option) => {
      const body = option.image
        ? `<span class="option__fig"><img src="${BASE}${escapeHtml(option.image)}" alt="选项 ${escapeHtml(option.key)}" loading="lazy"></span>`
        : `<span class="option__text">${escapeHtml(option.text)}</span>`
      return `
        <li class="option">
          <span class="option__key">${escapeHtml(option.key)}</span>
          ${body}
        </li>`
    })
    .join('')
  return `<ul class="q__options${hasFigure ? ' q__options--fig' : ''}">${items}</ul>`
}

/** 题目 / 材料配图：路径相对 public，拼上 vite base 才能在子路径下正常加载 */
function renderFigure(images: string[] | undefined, variant = ''): string {
  if (!images || images.length === 0) return ''
  const list = images
    .map((src) => `<img src="${BASE}${escapeHtml(src)}" alt="题目配图" loading="lazy">`)
    .join('')
  return `<div class="q__figs${variant ? ' ' + variant : ''}">${list}</div>`
}

/** 答案浮层默认向上弹；上方空间不足（题目贴屏幕顶部）时改向下弹，避免被顶栏/视口裁掉 */
function placeAnswerPop(hint: Element, attempt = 0): void {
  const pop = hint.querySelector<HTMLElement>('.answer-pop')
  if (!pop) return
  const rect = hint.getBoundingClientRect()
  const popHeight = pop.offsetHeight || 240
  const roomAbove = rect.top - 12
  const need = Math.min(popHeight, window.innerHeight * 0.6)
  hint.classList.toggle('is-flip', roomAbove < need)

  // 解析里的图片是懒加载的，图出来之后浮层才变高，需要再量一次
  if (attempt < 3) {
    pop.querySelectorAll('img').forEach((img) => {
      if (img.complete) return
      img.addEventListener('load', () => placeAnswerPop(hint, attempt + 1), { once: true })
    })
  }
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
          ${renderAnswerHint(hintId, question.answer ?? [], question.analysis, question.analysisBlocks)}
        </div>
      </div>
      ${material}
      ${renderFigure(question.materialImages, 'q__figs--material')}
      <p class="q__stem">${escapeHtml(question.stem ?? '')}</p>
      ${renderFigure(question.stemImages)}
      ${renderOptions(question.options ?? [])}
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
          ${renderAnswerHint(hintId, sub.answer, sub.analysis, sub.analysisBlocks)}
        </div>
      </div>
      <p class="q__stem">${escapeHtml(sub.stem)}</p>
      ${renderFigure(sub.stemImages)}
      ${renderOptions(sub.options)}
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
          <p class="nav__title">${escapeHtml(subject.short)}<span>${escapeHtml(subject.label)}</span></p>
          ${kindGroups}
        </section>`
    })
    .join('')

  return `
    <aside class="sidebar" id="paper-nav">
      <p class="sidebar__label">题库目录</p>
      <nav class="nav" aria-label="试卷分类">${groups}</nav>
    </aside>`
}

/* ---------- 渲染：试卷 ---------- */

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
      <div class="q-list">${blocks}</div>
      <footer class="paper__foot">— 本卷结束 —</footer>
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

/* ---------- 顶栏：向下滚动自动收起，向上滚动 / 碰顶部 / 点把手再展开 ---------- */

let topbarHidden = false

function syncTopbar(): void {
  document.querySelector('.shell')?.classList.toggle('topbar-collapsed', topbarHidden)
}

function setTopbarHidden(next: boolean): void {
  if (topbarHidden === next) return
  topbarHidden = next
  syncTopbar()
}

function attachTopbarAutohide(): void {
  let lastY = window.scrollY
  window.addEventListener(
    'scroll',
    () => {
      const y = window.scrollY
      const dy = y - lastY
      lastY = y
      if (y < 80) {
        setTopbarHidden(false)
      } else if (dy > 6 && y > 160) {
        setTopbarHidden(true)
      } else if (dy < -6) {
        setTopbarHidden(false)
      }
    },
    { passive: true },
  )
  // 鼠标顶到窗口最上沿就展开，不用去找那个把手
  document.addEventListener('pointermove', (event: PointerEvent) => {
    if (topbarHidden && event.clientY <= 10) setTopbarHidden(false)
  })
}

/* ---------- 启动 ---------- */

const root = document.querySelector<HTMLDivElement>('#app')
if (!root) {
  throw new Error('index.html 中缺少 #app 挂载节点')
}
const app: HTMLDivElement = root

let activeId: string = readHashId() ?? papers[0]?.id ?? ''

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

document.addEventListener('pointerover', (event: Event) => {
  const target = event.target as Element | null
  const hint = target?.closest?.('.answer-hint')
  if (hint) placeAnswerPop(hint)
})

document.addEventListener('focusin', (event: Event) => {
  const target = event.target as Element | null
  const hint = target?.closest?.('.answer-hint')
  if (hint) placeAnswerPop(hint)
})

attachTopbarAutohide()

document.addEventListener('click', (event: MouseEvent) => {
  const target = event.target
  // 图标按钮里是 <svg>，点击落点可能是 SVG 元素，必须按 Element 判断而不是 HTMLElement
  if (!(target instanceof Element)) return

  const anaToggle = target.closest<HTMLElement>('[data-ana-toggle]')
  if (anaToggle) {
    const pop = anaToggle.closest<HTMLElement>('.answer-pop')
    // 现在收起 → 展开；现在展开 → 收起
    if (pop) setAnalysisOpen(pop, pop.classList.contains('is-collapsed'))
    return
  }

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

  // 答案：点击切换展开（触屏也能用），移开鼠标或点空白处收起
  const answerBtn = target.closest<HTMLElement>('[data-answer]')
  if (answerBtn) {
    const hint = answerBtn.closest('.answer-hint')
    if (hint) {
      const open = hint.classList.toggle('is-open')
      if (open) placeAnswerPop(hint)
      answerBtn.setAttribute('aria-expanded', String(open))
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

  // 点空白处收起已展开的答案浮层
  document.querySelectorAll('.answer-hint.is-open').forEach((hint) => {
    if (!hint.contains(target)) {
      hint.classList.remove('is-open')
      hint.querySelector('[data-answer]')?.setAttribute('aria-expanded', 'false')
    }
  })
})
