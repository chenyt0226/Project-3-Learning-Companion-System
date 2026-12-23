/**
 * 原型验证页的交互入口：把 store 的积分/经验规则接到多边形形象与调试面板上。
 * 结构保持「一处状态 → 一次 syncUI」的简单循环，方便之后搬进伴学卡片/侧栏组件。
 */
import css from './style.css'
import { mountPolyAvatar, type Mood, type PolyAvatar, type ViewState } from './avatar'
import { ECONOMY, STAGES, stageOf, type Level } from './stages'
import { addPoints, ascend, createProgress, describeProgress, feed, jumpTo, reset, type Progress } from './store'

const style = document.createElement('style')
style.textContent = css
document.head.append(style)

const $ = <T extends HTMLElement>(id: string) => {
  const node = document.getElementById(id)
  if (!node) throw Error('Missing #' + id)
  return node as T
}

const host = $('stage')
const studio = $('studio')
const embed = $('embed')
const studioSlot = $('studio-slot')
const embedSlot = $('embed-slot')
const toastNode = $('toast')

const el = {
  level: $('stat-level'),
  sides: $('stat-sides'),
  name: $('stat-name'),
  note: $('stage-note'),
  tag: $('stage-tag'),
  points: $('stat-points'),
  xp: $('stat-xp'),
  need: $('stat-need'),
  bar: $('xp-bar'),
  hint: $('xp-hint'),
  feed: $<HTMLButtonElement>('feed'),
  study: $<HTMLButtonElement>('study'),
  ascend: $<HTMLButtonElement>('ascend'),
  reset: $<HTMLButtonElement>('reset'),
  plain: $<HTMLButtonElement>('plain'),
  states: $('states'),
  chain: $('chain'),
  modes: Array.from(document.querySelectorAll<HTMLButtonElement>('.modes button')),
  embedLevel: $('embed-level'),
  embedXp: $('embed-xp'),
  embedBar: $('embed-bar'),
  embedNote: $('embed-note'),
  embedPoints: $('embed-points'),
  embedFeed: $<HTMLButtonElement>('embed-feed'),
}

let progress: Progress = createProgress()
/** 用户手动选定的调试状态；null 表示跟随自然状态（投喂/升阶后回 idle）。 */
let manual: ViewState | null = null
let plain = false
let stateTimer: number | undefined
let toastTimer: number | undefined

const avatar: PolyAvatar = mountPolyAvatar(host, { level: progress.level, state: 'idle' })

function toast(message: string) {
  toastNode.textContent = message
  toastNode.classList.add('show')
  window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => toastNode.classList.remove('show'), 2400)
}

/** 一段时间后回到用户选定的状态（或 idle）。 */
function settleState(ms: number) {
  window.clearTimeout(stateTimer)
  stateTimer = window.setTimeout(() => avatar.setState(manual ?? 'idle', 'neutral'), ms)
}

function syncStateButtons() {
  const active = manual ?? 'idle'
  for (const button of el.states.querySelectorAll<HTMLButtonElement>('button')) {
    const on = button.dataset.state === active
    button.classList.toggle('on', on)
    button.setAttribute('aria-pressed', String(on))
  }
}

function syncUI() {
  const view = describeProgress(progress)
  const stage = view.stage
  document.documentElement.style.setProperty('--stage', stage.color)

  el.level.textContent = String(progress.level)
  el.sides.textContent = String(stage.sides)
  el.name.textContent = stage.name
  el.note.textContent = stage.tagline
  el.tag.textContent = 'Lv.' + progress.level + ' · ' + stage.sides + ' 边形'
  el.points.textContent = String(progress.points)
  el.xp.textContent = String(progress.xp)
  el.need.textContent = view.maxed ? '满级' : String(view.need)
  el.bar.style.width = (view.ratio * 100).toFixed(1) + '%'

  if (view.maxed) {
    el.hint.textContent = '已达 Lv.6 八边形完全体：经验继续累计，不再升阶。'
  } else {
    const next = stageOf((progress.level + 1) as Level)
    const left = Math.max(0, view.need - progress.xp)
    const times = Math.ceil(left / ECONOMY.feedXp)
    el.hint.textContent =
      '再投喂 ' + times + ' 次（每次 −' + ECONOMY.feedCost + ' 积分 / +' + ECONOMY.feedXp + ' 经验）升到 Lv.' +
      next.level + ' · ' + next.name + '（' + next.sides + ' 边形）。'
  }

  const canFeed = progress.points >= ECONOMY.feedCost
  el.feed.disabled = !canFeed
  el.embedFeed.disabled = !canFeed
  el.embedLevel.textContent = 'Lv.' + progress.level
  el.embedXp.textContent = view.maxed ? '满级' : progress.xp + ' / ' + view.need
  el.embedBar.style.width = (view.ratio * 100).toFixed(1) + '%'
  el.embedNote.textContent = stage.sides + ' 边形 · ' + stage.tagline
  el.embedPoints.textContent = String(progress.points)

  for (const item of el.chain.querySelectorAll<HTMLElement>('li')) {
    item.classList.toggle('on', Number(item.dataset.level) === progress.level)
  }
}

/** 升阶/跳阶后的统一表现：变形动画 + celebrate（满级的额外光爆在 avatar 里处理） */
function celebrate(level: Level, message: string) {
  avatar.setLevel(level, true)
  avatar.setState('celebrate', 'happy')
  toast(message)
  settleState(ECONOMY.celebrateMs)
}

function doFeed() {
  const out = feed(progress)
  if (!out.changed) {
    toast(out.reason ?? '现在无法投喂')
    return
  }
  progress = out.progress
  syncUI()
  if (out.leveledUp) {
    celebrate(progress.level, '经验达标，升到 Lv.' + progress.level + ' · ' + stageOf(progress.level).name)
    return
  }
  avatar.setState(manual ?? 'idle', 'happy' satisfies Mood)
  avatar.pulse()
  toast((out.reason ? out.reason + '；' : '') + '投喂成功：经验 +' + ECONOMY.feedXp + '，积分 −' + ECONOMY.feedCost)
  settleState(1500)
}

function doStudy() {
  progress = addPoints(progress, ECONOMY.studyPoints).progress
  syncUI()
  avatar.setState(manual ?? 'idle', 'happy')
  toast('模拟学习 +' + ECONOMY.studyPoints + ' 积分')
  settleState(1200)
}

function doAscend() {
  const out = ascend(progress)
  if (!out.changed) {
    toast(out.reason ?? '已经是满级')
    return
  }
  progress = out.progress
  syncUI()
  celebrate(progress.level, '一键升阶 → Lv.' + progress.level + ' · ' + stageOf(progress.level).name + '（' + stageOf(progress.level).sides + ' 边形）')
}

function doJump(level: Level) {
  const out = jumpTo(progress, level)
  if (!out.changed) return
  progress = out.progress
  syncUI()
  celebrate(progress.level, '跳到 Lv.' + progress.level + ' · ' + stageOf(progress.level).name)
}

function doReset() {
  window.clearTimeout(stateTimer)
  manual = null
  progress = reset()
  avatar.setLevel(1, false)
  avatar.setState('idle', 'neutral')
  avatar.burst()
  syncStateButtons()
  syncUI()
  toast('已重置为 Lv.1 三角形')
}

function setMode(mode: 'studio' | 'embed') {
  const target = mode === 'embed' ? embedSlot : studioSlot
  if (target !== host.parentElement) target.append(host)
  studio.hidden = mode !== 'studio'
  embed.hidden = mode !== 'embed'
  for (const button of el.modes) {
    const on = button.dataset.mode === mode
    button.classList.toggle('on', on)
    button.setAttribute('aria-selected', String(on))
  }
}

// —— 成长链：六阶静态缩略图，点击可直达对应阶段 ——
for (const stage of STAGES) {
  const item = document.createElement('li')
  item.dataset.level = String(stage.level)
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'chain-item'
  button.title = '跳到 Lv.' + stage.level + ' · ' + stage.name
  const thumb = document.createElement('span')
  thumb.className = 'thumb'
  mountPolyAvatar(thumb, { level: stage.level, still: true })
  const label = document.createElement('span')
  label.textContent = 'Lv.' + stage.level + ' · ' + stage.sides + ' 边'
  button.append(thumb, label)
  button.addEventListener('click', () => doJump(stage.level))
  item.append(button)
  el.chain.append(item)
}

el.feed.addEventListener('click', doFeed)
el.embedFeed.addEventListener('click', doFeed)
el.study.addEventListener('click', doStudy)
el.ascend.addEventListener('click', doAscend)
el.reset.addEventListener('click', doReset)
el.plain.addEventListener('click', () => {
  plain = !plain
  avatar.setPlain(plain)
  el.plain.setAttribute('aria-pressed', String(plain))
})
el.states.addEventListener('click', event => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-state]')
  if (!button) return
  window.clearTimeout(stateTimer)
  manual = (button.dataset.state as ViewState) ?? null
  avatar.setState(manual ?? 'idle', 'neutral')
  syncStateButtons()
})
for (const button of el.modes) {
  button.addEventListener('click', () => setMode(button.dataset.mode === 'embed' ? 'embed' : 'studio'))
}

syncStateButtons()
syncUI()

// 调试/自动化把手：给 Playwright 或控制台快速读取与驱动状态。
;(window as unknown as { polyDemo?: unknown }).polyDemo = {
  get progress() {
    return { ...progress }
  },
  feed: doFeed,
  study: doStudy,
  ascend: doAscend,
  reset: doReset,
  jump: doJump,
  setState(state: ViewState) {
    manual = state
    avatar.setState(state)
    syncStateButtons()
  },
  setMode,
  get plain() {
    return plain
  },
}
