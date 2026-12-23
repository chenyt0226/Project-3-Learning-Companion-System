import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { softDisc } from './plush'
import { requestFrame } from 'open-bot-avatar/dom'
import type { AvatarFrame } from 'open-bot-avatar'
import { AnimationController } from './animation'
import type { Activity } from './finish'
import { buildXingya } from './model'

const TAU=2*Math.PI
const clamp=T.MathUtils.clamp

/** A transparent, framework-independent stage. The host supplies the shared OBA clock. */
export class LearningCompanion3D {
  private scene=new T.Scene()
  private camera=new T.PerspectiveCamera(25,1,.1,55)
  private pivot=new T.Group()
  private ambient=new T.AmbientLight()
  private key=new T.DirectionalLight()
  private rim=new T.DirectionalLight()
  private controller:AnimationController
  private renderer:T.WebGLRenderer
  private studio:T.WebGLRenderTarget
  private contact=new T.Sprite(new T.SpriteMaterial({
    map:softDisc(),color:0x613e25,transparent:true,depthWrite:false,opacity:.26
  }))
  private events=new AbortController()
  private dark=matchMedia('(prefers-color-scheme: dark)')
  private yaw=0
  private pitch=0
  private speed=0
  private returning=false
  private drag?:{id:number,x:number,y:number,at:number,distance:number}
  private dragged=false
  private last=0
  private pixels=0
  private slow=0
  private lastTap=0
  private ray=new T.Raycaster()

  constructor(private canvas:HTMLCanvasElement,context:WebGL2RenderingContext,green:boolean) {
    const r=this.renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true})
    r.setClearColor(0,0)
    r.shadowMap.enabled=true
    r.shadowMap.type=T.PCFSoftShadowMap
    const studio=new RoomEnvironment()
    const pmrem=new T.PMREMGenerator(r)
    const small=canvas.clientWidth<210 || navigator.hardwareConcurrency<=4
    this.studio=pmrem.fromScene(studio,.025,.1,100,{size:small?64:128})
    this.scene.environment=this.studio.texture
    this.scene.environmentIntensity=.28
    studio.dispose()
    pmrem.dispose()
    this.camera.position.set(0,3.19,17.12)
    this.camera.lookAt(0,3.19,0)
    this.pivot.position.y=3.13
    this.scene.add(this.pivot,this.ambient,this.key,this.rim)
    const rig=buildXingya(green,small?.28:1)
    rig.root.position.y=-3.13
    this.pivot.add(rig.root)
    this.controller=new AnimationController(rig)
    this.key.position.set(-4.5,8,5.5)
    this.key.castShadow=true
    this.key.shadow.mapSize.setScalar(small?256:512)
    Object.assign(this.key.shadow.camera,{left:-5,right:5,bottom:-4,top:8,near:.5,far:23})
    this.key.shadow.camera.updateProjectionMatrix()
    this.key.shadow.bias=-.00045
    this.key.shadow.normalBias=.033
    this.key.shadow.intensity=.62
    this.rim.position.set(3.5,5.7,-4.6)
    this.contact.position.set(0,-.032,.42)
    this.contact.scale.set(5.9,.51,1)
    this.scene.add(this.contact,new T.HemisphereLight(0xd4ecff,0xeac1a1,.49))
    const options={signal:this.events.signal}
    const light=()=>{
      this.ambient.color.set(this.dark.matches?'#dae4ff':'#fff5ed')
      this.ambient.intensity=this.dark.matches?.28:.42
      this.key.color.set(this.dark.matches?'#ffefd5':'#fff6ee')
      this.key.intensity=this.dark.matches?1.15:1.34
      this.rim.color.set(this.dark.matches?'#98e3ff':'#fff4d3')
      this.rim.intensity=this.dark.matches?1.62:1.18
      requestFrame()
    }
    light()
    this.dark.addEventListener('change',light,options)
    canvas.dataset.renderer='webgl'
    canvas.addEventListener('pointerdown',this.down,options)
    canvas.addEventListener('pointermove',this.move,options)
    canvas.addEventListener('pointerup',this.up,options)
    canvas.addEventListener('pointercancel',this.cancel,options)
    canvas.addEventListener('lostpointercapture',this.cancel,options)
    canvas.addEventListener('click',event=>{
      if (this.dragged || event.detail>1) {
        event.preventDefault()
        event.stopPropagation()
      }
      this.dragged=false
    },options)
    canvas.addEventListener('dblclick',this.center,options)
    canvas.addEventListener('webglcontextrestored',requestFrame,options)
    canvas.closest('button')?.addEventListener('keydown',event=>{
      if (event.key==='Home') this.center()
      else if (event.key==='ArrowLeft'||event.key==='ArrowRight') {
        this.yaw+=event.key==='ArrowLeft'?-.35:.35
        this.returning=false
        this.speed=0
        requestFrame()
      } else return
      event.preventDefault()
    },options)
  }

  private center=()=>{
    this.yaw=Math.atan2(Math.sin(this.yaw),Math.cos(this.yaw))
    this.speed=0
    this.returning=true
    requestFrame()
  }
  private down=(e:PointerEvent)=>{
    if (!e.isPrimary || e.button!==0) return
    this.drag={id:e.pointerId,x:e.clientX,y:e.clientY,at:e.timeStamp,distance:0}
    this.canvas.setPointerCapture(e.pointerId)
    this.dragged=this.returning=false
    this.speed=0
  }
  private move=(e:PointerEvent)=>{
    const p=this.drag
    if (!p || e.pointerId!==p.id) return
    const dx=e.clientX-p.x,dy=e.clientY-p.y
    p.distance+=Math.hypot(dx,dy)
    if (p.distance>5) {
      this.dragged=true
      const unit=TAU/this.canvas.clientWidth
      this.yaw=(this.yaw+dx*unit)%TAU
      this.pitch=clamp(this.pitch+dy*unit*.58,-1.25,1.25)
      this.speed=clamp(dx*unit*1000/Math.max(8,e.timeStamp-p.at),-3,3)
      requestFrame()
    }
    Object.assign(p,{x:e.clientX,y:e.clientY,at:e.timeStamp})
  }
  private cancel=(e:PointerEvent)=>{
    if (this.drag?.id===e.pointerId) {
      this.drag=undefined
      this.speed=0
    }
  }
  private up=(e:PointerEvent)=>{
    if (this.drag?.id!==e.pointerId) return
    if (e.timeStamp-this.drag.at>85) this.speed=0
    this.drag=undefined
    if (this.dragged) return
    if (e.timeStamp-this.lastTap<340 && this.lastTap) this.center()
    this.lastTap=e.timeStamp
    const rect=this.canvas.getBoundingClientRect()
    this.ray.setFromCamera(new T.Vector2((e.clientX-rect.left)*2/rect.width-1,
      1-(e.clientY-rect.top)*2/rect.height),this.camera)
    const hit=this.ray.intersectObject(this.pivot,true).find(h=>{
      for(let obj:T.Object3D|null=h.object;obj;obj=obj.parent) if(!obj.visible) return false
      return true
    })
    let part='body'
    for(let obj:T.Object3D|null=hit?.object??null;obj;obj=obj.parent) {
      if(obj.userData.part) { part=obj.userData.part; break }
    }
    this.canvas.dataset.hit=part
    this.controller.poke(part)
    requestFrame()
  }

  draw(frame:AvatarFrame,state:Activity,time:number,side:number,reduced:boolean) {
    const dt=Math.min(.06,Math.max(.001,time-this.last))
    this.last=time
    if (!this.drag && !reduced) {
      this.yaw+=this.speed*dt
      this.speed*=Math.exp(-7*dt)
    }
    if (this.returning) {
      const damping=reduced?0:Math.exp(-8*dt)
      this.yaw*=damping
      this.pitch*=damping
      if (Math.abs(this.yaw)+Math.abs(this.pitch)<.002) {
        this.yaw=this.pitch=0
        this.returning=false
      }
    }
    this.pivot.rotation.set(this.pitch,this.yaw,0,'XYZ')
    this.contact.material.opacity=.27*Math.max(0,1-Math.abs(this.pitch)*2.5)
    const low=side<210 || navigator.hardwareConcurrency<=4 || this.slow>12
    const pixels=Math.min(low?540:1080,Math.round(side*clamp(devicePixelRatio,low?1:1.5,low?1.3:2)))
    if (pixels!==this.pixels) {
      this.renderer.setSize(pixels,pixels,false)
      this.pixels=pixels
    }
    this.controller.update(frame,state,reduced?0:time,dt,reduced)
    const start=performance.now()
    this.renderer.render(this.scene,this.camera)
    this.slow=clamp(this.slow+(performance.now()-start>19 || (!low && dt>.026)?2:-.1),0,32)
    return reduced?false:1/(low?30:60)
  }

  dispose() {
    this.events.abort()
    const mats=new Set<T.Material>()
    this.scene.traverse(obj=>{
      if (obj instanceof T.Mesh || obj instanceof T.LineSegments || obj instanceof T.Sprite) {
        if (!(obj instanceof T.Sprite)) obj.geometry.dispose()
        for (const mat of [obj.material].flat()) mats.add(mat)
        if (obj instanceof T.SkinnedMesh) obj.skeleton.dispose()
      }
    })
    const textures=new Set<T.Texture>()
    for(const mat of mats) {
      for(const value of Object.values(mat)) if (value instanceof T.Texture) textures.add(value)
      mat.dispose()
    }
    textures.forEach(texture=>texture.dispose())
    this.studio.dispose()
    this.key.shadow.dispose()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }
}
