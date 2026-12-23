// 把 public/models/xingya.glb 转成 OBJ（含 MTL 与贴图），供 Blender 等第三方工具使用。
// 源 GLB 由 scripts/prepare-model.mjs 生成：26 个部件、单张三视图图集、非索引三角面。
import { readFileSync, writeFileSync } from 'node:fs'

const source = readFileSync('public/models/xingya.glb')
const jsonLength = source.readUInt32LE(12)
const json = JSON.parse(source.subarray(20, 20 + jsonLength).toString('utf8'))
const binStart = 28 + jsonLength
const bin = source.subarray(binStart)

const fields = { VEC3: 3, VEC2: 2, SCALAR: 1 }
function read(accessorIndex) {
  const accessor = json.accessors[accessorIndex]
  const view = json.bufferViews[accessor.bufferView]
  if (accessor.componentType !== 5126) throw Error('Only float accessors are expected')
  if (view.byteStride && view.byteStride !== fields[accessor.type] * 4) throw Error('Strided accessors are not supported')
  // 二进制块已按 4 字节对齐（GLB 的 JSON 块也补齐到 4 的倍数）。
  const start = binStart + (view.byteOffset || 0) + (accessor.byteOffset || 0)
  if (start % 4) throw Error('Unaligned accessor ' + accessorIndex)
  return { array: new Float32Array(source.buffer, source.byteOffset + start, accessor.count * fields[accessor.type]), count: accessor.count }
}

const obj = ['# 伴学星芽 · 3D 模型（由 public/models/xingya.glb 导出）', '# 单位与 glTF 一致：Y 轴向上，身高约 0.39']
const mtl = ['# 伴学星芽 · 材质', '# 所有部件共用同一张三视图图集']
let vertex = 1
let triangles = 0
const parts = []
for (const mesh of json.meshes) {
  const name = mesh.name
  const node = json.nodes.find(n => n.mesh === json.meshes.indexOf(mesh))
  if (node?.translation || node?.rotation || node?.scale || node?.matrix) throw Error('Node transform on ' + name + ' is not supported')
  parts.push(name)
  obj.push('o ' + name)
  mtl.push('newmtl ' + name, 'Ns 0', 'Ka 1 1 1', 'Ks 0 0 0', 'd 1', 'illum 1', 'map_Kd xingya-atlas.png', '')
  for (const primitive of mesh.primitives) {
    if (primitive.indices !== undefined) throw Error('Indexed primitive on ' + name + ' is not supported')
    if (primitive.mode !== undefined && primitive.mode !== 4) throw Error('Non-triangle primitive on ' + name)
    const position = read(primitive.attributes.POSITION)
    const normal = read(primitive.attributes.NORMAL)
    const uv = read(primitive.attributes.TEXCOORD_0)
    if (position.count !== normal.count || position.count !== uv.count) throw Error('Attribute count mismatch on ' + name)
    if (position.count % 3) throw Error('Non-triangle vertex count on ' + name)
    for (let i = 0; i < position.count; i++) {
      obj.push('v ' + position.array[i * 3].toFixed(4) + ' ' + position.array[i * 3 + 1].toFixed(4) + ' ' + position.array[i * 3 + 2].toFixed(4))
    }
    for (let i = 0; i < uv.count; i++) {
      obj.push('vt ' + uv.array[i * 2].toFixed(6) + ' ' + (1 - uv.array[i * 2 + 1]).toFixed(6))
    }
    for (let i = 0; i < normal.count; i++) {
      obj.push('vn ' + normal.array[i * 3].toFixed(5) + ' ' + normal.array[i * 3 + 1].toFixed(5) + ' ' + normal.array[i * 3 + 2].toFixed(5))
    }
    obj.push('usemtl ' + name)
    for (let i = 0; i < position.count; i += 3) {
      const a = vertex + i, b = a + 1, c = a + 2
      obj.push('f ' + a + '/' + a + '/' + a + ' ' + b + '/' + b + '/' + b + ' ' + c + '/' + c + '/' + c)
    }
    vertex += position.count
    triangles += position.count / 3
  }
}

const image = json.images[0]
const imageView = json.bufferViews[image.bufferView]
if (image.mimeType !== 'image/png') throw Error('Expected a PNG atlas')
const png = source.subarray(binStart + (imageView.byteOffset || 0), binStart + (imageView.byteOffset || 0) + imageView.byteLength)

writeFileSync('public/models/xingya.obj', obj.join('\n') + '\n')
writeFileSync('public/models/xingya.mtl', mtl.join('\n'))
writeFileSync('public/models/xingya-atlas.png', png)
console.log('public/models/xingya.obj', parts.length, 'parts', triangles, 'triangles', vertex - 1, 'vertices')
