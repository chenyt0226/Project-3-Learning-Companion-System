import { avatarFrame, createAnimator, pointerGaze, stateDefinition, validateAvatar,
  type AvatarDefinition, type AvatarStateDefinition } from 'open-bot-avatar'
import { mountAvatar, prefersReducedMotion, requestFrame, subscribeFrames, trackPointer } from 'open-bot-avatar/dom'
import { drawXingya, type Activity } from './finish'
import { atlas, drawGrowth, drawMilk, growthSeconds } from './milk'
import spec from './xingya.json'
import { LearningCompanion3D } from './LearningCompanion3D'
import { milkyfrogGrowth } from './milkyfrog'

const checked = validateAvatar(spec)
if (!checked.ok) throw Error(checked.errors.join('\n'))
const xingya = checked.value
let character = milkyfrogGrowth[0]
const mounted = new Set<Companion>()
let activity: Activity = 'idle'

let resetTimer: number | undefined

// The default thinking mark replaces the whole body. Keep the thinking pose and
// place the dots above the ear. A short jump keeps the layered face in view.
const thinking: AvatarStateDefinition = {
  id: 'study-thinking',
  pose: ctx => ({ ...stateDefinition('thinking').pose(ctx), marks: [] })
}
const celebrate: AvatarStateDefinition = {
  id: 'study-celebrate',
  pose(ctx) {
    const pose = ctx.rest(.7)
    const hop = ctx.live * Math.max(0,Math.sin((ctx.stateAge ?? 0)*Math.PI*3))
    return { ...pose, lift: -5*hop, roll: ctx.wave(.62)*4, sy: 1+.028*hop }
  }
}

export function setState(next: Activity) {
  if (!['idle','thinking','working','celebrate'].includes(next)) throw Error('Unknown companion state')
  window.clearTimeout(resetTimer)
  activity = next
  for (const view of mounted) view.sync()
  if (next==='celebrate') resetTimer = window.setTimeout(() => setState('idle'),2100)
}

export function setCharacter(json: unknown = spec) {
  const result = validateAvatar(json)
  if (!result.ok) throw Error(result.errors.join('\n'))
  character = JSON.stringify(result.value)===JSON.stringify(xingya) ? xingya : result.value
  for (const view of mounted) view.mount(character)
}

export function setGrowthStage(stage: number) {
  if (!Number.isInteger(stage) || stage < 1 || stage > 6) throw Error('Growth stage must be between 1 and 6')
  if (character===milkyfrogGrowth[stage-1]) return
  character = milkyfrogGrowth[stage-1]
  for (const view of mounted) view.mount(character)
}

export function evolution(to:number) {
  if(!Number.isInteger(to)||to<2||to>6) throw Error('Expected growth stage 2–6')
  const from=milkyfrogGrowth[to-2].name, next=milkyfrogGrowth[to-1].name
  return `<div class="milk-growth"><study-avatar class="kitty" stage="${to}" evolve></study-avatar><strong>${from} → ${next}</strong></div>`
}

class Companion extends HTMLElement {
  private dispose?: () => void
  private update?: () => void

  connectedCallback() {
    mounted.add(this)
    this.mount(character)
  }
  disconnectedCallback() {
    mounted.delete(this)
    this.dispose?.()
    this.dispose = this.update = undefined
  }
  sync() {
    this.dataset.state = activity
    this.update?.()
  }
  private look() {
    const happy = activity==='celebrate' || (activity==='idle' && this.hasAttribute('happy'))
    const state = activity==='celebrate' ? celebrate : activity==='thinking' ? thinking : activity
    return { state, mood: happy ? 'happy' as const : 'neutral' as const }
  }
  mount(def: AvatarDefinition) {
    this.dispose?.()
    this.replaceChildren()
    this.setAttribute('role','img')
    const fixed=Number(this.getAttribute('stage'))
    if (this.hasAttribute('xingya')) def=xingya
    else if (milkyfrogGrowth[fixed-1]) def=milkyfrogGrowth[fixed-1]
    const level=milkyfrogGrowth.indexOf(def)+1
    this.setAttribute('aria-label',level ? '第'+level+'阶段 · '+def.name : def.name)
    if (def!==xingya && !level) {
      const handle = mountAvatar(this,{ definition:def, color:'#128778', followPointer:true, ...this.look() })
      this.update = () => handle.update(this.look())
      this.dispose = () => handle.destroy()
      this.sync()
      return
    }

    const evolving=level>1 && this.hasAttribute('evolve')
    let started:number|undefined
    let landed:number|undefined
    const canvas = document.createElement('canvas')
    let stage:LearningCompanion3D | undefined
    let ctx:CanvasRenderingContext2D | null = null
    this.append(canvas)
    const animator = createAnimator()
    const release = trackPointer()
    let rect: DOMRect
    let visible = true
    const observer = new IntersectionObserver(entries => {
      visible = entries[entries.length-1].isIntersecting
      if (visible) requestFrame()
    })
    observer.observe(this)
    const resize = new ResizeObserver(requestFrame)
    resize.observe(this)
    const unsubscribe = subscribeFrames({
      measure: () => { if (visible) rect = this.getBoundingClientRect() },
      draw: (time,pointer) => {
        if (!visible || !rect.width || !rect.height) return false
        const reducedMotion = prefersReducedMotion()
        const side = Math.min(rect.width,rect.height*1.12)
        if (!stage && !ctx) {
          const gl=!level && canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'})
          if (gl) stage=new LearningCompanion3D(canvas,gl,this.hasAttribute('green'))
          else {
            ctx=canvas.getContext('2d')
            if (!ctx) { canvas.remove(); return false }
            canvas.dataset.renderer=level?'bot':'canvas'
          }
        }
        const target = pointer && activity==='idle' ? pointerGaze(pointer,rect,{x:.5,y:.42}) : null
        const look = this.look()
        const step = animator.step({ ...look, now:performance.now(), target, reducedMotion })
        const frame = avatarFrame(def,{ ...look, ...step, time, reducedMotion, size:side })
        if (stage) return stage.draw(frame,activity,time,side,reducedMotion)
        if (!ctx) return false
        const px = Math.min(1200,Math.round(side*devicePixelRatio))
        if (canvas.width!==px || canvas.height!==px) canvas.width = canvas.height = px
        ctx.setTransform(1,0,0,1,0,0)
        ctx.clearRect(0,0,px,px)
        ctx.scale(px/100,px/100)
        if (evolving && atlas.naturalWidth) {
          started ??= time
          const age=time-started
          if(landed===undefined && !reducedMotion && age<growthSeconds){
            const phase=drawGrowth(ctx,level,age,frame)
            if(canvas.dataset.phase!==phase) canvas.dataset.phase=phase
            return true
          }
          if(landed===undefined){
            landed=time
            canvas.dataset.phase='settled'
          }
          drawMilk(ctx,level,frame,activity,reducedMotion?0:time-landed)
        } else if (level) drawMilk(ctx,level,frame,activity,reducedMotion?0:time)
        else drawXingya(ctx,def,frame,activity,reducedMotion ? 0 : time,this.hasAttribute('green'))
        return reducedMotion ? false : level ? 1/30 : 1/(side<200 ? 30 : 60)
      }
    })
    this.update = requestFrame
    this.dispose = () => {
      unsubscribe()
      stage?.dispose()
      release()
      resize.disconnect()
      observer.disconnect()
    }
    this.sync()
  }
}

customElements.define('study-avatar',Companion)
