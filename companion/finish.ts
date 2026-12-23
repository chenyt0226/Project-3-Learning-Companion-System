import type { AvatarDefinition, AvatarFrame, SurfaceEye } from 'open-bot-avatar'

type Brush = CanvasRenderingContext2D
type Paint = (c: Brush) => void
type Palette = readonly string[]
const cream = ['#fffef2','#fff4df','#efd6b8','#c39772','#f6ddbd']
const teal = ['#39aa9d','#087b79','#045358','#012d3d','#126468']
const mint = ['#def6d5','#b4dfc2','#79b6a3','#497d72','#87bda8']
const leaf = ['#e7f78c','#b3dc53','#71af3d','#41802a','#80b741']
const gold = ['#fff8a2','#ffdb42','#ffad16','#cf7105','#ffbe2b']

function oval(x: number, y: number, w: number, h: number, angle = 0) {
  const p = new Path2D()
  p.ellipse(x,y,w,h,angle,0,2*Math.PI)
  return p
}

function fill(c: Brush, p: Path2D, color: string) {
  c.fillStyle = color
  c.fill(p)
}

// Elliptical key light, warm bounce at the rim. Clipping retains the exact spec outline.
function soft(c: Brush, p: Path2D, x: number, y: number, w: number, h: number, colors: Palette, angle = 0) {
  c.save()
  c.clip(p)
  c.translate(x,y)
  c.rotate(angle)
  c.scale(w,h)
  const gradient = c.createRadialGradient(-.32,-.45,.04,0,0,1.08)
  colors.forEach((color,i) => gradient.addColorStop([0,.52,.79,.94,1][i],color))
  c.fillStyle = gradient
  c.fillRect(-3,-3,6,6)
  c.restore()
}

function ball(c: Brush, x: number, y: number, w: number, h: number, colors: Palette, tilt = 0) {
  soft(c,oval(x,y,w,h,tilt),x,y,w,h,colors,tilt)
}

function glow(c: Brush, x: number, y: number, w: number, h: number, color: string) {
  c.save()
  c.translate(x,y)
  c.scale(w,h)
  const light = c.createRadialGradient(0,0,0,0,0,1)
  light.addColorStop(0,color)
  light.addColorStop(1,color.slice(0,7)+'00')
  c.fillStyle = light
  c.fillRect(-1,-1,2,2)
  c.restore()
}

function star(c: Brush, x: number, y: number, r: number, colors: Palette) {
  c.save()
  c.translate(x,y)
  c.scale(r,r)
  const shape = new Path2D('M-.13 -.89Q0 -1.1 .13 -.89L.4 -.39L.91 -.12Q1.1 0 .91 .12L.4 .39L.13 .89Q0 1.1 -.13 .89L-.4 .39L-.91 .12Q-1.1 0 -.91 -.12L-.4 -.39Z')
  soft(c,shape,0,0,.97,.97,colors)
  fill(c,new Path2D('M0 0L0 -.93L-.4 -.39L-.92 0Z'),'#ffffff65')
  fill(c,new Path2D('M0 0L.92 0L.4 .39L0 .94Z'),'#99440024')
  c.restore()
}

// Bake the cloth grain once per part. Instances share the small transparent textures.
function layer(x: number, y: number, w: number, h: number, paint: Paint): Paint {
  const canvas = document.createElement('canvas')
  const scale = 7
  canvas.width = w*scale
  canvas.height = h*scale
  const c = canvas.getContext('2d')!
  c.scale(scale,scale)
  c.translate(-x,-y)
  paint(c)
  const pixels = c.getImageData(0,0,canvas.width,canvas.height)
  const data = pixels.data
  let seed = 787
  for (let i=0; i<data.length; i+=4) {
    if (!data[i+3]) continue
    seed = (Math.imul(1664525,seed)+1013904223)>>>0
    const grain = 15*(seed/4294967296-.5)
    for (let k=0;k<3;k++) data[i+k] += grain
  }
  c.putImageData(pixels,0,0)
  return ctx => ctx.drawImage(canvas,x,y,w,h)
}

function textures(def: AvatarDefinition) {
  const [tail,lamp,left,right,sprout,body,footL,footR,head] =
    def.body.path.match(/M[^Z]+Z/g)!.map(d => new Path2D(d))
  const scarf = (cloth: Palette) => layer(25,50,56,23,c => {
    ball(c,70,61,8,3.3,cloth,-.27)
    ball(c,70,65,8,3.3,cloth,.58)
    ball(c,51,60,21.5,5.3,cloth,.04)
    ball(c,66,61.6,4.7,4.3,cloth)
    glow(c,59,63,7,6,'#021b2cbd')
    star(c,59,62.5,5.7,gold)
  })
  return {
    tail: layer(4,49,33,37,c => {
      soft(c,tail,20,66,14,18,teal)
      glow(c,15.5,66,11,11,'#ffd833bc')
      soft(c,lamp,15.5,66,7.5,7.5,gold)
      glow(c,15.5,66,6,6,'#fff469')
      star(c,15.5,66.5,5,['#ffffff','#fffed7','#fffbb4','#ffdc53','#fff5b4'])
      for (const side of [-1,1]) ball(c,15.5+side*2.4,60,4,1.8,teal,side*.5)
    }),
    ears: layer(5,15,90,39,c => {
      for (const side of [-1,1]) {
        soft(c,side<0?left:right,50+side*29,33,14,17,teal)
        ball(c,50+side*27.3,41,9.9,7.55,mint,-side*.34)
        star(c,50+side*34,27,4.3,cream)
        soft(c,new Path2D(side<0?'M23 28Q29 33 39 30L31 38Q23 37 23 28Z':'M77 28Q71 33 61 30L69 38Q77 37 77 28Z'),
          50+side*20,32,8,6,cream)
      }
    }),
    body: layer(23,45,54,48,c => {
      soft(c,body,50,69,23.6,22,cream)
      glow(c,50,63,24,13,'#643612c9')
      glow(c,50,84,22,6,'#83421a80')
      for (const side of [-1,1]) {
        glow(c,50+side*11,75,10,12,'#8c4f2b99')
        ball(c,50+side*12,71,5.8,10.2,cream,side*.58)
        soft(c,side<0?footL:footR,50+side*10,84,9,8,cream)
        for (const offset of [-2,2]) {
          glow(c,50+side*10+offset,88,.4,2.4,'#bd805a52')
        }
      }
    }),
    teal: scarf(teal), green: scarf(leaf),
    head: layer(21,20,58,43,c => {
      soft(c,head,50,41,27,19.8,cream)
      glow(c,49,25,6,2,'#ba954366')
    }),
    sprout: layer(29,6,42,24,c => {
      c.save()
      c.clip(sprout)
      c.clip(new Path2D('M29 6H71V22H52Q52 25 50 25Q48 25 48 22H29Z'))
      soft(c,sprout,50,17,18,10,leaf)
      soft(c,new Path2D('M30 7H50V21H30Z'),41,15,9.2,4.8,leaf,.27)
      soft(c,new Path2D('M50 6H71V21H50Z'),59.5,14,9.2,5.4,leaf,-.45)
      fill(c,new Path2D('M49 26Q49 15 38 15Q47 13 50 20Q54 13 62 12Q53 14 51 26Z'),'#467e2cb0')
      c.restore()
    })
  }
}

function eye(c: Brush, eye: SurfaceEye, x: number, y: number) {
  const { mark,dx,dy } = eye
  c.save()
  c.translate(x+dx,y+dy)
  c.scale(1.2,.68)
  c.translate(-x,-y)
  const ink = '#151b31'
  if (mark.shape==='pill') {
    const cy = mark.y+mark.height/2
    ball(c,x,cy,mark.width/2,mark.height/2,['#414665','#191d36','#111324','#080b16','#35354c'])
    if (mark.height>6) {
      fill(c,oval(x-.78,cy-mark.height*.23,1.06,mark.height*.16),'#fffefa')
      fill(c,oval(x+1,cy+mark.height*.23,.54,.92),'#a0cce8')
    }
  } else if (mark.shape==='arc') {
    c.lineWidth = mark.strokeWidth*.76
    c.strokeStyle = ink
    c.lineCap = 'round'
    c.stroke(new Path2D(mark.d))
  } else fill(c,new Path2D(mark.d),ink)
  c.restore()
}

let cached: ReturnType<typeof textures> | undefined
export type Activity = 'idle' | 'thinking' | 'working' | 'celebrate'

export function drawXingya(c: Brush, def: AvatarDefinition, frame: AvatarFrame,
  activity: Activity, time: number, green: boolean) {
  const parts = cached ??= textures(def)
  const { view, eyes } = frame.surface
  const yaw = view.sY*.63, pitch = (view.sP-.14)*.54
  // Orthographic projection of layers at different depths, around the neck.
  function part(z: number, draw: Paint, angle=0, x=50, y=55) {
    c.save()
    c.translate(x+z*yaw,y-z*pitch)
    c.rotate(angle)
    c.scale(Math.sqrt(1-yaw*yaw),Math.sqrt(1-pitch*pitch))
    c.translate(-x,-y)
    draw(c)
    c.restore()
  }

  glow(c,49,91.3,32,3.8,'#6237124d')
  c.save()
  c.transform(...frame.root)
  part(-5,parts.tail,.045*Math.sin(time*2.5),31,78)
  part(-6,parts.ears)
  part(0,parts.body)
  part(5,green?parts.green:parts.teal)
  part(4,parts.head)
  part(7,parts.sprout,.05*Math.sin(time*2.6)+yaw*.18,50,24)
  part(17,c => {
    const { x,y,spacing } = def.eyes
    for (const side of [-1,1]) {
      glow(c,x+side*16,47,5.8,4.5,'#ff946bcf')
      eye(c,eyes[side<0?0:1],x+side*spacing/2,y)
    }
    c.strokeStyle='#2d2330'
    c.lineCap='round'
    c.lineWidth=1.05
    c.stroke(new Path2D('M46.7 45.1Q47.8 47.6 50 45.4Q52.2 47.6 53.3 45.1'))
    if (activity==='working') fill(c,oval(50,46.6,1.65,1.1+.75*Math.sin(time*16)),'#9d5047')
  })
  c.restore()
  if (activity==='thinking') {
    for (let i=0;i<3;i++) ball(c,72+i*6,12-1.6*Math.sin(time*5-i),1.85,1.85,teal)
  }
  if (activity==='celebrate') {
    for (let i=0;i<8;i++) {
      const a = i*Math.PI/4+time*.6
      star(c,50+44*Math.cos(a),47+40*Math.sin(a),2.6+1.3*Math.sin(6*time+i),i%2?gold:leaf)
    }
  }
}
