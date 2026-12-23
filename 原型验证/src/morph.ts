/**
 * 升阶变形：少一条边的多边形，先在一条边的中点“长”出一个新顶点（此时轮廓不变），
 * 再把全部顶点一一插值到下一阶的顶点上 —— 新边就从身体里鼓出来，而不是直接换模型。
 */
import { polygonPoints, type Point } from './geometry'
import { polygonOf, stageOf, type Level } from './stages'

export interface MorphPair {
  /** 起点顶点序列（比终点多插了一个中点顶点，两者等长） */
  from: Point[]
  /** 终点顶点序列，与 from 一一对应 */
  to: Point[]
  roundFrom: number
  roundTo: number
}

const squared = (a: Point, b: Point) => {
  const dx = a[0] - b[0]
  const dy = a[1] - b[1]
  return dx * dx + dy * dy
}

/** 只处理相邻两阶（边数 +1）；跨多阶由调用方拆成逐阶变形。 */
export function morphPair(fromLevel: Level, toLevel: Level): MorphPair {
  const fromPoly = polygonOf(stageOf(fromLevel))
  const toPoly = polygonOf(stageOf(toLevel))
  if (toPoly.sides !== fromPoly.sides + 1) {
    throw Error('morphPair expects adjacent levels, got ' + fromPoly.sides + ' → ' + toPoly.sides)
  }
  const fromPts = polygonPoints(fromPoly)
  const toPts = polygonPoints(toPoly)

  let best: MorphPair | null = null
  let bestCost = Infinity
  for (let edge = 0; edge < fromPts.length; edge++) {
    const p = fromPts[edge]
    const q = fromPts[(edge + 1) % fromPts.length]
    const mid: Point = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
    const grown: Point[] = []
    for (let i = 0; i < fromPts.length; i++) {
      grown.push(fromPts[i])
      if (i === edge) grown.push(mid)
    }
    for (let rot = 0; rot < toPts.length; rot++) {
      let cost = 0
      for (let i = 0; i < grown.length; i++) cost += squared(grown[i], toPts[(rot + i) % toPts.length])
      if (cost < bestCost) {
        bestCost = cost
        best = {
          from: grown,
          to: toPts.map((_, i) => toPts[(rot + i) % toPts.length] as Point),
          roundFrom: fromPoly.round,
          roundTo: toPoly.round,
        }
      }
    }
  }
  return best as MorphPair
}

/** 按进度 t（0..1，可略超 1 做回弹）插值出当前顶点序列。 */
export function morphAt(pair: MorphPair, t: number): Point[] {
  return pair.from.map((p, i): Point => [p[0] + (pair.to[i][0] - p[0]) * t, p[1] + (pair.to[i][1] - p[1]) * t])
}
