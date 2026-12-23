import * as T from 'three'

function randomSequence() {
  let x=7113
  return () => (x=Math.imul(x,1664525)+1013904223>>>0)/4294967296
}

// Tileable thread heights. Stitching follows parallel rows, the pile has a
// slight directional nap. Keep the CPU canvases across mounts, never GL handles.
function swatch(stitched:boolean) {
  const n=256, rand=randomSequence()
  const height=new Float32Array(n*n)
  const idx=(x:number,y:number)=>(y&255)*n+(x&255)
  for(let i=0;i<(stitched?6600:24000);i++) {
    const x=rand()*n,y=rand()*n,angle=stitched?.28:(rand()-.5)*1.8
    const length=stitched?18:3+rand()*9
    const amp=rand()-.43
    for(let j=0;j<length;j++) {
      const u=Math.floor(x+Math.sin(angle)*j),v=Math.floor(y+Math.cos(angle)*j)
      height[idx(u,v)]+=amp*Math.sin(Math.PI*j/length)
    }
  }
  const make=()=>{
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=n
    const ctx=canvas.getContext('2d')!
    const image=ctx.createImageData(n,n)
    return {canvas,ctx,image}
  }
  const normal=make(),roughness=make(),albedo=make()
  for(let y=0;y<n;y++) for(let x=0;x<n;x++) {
    const i=idx(x,y)*4
    const h=height[i/4]
    const dx=height[idx(x-1,y)]-height[idx(x+1,y)]+(stitched?.8*Math.sin(2*Math.PI*(x-y/4)/8):0)
    const dy=height[idx(x,y-1)]-height[idx(x,y+1)]
    const len=Math.hypot(dx,dy,1.35)
    normal.image.data.set([128+127*dx/len,128+127*dy/len,128+127*1.35/len,255],i)
    const v=245+h*12, a=237+h*22
    roughness.image.data.set([v,v,v,255],i)
    albedo.image.data.set([a,a,a,255],i)
  }
  return [normal,roughness,albedo].map(({canvas,ctx,image})=>{
    ctx.putImageData(image,0,0)
    return canvas
  })
}

let pile:HTMLCanvasElement[],stitches:HTMLCanvasElement[]
export function fabrics() {
  pile??=swatch(false)
  stitches??=swatch(true)
  function maps(images:HTMLCanvasElement[],x:number,y:number) {
    const [normalMap,roughnessMap,map]=images.map(image=>{
      const texture=new T.CanvasTexture(image)
      texture.wrapS=texture.wrapT=T.RepeatWrapping
      texture.repeat.set(x,y)
      texture.anisotropy=4
      return texture
    })
    return {normalMap,roughnessMap,map}
  }
  const fabric=maps(pile,3,1.5),thread=maps(stitches,1.4,1)
  function cloth(color:string,sheenColor:string,embroidered=false) {
    return new T.MeshPhysicalMaterial({
      color,roughness:embroidered?.89:.93,metalness:0,sheen:1,
      sheenRoughness:embroidered?.46:.56,sheenColor,
      ...(embroidered?thread:fabric),
      normalScale:new T.Vector2().setScalar(embroidered?.46:.37)
    })
  }
  return {cloth}
}

// A tapered triangle per fibre. Roots and normals are sampled on the actual
// surface. Only the triangle width faces the camera; its comb and tip are in
// model space, so the fur stays attached when viewed from behind or bent.
export function fuzz(mesh:T.Mesh,count:number,color:string,length=.076,region='pile') {
  const {position,normal}=mesh.geometry.attributes
  const index=mesh.geometry.index!
  const rand=randomSequence()
  const roots=new Float32Array(count*3),normals=new Float32Array(count*3)
  const styles=new Float32Array(count*4)
  const p=new T.Vector3(),n=new T.Vector3(),v=new T.Vector3()
  const areas=new Float32Array(index.count/3)
  let total=0
  for(let j=0;j<areas.length;j++){
    p.fromBufferAttribute(position,index.getX(3*j))
    n.fromBufferAttribute(position,index.getX(3*j+1)).sub(p)
    v.fromBufferAttribute(position,index.getX(3*j+2)).sub(p)
    areas[j]=total+=n.cross(v).length()
  }
  const skin=mesh instanceof T.SkinnedMesh
  const weights=skin?new Float32Array(count*4):null
  const ids=skin?new Uint16Array(count*4):null
  for(let i=0;i<count;i++){
    let lo=0,hi=areas.length-1
    const sample=rand()*total
    while(lo<hi){
      const mid=(lo+hi)>>1
      if (areas[mid]<sample) lo=mid+1
      else hi=mid
    }
    const u=Math.sqrt(rand()),w=u*rand()
    p.setScalar(0); n.setScalar(0)
    for(let j=0;j<3;j++){
      const k=index.getX(lo*3+j), weight=j===0?1-u:j===1?u-w:w
      p.addScaledVector(v.fromBufferAttribute(position,k),weight)
      n.addScaledVector(v.fromBufferAttribute(normal,k),weight)
      if(weights) weights[i*4+1]+=mesh.geometry.attributes.skinWeight.getY(k)*weight
    }
    if(weights && ids) {
      weights[i*4]=1-weights[i*4+1]
      ids[i*4+1]=1
    }
    p.toArray(roots,i*3)
    n.normalize().toArray(normals,i*3)
    // Nearby hairs share a direction but vary in length and reflectance.
    const swirl=Math.sin(11*p.x+3*p.y+1.6*Math.sin(8*p.z))*.21+Math.cos(15*p.y)*.13
    const bend=region==='leaf'?.9:region==='scarf'?.81:region==='face'?p.x*.51:0
    styles[i*4]=swirl+bend+(rand()-.5)*.72
    styles[i*4+1]=length*(.56+rand()*.69)
    styles[i*4+2]=.702+rand()*.555
    styles[i*4+3]=.5+rand()*.74
  }
  const g=new T.InstancedBufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,1,0,0,0,1,0],3))
  g.setAttribute('strandRoot',new T.InstancedBufferAttribute(roots,3))
  g.setAttribute('strandNormal',new T.InstancedBufferAttribute(normals,3))
  g.setAttribute('style',new T.InstancedBufferAttribute(styles,4))
  if(weights && ids){
    g.setAttribute('skinWeight',new T.InstancedBufferAttribute(weights,4))
    g.setAttribute('skinIndex',new T.InstancedBufferAttribute(ids,4))
  }
  g.instanceCount=count
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide,
    uniforms:{tint:{value:new T.Color(color)},width:{value:length*.096},
      region:{value:['pile','face','belly','scarf','leaf','arm'].indexOf(region)}},
    vertexShader:`
      #include <common>
      #include <skinning_pars_vertex>
      attribute vec3 strandRoot;
      attribute vec3 strandNormal;
      attribute vec4 style;
      uniform vec3 tint;
      uniform float width;
      uniform int region;
      varying vec3 shade;
      void main(){
        vec3 transformed=strandRoot;
        vec3 objectNormal=strandNormal;
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <skinning_vertex>
        vec3 N=normalize(normalMatrix*objectNormal);
        vec3 local=normalize(objectNormal);
        vec3 comb=vec3(style.x,-.82,.14*sin(9.*strandRoot.y));
        if(region==4 || region==3) comb.y=-.24+.34*sin(5.*strandRoot.x);
        vec3 tangent=comb-local*dot(comb,local);
        if(region==5) tangent+=vec3(.4*style.x,-.24,.18);
        vec3 delta=style.y*(local*.495+tangent*.94);
        vec3 along=mat3(modelViewMatrix)*delta;
        vec3 crosswise=normalize(vec3(-along.y,along.x,.000001));
        vec4 point=modelViewMatrix*vec4(transformed,1.);
        point.xyz+=position.y*along+position.x*crosswise*width*style.w;
        gl_Position=projectionMatrix*point;
        float diffuse=max(0.,dot(N,normalize(vec3(-.55,.78,.65))));
        float rim=pow(1.-abs(N.z),3.);
        float occlusion=1.;
        if(region==1) occlusion*=.71+.29*smoothstep(-1.3,-.64,strandRoot.y);
        if(region==2) {
          occlusion*=1.-.61*smoothstep(1.45,2.13,strandRoot.y);
          vec3 q=vec3(abs(strandRoot.x),strandRoot.yz);
          occlusion*=1.-.55*exp(-4.*dot(q-vec3(.75,1.5,1.25),q-vec3(.75,1.5,1.25)));
          occlusion*=1.-.45*exp(-4.*dot(q-vec3(.9,.45,1.15),q-vec3(.9,.45,1.15)));
        }
        if(region==5) occlusion*=.66+.34*smoothstep(-.07,.29,-strandRoot.y);
        float lobe=(.72+.37*diffuse+.17*N.y+.16*rim);
        shade=tint*vec3(1.,.986,.969)*lobe*occlusion*style.z*(.895+.25*position.y);
        shade+=vec3(.05,.046,.041)*rim*style.z;
      }`,
    fragmentShader:`
      varying vec3 shade;
      void main(){
        gl_FragColor=vec4(shade,1.);
        #include <colorspace_fragment>
      }`
  })
  const hairs=skin?new T.SkinnedMesh(g,mat):new T.Mesh(g,mat)
  if(mesh instanceof T.SkinnedMesh && hairs instanceof T.SkinnedMesh) hairs.bind(mesh.skeleton,mesh.bindMatrix)
  hairs.frustumCulled=false
  hairs.raycast=()=>{}
  hairs.userData.fibres=count
  mesh.add(hairs)
}
export function softDisc() {
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=128
  const c=canvas.getContext('2d')!
  const g=c.createRadialGradient(64,64,0,64,64,64)
  g.addColorStop(0,'#fff')
  g.addColorStop(.48,'rgba(255,255,255,.56)')
  g.addColorStop(1,'rgba(255,255,255,0)')
  c.fillStyle=g
  c.fillRect(0,0,128,128)
  return new T.CanvasTexture(canvas)
}
