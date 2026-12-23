import * as T from 'three'
import { fabrics, fuzz as addFibres, softDisc } from './plush'

// Reference sheet: 100 image pixels = one model unit, feet at y=0, face toward +Z.
type Parent = T.Object3D
type XYZ = [number,number,number]
type Section = [number,number,number,number,number] // height, centre x, half width, z, half depth

function attach<P extends Parent>(parent:Parent,child:P,x=0,y=0,z=0) {
  child.position.set(x,y,z)
  parent.add(child)
  return child
}
function bone(parent:Parent,name:string,...xyz:XYZ) {
  const joint = attach(parent,new T.Bone(),...xyz)
  joint.name = name
  return joint
}

function solid(parent:Parent,geometry:T.BufferGeometry,mat:T.Material,at:XYZ=[0,0,0]) {
  const mesh = attach(parent,new T.Mesh(geometry,mat),...at)
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}
function round(parent:Parent,mat:T.Material,at:XYZ,radii:XYZ) {
  const mesh = solid(parent,new T.SphereGeometry(1,28,20),mat,at)
  mesh.scale.set(...radii)
  return mesh
}
function curve(parent:Parent,mat:T.Material,points:XYZ[],r:number) {
  const path = new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
  return solid(parent,new T.TubeGeometry(path,32,r,10,false),mat)
}

// Smooth, closed elliptical sections. The centre line can bend in both X and Z.
function loft(parent:Parent,mat:T.Material,sections:Section[]) {
  const positions:number[] = [], indices:number[] = [], uv:number[]=[]
  const sides=40, rows=36
  const channels = sections[0].map((_,i)=>sections.map(s=>s[i]))
  for (let j=0;j<=rows;j++) {
    const t=j/rows*(sections.length-1)
    const k=Math.min(Math.floor(t),sections.length-2)
    const [y,x,w,z,d] = channels.map(a=>{
      const u=t-k, p=a[k], q=a[k+1]
      const v=(q-a[Math.max(0,k-1)])/2, w=(a[Math.min(a.length-1,k+2)]-p)/2
      return p+u*(v+u*(3*(q-p)-2*v-w+u*(2*(p-q)+v+w)))
    })
    for (let i=0;i<=sides;i++) {
      const theta=i*2*Math.PI/sides
      positions.push(x+w*Math.cos(theta),y,z+d*Math.sin(theta))
      uv.push(i/sides,j/rows)
      if (j===rows || i===sides) continue
      const a=j*(sides+1)+i, b=a+1
      indices.push(a,a+sides+1,b,b,a+sides+1,b+sides+1)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const normals=geo.attributes.normal
  for(let j=0;j<=rows;j++) {
    const a=j*(sides+1),b=a+sides
    const n=new T.Vector3().fromBufferAttribute(normals,a)
      .add(new T.Vector3().fromBufferAttribute(normals,b)).normalize()
    normals.setXYZ(a,n.x,n.y,n.z)
    normals.setXYZ(b,n.x,n.y,n.z)
  }
  return solid(parent,geo,mat)
}

function sparkle(parent:Parent,mat:T.Material,at:XYZ,r:number) {
  const s = new T.Shape()
  s.moveTo(0,1)
  for (let i=0;i<4;i++) {
    const a=i*Math.PI/2
    const point=(x:number,y:number)=>new T.Vector2(x*Math.cos(a)+y*Math.sin(a),y*Math.cos(a)-x*Math.sin(a))
    const p=point(.24,.95),q=point(.18,.28),end=point(.98,.09)
    s.bezierCurveTo(p.x,p.y,q.x,q.y,end.x,end.y)
    const tip=point(1,0)
    s.lineTo(tip.x,tip.y)
  }
  const geometry = new T.ExtrudeGeometry(s,{depth:.12,bevelThickness:.12,bevelSize:.1,bevelSegments:4,curveSegments:10})
  const mesh=solid(parent,geometry,mat,at)
  mesh.scale.setScalar(r)
  return mesh
}

// A padded, four-lobed satin stitch. The centre seam and ribs rise above
// the cloth, so the highlight travels across the badge during a turn.
function badge(parent:Parent,mat:T.Material,at:XYZ,r:number) {
  const geo=new T.SphereGeometry(1,88,32)
  const pos=geo.attributes.position
  for(let i=0;i<pos.count;i++) {
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    const angle=Math.atan2(y,x)
    const k=.535+.495*Math.pow(Math.cos(angle*2),4)
    const ridge=.115*Math.abs(Math.cos(angle*2))*Math.hypot(x,y)
    const thread=.017*Math.cos(102*Math.max(Math.abs(x),Math.abs(y)))
    pos.setXYZ(i,x*k,y*k,z*(.34+ridge+thread))
  }
  geo.computeVertexNormals()
  const mesh=solid(parent,geo,mat,at)
  mesh.scale.setScalar(r)
  return mesh
}

function arm(body:Parent,mat:T.Material,side:number,density:number) {
  const shoulder=bone(body,side<0?'rightArm':'leftArm',side*1.03,2.08,0)
  const elbow=bone(shoulder,shoulder.name+'Elbow',0,-.58,0)
  const geo=new T.CapsuleGeometry(.384,.63,12,24).translate(0,-.48,0)
  const vertices=geo.attributes.position
  for(let i=0;i<vertices.count;i++) {
    const girth=1+.15*Math.cos((vertices.getY(i)+.42)*3.4)
    vertices.setX(i,vertices.getX(i)*girth)
    vertices.setZ(i,vertices.getZ(i)*girth)
  }
  geo.computeVertexNormals()
  const ids:number[]=[], weights:number[]=[]
  for (let i=0;i<geo.attributes.position.count;i++) {
    const w=T.MathUtils.smoothstep(-geo.attributes.position.getY(i),.29,.87)
    ids.push(0,1,0,0)
    weights.push(1-w,w,0,0)
  }
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4))
  geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
  const mesh=attach(shoulder,new T.SkinnedMesh(geo,mat))
  mesh.castShadow=mesh.receiveShadow=true
  mesh.frustumCulled=false
  body.updateWorldMatrix(true,true)
  mesh.bind(new T.Skeleton([shoulder,elbow]))
  mesh.userData.part='arm'
  addFibres(mesh,Math.round(14300*density),'#ffefd9',.077,'arm')
  return {shoulder,elbow,side}
}

export function buildXingya(green=false,density=1) {
  function fuzz(mesh:T.Mesh,count:number,color:string,length?:number,region?:string) {
    addFibres(mesh,Math.round(count*density),color,length,region)
  }
  const root=new T.Group()
  const body=bone(root,'spine',0,0,0)
  const head=bone(body,'head',0,3.72,0)
  const sprout=bone(head,'sprout',0,1.21,0)
  const tail=bone(body,'tail',0,.84,-1.07)
  head.userData.part='head'
  tail.userData.part='lantern'
  sprout.userData.part='sprout'
  const {cloth:fabric}=fabrics()
  const cream=fabric('#fae8d0','#ffe7cd'), teal=fabric('#004f52','#82bcb3')
  const mint=fabric('#a0ccb6','#d4ffdc'), leaf=fabric('#8db74a','#e4f9a4')
  const cloth=fabric(green?'#438954':'#00565c','#87c9c8')
  const vein=fabric('#7fa13e','#b9e36b')
  const gold=fabric('#ffb522','#ffdf7d',true), blush=fabric('#ffac78','#ffe0c0',true)
  const ivory=fabric('#fff1d8','#fff2cf',true)
  const ink=fabric('#10152a','#575778',true), white=new T.MeshBasicMaterial({color:0xfffff8})
  const glow=new T.MeshStandardMaterial({color:0xffdc65,emissive:0xfff6bd,emissiveIntensity:2.6})
  const glass=new T.MeshPhysicalMaterial({
    color:0xfff1c1,transmission:.9,ior:1.48,thickness:.6,roughness:.08,
    attenuationColor:0xffb21c,attenuationDistance:.65,clearcoat:1,clearcoatRoughness:.07,
    envMapIntensity:1.42,emissive:0xf58900,emissiveIntensity:.17
  })
  const belly=cream.clone()
  belly.vertexColors=true
  const torso=loft(body,belly,[
    [0,0,0,0,0],[.025,0,.95,0,.86],[.15,0,1.32,0,1.11],[.53,0,1.58,0,1.34],
    [1.05,0,1.62,0,1.42],[1.57,0,1.45,0,1.31],[2.08,0,1.16,0,1.05],
    [2.41,0,.78,0,.8],[2.49,0,0,0,0]
  ])
  // Occlusion under the folded paws, feet and scarf on the seated body.
  const surface=torso.geometry.attributes.position
  const shade=[]
  for(let i=0;i<surface.count;i++) {
    const x=Math.abs(surface.getX(i)),y=surface.getY(i),z=surface.getZ(i)
    const paw=Math.exp(-4*((x-.65)**2+(y-1.42)**2+(z-1.23)**2))
    const foot=Math.exp(-5*((x-.88)**2+(y-.47)**2+(z-1.08)**2))
    const a=1-.39*paw-.38*foot-.43*T.MathUtils.smoothstep(y,1.62,2.18)
    shade.push(a,a**1.16,a**1.32)
  }
  torso.geometry.setAttribute('color',new T.Float32BufferAttribute(shade,3))
  torso.userData.part='body'
  fuzz(torso,47900,'#fce9d3',.085,'belly')
  const face=loft(head,cream,[
    [-1.29,0,0,0,0],[-1.24,0,1,0,1],[-1.1,0,1.49,0,1.34],[-.77,0,1.731,0,1.56],
    [-.35,0,1.70,0,1.59],[.14,0,1.49,0,1.48],[.61,0,1.2,0,1.22],
    [1.02,0,.81,0,.86],[1.24,0,.42,0,.48],[1.3,0,0,0,0]
  ])
  face.userData.part='head'
  fuzz(face,67500,'#fff1dd',.08,'face')
  const eyes = [], ears = []
  for (const side of [-1,1]) {
    const foot=round(body,cream,[side*.902,.381,1.047],[.612,.479,.693])
    foot.rotation.y=side*.12
    fuzz(foot,13300,'#fae8d2',.123)
    for(const d of [-1,1]) {
      curve(foot,ivory,[[d*.24,.04,.969],[d*.235,.26,.932],[d*.214,.45,.868]],.014)
    }
    const ear=bone(head,side<0?'earR':'earL',side*1.108,.23,-.44)
    ear.userData.part='ear'
    ears.push(ear)
    const outer=loft(ear,teal,[
      [-.89,.94,0,0,0],[-.81,.92,.49,0,.25],[-.48,.91,.93,0,.41],
      [.06,.98,1.1,0,.47],[.58,.94,1.15,0,.45],[.81,1.21,.83,0,.41],
      [1.04,1.39,.57,0,.36],[1.58,1.45,.32,0,.24],[1.76,1.44,.17,0,.14],[1.81,1.44,0,0,0]
    ])
    outer.userData.part='ear'
    outer.scale.x=side
    fuzz(outer,25200,'#004448',.073)
    const pad=round(ear,mint,[side*1.03,-.18,.31],[.76,.64,.295])
    pad.rotation.z=side*.12
    fuzz(pad,11300,'#aad1b8',.105)
    badge(ear,ivory,[side*1.43,.98,.403],.313)
    const tuft=loft(ear,cream,[
      [.08,.4,0,.54,0],[.16,.43,.29,.54,.17],[.42,.49,.44,.54,.22],
      [.59,.67,.29,.54,.16],[.83,.92,0,.54,0]
    ])
    tuft.scale.x=side
    fuzz(tuft,2900,'#fff0da',.055)
    const socket=attach(head,new T.Group(),side*.71,-.024,1.392)
    socket.rotation.y=side*.42
    socket.rotation.x=-.24
    const pupil=attach(socket,new T.Group())
    round(pupil,ink,[0,0,0],[.251,.374,.126])
    round(pupil,white,[-.052,.12,.112],[.085,.112,.036])
    round(pupil,white,[.059,-.12,.103],[.032,.039,.017])
    const smile=curve(socket,ink,[[-.228,-.027,.012],[-.117,.075,.028],[0,.112,.029],[.117,.075,.028],[.228,-.027,.012]],.045)
    eyes.push({socket,pupil,smile})
    const cheek=round(head,blush,[side*1.146,-.441,1.244],[.236,.212,.068])
    cheek.rotation.y=side*.67
    fuzz(cheek,1900,'#ffae7b',.105)
    const bud=round(sprout,leaf,[side*.684,side>0?.742:.584,0],[.728,.339,.323])
    const points=bud.geometry.attributes.position
    for(let i=0;i<points.count;i++) {
      const x=points.getX(i),y=points.getY(i)
      points.setY(i,y*(1+side*x*.27)+.17-.76*x*x)
      points.setZ(i,points.getZ(i)+.22*x*x)
    }
    bud.geometry.computeVertexNormals()
    fuzz(bud,8400,'#98b855',.13,'leaf')
    curve(bud,vein,[[side*-.89,-.28,.61],[side*-.54,-.075,.92],[0,.06,1],[side*.48,-.05,.924],[side*.84,-.26,.699]],.027)
    bud.rotation.z=side*(side>0?.56:.33)
    bud.userData.part='sprout'
    curve(sprout,leaf,[[0,-.05,0],[side*.045,.32,0],[side*.38,.55,0]],.095)
  }
  const mouth=curve(head,ink,[[-.236,-.18,1.566],[-.19,-.26,1.582],[-.09,-.26,1.59],[0,-.195,1.58],[.09,-.26,1.59],[.19,-.26,1.582],[.236,-.18,1.566]],.028)
  mouth.position.z=.036
  const talking=round(head,ink,[0,-.259,1.618],[.105,.082,.035])
  const arms=[arm(body,cream,-1,density),arm(body,cream,1,density)]
  for (const y of [2.22,2.405]) {
    const band=solid(body,new T.TorusGeometry(1.115,.153,14,56),cloth,[0,y,0])
    band.rotation.x=Math.PI/2
    band.rotation.y=y>2.3?.016:-.064
    fuzz(band,12400,green?'#44784d':'#005356',.058,'scarf')
  }
  const knot=round(body,cloth,[.94,2.25,.83],[.325,.275,.27])
  fuzz(knot,2100,green?'#43774d':'#005356',.125,'scarf')
  for (const i of [-1,1]) {
    const end=round(body,cloth,[1.32,2.26+i*.23,.6],[.57,.221,.22])
    end.rotation.z=i*.44
    fuzz(end,3100,green?'#43774d':'#005356',.104,'scarf')
  }
  badge(body,gold,[.511,2.256,1.361],.356).rotation.y=.29
  const vine=curve(tail,teal,[[0,0,0],[-.82,-.086,-.24],[-1.57,.25,-.42],[-1.66,1.42,-.54],[-1.98,1.82,-.65],[-2.39,1.76,-.72],[-2.58,1.39,-.78]],.091)
  fuzz(vine,3850,'#005456',.034)
  const lantern=attach(tail,new T.Group(),-2.58,.86,-.78)
  const globe=round(lantern,glass,[0,0,0],[.578,.578,.578])
  globe.userData.part='lantern'
  globe.castShadow=globe.receiveShadow=false
  const core=sparkle(lantern,glow,[0,0,-.025],.246)
  core.scale.z=.66
  // The rear of the globe catches the light behind the star. Draw it in the
  // opaque pass so the outer glass refracts it even on a transparent page.
  const caustic=new T.ShaderMaterial({
    side:T.BackSide,
    vertexShader:`varying vec3 n;
      void main(){n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 n;
      void main(){
        vec3 v=normalize(n);
        float d=abs(v.z);
        vec3 amber=mix(vec3(.18,.036,.001),vec3(.97,.48,.008),smoothstep(.45,.975,d));
        float ring=exp(-pow(abs(d-.69)*24.,2.));
        float center=pow(d,16.);
        amber+=vec3(1.,.89,.29)*(ring*(1.15-.94*v.y)+1.52*center);
        gl_FragColor=vec4(amber,1.);
        #include <colorspace_fragment>
      }`
  })
  const lining=round(lantern,caustic,[0,0,0],[.538,.538,.538])
  lining.castShadow=false
  lining.userData.part='lantern'
  core.castShadow=false
  core.userData.part='lantern'
  const lamp=attach(lantern,new T.PointLight(0xffac35,.55,2.5,2))
  const halo=attach(lantern,new T.Sprite(new T.SpriteMaterial({
    map:softDisc(),color:0xffb214,transparent:true,opacity:.32,depthWrite:false
  })))
  halo.scale.setScalar(1.7)
  halo.raycast=()=>{}
  for (let i=0;i<6;i++) {
    const axis=attach(lantern,new T.Group())
    axis.rotation.y=i*Math.PI/3
    round(axis,teal,[0,.46,.212],[.134,.115,.31]).rotation.x=.54
  }
  const dots=[0,1,2].map(i=>round(head,teal,[1.42+.32*i,1.76,0],[.095,.095,.095]))
  const sparks=Array.from({length:12},(_,i)=>sparkle(root,i%2?gold:leaf,[0,0,0],.12))
  return {root,body,head,sprout,tail,ears,eyes,mouth,talking,arms,dots,sparks,glow,lamp,halo}
}

export type Rig = ReturnType<typeof buildXingya>
