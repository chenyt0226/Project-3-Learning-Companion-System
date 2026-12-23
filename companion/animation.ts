import { MathUtils } from 'three'
import type { AvatarFrame } from 'open-bot-avatar'
import type { Rig } from './model'
import type { Activity } from './finish'

// Procedural skeletal animation. Interpolate the joint weights independently
// so an interrupted gesture starts from the current pose, including mid-jump.
export class AnimationController {
  private thinking=0
  private working=0
  private joy=0
  private grin=0
  private impulse=0
  private velocity=0
  private part=''
  private spin=0
  private progress=1
  private last:Activity='idle'
  constructor(private rig:Rig) {}

  poke(part:string) {
    this.velocity=4.2
    this.part=part
  }

  update(frame:AvatarFrame,state:Activity,t:number,dt:number,reduced:boolean) {
    const r=this.rig
    const ease=(n:number,target:number)=>reduced?target:MathUtils.damp(n,target,10,dt)
    this.thinking=ease(this.thinking,Number(state==='thinking'))
    this.working=ease(this.working,Number(state==='working'))
    this.joy=ease(this.joy,Number(state==='celebrate'))
    this.grin=ease(this.grin,Number(frame.surface.eyes[0].mark.shape==='arc' || state==='celebrate'))
    if (state==='celebrate' && this.last!==state && !reduced && this.progress===1 && !this.velocity) this.progress=0
    this.last=state
    if (reduced) {
      this.velocity=this.impulse=this.spin=0
      this.progress=1
    } else {
      // Damped spring; integrate short steps even on a slow GPU.
      for (let remaining=dt;remaining>0;remaining-=1/120) {
        const h=Math.min(remaining,1/120)
        this.velocity-=h*(275*this.impulse+14*this.velocity)
        this.impulse+=h*this.velocity
      }
      this.progress=Math.min(1,this.progress+dt/1.32)
      this.spin=MathUtils.smoothstep(this.progress,.08,.97)*Math.PI*2
      if (Math.abs(this.velocity)+Math.abs(this.impulse)<.001) this.velocity=this.impulse=0
    }
    const {thinking,working,joy,grin,impulse}=this
    const {view,eyes}=frame.surface
    const wave=(speed:number)=>reduced?0:Math.sin(t*speed)
    const hop=reduced?0:Math.max(0,-frame.root[5]*.025)*joy
    const squeeze=impulse*(this.part==='body'?1.1:.6)
    const bounce=joy*.33*Math.max(0,wave(9))
    r.body.position.y=.055+hop+bounce+.022*wave(2.6)
    r.body.scale.set(1.055+squeeze*.54,.963-squeeze+.009*wave(2.6)+.018*joy,1+squeeze*.54)
    r.body.rotation.y=this.spin
    r.body.rotation.z=-frame.root[1]*.48
    r.head.rotation.set((.14-view.sP)*.51-.105*thinking+.044*working*wave(8),
      view.sY*.51+.076, -.2*thinking+.03*wave(2)+.18*joy*wave(6))
    r.head.scale.setScalar(1+(this.part==='head'?.55:0)*impulse)
    r.sprout.rotation.z=.073*wave(2.7)+impulse*(this.part==='sprout'?3.6:.75)
    r.tail.rotation.z=.063*wave(2.1)+.13*joy*wave(7)+impulse*(this.part==='lantern'?2.3:.22)
    r.tail.rotation.y=.055*wave(1.85)
    const pulse=.14*wave(2.6)+working*(.46+.35*wave(8))+(this.part==='lantern'?impulse*4:0)
    r.glow.emissiveIntensity=7.2+pulse
    r.lamp.intensity=.65+pulse*.58
    r.halo.material.opacity=.32+pulse*.2
    r.ears.forEach((ear,i)=>{
      ear.rotation.z=(i?1:-1)*(.038*wave(2.6)+.155*joy*wave(8)+impulse*(this.part==='ear'?2.6:.38))
    })
    r.eyes.forEach(({pupil,smile},i)=>{
      const {mark,dx,dy}=eyes[i]
      const open=mark.shape==='pill'?Math.min(1,mark.height/16.4):1
      pupil.position.set(dx*.033,-dy*.033,.014)
      pupil.scale.set(1-.5*grin,Math.max(.02,open*(1-grin)),1-grin*.8)
      pupil.visible=grin<.86
      smile.scale.setScalar(Math.max(.01,grin))
      smile.visible=grin>.12
    })
    r.mouth.visible=working<.48
    r.talking.visible=!r.mouth.visible
    r.talking.scale.y=.079+.051*wave(17)
    for (const {shoulder,elbow,side} of r.arms) {
      const chin=side===-1?thinking:0
      shoulder.position.z=.847+.17*chin-.47*joy
      shoulder.position.x=side*(.831+.2*chin+.16*joy)
      shoulder.position.y=1.894+.23*chin
      const beat=working*wave(7)*side
      const waveArm=joy*(2.74+.25*wave(11)*side)
      shoulder.rotation.order='ZXY'
      shoulder.rotation.z=side*(-.65+.035*wave(2.5)+waveArm+.71*chin+.86*working+
        (this.part==='arm'?3.2:0)*impulse)
      shoulder.rotation.x=-.55-.52*working-.23*beat-1.15*chin-.13*joy
      elbow.rotation.x=-.14-.38*working-.26*beat-.93*chin-.4*joy
      elbow.rotation.z=-side*(.16+.21*chin+.21*joy*wave(12))
    }
    r.dots.forEach((dot,i)=>{
      dot.visible=thinking>.02
      dot.scale.setScalar(thinking*(.103+.021*wave(5+i)))
      dot.position.y=1.76+.092*wave(4+i)
    })
    r.sparks.forEach((spark,i)=>{
      spark.visible=joy>.02
      const angle=i*Math.PI/6+t*.79
      spark.position.set(3.25*Math.cos(angle),3.35+2.75*Math.sin(angle),.54*wave(i+1))
      spark.rotation.z=angle
      spark.scale.setScalar(joy*(.124+.052*wave(4+i)))
    })
  }
}
