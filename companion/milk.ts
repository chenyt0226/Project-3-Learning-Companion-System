import type { AvatarFrame } from 'open-bot-avatar'
import { requestFrame } from 'open-bot-avatar/dom'
import type { Activity } from './finish'
import sheet from './assets/milk.webp'

export const atlas=new Image()
atlas.onload=requestFrame
atlas.onerror=()=>console.error('奶蛙动作图集加载失败')
atlas.src=sheet

// Four native poses per level. Keep short pauses at rest and play back
// the intermediate poses in reverse so a wave returns to its starting point.
const cycles=[
  [0,0,1,2,3,2,1,0,0,0], [0,0,1,2,3,0,0], [0,1,2,3,2,1,2,3,2,1,0,0],
  [0,1,2,3,2,1], [0,0,1,2,3,2,1,0], [0,0,0,1,2,3,2,1,0,0]
]
export function drawMilk(c:CanvasRenderingContext2D,level:number,frame:AvatarFrame,state:Activity,t:number) {
  if(!atlas.naturalWidth) return
  const sequence=cycles[level-1]
  const speed=state==='celebrate'?10:state==='thinking'?3:state==='working'?7:[5,7,7,6,4,4][level-1]
  const col=sequence[Math.floor(t*speed)%sequence.length]
  const w=atlas.naturalWidth/4,h=atlas.naturalHeight/6
  const {view}=frame.surface
  c.save()
  c.transform(...frame.root)
  c.translate((view.sY+.29)*5,(view.sP-.2)*3)
  c.drawImage(atlas,col*w,(level-1)*h,w,h,6,1,88,88*h/w)
  c.restore()
  if(state==='thinking'||state==='working'){
    for(let i=0;i<3;i++){
      c.fillStyle=state==='thinking'?'#45796a':'#3097c0'
      c.beginPath()
      const v=Math.sin(t*6-i)
      c.roundRect(75+6*i,10+(state==='thinking'?2*v:0),4,state==='thinking'?4:7+4*v,2)
      c.fill()
    }
  }
  if(state==='celebrate') for(let i=0;i<6;i++){
    c.save()
    c.translate([10,84,65,91,17,82][i],14+i*12+Math.sin(t*5+i)*3)
    c.rotate(t+i)
    c.fillStyle=i%2?'#3bb598':'#ffb522'
    c.fill(new Path2D('M0 -5Q0 0 4 0Q0 0 0 5Q0 0 -4 0Q0 0 0 -5'))
    c.restore()
  }
}

export const growthSeconds=2.2
const apex=.47
const contact=.72
const handoffs=[
  {lift:19, drift:0, rebound:5, tilt:.18, accent:'#ffad24',
    poses:[[0,0],[apex,2],[.65,3],[contact,1],[.79,0]]},
  {lift:25, drift:-5, rebound:3, tilt:-.08, accent:'#ee9637',
    poses:[[0,0],[.15,1],[.26,2],[apex,2],[.62,1],[.74,0]]},
  {lift:18, drift:6, rebound:4, tilt:.12, accent:'#28ae8a',
    poses:[[0,0],[.15,1],[.32,2],[apex,2],[.63,1],[contact,0]]},
  {lift:21, drift:-4, rebound:2, tilt:-.1, accent:'#f18a4c',
    poses:[[0,0],[.13,1],[.23,2],[apex,2],[.6,1],[.73,0]]},
  {lift:15, drift:0, rebound:1, tilt:.04, accent:'#dc8e20',
    poses:[[0,0],[.16,1],[.33,2],[apex,2],[.58,1],[.7,0]]}
]
const star=new Path2D('M0 -1Q.13 -.14 .88 0Q.13 .14 0 1Q-.13 .14 -.88 0Q-.13 -.14 0 -1')
function progress(start:number,end:number,time:number){
  return Math.min(1,Math.max(0,(time-start)/(end-start)))
}
function ease(start:number,end:number,time:number){
  const step=progress(start,end,time)
  return step*step*(3-2*step)
}

function sparkle(context:CanvasRenderingContext2D,x:number,y:number,size:number,angle:number,color:string){
  if(size<.02) return
  context.save()
  context.translate(x,y)
  context.rotate(angle)
  context.scale(size,size)
  context.fillStyle=color
  context.fill(star)
  context.restore()
}

export function drawGrowth(context:CanvasRenderingContext2D,level:number,elapsed:number,frame:AvatarFrame){
  const {lift,drift,rebound,tilt,accent,poses}=handoffs[level-2]
  const time=elapsed/growthSeconds
  const before=time<apex
  const charge=ease(.04,.21,time)*(1-ease(.21,.32,time))
  const ascent=progress(.21,apex,time)
  const descent=progress(apex,contact,time)
  const flight=ascent*(2-ascent)-descent*descent
  const hop=progress(contact,.87,time)
  const bounce=4*hop*(1-hop)
  const settle=ease(.81,1,time)
  const gather=ease(.23,apex,time)
  const open=ease(apex,contact,time)
  const flare=ease(.36,.46,time)*(1-ease(.48,.58,time))
  const energy=ease(.08,.42,time)*(1-ease(.53,.91,time))
  const center=50+drift*(gather-open)
  const height=lift*flight+rebound*bounce
  const width=atlas.naturalWidth/4, rowHeight=atlas.naturalHeight/6
  const size=76-4*charge-24*gather+28*ease(.5,.76,time)+8*settle
  const floor=94+(1+88*rowHeight/width-94)*settle
  const bottom=floor-height
  const middle=bottom-size*rowHeight/width/2
  const row=before?level-2:level-1
  let pose=0
  for(const [start,column] of poses){
    if(time<start) break
    pose=column
  }

  context.save()
  const shadow=context.createRadialGradient(0,0,0,0,0,1)
  shadow.addColorStop(0,'#7b49293d')
  shadow.addColorStop(1,'#7b492900')
  context.save()
  context.translate(50,93)
  context.scale(30-10*flight,3.6)
  context.globalAlpha=(1-.7*flight)*(1-settle)
  context.fillStyle=shadow
  context.fillRect(-1,-1,2,2)
  context.restore()

  if(energy>0){
    const halo=context.createRadialGradient(center,middle,0,center,middle,43)
    halo.addColorStop(0,'#fffde1')
    halo.addColorStop(.48,'#ffdf7bba')
    halo.addColorStop(1,'#ffcb5100')
    context.globalAlpha=energy
    context.fillStyle=halo
    context.fillRect(0,0,100,100)
    context.globalAlpha=1
  }

  const impact=progress(contact,.94,time)
  if(impact>0 && impact<1){
    context.save()
    context.beginPath()
    context.ellipse(50,91,18+27*impact,2+5*impact,0,0,2*Math.PI)
    context.lineWidth=1.3*(1-impact)
    context.strokeStyle=accent
    context.globalAlpha=.65*Math.sin(Math.PI*impact)
    context.stroke()
    context.restore()
  }

  context.save()
  const [scaleX,skewY,skewX,scaleY,offsetX,offsetY]=frame.root
  context.transform(1+(scaleX-1)*settle,skewY*settle,skewX*settle,1+(scaleY-1)*settle,offsetX*settle,offsetY*settle)
  context.translate((frame.surface.view.sY+.29)*5*settle,(frame.surface.view.sP-.2)*3*settle)
  context.translate(center,middle)
  const rock=level===2 && before ? Math.sin(time*34)*Math.sin(Math.PI*time/apex) : 0
  context.rotate(tilt*(rock+flight*(1-2*open)))
  context.globalAlpha=1-flare
  context.drawImage(atlas,pose*width,row*rowHeight,width,rowHeight,-size/2,-size*rowHeight/width/2,size,size*rowHeight/width)
  context.restore()

  if(flare>0){
    sparkle(context,center,middle,24*flare,0,accent)
    sparkle(context,center,middle,20*flare,0,'#ffcf4a')
    sparkle(context,center,middle,14*flare,0,'#fffef2')
  }
  for(let index=0;index<16;index++){
    const spin=ease(.04+(index%4)*.04,.8+(index%5)*.04,time)
    const angle=index*2.4+spin*(level%2?2:-2)
    const distance=40-24*gather+(23+index%3*2)*ease(.46,.76,time)
    const radius=(index%3===0?4:1.9)*Math.sin(Math.PI*spin)
    const horizontal=center+Math.cos(angle)*distance
    const vertical=middle+Math.sin(angle)*distance*.84
    sparkle(context,horizontal,vertical,radius,angle+spin*2,index%2?accent:'#ffbd2d')
    sparkle(context,horizontal,vertical,radius*.56,angle+spin*2,'#fffce4')
  }
  context.restore()
  return before?'before':'after'
}

