// One-time import for the supplied untinted Trimesh turnaround, not a generic
// operation on GLBs. A replacement PBR asset bypasses this script entirely.
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import * as THREE from 'three'

const source=fs.readFileSync('public/models/20261218025144_61495083.glb')
if(createHash('sha256').update(source).digest('hex')!=='f038071f76eb27bada69046d5582afcd46acfe4aff1cc515e709715c3acccbde')
  throw Error('Unexpected source. Component IDs apply only to the supplied three-view scan.')
const length=source.readUInt32LE(12)
const input=JSON.parse(source.subarray(20,20+length))
function read(i,Type) {
  const a=input.accessors[i],b=input.bufferViews[a.bufferView]
  return new Type(source.buffer,source.byteOffset+28+length+(b.byteOffset||0)+(a.byteOffset||0),a.count*(a.type==='VEC3'?3:1))
}
const pos=read(1,Float32Array),idx=read(0,Uint32Array)
const parent=Array.from({length:pos.length/3},(_,i)=>i)
function find(i){if(parent[i]!==i)parent[i]=find(parent[i]);return parent[i]}
for(let k=0;k<idx.length;k+=3){
  const a=find(idx[k])
  parent[find(idx[k+1])]=a
  parent[find(idx[k+2])]=a
}
const groups=new Map()
for(let i=0;i<parent.length;i++){
  const r=find(i)
  if(!groups.has(r))groups.set(r,[])
  groups.get(r).push(i)
}
const parts=[...groups.values()].sort((a,b)=>b.length-a.length)

// Atlas coordinates are in the 1920 × 819 turnaround. Sample plain swatches
// for side walls, preserving the authored features only on their own surfaces.
const patches={
  vanilla:[1564,301,89,45], dark:[1302,271,34,63], mint:[146,341,43,33],
  leaf:[312,161,30,19], gold:[415,502,15,14], amber:[101,557,32,31],
  scarf:[314,496,52,12], pale:[1561,396,80,28]
}
const pieces=[
 [2,'Sprout','leaf'],[5,'Scarf','scarf'],[7,'Tail','dark'],[14,'Head','vanilla'],
 [18,'EarL','dark'],[19,'EarR','dark'],[21,'TuftR','vanilla'],[22,'TuftL','vanilla'],
 [24,'BowLow','scarf'],[26,'Body','vanilla'],[29,'BowHigh','scarf'],
 [31,'EarStarR','vanilla'],[33,'EarStarL','vanilla'],[34,'Brooch','gold'],
 [35,'LanternCap','dark'],[38,'InnerEarR','mint'],[39,'InnerEarL','mint'],
 [44,'FootL','pale'],[46,'FootR','pale'],[48,'ArmR','vanilla'],[49,'ArmL','vanilla'],
 [50,'LanternGlobe','amber'],...[60,61,62,63].map(i=>[i,'Calyx'+i,'dark'])
]
const out={
 asset:{version:'2.0',generator:'Xingya turnaround import'},scene:0,scenes:[{nodes:[]}],
 nodes:[],meshes:[],materials:[],buffers:[],bufferViews:[],accessors:[],textures:[{source:0}],images:[]
}
const chunks=[]
let cursor=0
function block(bytes) {
  const start=cursor,pad=(4-bytes.byteLength%4)%4
  chunks.push(Buffer.from(bytes.buffer,bytes.byteOffset,bytes.byteLength),Buffer.alloc(pad))
  cursor+=bytes.byteLength+pad
  return out.bufferViews.push({buffer:0,byteOffset:start,byteLength:bytes.byteLength})-1
}
function attribute(values,size,box){
  const accessor={bufferView:block(new Float32Array(values)),componentType:5126,
    count:values.length/size,type:size===3?'VEC3':'VEC2'}
  if(box)Object.assign(accessor,{min:box.min.toArray(),max:box.max.toArray()})
  return out.accessors.push(accessor)-1
}
out.images.push({bufferView:block(fs.readFileSync('companion/assets/xingya-turnaround.png')),mimeType:'image/png'})
for(const [id,name,patch] of pieces){
  const vertices=parts[id],lookup=new Map(vertices.map((v,i)=>[v,i]))
  const positions=vertices.flatMap(i=>[pos[i*3]+.3575,pos[i*3+1],pos[i*3+2]+.035])
  const triangles=[]
  for(let i=0;i<idx.length;i+=3) if(lookup.has(idx[i])) {
    triangles.push(lookup.get(idx[i]),lookup.get(idx[i+1]),lookup.get(idx[i+2]))
  }
  const original=new THREE.BufferGeometry()
  original.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
  original.setIndex(triangles)
  original.computeVertexNormals()
  original.computeBoundingBox()
  const box=original.boundingBox
  const geo=original.toNonIndexed()
  const {position,normal}=geo.attributes
  const uv=[]
  for(let i=0;i<position.count;i+=3){
    const front=name==='Head' && (position.getZ(i)+position.getZ(i+1)+position.getZ(i+2))/3>.064
    for(let j=i;j<i+3;j++){
      const x=position.getX(j),y=position.getY(j)
      const [cx,cy,rx,ry]=patches[patch]
      const sx=(x-box.min.x)/(box.max.x-box.min.x)*2-1
      const sy=(y-box.min.y)/(box.max.y-box.min.y)*2-1
      let u=cx+sx*rx,v=cy-sy*ry
      if(front) {
        u=367+x*1520
        v=342-(y-.234)*1510
      } else if(name==='Sprout'){
        u=(sx<0?295:438)+sx*19
        v=(sx<0?168:137)-sy*15
      }
      uv.push(u/1920,v/819)
    }
  }
  const material=out.materials.push({name, pbrMetallicRoughness:{
    baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:patch==='amber'?.31:.91
  }})-1
  const attributes={POSITION:attribute(position.array,3,box),NORMAL:attribute(normal.array,3),TEXCOORD_0:attribute(uv,2)}
  const mesh=out.meshes.push({name,primitives:[{attributes,material}]})-1
  out.scenes[0].nodes.push(out.nodes.push({name,mesh})-1)
}
out.buffers.push({byteLength:cursor})
const json=Buffer.from(JSON.stringify(out))
const meta=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)])
const header=Buffer.alloc(20),binary=Buffer.alloc(8)
header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(28+meta.length+cursor,8)
header.writeUInt32LE(meta.length,12);header.write('JSON',16)
binary.writeUInt32LE(cursor);binary.writeUInt32LE(0x004e4942,4)
const path='public/models/xingya.glb'
fs.writeFileSync(path,Buffer.concat([header,meta,binary,...chunks]),{flag:'wx'})
console.log(path,out.meshes.length,'parts',fs.statSync(path).size,'bytes')
