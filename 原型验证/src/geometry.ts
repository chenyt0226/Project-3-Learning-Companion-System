/**
 * 圆角正多边形几何，viewBox 100×100，与 open-bot-avatar 的角色契约一致。
 * 奇数边尖朝上（三角形、五边形、七边形），偶数边平底（四边形、六边形、八边形），
 * 这样每个阶段都有稳定的“站立”姿态，边数变化一眼可见。
 */

export interface Polygon {
  /** 边数 3..8 */
  sides: number
  /** 中心，viewBox 单位 */
  cx: number
  cy: number
  /** 外接圆半径 */
  radius: number
  /** 顶点圆角退让距离，越大越圆润 */
  round: number
}

/** 平面点，viewBox 单位 */
export type Point = [number, number]

const rad = (deg: number) => (deg * Math.PI) / 180
const round2 = (n: number) => Math.round(n * 100) / 100

/** 正多边形顶点，按角度递增（屏幕上的顺时针）；奇数边从正上方起，偶数边从右上角起。 */
export function polygonPoints(spec: Polygon): Point[] {
  const start = -90 + (spec.sides % 2 ? 0 : 180 / spec.sides)
  return Array.from({ length: spec.sides }, (_, i) => {
    const a = rad(start + (i * 360) / spec.sides)
    return [spec.cx + spec.radius * Math.cos(a), spec.cy + spec.radius * Math.sin(a)] as Point
  })
}

/** 任意顶点序列的圆角闭合 path：每个顶点用二次贝塞尔过渡，圆角不超过相邻边长度的 40%。 */
export function roundedPointsPath(points: readonly Point[], round: number): string {
  const n = points.length
  const before: Point[] = []
  const after: Point[] = []
  for (let i = 0; i < n; i++) {
    const p = points[i]
    const prev = points[(i - 1 + n) % n]
    const next = points[(i + 1) % n]
    const dp = Math.hypot(prev[0] - p[0], prev[1] - p[1]) || 1
    const dn = Math.hypot(next[0] - p[0], next[1] - p[1]) || 1
    const back = Math.min(round, dp * 0.4)
    const fwd = Math.min(round, dn * 0.4)
    before.push([p[0] + ((prev[0] - p[0]) / dp) * back, p[1] + ((prev[1] - p[1]) / dp) * back])
    after.push([p[0] + ((next[0] - p[0]) / dn) * fwd, p[1] + ((next[1] - p[1]) / dn) * fwd])
  }
  let d = `M${round2(before[0][0])} ${round2(before[0][1])}`
  for (let i = 0; i < n; i++) {
    const p = points[i]
    const next = before[(i + 1) % n]
    d += `Q${round2(p[0])} ${round2(p[1])} ${round2(after[i][0])} ${round2(after[i][1])}`
    d += `L${round2(next[0])} ${round2(next[1])}`
  }
  return d + 'Z'
}

/** 正多边形的圆角 path（角色契约用）。 */
export function roundedPolygonPath(spec: Polygon): string {
  return roundedPointsPath(polygonPoints(spec), spec.round)
}
