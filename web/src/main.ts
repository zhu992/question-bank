import './style.css'
import type { Paper, Question, QuestionType } from './types'
import { getPaper, kinds, papers, subjects, totalQuestionCount } from './data/index'

const HASH_PREFIX = '#/paper/'
const GITHUB_URL = 'https://github.com/zhu992/question-bank'

const TYPE_LABEL: Record<QuestionType, string> = {
  single: '单选题',
  multiple: '多选题',
  judge: '判断题',
}

const DIFFICULTY_LABEL: Record<1 | 2 | 3, string> = {
  1: '简单',
  2: '中等',
  3: '较难',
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

function readHashId(): string | null {
  const hash = window.location.hash
  if (!hash.startsWith(HASH_PREFIX)) return null
  const id = decodeURIComponent(hash.slice(HASH_PREFIX.length))
  return getPaper(id) ? id : null
}

function renderQuestion(question: Question, index: number): string {
  const hintId = `answer-${question.id}`
  const answerText = question.answer.join('、')

  const knowledge = question.knowledgePoint
    ? `<span class="tag tag--kp">${escapeHtml(question.knowledgePoint)}</span>`
    : ''

  const difficulty = question.difficulty
    ? `<span class="tag tag--diff diff-${question.difficulty}">${DIFFICULTY_LABEL[question.difficulty]}</span>`
    : ''

  const material = question.material
    ? `<div class="q-material">
        <span class="q-material__tag">材料</span>
        <p>${escapeHtml(question.material)}</p>
      </div>`
    : ''

  const analysis = question.analysis
    ? `<span class="answer-pop__divider" aria-hidden="true"></span>
       <span class="answer-pop__analysis">${escapeHtml(question.analysis)}</span>`
    : ''

  const options = question.options
    .map(
      (option) => `
        <li class="q-option">
          <span class="q-option__key">${escapeHtml(option.key)}</span>
          <span class="q-option__text">${escapeHtml(option.text)}</span>
        </li>`,
    )
    .join('')

  return `
    <article class="q-card" id="${escapeHtml(question.id)}">
      <header class="q-card__head">
        <div class="q-card__tags">
          <span class="q-no">${index + 1}</span>
          <span class="tag tag--type">${TYPE_LABEL[question.type]}</span>
          ${knowledge}
          ${difficulty}
        </div>
        <div class="answer-hint">
          <span class="answer-hint__label">悬停看答案</span>
          <button
            type="button"
            class="answer-hint__btn"
            aria-label="查看答案与解析"
            aria-describedby="${hintId}"
          >?</button>
          <span role="tooltip" id="${hintId}" class="answer-pop">
            <span class="answer-pop__label">参考答案</span>
            <span class="answer-pop__answer">${escapeHtml(answerText)}</span>
            ${analysis}
          </span>
        </div>
      </header>
      ${material}
      <p class="q-stem">${escapeHtml(question.stem)}</p>
      <ul class="q-options">${options}</ul>
    </article>`
}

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
                    <span class="nav__item-title">${escapeHtml(paper.title)}</span>
                    <span class="nav__item-count">${paper.questions.length} 题</span>
                  </button>
                </li>`,
            )
            .join('')

          return `
            <div class="nav__kind">
              <p class="nav__kind-label">${escapeHtml(kind.label)}</p>
              <ul class="nav__list">${items}</ul>
            </div>`
        })
        .join('')

      // 该科目下没有任何试卷时不显示空分组
      if (!kindGroups) return ''

      return `
        <section class="nav__subject">
          <h2 class="nav__subject-title">
            <span class="nav__subject-short">${escapeHtml(subject.short)}</span>
            <span class="nav__subject-full">${escapeHtml(subject.label)}</span>
          </h2>
          ${kindGroups}
        </section>`
    })
    .join('')

  return `
    <aside class="sidebar">
      <div class="sidebar__card">
        <p class="sidebar__title">题库目录</p>
        <nav class="nav" aria-label="试卷分类">${groups}</nav>
      </div>
    </aside>`
}

function renderPaper(paper: Paper): string {
  const kindLabel = paper.kind === 'real' ? '真题' : '模考题'
  const year = paper.year ? `<span class="chip">${paper.year}</span>` : ''
  const region = paper.region ? `<span class="chip">${escapeHtml(paper.region)}</span>` : ''
  const description = paper.description
    ? `<p class="paper__desc">${escapeHtml(paper.description)}</p>`
    : ''
  const questions = paper.questions
    .map((question, index) => renderQuestion(question, index))
    .join('')

  return `
    <section class="paper">
      <header class="paper__head">
        <div class="paper__chips">
          <span class="chip chip--kind">${kindLabel}</span>
          ${year}
          ${region}
          <span class="chip chip--count">共 ${paper.questions.length} 题</span>
        </div>
        <h1 class="paper__title">${escapeHtml(paper.title)}</h1>
        ${description}
      </header>
      <div class="q-list">${questions}</div>
      <footer class="paper__foot">
        — 本卷结束 · 鼠标移到题目右上角「?」可查看答案与解析 —
      </footer>
    </section>`
}

function renderShell(activePaper: Paper): string {
  return `
    <header class="topbar">
      <div class="topbar__inner">
        <a class="brand" href="#/" data-home>
          <span class="brand__logo" aria-hidden="true">题</span>
          <span class="brand__text">
            <strong>公考题库</strong>
            <small>Question Bank · 行测 / 真题 / 模考</small>
          </span>
        </a>
        <div class="topbar__right">
          <span class="stat-chip">${papers.length} 套试卷 · ${totalQuestionCount} 道题</span>
          <a class="github-link" href="${GITHUB_URL}" target="_blank" rel="noopener noreferrer">GitHub</a>
        </div>
      </div>
    </header>
    <div class="layout">
      ${renderSidebar(activePaper.id)}
      <main class="content">${renderPaper(activePaper)}</main>
    </div>`
}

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

// 事件委托：左侧选卷、点 Logo 回到第一套
document.addEventListener('click', (event: MouseEvent) => {
  if (!(event.target instanceof HTMLElement)) return

  const paperButton = event.target.closest<HTMLElement>('[data-paper-id]')
  if (paperButton) {
    const id = paperButton.dataset.paperId
    if (id) selectPaper(id)
    return
  }

  const homeLink = event.target.closest<HTMLElement>('[data-home]')
  if (homeLink) {
    event.preventDefault()
    if (papers[0]) selectPaper(papers[0].id)
  }
})
