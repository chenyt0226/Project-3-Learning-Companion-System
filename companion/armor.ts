import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { prefersReducedMotion, requestFrame, subscribeFrames } from 'open-bot-avatar/dom'

export type ArmorState = 'idle' | 'thinking' | 'working' | 'celebrate'
export type ArmorAction = 'wave' | 'salute' | 'repulsor' | 'bow' | 'stretch' | 'squat' | 'present' | 'cheer'
export interface ArmorActionInfo {
  id: ArmorAction
  label: string
  seconds: number
}
export const ARMOR_ACTIONS: readonly ArmorActionInfo[] = [
  { id: 'wave', label: '挥手', seconds: 1.9 },
  { id: 'salute', label: '敬礼', seconds: 1.9 },
  { id: 'repulsor', label: '掌心炮', seconds: 2.1 },
  { id: 'bow', label: '鞠躬', seconds: 1.9 },
  { id: 'stretch', label: '伸懒腰', seconds: 2.1 },
  { id: 'squat', label: '蓄力蹲', seconds: 2.0 },
  { id: 'present', label: '摊手展示', seconds: 1.9 },
  { id: 'cheer', label: '欢呼', seconds: 2.0 },
]
const ACTION_TIME = new Map<ArmorAction, number>(ARMOR_ACTIONS.map(action => [action.id, action.seconds]))

export interface ArmorStage {
  id: string
  name: string
  en: string
  title: string
  move: string
  desc: string
  accent: string
}

export const ARMOR_STAGES: readonly ArmorStage[] = [
  { id: 'iron-egg', name: '铁蛋', en: 'CORE POD', title: '核心胚甲', move: '轻摇', desc: '悬浮的核心胚甲，金色面甲下亮起第一束反应堆微光。', accent: '#e04a35' },
  { id: 'iron-sprout', name: '铁芽', en: 'MARK II', title: '初生战甲', move: '蹦跳', desc: '红金动力甲初次成形，反应堆与眼缝同时点亮。', accent: '#e85c33' },
  { id: 'iron-aero', name: '飞翼', en: 'AERO', title: '空战装甲', move: '振翅', desc: '背部翼片、前臂刃与足底喷口展开，轮廓更轻快。', accent: '#ee9a2a' },
  { id: 'iron-bulwark', name: '重装', en: 'BULWARK', title: '堡垒装甲', move: '重踏', desc: '加厚肩甲、重型护臂与双联推进器，防御力拉满。', accent: '#d43a32' },
  { id: 'iron-nova', name: '星核', en: 'NOVA', title: '聚能装甲', move: '悬浮', desc: '赤金战甲接入星核反应堆，展开金色能量光翼与光环。', accent: '#e8b656' },
  { id: 'iron-apex', name: '天穹', en: 'APEX', title: '完全体战甲', move: '展翼', desc: '三片式光刃、王冠头饰与黄金胸甲全部解锁。', accent: '#f2b23a' },
]

const TAU = Math.PI * 2
const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value))
const ease = (start: number, end: number, time: number) => {
  const step = clamp((time - start) / (end - start))
  return step * step * (3 - 2 * step)
}

/* ------------------------------------------------------------------ */
/* materials and rig geometry                                          */
/* ------------------------------------------------------------------ */

type Mats = {
  red: T.MeshPhysicalMaterial
  redLight: T.MeshPhysicalMaterial
  redDeep: T.MeshStandardMaterial
  gold: T.MeshStandardMaterial
  goldDeep: T.MeshStandardMaterial
  steel: T.MeshStandardMaterial
  dark: T.MeshStandardMaterial
  white: T.MeshPhysicalMaterial
  cyan: T.MeshStandardMaterial
  eye: T.MeshStandardMaterial
  wing: T.MeshBasicMaterial
  wingBright: T.MeshBasicMaterial
  halo: T.MeshBasicMaterial
  haloSoft: T.MeshBasicMaterial
}

function makeMaterials(): Mats {
  const physical = (color: number, metalness: number, roughness: number, clearcoat: number) =>
    new T.MeshPhysicalMaterial({ color, metalness, roughness, clearcoat, clearcoatRoughness: .18, envMapIntensity: 1.25 })
  return {
    red: physical(0xd6171d, .56, .24, .92),
    redLight: physical(0xf2352a, .48, .28, .86),
    redDeep: new T.MeshStandardMaterial({ color: 0x8c1116, metalness: .58, roughness: .34, envMapIntensity: 1.2 }),
    gold: new T.MeshStandardMaterial({ color: 0xffc52e, metalness: .82, roughness: .2, envMapIntensity: 1.5 }),
    goldDeep: new T.MeshStandardMaterial({ color: 0xe09618, metalness: .84, roughness: .25, envMapIntensity: 1.38 }),
    steel: new T.MeshStandardMaterial({ color: 0xd2cec6, metalness: .84, roughness: .27, envMapIntensity: 1.3 }),
    dark: new T.MeshStandardMaterial({ color: 0x231c1d, metalness: .58, roughness: .42, envMapIntensity: 1 }),
    white: physical(0xf2ede3, .3, .22, .92),
    cyan: new T.MeshStandardMaterial({ color: 0xfff2cf, emissive: 0xffa61f, emissiveIntensity: 2.7, metalness: .2, roughness: .2, toneMapped: false }),
    eye: new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0c8, emissiveIntensity: 3.4, metalness: .1, roughness: .2, toneMapped: false }),
    wing: new T.MeshBasicMaterial({ color: 0xffb02e, transparent: true, opacity: .5, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false }),
    wingBright: new T.MeshBasicMaterial({ color: 0xfff2cc, transparent: true, opacity: .78, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false }),
    halo: new T.MeshBasicMaterial({ color: 0xffd35c, transparent: true, opacity: .85, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false }),
    haloSoft: new T.MeshBasicMaterial({ color: 0xffa82a, transparent: true, opacity: .55, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false }),
  }
}

function rbox(w: number, h: number, d: number, r = .06, seg = 3) {
  return new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2, h / 2, d / 2))
}
function sphere(r: number, ws = 28, hs = 18) {
  return new T.SphereGeometry(r, ws, hs)
}
function cyl(rt: number, rb: number, h: number, seg = 24) {
  return new T.CylinderGeometry(rt, rb, h, seg)
}
function torus(r: number, tube: number, radial = 10, tubular = 36) {
  return new T.TorusGeometry(r, tube, radial, tubular)
}
function extrude(shape: T.Shape, depth: number, bevel = .025) {
  const geo = new T.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelSegments: 2, steps: 1,
    bevelSize: bevel, bevelThickness: bevel, curveSegments: 14,
  })
  geo.translate(0, 0, -depth / 2)
  return geo
}

function torsoShape(w: number, h: number) {
  const hw = w / 2, s = new T.Shape()
  s.moveTo(-hw * .64, -h * .5)
  s.lineTo(-hw * .92, -h * .18)
  s.quadraticCurveTo(-hw * 1.04, h * .12, -hw * .96, h * .36)
  s.quadraticCurveTo(-hw * .72, h * .52, 0, h * .54)
  s.quadraticCurveTo(hw * .72, h * .52, hw * .96, h * .36)
  s.quadraticCurveTo(hw * 1.04, h * .12, hw * .92, -h * .18)
  s.lineTo(hw * .64, -h * .5)
  s.quadraticCurveTo(0, -h * .56, -hw * .64, -h * .5)
  return s
}
function pecShape(side: number, w: number, h: number) {
  const hw = w / 2, s = new T.Shape()
  s.moveTo(side * hw * .88, h * .36)
  s.quadraticCurveTo(side * hw * .6, h * .48, side * hw * .2, h * .43)
  s.lineTo(side * hw * .1, h * .04)
  s.lineTo(side * hw * .42, h * 0)
  s.lineTo(side * hw * .86, h * .14)
  s.closePath()
  return s
}
function faceplateShape() {
  const s = new T.Shape()
  s.moveTo(-.26, .24)
  s.quadraticCurveTo(-.22, .36, 0, .37)
  s.quadraticCurveTo(.22, .36, .26, .24)
  s.lineTo(.235, .02)
  s.lineTo(.2, -.22)
  s.quadraticCurveTo(.12, -.37, 0, -.4)
  s.quadraticCurveTo(-.12, -.37, -.2, -.22)
  s.lineTo(-.235, .02)
  s.closePath()
  return s
}
function helmetFaceShape() {
  const s = new T.Shape()
  s.moveTo(0, -.38)
  s.lineTo(.1, -.345)
  s.lineTo(.19, -.245)
  s.lineTo(.238, -.05)
  s.lineTo(.245, .16)
  s.quadraticCurveTo(.215, .3, 0, .33)
  s.quadraticCurveTo(-.215, .3, -.245, .16)
  s.lineTo(-.238, -.05)
  s.lineTo(-.19, -.245)
  s.lineTo(-.1, -.345)
  s.closePath()
  return s
}
function eyeShape(side: number) {
  const s = new T.Shape()
  s.moveTo(side * .23, .068)
  s.lineTo(side * .052, .025)
  s.lineTo(side * .052, -.008)
  s.lineTo(side * .23, .01)
  s.closePath()
  return s
}
function codShape() {
  const s = new T.Shape()
  s.moveTo(-.1, .12)
  s.lineTo(.1, .12)
  s.lineTo(.07, -.11)
  s.lineTo(0, -.17)
  s.lineTo(-.07, -.11)
  s.closePath()
  return s
}
function crestFin(width: number, height: number, length = .3) {
  const s = new T.Shape()
  s.moveTo(-length * .55, 0)
  s.lineTo(length * .45, 0)
  s.lineTo(length * .18, height * .62)
  s.lineTo(-length * .05, height)
  s.lineTo(-length * .28, height * .55)
  s.closePath()
  const geo = extrude(s, width, .018)
  geo.rotateY(Math.PI / 2)
  return geo
}
function wingFinShape(side: number) {
  const s = new T.Shape()
  s.moveTo(0, 0)
  s.lineTo(side * .45, .1)
  s.lineTo(side * .95, .5)
  s.lineTo(side * .84, .62)
  s.lineTo(side * .38, .4)
  s.lineTo(0, .22)
  s.closePath()
  return s
}
function wingFinTrim(side: number) {
  const s = new T.Shape()
  s.moveTo(side * .16, .2)
  s.lineTo(side * .82, .54)
  s.lineTo(side * .76, .6)
  s.lineTo(side * .13, .28)
  s.closePath()
  return s
}
function energyWingShape(side: number, len: number, height: number, offset = 0) {
  const s = new T.Shape()
  s.moveTo(0, offset * .25)
  s.bezierCurveTo(side * len * .22, height * .55, side * len * .62, height * 1.05, side * len, height * .88)
  s.bezierCurveTo(side * len * .7, height * .66, side * len * .4, height * .28, side * len * .08, height * .02)
  s.closePath()
  return s
}
function bladeShape(side: number, len: number, w: number) {
  const s = new T.Shape()
  s.moveTo(0, -w * .5)
  s.lineTo(side * len * .55, -w * .62)
  s.lineTo(side * len, -w * .05)
  s.lineTo(side * len * .68, w * .6)
  s.lineTo(0, w * .48)
  s.closePath()
  return s
}

function makeGlowTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(.24, 'rgba(255,255,255,.72)')
  g.addColorStop(.55, 'rgba(255,255,255,.22)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  return texture
}

interface Spec {
  scale: number
  hover: number
  torsoW: number
  torsoH: number
  depth: number
  shoulderX: number
  armR: number
  pauldronR: number
  legX: number
  legR: number
  bootW: number
  coreR: number
  main: 'red' | 'white'
  crest: 'none' | 'small' | 'fin' | 'broad' | 'horns' | 'crown'
  back: 'none' | 'fins' | 'pods' | 'energy' | 'apex'
  halo: boolean
  jets: boolean
  heavy: boolean
}
const SPECS: readonly Spec[] = [
  { scale: 1.16, hover: .12, torsoW: 0, torsoH: 0, depth: 0, shoulderX: 0, armR: 0, pauldronR: 0, legX: 0, legR: 0, bootW: 0, coreR: .12, main: 'red', crest: 'none', back: 'none', halo: false, jets: true, heavy: false },
  { scale: .93, hover: 0, torsoW: .86, torsoH: 1.0, depth: .36, shoulderX: .57, armR: .10, pauldronR: .21, legX: .22, legR: .145, bootW: .30, coreR: .13, main: 'red', crest: 'small', back: 'none', halo: false, jets: false, heavy: false },
  { scale: .97, hover: .02, torsoW: .92, torsoH: 1.02, depth: .38, shoulderX: .61, armR: .105, pauldronR: .24, legX: .23, legR: .15, bootW: .32, coreR: .15, main: 'red', crest: 'fin', back: 'fins', halo: false, jets: true, heavy: false },
  { scale: 1.0, hover: 0, torsoW: 1.04, torsoH: 1.06, depth: .44, shoulderX: .69, armR: .13, pauldronR: .30, legX: .26, legR: .17, bootW: .37, coreR: .18, main: 'red', crest: 'broad', back: 'pods', halo: false, jets: false, heavy: true },
  { scale: 1.0, hover: .14, torsoW: .94, torsoH: 1.02, depth: .38, shoulderX: .63, armR: .11, pauldronR: .24, legX: .23, legR: .15, bootW: .32, coreR: .20, main: 'red', crest: 'horns', back: 'energy', halo: true, jets: true, heavy: false },
  { scale: 1.04, hover: .07, torsoW: 1.02, torsoH: 1.06, depth: .43, shoulderX: .68, armR: .125, pauldronR: .285, legX: .25, legR: .16, bootW: .36, coreR: .21, main: 'red', crest: 'crown', back: 'apex', halo: true, jets: true, heavy: true },
]

interface WingPart {
  group: T.Group
  side: number
  kind: 'fins' | 'pods' | 'energy' | 'apex'
  angle: number
}
interface Part {
  object: T.Object3D
  homePos: T.Vector3
  homeRot: T.Euler
  fromPos: T.Vector3
  fromRot: T.Euler
  start: number
  end: number
  scaleFrom: number
  fixed?: boolean
}
interface ArmRig {
  group: T.Group
  forearm: T.Group
  hand: T.Group
  fingers: T.Group
  palmGlow: T.Sprite
  side: number
}
interface LegRig {
  group: T.Group
  knee: T.Group
  foot: T.Group
  side: number
}
interface Rig {
  root: T.Group
  body: T.Group
  head: T.Group
  armL: T.Group
  armR: T.Group
  M: Mats
  geos: Set<T.BufferGeometry>
  spriteMats: Set<T.SpriteMaterial>
  coreLight?: T.PointLight
  coreGlow?: T.Sprite
  palmGlows: { sprite: T.Sprite; side: number }[]
  thrusters: T.Sprite[]
  wings: WingPart[]
  halo?: T.Group
  parts: Part[]
  waist?: T.Group
  armJoints?: { left: ArmRig; right: ArmRig }
  legJoints?: { left: LegRig; right: LegRig }
  chest?: { torso: T.Group; core?: T.Group; pelvis?: T.Group }
}

function makePart(object: T.Object3D, fromPos: [number, number, number], fromRot: [number, number, number], start: number, end: number, scaleFrom = .75, fixed = false): Part {
  return {
    object,
    homePos: object.position.clone(),
    homeRot: object.rotation.clone(),
    fromPos: new T.Vector3(...fromPos),
    fromRot: new T.Euler(...fromRot),
    start, end, scaleFrom, fixed,
  }
}

class Builder {
  root = new T.Group()
  body = new T.Group()
  geos = new Set<T.BufferGeometry>()
  spriteMats = new Set<T.SpriteMaterial>()
  constructor(public M: Mats, public tex: T.Texture) {
    this.root.add(this.body)
  }
  add(parent: T.Object3D, geo: T.BufferGeometry, mat: T.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    this.geos.add(geo)
    const mesh = new T.Mesh(geo, mat)
    mesh.position.set(x, y, z)
    mesh.rotation.set(rx, ry, rz)
    parent.add(mesh)
    return mesh
  }
  sprite(parent: T.Object3D, color: number, size: number, opacity: number, x = 0, y = 0, z = 0) {
    const mat = new T.SpriteMaterial({ map: this.tex, color, transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false })
    this.spriteMats.add(mat)
    const sprite = new T.Sprite(mat)
    sprite.scale.setScalar(size)
    sprite.userData.baseSize = size
    sprite.position.set(x, y, z)
    parent.add(sprite)
    return sprite
  }
}

function buildPod(b: Builder, M: Mats): Rig {
  const pod = new T.Group()
  pod.position.y = 1.78
  b.body.add(pod)

  const profile = [[0, -.78], [.26, -.74], [.48, -.52], [.6, -.18], [.62, .18], [.52, .48], [.32, .68], [0, .76]]
    .map(([r, y]) => new T.Vector2(r, y))
  const hull = b.add(pod, new T.LatheGeometry(profile, 44), M.red)
  hull.scale.set(1, 1, .92)

  b.add(pod, torus(.575, .035, 10, 44), M.gold, 0, -.38, 0, Math.PI / 2)
  b.add(pod, torus(.56, .024, 8, 44), M.gold, 0, .36, 0, Math.PI / 2)

  const face = b.add(pod, extrude(faceplateShape(), .075, .025), M.gold, 0, .15, .5)
  face.scale.setScalar(.88)
  for (const side of [-1, 1]) {
    b.add(pod, rbox(.2, .055, .05, .02), M.redDeep, side * .11, .21, .635, 0, 0, side * .18)
    b.add(pod, rbox(.185, .07, .025, .012), M.dark, side * .11, .125, .648, 0, 0, side * .2)
    b.add(pod, rbox(.155, .044, .02, .01), M.eye, side * .11, .125, .662, 0, 0, side * .2)
    b.sprite(pod, 0xfff0cc, .24, .4, side * .11, .125, .7)
  }
  b.add(pod, rbox(.11, .022, .02, .008), M.dark, 0, .03, .65)

  const coreY = -.26, coreZ = .5
  b.add(pod, cyl(.2, .2, .08, 32), M.gold, 0, coreY, coreZ, Math.PI / 2)
  b.add(pod, cyl(.15, .15, .09, 32), M.dark, 0, coreY, coreZ + .015, Math.PI / 2)
  b.add(pod, cyl(.11, .11, .04, 32), M.cyan, 0, coreY, coreZ + .06, Math.PI / 2)
  b.add(pod, torus(.14, .018, 8, 28), M.steel, 0, coreY, coreZ + .085)
  const coreGlow = b.sprite(pod, 0xffbe3a, .95, .75, 0, coreY, coreZ + .16)
  const coreLight = new T.PointLight(0xffb12a, 1.5, 2.4, 2)
  coreLight.position.set(0, coreY, coreZ + .38)
  pod.add(coreLight)

  b.add(pod, crestFin(.075, .3, .32), M.gold, 0, .64, 0)

  const palmGlows: Rig['palmGlows'] = []
  const thrusters: T.Sprite[] = []
  for (const side of [-1, 1]) {
    const g = new T.Group()
    g.position.set(side * .64, -.08, 0)
    g.rotation.z = side * .1
    pod.add(g)
    b.add(g, cyl(.1, .12, .46, 20), M.red, 0, 0, 0)
    b.add(g, cyl(.125, .125, .07, 20), M.gold, 0, .24, 0)
    b.add(g, cyl(.115, .115, .06, 20), M.gold, 0, -.24, 0)
    b.add(g, cyl(.075, .075, .04, 16), M.cyan, 0, -.29, 0)
    thrusters.push(b.sprite(g, 0xffbe3a, .55, .55, 0, -.4, 0))
    b.add(g, cyl(.058, .058, .025, 16), M.cyan, 0, 0, .115, Math.PI / 2)
    palmGlows.push({ sprite: b.sprite(g, 0xffbe3a, .4, .35, 0, 0, .19), side })
  }
  b.add(pod, cyl(.16, .12, .12, 24), M.gold, 0, -.78, 0)
  b.add(pod, cyl(.1, .08, .08, 20), M.cyan, 0, -.86, 0)
  thrusters.push(b.sprite(pod, 0xffbe3a, 1.05, .65, 0, -.98, 0))

  const armL = new T.Group(), armR = new T.Group()
  b.body.add(armL, armR)
  return {
    root: b.root, body: b.body, head: pod, armL, armR, M, geos: b.geos, spriteMats: b.spriteMats,
    coreLight, coreGlow, palmGlows, thrusters, wings: [],
    parts: [makePart(pod, [0, .9, .4], [.35, .4, 0], 0, .4, .7, true)],
    chest: { torso: pod },
  }
}

function buildBiped(level: number, b: Builder, M: Mats): Rig {
  const spec = SPECS[level - 1]
  const main = spec.main === 'white' ? M.white : M.red
  const accent = spec.main === 'white' ? M.red : M.gold
  const body = b.body
  const hw = spec.torsoW / 2

  const parts: Part[] = []
  const waist = new T.Group()
  waist.position.set(0, 1.8, 0)
  body.add(waist)
  const torsoGroup = new T.Group()
  waist.add(torsoGroup)
  const pelvisGroup = new T.Group()
  pelvisGroup.position.y = .18
  body.add(pelvisGroup)

  const torso = b.add(torsoGroup, extrude(torsoShape(spec.torsoW, spec.torsoH), spec.depth, spec.heavy ? .09 : .075), main, 0, .5, 0)
  torso.name = 'torso'

  for (const side of [-1, 1]) {
    const plateMat = spec.heavy || level === 5 ? M.gold : spec.main === 'white' ? M.red : M.redLight
    b.add(torsoGroup, extrude(pecShape(side, spec.torsoW, spec.torsoH), .055, .02), plateMat, 0, .5, spec.depth / 2 + .035)
    b.add(torsoGroup, rbox(.2, .075, .32, .03), M.gold, side * hw * .74, .94, .02, 0, 0, side * .18)
    b.add(torsoGroup, rbox(.055, .28, .08, .02), M.gold, side * spec.torsoW * .27, .07, spec.depth / 2 + .02, 0, 0, side * .1)
  }
  b.add(torsoGroup, torus(.235, .05, 12, 32), M.gold, 0, 1.0, 0, Math.PI / 2)
  b.add(torsoGroup, rbox(.42, .5, .16, .05), M.redDeep, 0, .52, -spec.depth / 2 - .02)

  b.add(torsoGroup, rbox(spec.torsoW * .5, .32, .34, .08), M.dark, 0, .07, 0)
  for (const y of [.16, .07]) b.add(torsoGroup, rbox(spec.torsoW * .47, .032, .36, .02), M.gold, 0, y, .01)
  b.add(torsoGroup, cyl(.17, .19, .16, 24), M.dark, 0, 1.06, 0)

  b.add(pelvisGroup, cyl(spec.torsoW * .5, spec.torsoW * .54, .16, 24), M.dark, 0, 1.62, 0)
  b.add(pelvisGroup, torus(spec.torsoW * .54, .028, 10, 32), M.gold, 0, 1.6, 0, Math.PI / 2)
  b.add(pelvisGroup, rbox(spec.torsoW * .62, .28, .42, .1), main, 0, 1.49, 0)
  b.add(pelvisGroup, rbox(spec.torsoW * .68, .085, .46, .035), M.gold, 0, 1.63, 0)
  b.add(pelvisGroup, extrude(codShape(), .08, .02), spec.main === 'white' ? M.red : M.gold, 0, 1.47, .23)
  for (const side of [-1, 1]) {
    b.add(pelvisGroup, rbox(.16, .28, .32, .05), main, side * spec.torsoW * .34, 1.44, .02, 0, 0, side * .12)
    b.add(pelvisGroup, rbox(.15, .06, .34, .02), M.gold, side * spec.torsoW * .34, 1.6, .02, 0, 0, side * .12)
  }

  const coreY = 2.2, coreZ = spec.depth / 2 + .09
  const coreGroup = new T.Group()
  coreGroup.position.set(0, coreY - 1.62, 0)
  waist.add(coreGroup)
  b.add(coreGroup, cyl(spec.coreR * 1.45, spec.coreR * 1.45, .07, 32), M.gold, 0, 0, coreZ, Math.PI / 2)
  b.add(coreGroup, cyl(spec.coreR * 1.18, spec.coreR * 1.18, .08, 32), M.dark, 0, 0, coreZ + .015, Math.PI / 2)
  b.add(coreGroup, cyl(spec.coreR, spec.coreR, .04, 32), M.cyan, 0, 0, coreZ + .06, Math.PI / 2)
  b.add(coreGroup, torus(spec.coreR * 1.22, .018, 8, 28), M.steel, 0, 0, coreZ + .085)
  const coreGlow = b.sprite(coreGroup, 0xffbe3a, spec.coreR * 7.6, .72, 0, 0, coreZ + .17)
  const coreLight = new T.PointLight(0xffb12a, 1.5, 2.3, 2)
  coreLight.position.set(0, 0, coreZ + .36)
  coreGroup.add(coreLight)

  parts.push(makePart(coreGroup, [0, 0, .55], [0, 0, .9], 0, .2, .15, true))
  parts.push(makePart(pelvisGroup, [0, -.3, 1.3], [0, 0, 0], .02, .3, .85, true))
  parts.push(makePart(torsoGroup, [0, -.35, 1.5], [.45, 0, 0], .04, .34, .82, true))

  // helmet
  const head = new T.Group()
  head.position.set(0, 1.41, 0)
  waist.add(head)
  const skull = b.add(head, sphere(.35, 36, 22), main)
  skull.scale.set(.95, 1.06, .98)
  b.add(head, rbox(.5, .24, .42, .11), main, 0, -.22, -.02)
  for (const side of [-1, 1]) {
    b.add(head, rbox(.085, .3, .26, .04), spec.main === 'white' ? M.steel : M.redDeep, side * .3, -.1, .02, 0, side * .18, side * .06)
    b.add(head, cyl(.115, .115, .08, 28), main, side * .335, .01, -.02, 0, 0, Math.PI / 2)
    b.add(head, cyl(.095, .095, .035, 28), M.gold, side * .38, .01, -.02, 0, 0, Math.PI / 2)
    b.add(head, cyl(.06, .06, .022, 24), M.dark, side * .402, .01, -.02, 0, 0, Math.PI / 2)
    if (level >= 4) b.add(head, cyl(.024, .024, .016, 16), M.cyan, side * .416, .01, -.02, 0, 0, Math.PI / 2)
  }
  const gasket = b.add(head, extrude(helmetFaceShape(), .075, .028), M.redDeep, 0, -.015, .25)
  gasket.scale.set(1.045, 1.04, 1)
  b.add(head, extrude(helmetFaceShape(), .085, .032), M.gold, 0, -.015, .268)
  for (const side of [-1, 1]) {
    b.add(head, rbox(.205, .042, .04, .016), spec.main === 'white' ? M.red : M.redDeep, side * .125, .108, .342, 0, 0, side * .15)
    const socket = b.add(head, extrude(eyeShape(side), .022, .006), M.dark, 0, .01, .352)
    socket.scale.set(1.12, 1.22, 1)
    b.add(head, extrude(eyeShape(side), .022, .005), M.eye, 0, .01, .366)
    b.sprite(head, 0xfff0cc, .23, .42, side * .14, .035, .405)
    b.add(head, rbox(.012, .2, .018, .006), M.redDeep, side * .185, -.14, .345, 0, 0, side * .24)
    b.add(head, rbox(.026, .07, .018, .007), M.dark, side * .04, -.28, .338)
  }
  b.add(head, rbox(.034, .27, .05, .015), M.goldDeep, 0, .03, .352)
  b.add(head, rbox(.085, .02, .02, .008), M.redDeep, 0, -.19, .345)
  if (level >= 4) {
    b.add(head, sphere(.04, 18, 12), M.cyan, 0, .25, .35)
    b.add(head, torus(.055, .014, 8, 20), M.gold, 0, .25, .348)
  }

  if (spec.crest === 'small') {
    b.add(head, rbox(.06, .13, .3, .025), main, 0, .36, 0)
  } else if (spec.crest === 'fin') {
    b.add(head, crestFin(.06, .28, .32), M.gold, 0, .34, 0)
  } else if (spec.crest === 'broad') {
    b.add(head, crestFin(.13, .32, .34), M.gold, 0, .34, 0)
    for (const side of [-1, 1]) {
      b.add(head, new T.ConeGeometry(.055, .22, 14), M.gold, side * .26, .3, .02, 0, 0, -side * .55)
    }
  } else if (spec.crest === 'horns') {
    for (const side of [-1, 1]) {
      b.add(head, new T.ConeGeometry(.06, .36, 14), M.gold, side * .2, .34, .02, 0, 0, -side * .55)
    }
  } else if (spec.crest === 'crown') {
    b.add(head, torus(.32, .045, 12, 40), M.gold, 0, .25, 0, Math.PI / 2)
    b.add(head, crestFin(.14, .4, .36), M.gold, 0, .31, 0)
    for (const side of [-1, 1]) {
      b.add(head, new T.ConeGeometry(.065, .34, 14), M.gold, side * .24, .33, 0, 0, 0, -side * .55)
    }
  }
  parts.push(makePart(head, [0, 1.1, .5], [-.5, 0, 0], .22, .5, .8))

  // arms
  const buildArm = (side: number): ArmRig => {
    const g = new T.Group()
    g.position.set(side * spec.shoulderX, .85, 0)
    waist.add(g)
    const r = spec.armR
    if (spec.heavy) {
      const outer = b.add(g, sphere(spec.pauldronR, 28, 18), M.gold, side * .02, .04, 0)
      outer.scale.set(1.14, .78, 1.02)
      const inner = b.add(g, sphere(spec.pauldronR * .86, 28, 18), main, side * .02, .07, .02)
      inner.scale.set(1.12, .78, 1.0)
      b.add(g, new T.ConeGeometry(spec.pauldronR * .28, spec.pauldronR * .8, 16), M.gold, side * spec.pauldronR * .95, .08, 0, 0, 0, -side * Math.PI / 2)
      b.add(g, new T.ConeGeometry(spec.pauldronR * .2, spec.pauldronR * 1.05, 14), M.gold, side * spec.pauldronR * .52, spec.pauldronR * .62, 0, 0, 0, -side * .5)
    } else {
      const p = b.add(g, sphere(spec.pauldronR, 26, 16), main, 0, .04, 0)
      p.scale.set(1.08, .82, 1.0)
      b.add(g, torus(spec.pauldronR * .82, .025, 10, 28), M.gold, 0, -spec.pauldronR * .36, 0, Math.PI / 2)
      b.add(g, new T.ConeGeometry(spec.pauldronR * .2, spec.pauldronR * 1.05, 14), M.gold, side * spec.pauldronR * .6, spec.pauldronR * .62, .02, 0, 0, -side * .55)
      if (level === 5) b.add(g, torus(spec.pauldronR * .5, .018, 8, 24), M.cyan, 0, .03, spec.pauldronR * .76)
    }
    b.add(g, new T.CapsuleGeometry(r, .26, 4, 16), main, 0, -.28, 0)
    b.add(g, sphere(r * 1.12, 20, 14), M.gold, 0, -.53, 0)

    const forearm = new T.Group()
    forearm.position.set(0, -.53, 0)
    g.add(forearm)
    const fR = r * (spec.heavy ? 1.32 : level === 3 ? 1.16 : 1.08)
    b.add(forearm, cyl(fR * 1.12, fR * .92, .44, 20), main, 0, -.23, 0)
    if (spec.heavy) b.add(forearm, rbox(fR * 1.3, .3, .1, .035), M.gold, 0, -.23, .1)
    if (level === 3) b.add(forearm, new T.ConeGeometry(.04, .22, 12), M.gold, side * fR * 1.05, -.19, 0, 0, 0, -side * Math.PI / 2)
    b.add(forearm, torus(fR * 1.02, .03, 10, 28), M.gold, 0, -.45, 0, Math.PI / 2)
    b.add(forearm, cyl(fR * .36, fR * .36, fR * .9, 18), M.dark, 0, -.45, 0, 0, 0, Math.PI / 2)

    const hand = new T.Group()
    hand.position.set(0, -.45, .01)
    forearm.add(hand)
    const handMat = level === 5 ? M.steel : M.gold
    b.add(hand, rbox(fR * 1.62, .2, .24, .06), handMat, 0, -.13, 0)
    b.add(hand, cyl(fR * .4, fR * .4, .025, 20), M.cyan, 0, -.13, .12, Math.PI / 2)
    const palmGlow = b.sprite(hand, 0xffbe3a, fR * 3.6, 0, 0, -.13, .19)

    const fingers = new T.Group()
    fingers.position.set(0, -.22, .02)
    hand.add(fingers)
    for (const i of [-1, 0, 1]) {
      b.add(fingers, rbox(fR * .34, .12, .1, .035), handMat, i * fR * .48, -.05, 0)
    }
    b.add(fingers, rbox(fR * .32, .11, .09, .03), handMat, -side * fR * .78, -.02, .04, 0, 0, side * .5)
    return { group: g, forearm, hand, fingers, palmGlow, side }
  }
  const armL = buildArm(-1), armR = buildArm(1)
  const palmGlows: Rig['palmGlows'] = [
    { sprite: armL.palmGlow, side: -1 },
    { sprite: armR.palmGlow, side: 1 },
  ]
  parts.push(makePart(armL.group, [-1.7, .3, .5], [0, -.3, -.9], .16, .46, .7))
  parts.push(makePart(armR.group, [1.7, .3, .5], [0, .3, .9], .16, .46, .7))

  // legs
  const thrusters: T.Sprite[] = []
  const buildLeg = (side: number): LegRig => {
    const g = new T.Group()
    g.position.set(side * spec.legX, 1.7, 0)
    g.rotation.y = side * .07
    body.add(g)
    const r = spec.legR
    b.add(g, cyl(r * .55, r * .55, r * 1.3, 18), M.dark, 0, 0, 0, 0, 0, Math.PI / 2)
    b.add(g, new T.CapsuleGeometry(r, .3, 4, 16), main, 0, -.25, 0)
    if (spec.heavy) b.add(g, rbox(r * 1.55, .3, .12, .04), M.gold, 0, -.24, .11)
    else b.add(g, rbox(r * .28, .3, .1, .025), M.gold, side * r * .92, -.24, .06)
    b.add(g, sphere(r * 1.08, 20, 14), M.gold, 0, -.56, .02)

    const knee = new T.Group()
    knee.position.set(0, -.56, 0)
    g.add(knee)
    b.add(knee, cyl(r * .56, r * .56, r * 1.2, 18), M.dark, 0, 0, 0, 0, 0, Math.PI / 2)
    b.add(knee, cyl(r * .84, r * 1.02, .44, 20), level === 5 ? M.red : main, 0, -.26, 0)
    b.add(knee, rbox(r * 1.3, .32, .1, .035), level === 5 ? M.white : main, 0, -.26, .1)
    b.add(knee, cyl(r * .55, r * .55, r * 1.1, 18), M.dark, 0, -.51, 0, 0, 0, Math.PI / 2)
    b.add(knee, torus(r * .95, .028, 10, 24), M.gold, 0, -.51, 0, Math.PI / 2)

    const foot = new T.Group()
    foot.position.set(0, -.51, 0)
    knee.add(foot)
    const bw = spec.bootW
    b.add(foot, rbox(bw, .33, .56, .1), main, 0, -.16, .07)
    b.add(foot, rbox(bw * .82, .14, .24, .05), M.gold, 0, -.24, .3)
    b.add(foot, rbox(bw * 1.05, .09, .6, .03), M.dark, 0, -.38, .07)
    if (spec.jets) {
      b.add(foot, cyl(.085, .11, .08, 20), M.cyan, 0, -.43, 0)
      thrusters.push(b.sprite(foot, 0xffbe3a, .52, .5, 0, -.55, 0))
    }
    return { group: g, knee, foot, side }
  }
  const legL = buildLeg(-1), legR = buildLeg(1)
  parts.push(makePart(legL.group, [-.55, -1.2, .7], [.2, -.2, -.35], .1, .4, .78))
  parts.push(makePart(legR.group, [.55, -1.2, .7], [.2, .2, .35], .1, .4, .78))

  // back armor, wings, halo
  const wings: WingPart[] = []
  let halo: T.Group | undefined
  if (spec.back === 'fins') {
    for (const side of [-1, 1]) {
      const g = new T.Group()
      g.position.set(side * .26, .8, -.3)
      waist.add(g)
      b.add(g, extrude(wingFinShape(side), .08, .02), M.red, 0, 0, 0)
      b.add(g, extrude(wingFinTrim(side), .09, .015), M.gold, 0, 0, .006)
      b.add(g, sphere(.06, 16, 10), M.gold, side * .02, .02, 0)
      wings.push({ group: g, side, kind: 'fins', angle: .05 })
    }
  } else if (spec.back === 'pods') {
    for (const side of [-1, 1]) {
      const g = new T.Group()
      g.position.set(side * (spec.shoulderX - .26), .9, -.36)
      waist.add(g)
      b.add(g, cyl(.115, .13, .92, 20), M.redDeep)
      b.add(g, cyl(.14, .14, .1, 20), M.gold, 0, .48, 0)
      b.add(g, cyl(.14, .14, .08, 20), M.gold, 0, -.44, 0)
      b.add(g, cyl(.09, .09, .05, 16), M.cyan, 0, -.51, 0)
      thrusters.push(b.sprite(g, 0xffbe3a, .58, .45, 0, -.63, 0))
      b.add(g, rbox(.08, .5, .16, .03), M.gold, side * .11, .08, 0, 0, 0, side * .08)
      wings.push({ group: g, side, kind: 'pods', angle: 0 })
    }
  } else if (spec.back === 'energy') {
    for (const side of [-1, 1]) {
      const large = new T.Group()
      large.position.set(side * .27, .72, -.4)
      waist.add(large)
      b.add(large, extrude(energyWingShape(side, 1.55, .85), .02, .006), M.wing)
      b.add(large, extrude(energyWingShape(side, 1.25, .72, .15), .02, .005), M.wingBright, 0, 0, .016)
      wings.push({ group: large, side, kind: 'energy', angle: .08 })
      const small = new T.Group()
      small.position.set(side * .27, .72, -.43)
      waist.add(small)
      b.add(small, extrude(energyWingShape(side, 1.15, .6, .3), .02, .006), M.wing)
      wings.push({ group: small, side, kind: 'energy', angle: -.42 })
    }
  } else if (spec.back === 'apex') {
    const blades = [
      { angle: .78, len: 1.35, w: .19, mat: M.redDeep },
      { angle: .42, len: 1.72, w: .23, mat: M.goldDeep },
      { angle: .05, len: 1.45, w: .19, mat: M.redDeep },
    ]
    for (const side of [-1, 1]) {
      for (const blade of blades) {
        const g = new T.Group()
        g.position.set(side * .28, .74, -.42)
        waist.add(g)
        b.add(g, extrude(bladeShape(side, blade.len, blade.w), .075, .022), blade.mat)
        b.add(g, sphere(.09, 16, 10), M.gold, side * .05, 0, .01)
        b.add(g, rbox(blade.len * .72, .03, .11, .012), M.cyan, side * blade.len * .55, 0, .01)
        b.sprite(g, 0xffbe3a, .36, .4, side * blade.len * .9, 0, .07)
        wings.push({ group: g, side, kind: 'apex', angle: blade.angle })
      }
    }
  }
  if (spec.halo) {
    halo = new T.Group()
    halo.position.set(0, 1.43, -.42)
    waist.add(halo)
    b.add(halo, torus(.64, .022, 10, 48), M.halo)
    if (level === 6) {
      b.add(halo, torus(.76, .012, 8, 48), M.haloSoft, 0, 0, -.01)
      for (let i = 0; i < 6; i++) {
        const a = i * TAU / 6
        b.sprite(halo, i % 2 ? 0xffd35c : 0xffbe3a, .18, .7, Math.cos(a) * .64, Math.sin(a) * .64, .02)
      }
    }
  }
  for (const wing of wings) parts.push(makePart(wing.group, [0, .25, -1.4], [0, 0, 0], .36, .64, .62))
  if (halo) parts.push(makePart(halo, [0, 0, -1.1], [0, 0, 0], .42, .68, .5))

  return {
    root: b.root, body, head, armL: armL.group, armR: armR.group, M, geos: b.geos, spriteMats: b.spriteMats,
    coreLight, coreGlow, palmGlows, thrusters, wings, halo, parts,
    waist, armJoints: { left: armL, right: armR }, legJoints: { left: legL, right: legR },
    chest: { torso: torsoGroup, core: coreGroup, pelvis: pelvisGroup },
  }
}

function makeRig(level: number, tex: T.Texture) {
  const M = makeMaterials()
  const builder = new Builder(M, tex)
  return level === 1 ? buildPod(builder, M) : buildBiped(level, builder, M)
}

/* ------------------------------------------------------------------ */
/* animation                                                           */
/* ------------------------------------------------------------------ */

interface Pose {
  lift?: number
  scale?: number
  boost?: number
  deploy?: number
  armRaise?: number
  armX?: number
  tilt?: number
  elbow?: number
  knee?: number
  curl?: number
}

type Vec3 = [number, number, number]
interface Joints {
  waist: Vec3
  armL: { shoulder: Vec3; elbow: number; elbowY: number; elbowZ: number; wrist: Vec3; curl: number }
  armR: { shoulder: Vec3; elbow: number; elbowY: number; elbowZ: number; wrist: Vec3; curl: number }
  legL: { hip: Vec3; knee: number; foot: Vec3 }
  legR: { hip: Vec3; knee: number; foot: Vec3 }
}
interface ActionState {
  id: ArmorAction
  age: number
}

function resetParts(rig: Rig) {
  for (const part of rig.parts) {
    part.object.visible = true
    part.object.position.copy(part.homePos)
    part.object.rotation.copy(part.homeRot)
    part.object.scale.set(1, 1, 1)
  }
}
function mix3(target: Vec3, source: Vec3, k: number) {
  target[0] = lerp(target[0], source[0], k)
  target[1] = lerp(target[1], source[1], k)
  target[2] = lerp(target[2], source[2], k)
}
function setArm(j: Joints['armL'], shoulder: Vec3, elbow: number, elbowZ: number, wrist: Vec3, curl: number, k: number, elbowY = 0) {
  mix3(j.shoulder, shoulder, k)
  j.elbow = lerp(j.elbow, elbow, k)
  j.elbowY = lerp(j.elbowY, elbowY, k)
  j.elbowZ = lerp(j.elbowZ, elbowZ, k)
  mix3(j.wrist, wrist, k)
  j.curl = lerp(j.curl, curl, k)
}
function setLeg(j: Joints['legL'], hip: Vec3, knee: number, foot: Vec3, k: number) {
  mix3(j.hip, hip, k)
  j.knee = lerp(j.knee, knee, k)
  mix3(j.foot, foot, k)
}

function poseRig(rig: Rig, level: number, time: number, state: ArmorState, stateTime: number, px: number, py: number, pose: Pose = {}, action?: ActionState) {
  const spec = SPECS[level - 1]
  const pod = level === 1
  resetParts(rig)
  if (!pod) {
    rig.head.scale.setScalar(.87)
    if (rig.armJoints) {
      rig.armJoints.left.group.scale.set(1, 1.08, 1)
      rig.armJoints.right.group.scale.set(1, 1.08, 1)
    }
    if (rig.legJoints) {
      rig.legJoints.left.group.scale.set(1, 1.12, 1)
      rig.legJoints.right.group.scale.set(1, 1.12, 1)
    }
  }
  let lift = pose.lift ?? spec.hover + Math.sin(time * 1.9 + level) * (pod ? .045 : .024)
  const scale = pose.scale ?? 1
  let boost = pose.boost ?? 1
  const deploy = pose.deploy ?? 1
  let tilt = pose.tilt ?? 0
  const raise = pose.armRaise ?? 0
  const armX = pose.armX ?? 0

  let headX = -py * .1
  let headY = px * .3 + Math.sin(time * .65) * .035
  let headZ = 0
  let palmPower = 0

  const joints: Joints = {
    waist: [0, 0, 0],
    armL: { shoulder: [armX, 0, -(.13 + 2.05 * raise)], elbow: -.11, elbowY: 0, elbowZ: 0, wrist: [0, 0, 0], curl: .14 },
    armR: { shoulder: [armX, 0, .13 + 2.05 * raise], elbow: -.11, elbowY: 0, elbowZ: 0, wrist: [0, 0, 0], curl: .14 },
    legL: { hip: [0, -.07, 0], knee: 0, foot: [0, 0, 0] },
    legR: { hip: [0, .07, 0], knee: 0, foot: [0, 0, 0] },
  }

  joints.waist[0] = Math.sin(time * 1.3 + level * .5) * .008
  joints.waist[2] = Math.sin(time * 1.05 + level * .4) * .014
  joints.armL.elbow += Math.sin(time * 1.4) * .025
  joints.armR.elbow -= Math.sin(time * 1.4) * .025
  joints.armL.curl = joints.armR.curl = .14 + .04 * Math.sin(time * 1.6)
  const idleKnee = Math.max(0, Math.sin(time * 1.25 + level * .5)) * .028
  joints.legL.knee = joints.legR.knee = idleKnee
  joints.legL.foot[0] = joints.legR.foot[0] = -idleKnee * .7

  if (state === 'thinking') {
    tilt += Math.sin(time * 1.4) * .018
    joints.waist[0] += .03
    joints.waist[1] -= .07
    joints.waist[2] += .035
    joints.armR.shoulder = [-.65, -.65, -.25]
    joints.armR.elbow = -2.2 + Math.sin(time * 1.4) * .04
    joints.armR.wrist = [-.35, .25, -.15]
    joints.armR.curl = .38
    joints.armL.shoulder = [.12, 0, -.3]
    joints.armL.elbow = -.58
    joints.armL.wrist = [0, .1, 0]
    joints.armL.curl = .5
    joints.legL.knee = .15
    joints.legL.foot[0] = -.11
    joints.legR.knee = .04
    joints.legR.foot[0] = -.03
    joints.legR.hip[2] = .04
    headX -= .05
    headZ = Math.sin(time * 1.5) * .07
    headY -= .12
  } else if (state === 'working') {
    boost *= 1.2
    lift += Math.sin(time * 5) * .018
    const wave = Math.sin(time * 3.4)
    joints.waist[0] += .055
    joints.waist[1] += Math.sin(time * 1.7) * .05
    joints.waist[2] = Math.sin(time * 1.3) * .02
    joints.armL.shoulder = [-.55 + wave * .05, 0, -.42]
    joints.armR.shoulder = [-.55 - wave * .05, 0, .42]
    joints.armL.elbow = -1.0 + wave * .08
    joints.armR.elbow = -1.0 - wave * .08
    joints.armL.wrist = [-.25, .15 + wave * .18, -.1]
    joints.armR.wrist = [-.25, -.15 + wave * .18, .1]
    joints.armL.curl = joints.armR.curl = .08
    joints.legL.knee = joints.legR.knee = .06
    joints.legL.foot[0] = joints.legR.foot[0] = -.04
  } else if (state === 'celebrate') {
    const hop = Math.abs(Math.sin(stateTime * 6.4))
    lift += hop * (pod ? .2 : .22)
    boost *= 1.45 + .2 * hop
    tilt += Math.sin(stateTime * 6.4) * .02
    joints.waist[0] = -.025
    joints.waist[1] = Math.sin(stateTime * 3.2) * .1
    joints.waist[2] = Math.sin(stateTime * 3.2) * .06
    const up = .64 + .18 * hop
    joints.armL.shoulder = [-.12, -.1, -(.13 + 2.05 * up)]
    joints.armR.shoulder = [-.12, .1, .13 + 2.05 * up]
    joints.armL.elbow = -.34 - .26 * hop
    joints.armR.elbow = -.34 - .26 * hop
    joints.armL.wrist = [.1, Math.sin(stateTime * 12) * .3, -.2]
    joints.armR.wrist = [.1, Math.sin(stateTime * 12 + 1.2) * .3, .2]
    joints.armL.curl = joints.armR.curl = .06
    joints.legL.hip = [-.22 * hop, -.07, -.05 * hop]
    joints.legR.hip = [-.22 * hop, .07, .05 * hop]
    joints.legL.knee = joints.legR.knee = .55 * hop
    joints.legL.foot = [-.33 * hop, 0, 0]
    joints.legR.foot = [-.33 * hop, 0, 0]
    headZ = Math.sin(stateTime * 6.4) * .03
  }

  if (action) {
    const duration = ACTION_TIME.get(action.id) ?? 2
    const t = clamp(action.age / duration)
    const k = ease(0, .16, t) * (1 - ease(.82, 1, t))
    if (pod) {
      if (action.id === 'cheer') {
        const hop = Math.abs(Math.sin(action.age * 6.4)) * k
        lift += hop * .2
        boost *= 1 + .4 * hop
      } else {
        lift += Math.sin(action.age * 4) * .04 * k
        boost *= 1 + .15 * k
      }
    } else if (k > 0) {
      if (action.id === 'wave') {
        const wave = Math.sin(action.age * 10)
        setArm(joints.armR, [-.22, -.15, 2.15], -1.1 + wave * .08, .25, [.12, .12 + wave * .35, .12], .03, k)
        setArm(joints.armL, [.12, 0, -.3], -.6, 0, [0, .1, 0], .5, k)
        joints.waist[1] -= .05 * k
        joints.waist[2] += .035 * Math.sin(action.age * 3.2) * k
        joints.legR.knee = lerp(joints.legR.knee, .08, k)
        joints.legR.foot[0] = lerp(joints.legR.foot[0], -.06, k)
        headZ -= .09 * k
        headY += .12 * k
      } else if (action.id === 'salute') {
        setArm(joints.armR, [-.1, -.35, 2.25], -1.35, .55, [0, .05, .25], .03, k)
        setArm(joints.armL, [0, 0, -.16], -.14, 0, [0, 0, 0], .08, k)
        joints.waist[0] -= .015 * k
        joints.waist[2] = lerp(joints.waist[2], 0, k)
        headX -= .06 * k
      } else if (action.id === 'repulsor') {
        setArm(joints.armR, [-1.35, 0, .25], -.2, 0, [-.12, 0, 0], .02, k)
        setArm(joints.armL, [-1.35, 0, -.25], -.2, 0, [-.12, 0, 0], .02, k)
        joints.waist[0] -= .05 * k
        setLeg(joints.legL, [-.08, -.07, 0], .16, [-.12, 0, 0], k)
        setLeg(joints.legR, [-.08, .07, 0], .16, [-.12, 0, 0], k)
        boost *= 1 + .45 * k
        palmPower = Math.max(palmPower, k)
        lift += .02 * k
        headX += .03 * k
      } else if (action.id === 'bow') {
        joints.waist[0] = lerp(joints.waist[0], .55, k)
        joints.waist[1] = lerp(joints.waist[1], 0, k)
        joints.waist[2] = lerp(joints.waist[2], 0, k)
        setArm(joints.armR, [.18, 0, .24], -.18, 0, [0, 0, 0], .22, k)
        setArm(joints.armL, [.18, 0, -.24], -.18, 0, [0, 0, 0], .22, k)
        setLeg(joints.legL, [-.06, -.07, 0], .1, [-.08, 0, 0], k)
        setLeg(joints.legR, [-.06, .07, 0], .1, [-.08, 0, 0], k)
        lift -= .025 * k
        headX += .22 * k
      } else if (action.id === 'stretch') {
        setArm(joints.armR, [.04, 0, 2.55], -.28, .1, [0, .15, .1], .02, k)
        setArm(joints.armL, [.04, 0, -2.55], -.28, -.1, [0, -.15, -.1], .02, k)
        joints.waist[0] -= .14 * k
        joints.waist[2] = Math.sin(action.age * 2.8) * .03 * k
        joints.legL.knee = lerp(joints.legL.knee, .03, k)
        joints.legR.knee = lerp(joints.legR.knee, .03, k)
        joints.legL.foot[0] = lerp(joints.legL.foot[0], 0, k)
        joints.legR.foot[0] = lerp(joints.legR.foot[0], 0, k)
        lift += .03 * k
        boost *= 1 + .12 * k
        palmPower = Math.max(palmPower, .3 * k)
        headX -= .22 * k
      } else if (action.id === 'squat') {
        setLeg(joints.legL, [-.55, -.07, -.04], 1.15, [-.62, 0, 0], k)
        setLeg(joints.legR, [-.55, .07, .04], 1.15, [-.62, 0, 0], k)
        joints.waist[0] += .28 * k
        setArm(joints.armR, [-.65, 0, .42], -1.05, 0, [-.15, .1, .1], .25, k)
        setArm(joints.armL, [-.65, 0, -.42], -1.05, 0, [-.15, -.1, -.1], .25, k)
        lift -= .2 * k
        headX -= .1 * k
      } else if (action.id === 'present') {
        setArm(joints.armR, [-.35, -.05, 1.35], -.55, .15, [-.45, .25, .3], .04, k)
        setArm(joints.armL, [.12, 0, -.3], -.6, 0, [0, .1, 0], .5, k)
        joints.waist[1] -= .18 * k
        joints.waist[2] -= .04 * k
        joints.legR.knee = lerp(joints.legR.knee, .06, k)
        joints.legR.foot[0] = lerp(joints.legR.foot[0], -.04, k)
        palmPower = Math.max(palmPower, .55 * k)
        headY -= .15 * k
        headZ -= .04 * k
      } else if (action.id === 'cheer') {
        const hop = Math.abs(Math.sin(action.age * 6.4)) * k
        lift += hop * .22
        boost *= 1 + .45 * hop
        const up = .64 + .18 * hop
        setArm(joints.armR, [-.12, .1, .13 + 2.05 * up], -.34 - .26 * hop, 0, [.1, Math.sin(action.age * 12 + 1) * .3, .2], .06, k)
        setArm(joints.armL, [-.12, -.1, -(.13 + 2.05 * up)], -.34 - .26 * hop, 0, [.1, Math.sin(action.age * 12) * .3, -.2], .06, k)
        joints.waist[1] = Math.sin(action.age * 3.2) * .1 * k
        joints.waist[2] = Math.sin(action.age * 3.2) * .06 * k
        joints.legL.hip = [-.22 * hop, -.07, -.05 * hop]
        joints.legR.hip = [-.22 * hop, .07, .05 * hop]
        joints.legL.knee = lerp(joints.legL.knee, .55 * hop, k)
        joints.legR.knee = lerp(joints.legR.knee, .55 * hop, k)
        joints.legL.foot = [-.33 * hop, 0, 0]
        joints.legR.foot = [-.33 * hop, 0, 0]
        palmPower = Math.max(palmPower, .3 * k)
      }
    }
  }

  joints.waist[1] += px * .05
  joints.waist[2] -= px * .012

  if (pose.elbow !== undefined) {
    joints.armL.elbow += pose.elbow
    joints.armR.elbow += pose.elbow
  }
  if (pose.knee !== undefined) {
    joints.legL.knee += pose.knee
    joints.legR.knee += pose.knee
    joints.legL.foot[0] -= pose.knee * .75
    joints.legR.foot[0] -= pose.knee * .75
  }
  if (pose.curl !== undefined) {
    joints.armL.curl = pose.curl
    joints.armR.curl = pose.curl
  }

  rig.body.position.y = lift
  rig.body.rotation.z = tilt
  rig.root.rotation.y = -0.15 + px * .28 + Math.sin(time * .55) * .03 + (state === 'celebrate' ? Math.sin(stateTime * 3.2) * .08 : 0)
  rig.root.scale.setScalar(spec.scale * scale)

  if (pod) {
    rig.head.rotation.y = px * .26 + Math.sin(time * .8) * .06
    rig.head.rotation.z = Math.sin(time * 1.1) * .028 + (state === 'thinking' ? Math.sin(time * 1.6) * .05 : 0)
  } else {
    rig.head.rotation.set(headX, headY, headZ)
    if (rig.waist) rig.waist.rotation.set(...joints.waist)
    if (rig.armJoints) {
      for (const [arm, j] of [[rig.armJoints.left, joints.armL], [rig.armJoints.right, joints.armR]] as const) {
        arm.group.rotation.set(...j.shoulder)
        arm.forearm.rotation.set(j.elbow, j.elbowY, j.elbowZ)
        arm.hand.rotation.set(...j.wrist)
        arm.fingers.rotation.x = -1.15 * j.curl
      }
    }
    if (rig.legJoints) {
      for (const [leg, j] of [[rig.legJoints.left, joints.legL], [rig.legJoints.right, joints.legR]] as const) {
        leg.group.rotation.set(...j.hip)
        leg.knee.rotation.set(j.knee, 0, 0)
        leg.foot.rotation.set(...j.foot)
      }
    }
  }

  for (const wing of rig.wings) {
    const sway = Math.sin(time * 2.1 + wing.side * .7) * .025
    if (wing.kind === 'pods') {
      wing.group.scale.y = .78 + .22 * deploy
      continue
    }
    if (wing.kind === 'apex') {
      wing.group.rotation.z = wing.side * wing.angle * (.2 + .8 * deploy) + sway * wing.side
    } else if (wing.kind === 'energy') {
      wing.group.rotation.z = wing.side * wing.angle * (.35 + .65 * deploy) + sway * wing.side
      wing.group.scale.y = .25 + .75 * deploy
    } else {
      wing.group.rotation.z = wing.side * (.04 + .2 * deploy) + sway * wing.side
    }
  }
  if (rig.halo) {
    rig.halo.rotation.z = Math.sin(time * .7) * .12
    rig.halo.scale.setScalar(.48 + .37 * deploy)
  }

  const pulse = .86 + .14 * Math.sin(time * 5.2 + level)
  rig.M.eye.emissiveIntensity = 2.9 * boost
  rig.M.cyan.emissiveIntensity = 2.2 * boost
  rig.M.wing.opacity = clamp(.38 + .1 * Math.sin(time * 3 + level) + .12 * boost, 0, .9)
  rig.M.wingBright.opacity = clamp(.62 + .14 * Math.sin(time * 3.4 + 1), 0, 1)
  rig.M.halo.opacity = .72 + .16 * Math.sin(time * 2.4)
  rig.M.haloSoft.opacity = .42 + .16 * Math.sin(time * 2.8 + 1)
  if (rig.coreLight) rig.coreLight.intensity = 1.25 * boost * (.85 + .15 * pulse)
  if (rig.coreGlow) {
    rig.coreGlow.material.opacity = Math.min(1, .68 * boost * pulse)
    const base = Number(rig.coreGlow.userData.baseSize) || 1
    rig.coreGlow.scale.setScalar(base * (.9 + .12 * pulse) * (1 + .16 * (boost - 1)))
  }
  for (const item of rig.palmGlows) {
    const base = Number(item.sprite.userData.baseSize) || 1
    let opacity: number
    let scale: number
    if (rig.armJoints) {
      const j = item.side < 0 ? joints.armL : joints.armR
      const openness = 1 - clamp(j.curl)
      opacity = Math.min(1, (.06 + openness * .34 + (state === 'working' ? .34 : state === 'celebrate' ? .24 : 0) + palmPower * .55) * boost * .8)
      scale = base * (1 + openness * .22 + (state === 'working' ? .18 : 0) + palmPower * .4)
    } else {
      opacity = Math.min(1, (.2 + (state === 'working' ? .25 : state === 'celebrate' ? .25 : 0)) * boost * .7)
      scale = base * (1 + (state === 'celebrate' ? .25 : 0))
    }
    item.sprite.material.opacity = opacity
    item.sprite.scale.setScalar(scale)
  }
  rig.thrusters.forEach((sprite, i) => {
    const base = Number(sprite.userData.baseSize) || 1
    sprite.material.opacity = clamp((.34 + .18 * Math.sin(time * 18 + i * 1.7)) * Math.min(1.5, boost), 0, 1)
    sprite.scale.setScalar(base * (.9 + .12 * Math.sin(time * 20 + i)))
  })
}

function easeOutCubic(value: number) {
  const t = clamp(value)
  return 1 - Math.pow(1 - t, 3)
}

function applyAssembly(rig: Rig, v: number) {
  for (const part of rig.parts) {
    if (part.fixed) {
      part.object.visible = true
      continue
    }
    const p = clamp((v - part.start) / (part.end - part.start))
    if (p <= 0 && part.start > 0) {
      part.object.visible = false
      part.object.position.copy(part.homePos).add(part.fromPos)
      part.object.rotation.x += part.fromRot.x
      part.object.rotation.y += part.fromRot.y
      part.object.rotation.z += part.fromRot.z
      part.object.scale.multiplyScalar(part.scaleFrom)
      continue
    }
    const e = easeOutCubic(p)
    const o = 1 - e
    part.object.visible = true
    part.object.position.copy(part.homePos).addScaledVector(part.fromPos, o)
    part.object.rotation.x += part.fromRot.x * o
    part.object.rotation.y += part.fromRot.y * o
    part.object.rotation.z += part.fromRot.z * o
    part.object.scale.multiplyScalar(part.scaleFrom + (1 - part.scaleFrom) * e)
  }
}

function applyDisassemble(rig: Rig, t: number) {
  for (const part of rig.parts) {
    part.object.visible = true
    if (part.fixed) continue
    part.object.position.copy(part.homePos).addScaledVector(part.fromPos, t * 1.5)
    part.object.position.y += .45 * t
    part.object.rotation.x += part.fromRot.x * t * 1.2
    part.object.rotation.y += part.fromRot.y * t * 1.2
    part.object.rotation.z += part.fromRot.z * t * 1.2
    part.object.scale.multiplyScalar(1 - .8 * t)
  }
}

const BASE_COLOR = { red: 0xd11f28, redLight: 0xf04436, redDeep: 0x92131c, white: 0xf4f6fa }
const MIX = new T.Color()

function lerp(from: number, to: number, m: number) {
  return from + (to - from) * m
}
function mixColor(target: T.Color, from: number, to: number, m: number) {
  target.setHex(from)
  MIX.setHex(to)
  target.lerp(MIX, m)
}

function tintChest(rig: Rig, targetSpec: Spec, m: number) {
  const main = targetSpec.main === 'white' ? BASE_COLOR.white : BASE_COLOR.red
  const plate = targetSpec.heavy ? 0xffbb38 : targetSpec.main === 'white' ? BASE_COLOR.red : BASE_COLOR.redLight
  const deep = targetSpec.main === 'white' ? 0x8a1018 : 0x7a0f16
  mixColor(rig.M.red.color, BASE_COLOR.red, main, m)
  mixColor(rig.M.white.color, BASE_COLOR.white, main, m)
  mixColor(rig.M.redLight.color, BASE_COLOR.redLight, plate, m)
  mixColor(rig.M.redDeep.color, BASE_COLOR.redDeep, deep, m)
}

function morphChest(rig: Rig, oldSpec: Spec, targetSpec: Spec, m: number) {
  const chest = rig.chest
  if (!chest) return
  const oldScale = oldSpec.scale, targetScale = targetSpec.scale
  if (oldSpec.torsoW <= 0) {
    const pod = chest.torso
    const sx = lerp(1, (targetSpec.torsoW / 1.24) * (targetScale / oldScale), m)
    const sy = lerp(1, (targetSpec.torsoH / 1.54) * (targetScale / oldScale), m)
    const sz = lerp(1, (targetSpec.depth / .9) * (targetScale / oldScale), m)
    pod.scale.set(sx, sy, sz)
    pod.position.y = lerp(1.78, 2.30 * targetScale / oldScale, m)
    return
  }
  const torso = chest.torso
  const sx = lerp(1, (targetSpec.torsoW / oldSpec.torsoW) * (targetScale / oldScale), m)
  const sy = lerp(1, (targetSpec.torsoH / oldSpec.torsoH) * (targetScale / oldScale), m)
  const sz = lerp(1, (targetSpec.depth / oldSpec.depth) * (targetScale / oldScale), m)
  torso.scale.set(sx, sy, sz)
  const center = 2.30 * (oldScale * (1 - m) + targetScale * m)
  torso.position.y = center / oldScale - 1.8 - .5 * sy
  if (chest.core) {
    const cs = lerp(1, (targetSpec.coreR / oldSpec.coreR) * (targetScale / oldScale), m)
    chest.core.scale.setScalar(cs)
    chest.core.position.y = 2.38 * (oldScale * (1 - m) + targetScale * m) / oldScale - 1.8
  }
}

/* ------------------------------------------------------------------ */
/* 2D overlay: holo panel, particles, growth effects                   */
/* ------------------------------------------------------------------ */

const STAR = new Path2D('M0 -1Q.14 -.14 1 0Q.14 .14 0 1Q-.14 .14 -1 0Q-.14 -.14 0 -1Z')

function glow(c: CanvasRenderingContext2D, x: number, y: number, r: number, rgb: string, alpha: number) {
  if (alpha <= 0 || r <= 0) return
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, `rgba(${rgb},${alpha})`)
  g.addColorStop(.45, `rgba(${rgb},${alpha * .42})`)
  g.addColorStop(1, `rgba(${rgb},0)`)
  c.save()
  c.fillStyle = g
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.fill()
  c.restore()
}
function sparkle(c: CanvasRenderingContext2D, x: number, y: number, size: number, color: string, angle = 0, alpha = 1) {
  if (size <= .05 || alpha <= 0) return
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(size, size)
  c.globalAlpha *= alpha
  c.fillStyle = color
  c.fill(STAR)
  c.restore()
}

function drawStateOverlay(c: CanvasRenderingContext2D, level: number, state: ArmorState, stateTime: number, time: number, action?: ActionState) {
  if (action?.id === 'repulsor') {
    const duration = ACTION_TIME.get(action.id) ?? 2
    const t = clamp(action.age / duration)
    const k = ease(0, .16, t) * (1 - ease(.82, 1, t))
    if (k > 0) {
      for (const side of [-1, 1]) {
        const x = 100 + side * 38
        const y = 88
        glow(c, x, y, 20 + 8 * Math.sin(time * 14), '255, 190, 70', .5 * k)
        c.save()
        c.strokeStyle = 'rgba(160, 245, 255, .85)'
        c.globalAlpha = k
        c.lineWidth = 1.6
        c.shadowColor = '#ffbe3a'
        c.shadowBlur = 10
        c.beginPath()
        c.arc(x, y, 8 + 3 * Math.sin(time * 10), 0, TAU)
        c.stroke()
        c.restore()
        sparkle(c, x, y, 4.2 * k, '#d8fbff', time * 2, .9)
      }
    }
    return
  }
  const headCy = level === 1 ? 88 : 52
  if (state === 'thinking') {
    c.save()
    c.strokeStyle = 'rgba(255, 200, 90, .55)'
    c.lineWidth = 1.1
    c.setLineDash([6, 8])
    c.lineDashOffset = -time * 18
    c.shadowColor = '#ffb52e'
    c.shadowBlur = 8
    c.beginPath()
    c.ellipse(100, headCy, 47, 13, 0, 0, TAU)
    c.stroke()
    c.restore()
    for (let i = 0; i < 3; i++) {
      const x = 150 + i * 7.5
      const y = headCy - 30 - Math.sin(time * 5 - i) * 2.5
      glow(c, x, y, 9, '255, 200, 90', .55)
      c.fillStyle = '#fff2c8'
      c.beginPath()
      c.arc(x, y, 2.6, 0, TAU)
      c.fill()
    }
  } else if (state === 'working') {
    const x = 136, y = 42, w = 48, h = 36
    glow(c, x + w / 2, y + h / 2, 42, '255, 190, 70', .22)
    c.save()
    c.translate(x, y)
    c.fillStyle = 'rgba(8, 22, 36, .72)'
    c.strokeStyle = 'rgba(110, 232, 255, .88)'
    c.lineWidth = 1.2
    c.shadowColor = '#ffb52e'
    c.shadowBlur = 8
    c.beginPath()
    c.roundRect(0, 0, w, h, 6)
    c.fill()
    c.stroke()
    c.shadowBlur = 0
    c.fillStyle = 'rgba(255, 200, 80, .95)'
    c.fillRect(5, 5, 11, 2)
    c.fillStyle = 'rgba(255, 214, 100, .95)'
    c.fillRect(19, 5, 5, 2)
    for (let i = 0; i < 4; i++) {
      const length = 15 + 17 * Math.abs(Math.sin(time * 2.4 + i * 1.3))
      c.fillStyle = i === 3 ? 'rgba(255, 214, 100, .8)' : 'rgba(150, 240, 255, .7)'
      c.fillRect(5, 12 + i * 5.6, length, 2)
    }
    c.strokeStyle = 'rgba(255, 200, 80, .45)'
    c.lineWidth = 1
    c.setLineDash([3, 4])
    c.beginPath()
    c.moveTo(-8, h * .55)
    c.lineTo(-34, h * .8)
    c.stroke()
    c.restore()
  } else if (state === 'celebrate') {
    c.save()
    c.strokeStyle = 'rgba(255, 214, 100, .5)'
    c.lineWidth = 1.6
    c.beginPath()
    c.ellipse(100, 171, 46 + 5 * Math.sin(stateTime * 6), 9, 0, 0, TAU)
    c.stroke()
    c.restore()
    const colors = ['#ffd35c', '#ffe08a', '#ff6b52', '#fff6d0']
    for (let i = 0; i < 14; i++) {
      const angle = i * TAU / 14 + stateTime * 1.6
      const radius = 52 + 6 * Math.sin(stateTime * 4 + i)
      const x = 100 + Math.cos(angle) * radius
      const y = 92 + Math.sin(angle) * radius * .74 - 8 * Math.abs(Math.sin(stateTime * 3 + i))
      sparkle(c, x, y, 3.2 + (i % 3) * 1.6, colors[i % 4], stateTime * 1.5 + i, .92)
      if (i % 4 === 0) {
        c.save()
        c.translate(x + 4, y + 5)
        c.rotate(stateTime * 3 + i)
        c.fillStyle = colors[(i + 1) % 4]
        c.fillRect(-2.6, -1.2, 5.2, 2.4)
        c.restore()
      }
    }
  } else if (level >= 5) {
    for (let i = 0; i < 5; i++) {
      const p = (time * .22 + i * .21) % 1
      const x = 100 + Math.cos(i * 2.3 + time * .4) * (42 + 10 * (i % 2))
      const y = 150 - p * 86
      sparkle(c, x, y, 2 + (i % 2) * 1.3, i % 2 ? '#ffd766' : '#ffd166', time + i, Math.sin(Math.PI * p) * .75)
    }
  }
}

function drawGrowthOverlay(c: CanvasRenderingContext2D, _to: number, elapsed: number) {
  const u = clamp(elapsed / growthSeconds)
  const colors = ['#ffd35c', '#ffe08a', '#ff6b52', '#fff6d0']
  if (u < SWAP) {
    const charge = ease(0, .14, u)
    const scatter = ease(.14, SWAP, u)
    const rx = 34 + 16 * charge + 18 * scatter
    c.save()
    c.globalCompositeOperation = 'lighter'
    c.strokeStyle = '#ffbe3a'
    c.shadowColor = '#ffbe3a'
    c.shadowBlur = 8
    c.lineWidth = 2.2
    c.beginPath()
    c.ellipse(100, 170, rx, rx * .2, 0, 0, TAU)
    c.stroke()
    c.globalAlpha = .5
    c.lineWidth = 1.1
    c.setLineDash([5, 7])
    c.beginPath()
    c.ellipse(100, 170, rx * .78, rx * .16, 0, 0, TAU)
    c.stroke()
    c.restore()

    glow(c, 100, 94, 16 + 14 * charge + 22 * scatter, '255, 200, 80', .22 + .32 * charge)
    const morph = ease(.04, SWAP, u)
    if (morph > 0) {
      const fade = morph * (1 - scatter * .35)
      c.save()
      c.globalCompositeOperation = 'lighter'
      c.shadowColor = '#ffbe3a'
      c.shadowBlur = 8
      c.globalAlpha = fade
      c.strokeStyle = 'rgba(120, 238, 255, .8)'
      c.lineWidth = 1.3
      c.beginPath()
      c.arc(100, 94, 34 + 4 * Math.sin(u * 20), 0, TAU)
      c.stroke()
      const sy = 70 + 46 * morph
      const scan = c.createLinearGradient(68, 0, 132, 0)
      scan.addColorStop(0, 'rgba(255, 200, 80, 0)')
      scan.addColorStop(.5, 'rgba(225, 252, 255, .95)')
      scan.addColorStop(1, 'rgba(255, 200, 80, 0)')
      c.strokeStyle = scan
      c.lineWidth = 2.6
      c.beginPath()
      c.moveTo(68, sy)
      c.lineTo(132, sy)
      c.stroke()
      c.restore()
    }
    for (let i = 0; i < 8; i++) {
      const angle = i * TAU / 8 + Math.PI / 8
      const radius = 54 - 22 * charge + 14 * scatter
      sparkle(c, 100 + Math.cos(angle) * radius, 94 + Math.sin(angle) * radius * .86, 2.2 + 1.2 * charge, colors[i % 4], angle, (.35 + .5 * charge) * (1 - scatter * .6))
    }
    for (let i = 0; i < 14; i++) {
      const angle = i * 2.399 + .5
      const dist = 10 + 60 * scatter * (.72 + (i % 3) * .16)
      sparkle(c, 100 + Math.cos(angle) * dist, 94 + Math.sin(angle) * dist * .86, (i % 3 === 0 ? 4.2 : 2.4) * (.6 + .6 * charge) * (1 - scatter * .3), colors[i % 4], angle, (.4 + .5 * charge) * (1 - scatter * .65))
    }
    const flash = clamp(1 - Math.abs(u - SWAP) / .075)
    if (flash > 0) drawFlash(c, 100, 94, flash)
    return
  }

  const v = clamp((u - SWAP) / (1 - SWAP))
  const guideFade = 1 - ease(.58, .8, v)
  if (guideFade > 0) {
    const grow = .82 + .18 * ease(0, .25, v)
    c.save()
    c.globalCompositeOperation = 'lighter'
    c.shadowColor = '#ffbe3a'
    c.shadowBlur = 6
    c.strokeStyle = 'rgba(255, 200, 90, .58)'
    c.lineWidth = 1.2
    c.setLineDash([4, 7])
    c.globalAlpha = guideFade
    c.beginPath()
    c.arc(100, 94, 62 * grow, 0, TAU)
    c.stroke()
    c.setLineDash([])
    c.strokeStyle = 'rgba(255, 211, 92, .45)'
    c.lineWidth = 1
    c.beginPath()
    c.arc(100, 94, 48 * grow, 0, TAU)
    c.stroke()
    for (let i = 0; i < 4; i++) {
      const angle = i * TAU / 4 + Math.PI / 4
      c.beginPath()
      c.moveTo(100 + Math.cos(angle) * 66 * grow, 94 + Math.sin(angle) * 66 * grow)
      c.lineTo(100 + Math.cos(angle) * 72 * grow, 94 + Math.sin(angle) * 72 * grow)
      c.stroke()
    }
    c.restore()
  }

  const locks = [
    { t: .2, r: 16 }, { t: .34, r: 30 }, { t: .4, r: 34 },
    { t: .46, r: 40 }, { t: .5, r: 36 }, { t: .64, r: 54 }, { t: .7, r: 62 },
  ]
  for (const lock of locks) {
    const age = (v - lock.t) / .12
    if (age <= 0 || age >= 1) continue
    c.save()
    c.globalCompositeOperation = 'lighter'
    c.strokeStyle = '#ffe08a'
    c.globalAlpha = (1 - age) * .78
    c.lineWidth = 2.2 * (1 - age) + .4
    c.shadowColor = '#ffbe3a'
    c.shadowBlur = 8
    c.beginPath()
    c.arc(100, 94, lock.r * (.55 + .55 * age), 0, TAU)
    c.stroke()
    c.restore()
    for (let i = 0; i < 5; i++) {
      const angle = i * TAU / 5 + lock.t * 9
      const dist = lock.r * (.35 + .7 * age)
      sparkle(c, 100 + Math.cos(angle) * dist, 94 + Math.sin(angle) * dist * .86, 3.2 * (1 - age), colors[i % 4], angle, 1 - age)
    }
  }

  const burst = clamp((v - .58) / .3)
  if (burst > 0 && burst < 1) {
    for (let i = 0; i < 22; i++) {
      const angle = i * 2.399 + .4
      const dist = 14 + 66 * ease(0, 1, burst)
      const x = 100 + Math.cos(angle) * dist
      const y = 94 + Math.sin(angle) * dist * .84 - 8 * Math.sin(Math.PI * burst)
      const size = (i % 3 === 0 ? 4.6 : 2.5) * (1 - burst * .5)
      sparkle(c, x, y, size, colors[i % 4], angle + burst * 2, 1 - burst * .85)
    }
  }
  const impact = clamp((v - .62) / .28)
  if (impact > 0 && impact < 1) {
    c.save()
    c.strokeStyle = '#ffd35c'
    c.globalAlpha = .75 * Math.sin(Math.PI * impact)
    c.lineWidth = 2.2 * (1 - impact) + .5
    c.beginPath()
    c.ellipse(100, 169, 20 + 42 * impact, 4 + 8 * impact, 0, 0, TAU)
    c.stroke()
    c.restore()
  }
  const flash = clamp(1 - Math.abs(u - SWAP) / .085)
  if (flash > 0) drawFlash(c, 100, 94, flash)
}

function drawFlash(c: CanvasRenderingContext2D, x: number, y: number, alpha: number) {
  if (alpha <= 0) return
  c.save()
  c.globalCompositeOperation = 'lighter'
  glow(c, x, y, 76, '190, 246, 255', alpha * .95)
  glow(c, x, y, 46, '255, 240, 190', alpha)
  c.fillStyle = `rgba(255,255,255,${alpha * .9})`
  c.beginPath()
  c.arc(x, y, 10 + alpha * 8, 0, TAU)
  c.fill()
  c.strokeStyle = `rgba(190, 246, 255, ${alpha * .8})`
  c.lineWidth = 2.2
  for (const angle of [0, Math.PI / 2]) {
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    c.beginPath()
    c.moveTo(-68 * alpha, 0)
    c.lineTo(68 * alpha, 0)
    c.stroke()
    c.restore()
  }
  c.restore()
}

/* ------------------------------------------------------------------ */
/* WebGL scene                                                         */
/* ------------------------------------------------------------------ */

export const growthSeconds = 3.0
const SWAP = .32

class ArmorScene {
  private renderer: T.WebGLRenderer
  private scene = new T.Scene()
  private camera = new T.PerspectiveCamera(26, 1, .1, 40)
  private env: T.WebGLRenderTarget
  private glowTex = makeGlowTexture()
  private target: Rig
  private old?: Rig
  private lastPixels = 0

  constructor(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext, private level: number, needsOld: boolean) {
    this.renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true, powerPreference: 'low-power' })
    this.renderer.setClearColor(0x000000, 0)
    this.renderer.toneMapping = T.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.26
    this.renderer.outputColorSpace = T.SRGBColorSpace

    const pmrem = new T.PMREMGenerator(this.renderer)
    const room = new RoomEnvironment()
    this.env = pmrem.fromScene(room, .04, .1, 100, { size: 64 })
    pmrem.dispose()
    room.dispose?.()
    this.scene.environment = this.env.texture
    this.scene.environmentIntensity = 1.18

    const key = new T.DirectionalLight(0xfff1dc, 3.45)
    key.position.set(-3.6, 6.2, 6.4)
    const rim = new T.DirectionalLight(0x63d8ff, 2.5)
    rim.position.set(4.2, 4.6, -5.2)
    const warm = new T.DirectionalLight(0xffb45a, 1.4)
    warm.position.set(2.4, 2.2, 5)
    this.scene.add(new T.HemisphereLight(0xd8e8ff, 0x321010, .72), key, rim, warm)

    this.camera.position.set(0, 2.1, 10.6)
    this.camera.lookAt(0, 2.0, 0)

    this.target = makeRig(level, this.glowTex)
    this.scene.add(this.target.root)
    if (needsOld && level > 1) {
      this.old = makeRig(level - 1, this.glowTex)
      this.old.root.visible = false
      this.scene.add(this.old.root)
    }
  }

  render(time: number, state: ArmorState, stateTime: number, px: number, py: number, growthAge?: number, action?: ActionState) {
    const growing = growthAge !== undefined
    if (!growing) {
      this.target.root.visible = true
      if (this.old) this.old.root.visible = false
      poseRig(this.target, this.level, time, state, stateTime, px, py, {}, action)
    } else {
      const u = clamp(growthAge! / growthSeconds)
      if (u < SWAP && this.old) {
        const oldLevel = this.level - 1
        const oldSpec = SPECS[oldLevel - 1]
        const targetSpec = SPECS[this.level - 1]
        this.old.root.visible = true
        this.target.root.visible = false
        const charge = ease(0, .14, u)
        const scatter = ease(.14, SWAP, u)
        const morph = ease(.04, SWAP, u)
        const lift = oldSpec.hover * (1 - morph) + targetSpec.hover * (targetSpec.scale / oldSpec.scale) * morph
        poseRig(this.old, oldLevel, time, 'idle', 0, px, py, {
          lift,
          scale: 1,
          boost: 1 + 2.2 * charge + 2.6 * scatter + 1.2 * morph,
          deploy: Math.max(.3, 1 - .4 * scatter),
          armRaise: .2 * charge,
          elbow: -.35 * scatter,
          knee: .25 * scatter,
          curl: .14 + .5 * scatter,
        })
        applyDisassemble(this.old, scatter)
        morphChest(this.old, oldSpec, targetSpec, morph)
        tintChest(this.old, targetSpec, morph)
      } else {
        if (this.old) this.old.root.visible = false
        this.target.root.visible = true
        const v = clamp((u - SWAP) / (1 - SWAP))
        const lock = ease(.5, .82, v)
        const bump = Math.sin(Math.PI * clamp((v - .56) / .32))
        poseRig(this.target, this.level, time, 'idle', 0, px, py, {
          lift: SPECS[this.level - 1].hover,
          scale: 1 + .018 * bump,
          boost: 2 - 1.1 * ease(.1, .82, v),
          deploy: clamp(ease(.36, .7, v) + .08 * Math.sin(Math.PI * clamp((v - .5) / .35))),
          armRaise: .04 + .35 * Math.sin(Math.PI * clamp((v - .35) / .4)) * (1 - ease(.62, .95, v)),
          armX: -.12 * Math.sin(Math.PI * clamp((v - .15) / .5)),
          elbow: -.55 * (1 - lock),
          knee: .3 * (1 - lock),
          curl: .1 + .5 * (1 - lock),
        })
        applyAssembly(this.target, v)
      }
    }
    this.renderer.render(this.scene, this.camera)
  }

  resize(px: number) {
    if (px === this.lastPixels) return
    this.lastPixels = px
    this.renderer.setPixelRatio(1)
    this.renderer.setSize(px, px, false)
  }

  dispose() {
    for (const rig of [this.target, this.old]) {
      if (!rig) continue
      rig.geos.forEach(geo => geo.dispose())
      Object.values(rig.M).forEach(mat => mat.dispose())
      rig.spriteMats.forEach(mat => mat.dispose())
    }
    this.glowTex.dispose()
    this.env.dispose()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }
}

/* ------------------------------------------------------------------ */
/* custom element                                                      */
/* ------------------------------------------------------------------ */

const STATES: readonly ArmorState[] = ['idle', 'thinking', 'working', 'celebrate']

function drawFallback(c: CanvasRenderingContext2D, level: number) {
  const accent = ARMOR_STAGES[level - 1].accent
  c.clearRect(0, 0, 200, 200)
  glow(c, 100, 96, 70, '255, 190, 70', .22)
  c.fillStyle = '#a5121b'
  c.strokeStyle = '#f2aa2b'
  c.lineWidth = 4
  c.beginPath()
  c.moveTo(100, 44)
  c.quadraticCurveTo(148, 52, 154, 100)
  c.lineTo(140, 144)
  c.lineTo(100, 162)
  c.lineTo(60, 144)
  c.lineTo(46, 100)
  c.quadraticCurveTo(52, 52, 100, 44)
  c.closePath()
  c.fill()
  c.stroke()
  c.fillStyle = accent
  c.beginPath()
  c.arc(100, 100, 18, 0, TAU)
  c.fill()
  c.fillStyle = '#fff4d4'
  c.fillRect(72, 84, 22, 6)
  c.fillRect(106, 84, 22, 6)
}

export class ArmorAvatar extends HTMLElement {
  private dispose?: () => void
  private resync?: () => void

  connectedCallback() {
    if (this.dispose) return
    this.setAttribute('role', 'img')
    const glCanvas = document.createElement('canvas')
    glCanvas.dataset.renderer = 'webgl'
    const fxCanvas = document.createElement('canvas')
    fxCanvas.dataset.overlay = 'true'
    fxCanvas.setAttribute('aria-hidden', 'true')
    this.replaceChildren(glCanvas, fxCanvas)

    const fx = fxCanvas.getContext('2d')
    if (!fx) return

    let rect: DOMRect | undefined
    let visible = true
    let lastState = ''
    let stateStart = 0
    let lastAction = ''
    let actionStart = 0
    let phaseStart: number | undefined
    let landed: number | undefined
    let lookX = 0, lookY = 0, targetX = 0, targetY = 0
    let scene: ArmorScene | undefined

    const stateOf = (): ArmorState => STATES.includes(this.dataset.state as ArmorState) ? this.dataset.state as ArmorState : 'idle'
    const levelOf = () => clamp(Math.round(Number(this.getAttribute('stage')) || 1), 1, 6)
    const label = () => {
      const lv = levelOf()
      const stage = ARMOR_STAGES[lv - 1]
      this.setAttribute('aria-label', `第${lv}阶段 · ${stage.name} · ${stage.title}`)
    }
    const onMove = (event: PointerEvent) => {
      if (!rect) return
      targetX = clamp((event.clientX - (rect.left + rect.width / 2)) / (rect.width * .62), -1, 1)
      targetY = clamp((event.clientY - (rect.top + rect.height * .45)) / (rect.height * .62), -1, 1)
    }
    const onLeave = () => { targetX = 0; targetY = 0 }

    const observer = new IntersectionObserver(entries => {
      const entry = entries[entries.length - 1]
      if (entry.isIntersecting) {
        visible = true
        requestFrame()
      } else {
        const box = this.getBoundingClientRect()
        if (box.width < 2 || box.height < 2) visible = false
      }
    })
    observer.observe(this)
    const resize = new ResizeObserver(() => requestFrame())
    resize.observe(this)
    this.addEventListener('pointermove', onMove)
    this.addEventListener('pointerleave', onLeave)

    const unsubscribe = subscribeFrames({
      measure: () => { if (visible) rect = this.getBoundingClientRect() },
      draw: (time) => {
        if (!visible) return false
        if (!rect || rect.width < 2 || rect.height < 2) rect = this.getBoundingClientRect()
        if (rect.width < 2 || rect.height < 2) return false
        const level = levelOf()
        const evolving = this.hasAttribute('evolve')
        const state = stateOf()
        if (state !== lastState) { lastState = state; stateStart = time }
        const reduced = prefersReducedMotion()
        const side = Math.min(rect.width, rect.height)
        const px = Math.max(64, Math.min(960, Math.round(side * Math.min(window.devicePixelRatio || 1, 2))))

        if (!scene) {
          const gl = glCanvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })
          if (gl) {
            scene = new ArmorScene(glCanvas, gl, level, evolving)
          } else {
            glCanvas.remove()
          }
        }

        if (fxCanvas.width !== px || fxCanvas.height !== px) fxCanvas.width = fxCanvas.height = px
        const scale = px / 200
        fx.setTransform(scale, 0, 0, scale, 0, 0)
        fx.clearRect(0, 0, 200, 200)

        if (reduced) { lookX = targetX; lookY = targetY }
        else { lookX += (targetX - lookX) * .12; lookY += (targetY - lookY) * .12 }

        let growthAge: number | undefined
        let phase: 'before' | 'after' | 'settled' | undefined
        if (evolving) {
          phaseStart ??= time
          const age = time - phaseStart
          if (!reduced && age < growthSeconds) {
            growthAge = age
            phase = age / growthSeconds < SWAP ? 'before' : 'after'
          } else {
            if (landed === undefined) landed = time
            phase = 'settled'
          }
          if (fxCanvas.dataset.phase !== phase) fxCanvas.dataset.phase = phase
        }

        const actionId = this.dataset.action as ArmorAction | undefined
        let action: ActionState | undefined
        if (actionId && ACTION_TIME.has(actionId)) {
          if (actionId !== lastAction) {
            lastAction = actionId
            actionStart = time
          }
          const duration = ACTION_TIME.get(actionId) ?? 2
          action = { id: actionId, age: reduced ? duration * .45 : Math.max(0, time - actionStart) }
        } else if (!actionId) {
          lastAction = ''
        }

        if (scene) {
          scene.resize(px)
          scene.render(reduced ? 0 : time, state, reduced ? 0 : Math.max(0, time - stateStart), reduced ? 0 : lookX, reduced ? 0 : lookY, growthAge, action)
          if (growthAge !== undefined) drawGrowthOverlay(fx, level, growthAge)
          else if (!reduced) drawStateOverlay(fx, level, state, Math.max(0, time - stateStart), time, action)
        } else {
          drawFallback(fx, level)
        }
        return reduced ? false : evolving ? 1 / 60 : 1 / 30
      },
    })

    this.resync = () => {
      phaseStart = undefined
      landed = undefined
      lastState = ''
      lastAction = ''
      rect = undefined
      visible = true
      if (fxCanvas.dataset.phase) delete fxCanvas.dataset.phase
      label()
      requestFrame()
    }
    this.dispose = () => {
      unsubscribe()
      observer.disconnect()
      resize.disconnect()
      this.removeEventListener('pointermove', onMove)
      this.removeEventListener('pointerleave', onLeave)
      scene?.dispose()
    }
    this.resync()
  }

  disconnectedCallback() {
    this.dispose?.()
    this.dispose = undefined
    this.resync = undefined
  }

  sync() {
    this.resync?.()
  }
}

if (!customElements.get('armor-avatar')) customElements.define('armor-avatar', ArmorAvatar)
