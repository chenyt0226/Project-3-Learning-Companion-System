/**
 * 多边形伴学形象：把 open-bot-avatar 的 mountAvatar 套在每阶多边形定义上，
 * 外加一层不参与轮廓校验的装饰（圆点、光点、挂件、粒子、光环、皇冠）。
 *
 * 升阶：把“少一条边”的多边形在一条边上长出一个小顶点，逐帧插值出中间轮廓、
 * 每帧都交给库去渲染，所以库自己的 done（转圈 + 丝带）和轮廓变形是同时进行的；
 * 外面再叠冲击波、粒子、闪光与升级横幅。
 */
import { mountAvatar, type MountedAvatar } from 'open-bot-avatar/dom'
import { DONE_TURN_S, stateDefinition, type AvatarDefinition, type AvatarStateDefinition } from 'open-bot-avatar'
import { DEFINITIONS, ECONOMY, EYES, MAX_LEVEL, clampLevel, stageOf, type Decor, type Level } from './stages'
import { roundedPointsPath } from './geometry'
import { morphAt, morphPair } from './morph'

export type ViewState = 'idle' | 'thinking' | 'working' | 'celebrate'
export type Mood = 'neutral' | 'happy'

// 库的 thinking 会把整个身体换成一个三点标记；对多边形养成来说要保留本体。
// 这里沿用它的 thinking 姿态，只去掉标记，点由装饰层自己画在头顶。
const thinking: AvatarStateDefinition = {
  id: 'poly-thinking',
  pose: ctx => ({ ...stateDefinition('thinking').pose(ctx), marks: [] }),
}

// 库原版 done（蓄力 → 转圈 + 丝带 → 减速）一轮是 DONE_TURN_S（3.87 秒）。
// 这里把它的 stateAge 按比例放大，让同一套曲线在 ECONOMY.celebrateMs 内跑完，动作与丝带轨迹不变。
const celebrate: AvatarStateDefinition = {
  id: 'poly-celebrate',
  pose: ctx =>
    stateDefinition('done').pose({
      ...ctx,
      stateAge: ((ctx.stateAge ?? 0) * (DONE_TURN_S * 1000)) / ECONOMY.celebrateMs,
    }),
}
const LIB_STATE_DEF: Record<ViewState, 'idle' | 'working' | AvatarStateDefinition> = {
  idle: 'idle',
  thinking,
  working: 'working',
  celebrate,
}

// 八边形顶边在 y≈17.8（x 35.8..64.2），皇冠底座坐在这条边上。
const CROWN =
  '<svg class="decor crown" viewBox="0 0 100 100" aria-hidden="true">' +
  '<path d="M35 17 L34 5 L42.5 12 L50 2.5 L57.5 12 L66 5 L65 17 Z" fill="#ffd45c" stroke="#c98f12" stroke-width="1.8" stroke-linejoin="round"/>' +
  '<circle cx="50" cy="2.5" r="2.4" fill="#fff3b8" stroke="#c98f12" stroke-width="1.2"/>' +
  '<circle cx="34" cy="5" r="2" fill="#fff3b8" stroke="#c98f12" stroke-width="1"/>' +
  '<circle cx="66" cy="5" r="2" fill="#fff3b8" stroke="#c98f12" stroke-width="1"/>' +
  '</svg>'

function decorMarkup(level: Level): string {
  const stage = stageOf(level)
  const on = (d: Decor) => stage.decor.includes(d)
  return [
    on('ground') ? '<span class="decor ground"></span>' : '',
    on('studs') ? '<span class="decor stud left"></span><span class="decor stud right"></span>' : '',
    on('core') ? '<span class="decor core"></span>' : '',
    on('side') ? '<span class="decor side left"></span><span class="decor side right"></span>' : '',
    on('particles')
      ? '<span class="decor spark a"></span><span class="decor spark b"></span><span class="decor spark c"></span><span class="decor spark d"></span>'
      : '',
    on('halo') ? '<span class="decor halo outer"></span><span class="decor halo inner"></span>' : '',
    on('crown') ? CROWN : '',
  ].join('')
}

export interface PolyAvatarOptions {
  level?: Level | number
  state?: ViewState
  mood?: Mood
  /** 静态渲染（缩略图、成长链）用，不逐帧重绘。 */
  still?: boolean
  /** 关掉装饰层，只留几何本体。 */
  plain?: boolean
}

export interface PolyAvatar {
  readonly level: Level
  readonly element: HTMLElement
  setLevel(level: Level | number, animate?: boolean): void
  setState(state: ViewState, mood?: Mood): void
  setPlain(plain: boolean): void
  /** 重新触发一次光爆（不换等级），用于满级庆祝。 */
  burst(): void
  /** 投喂等小反馈：身体快速弹一下。 */
  pulse(): void
  destroy(): void
}

const prefersReducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

const parseHex = (hex: string): [number, number, number] => {
  const n = Number.parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
/** 两个 #rrggbb 之间线性混色。 */
function mixHex(a: string, b: string, t: number): string {
  const [ar, ag, ab] = parseHex(a)
  const [br, bg, bb] = parseHex(b)
  const k = Math.min(1, Math.max(0, t))
  return `rgb(${Math.round(ar + (br - ar) * k)}, ${Math.round(ag + (bg - ag) * k)}, ${Math.round(ab + (bb - ab) * k)})`
}
/** 变形进度曲线：先慢后快再缓下来（easeInOutCubic）。开头缓启配合库 done 的蓄力，
 *  主体形变落在库里转圈最快的那段，不会在转起来前就变完。 */
const easeMorph = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2)

export function mountPolyAvatar(host: HTMLElement, options: PolyAvatarOptions = {}): PolyAvatar {
  let level = clampLevel(options.level ?? 1)
  let state: ViewState = options.state ?? 'idle'
  let mood: Mood = options.mood ?? 'neutral'
  let plain = options.plain ?? false
  let disposed = false
  let timers: number[] = []
  let morphGen = 0
  let morphRaf = 0
  let morphing = false

  const root = document.createElement('div')
  root.className = 'poly-avatar'
  root.dataset.level = String(level)
  root.dataset.state = state

  const figure = document.createElement('div')
  figure.className = 'poly-figure'

  const decor = document.createElement('div')
  decor.className = 'poly-decor'
  const dots = document.createElement('span')
  dots.className = 'poly-dots'
  dots.setAttribute('aria-hidden', 'true')
  dots.innerHTML = '<i></i><i></i><i></i>'
  const flash = document.createElement('span')
  flash.className = 'poly-flash'

  // 升阶特效层：冲击波环、粒子、升级横幅。
  const fx = document.createElement('div')
  fx.className = 'poly-fx'
  fx.setAttribute('aria-hidden', 'true')
  fx.innerHTML =
    '<span class="fx-ring a"></span><span class="fx-ring b"></span><span class="fx-ring c"></span>' +
    '<span class="fx-particles"></span>' +
    '<span class="poly-banner"><b></b><small></small></span>'
  const fxParticles = fx.querySelector<HTMLElement>('.fx-particles') as HTMLElement
  const bannerLevel = fx.querySelector<HTMLElement>('.poly-banner b') as HTMLElement
  const bannerName = fx.querySelector<HTMLElement>('.poly-banner small') as HTMLElement

  root.append(figure, decor, dots, flash, fx)
  host.replaceChildren(root)

  const applyTint = () => root.style.setProperty('--stage', stageOf(level).color)
  applyTint()
  decor.innerHTML = plain ? '' : decorMarkup(level)

  const stage0 = stageOf(level)
  const view: MountedAvatar = mountAvatar(figure, {
    definition: DEFINITIONS[level - 1],
    color: stage0.color,
    state: LIB_STATE_DEF[state],
    mood,
    followPointer: !options.still,
    still: options.still,
    label: stage0.name + ' Lv.' + level,
  })

  const labelOf = (lv: Level) => stageOf(lv).name + ' Lv.' + lv
  /** 变形中的中间轮廓也做成一份合法定义，交给库去画。 */
  const morphDefinition = (d: string): AvatarDefinition => ({
    version: 1,
    id: 'poly-morph',
    name: 'morph',
    body: { path: d },
    eyes: { ...EYES },
  })

  const later = (ms: number, run: () => void) => {
    const id = window.setTimeout(() => {
      timers = timers.filter(t => t !== id)
      if (!disposed) run()
    }, ms)
    timers.push(id)
  }

  const applyState = () => view.update({ state: LIB_STATE_DEF[state], mood })

  const paint = () => {
    root.dataset.level = String(level)
    root.dataset.state = state
    applyTint()
    decor.innerHTML = plain ? '' : decorMarkup(level)
  }

  const resetFx = () => {
    root.classList.remove('is-evolving')
    void root.offsetWidth
    root.classList.add('is-evolving')
  }

  const burst = () => {
    if (prefersReducedMotion()) return
    flash.classList.remove('is-burst')
    void flash.offsetWidth
    flash.classList.add('is-burst')
    later(700, () => flash.classList.remove('is-burst'))
  }

  const spawnParticles = () => {
    if (prefersReducedMotion()) return
    fxParticles.replaceChildren()
    const width = root.clientWidth || 320
    const count = 22
    const fragment = document.createDocumentFragment()
    for (let i = 0; i < count; i++) {
      const p = document.createElement('span')
      const star = i % 3 === 0
      p.className = 'fx-p' + (star ? ' star' : '')
      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.5
      const dist = width * (0.34 + Math.random() * 0.32)
      const dx = Math.cos(angle) * dist
      const dy = Math.sin(angle) * dist * 0.9 - width * 0.05
      p.style.setProperty('--dx', dx.toFixed(1) + 'px')
      p.style.setProperty('--dy', dy.toFixed(1) + 'px')
      p.style.setProperty('--dur', Math.round(520 + Math.random() * 420) + 'ms')
      p.style.setProperty('--delay', Math.round(Math.random() * 200) + 'ms')
      p.style.setProperty('--s', (star ? 10 + Math.random() * 8 : 5 + Math.random() * 5).toFixed(1) + 'px')
      fragment.append(p)
    }
    fxParticles.append(fragment)
  }

  const cancelMorph = () => {
    morphGen++
    if (morphRaf) {
      cancelAnimationFrame(morphRaf)
      morphRaf = 0
    }
    morphing = false
    root.classList.remove('is-morphing', 'is-evolving')
  }

  const finishStep = (target: Level, gen: number, onDone?: () => void) => {
    const stage = stageOf(target)
    level = target
    morphing = false
    paint()
    view.update({ definition: DEFINITIONS[target - 1], color: stage.color, label: labelOf(target) })
    applyState()
    root.classList.remove('is-morphing')
    burst()
    if (target === MAX_LEVEL) later(180, burst)
    later(1400, () => {
      if (gen === morphGen) root.classList.remove('is-evolving')
    })
    onDone?.()
  }

  const runStep = (target: Level, duration: number, gen: number, onDone: () => void) => {
    const fromStage = stageOf(level)
    const toStage = stageOf(target)
    const pair = morphPair(level, target)
    morphing = true
    root.classList.add('is-morphing')
    root.style.setProperty('--stage', toStage.color)
    bannerLevel.textContent = 'Lv.' + target
    bannerName.textContent = toStage.name
    spawnParticles()
    resetFx()
    burst()
    const t0 = performance.now()
    const frame = (now: number) => {
      if (disposed || gen !== morphGen) return
      const p = Math.min(1, Math.max(0, (now - t0) / duration))
      const e = easeMorph(p)
      const d = roundedPointsPath(morphAt(pair, e), pair.roundFrom + (pair.roundTo - pair.roundFrom) * p)
      // 每帧把插值后的轮廓交给库：它会同时跑库自己的 celebrate(done) 转圈与丝带。
      view.update({ definition: morphDefinition(d), color: mixHex(fromStage.color, toStage.color, p) })
      if (p < 1) {
        morphRaf = requestAnimationFrame(frame)
      } else {
        morphRaf = 0
        finishStep(target, gen, onDone)
      }
    }
    morphRaf = requestAnimationFrame(frame)
  }

  return {
    get level() {
      return level
    },
    get element() {
      return root
    },
    setLevel(next, animate = true) {
      const target = clampLevel(next)
      if (!animate || prefersReducedMotion() || target <= level) {
        cancelMorph()
        if (target !== level) {
          level = target
          paint()
          view.update({ definition: DEFINITIONS[target - 1], color: stageOf(target).color, label: labelOf(target) })
          applyState()
        }
        return
      }
      cancelMorph()
      const gen = morphGen
      const steps: Level[] = []
      for (let l = level + 1; l <= target; l++) steps.push(l as Level)
      const duration = steps.length > 1 ? ECONOMY.chainMs : ECONOMY.morphMs
      let index = 0
      const run = () => {
        if (disposed || gen !== morphGen) return
        runStep(steps[index], duration, gen, () => {
          index++
          if (index < steps.length) later(140, run)
        })
      }
      run()
    },
    setState(next, nextMood = mood) {
      state = next
      mood = nextMood
      root.dataset.state = state
      applyState()
    },
    setPlain(next) {
      plain = next
      decor.innerHTML = plain ? '' : decorMarkup(level)
    },
    burst,
    pulse() {
      if (prefersReducedMotion()) return
      root.classList.remove('is-fed')
      void root.offsetWidth
      root.classList.add('is-fed')
      later(520, () => root.classList.remove('is-fed'))
    },
    destroy() {
      disposed = true
      morphGen++
      if (morphRaf) cancelAnimationFrame(morphRaf)
      for (const t of timers) window.clearTimeout(t)
      timers = []
      view.destroy()
      root.remove()
    },
  }
}
