/**
 * 极简积分/经验结算法则：纯函数，不依赖 DOM，便于单测与移植。
 * 规则：
 *  - 学习任务给“可用积分”，投喂消耗积分换经验；
 *  - 经验达到当前阶门槛自动升阶，溢出经验带到下一阶；
 *  - 满级（Lv.6 八边形）继续累计经验，不再扣减，也不再升阶。
 */
import { ECONOMY, MAX_LEVEL, needOf, stageOf, type Level } from './stages'

export interface Progress {
  level: Level
  xp: number
  points: number
}

export interface Outcome {
  progress: Progress
  previous: Progress
  changed: boolean
  /** 本次操作是否跨阶（可能一次跨多阶，例如调试时一次加了大量经验） */
  leveledUp: boolean
  levelsGained: number
  /** 失败原因；成功时为空 */
  reason?: string
}

export function createProgress(overrides: Partial<Progress> = {}): Progress {
  const level = (overrides.level ?? 1) as Level
  return {
    level: level < 1 ? 1 : level > MAX_LEVEL ? MAX_LEVEL : (level as Level),
    xp: Math.max(0, overrides.xp ?? 0),
    points: Math.max(0, overrides.points ?? ECONOMY.startPoints),
  }
}

export function maxed(level: Level): boolean {
  return level >= MAX_LEVEL
}

function result(previous: Progress, progress: Progress, reason?: string): Outcome {
  const levelsGained = progress.level - previous.level
  return { progress, previous, changed: progress !== previous, leveledUp: levelsGained > 0, levelsGained, reason }
}

/** 把累计经验按当前阶门槛连续扣减，直到不再达标或满级。 */
function settle(level: Level, xp: number): { level: Level; xp: number } {
  let l: number = level
  let x = xp
  while (l < MAX_LEVEL) {
    const need = needOf(l as Level)
    if (x < need) break
    x -= need
    l++
  }
  return { level: l as Level, xp: x }
}

/** 投喂：扣积分、加经验，满阈值自动升阶。满级后仍可继续投喂累计经验。 */
export function feed(p: Progress): Outcome {
  if (p.points < ECONOMY.feedCost) return result(p, p, '可用积分不足，先去做点学习任务吧')
  const base: Progress = { ...p, points: p.points - ECONOMY.feedCost, xp: p.xp + ECONOMY.feedXp }
  if (maxed(p.level)) return result(p, base, '已经是满级八边形，经验继续累计')
  const settled = settle(base.level, base.xp)
  return result(p, { ...base, level: settled.level, xp: settled.xp })
}

/** 模拟学习：加可用积分（不影响经验）。 */
export function addPoints(p: Progress, amount: number): Outcome {
  const delta = Math.trunc(amount)
  if (!delta) return result(p, p, '加分数额无效')
  return result(p, { ...p, points: Math.max(0, p.points + delta) })
}

/** 调试：一键升到下一阶（经验清零，等价于把本阶门槛填满并结算）。 */
export function ascend(p: Progress): Outcome {
  if (maxed(p.level)) return result(p, p, '已经是满级八边形')
  const next = (p.level + 1) as Level
  return result(p, { ...p, level: next, xp: 0 })
}

/** 调试：直接跳到指定阶，用于快速检查 3 到 8 边形全流程。 */
export function jumpTo(p: Progress, level: Level): Outcome {
  const target = Math.min(MAX_LEVEL, Math.max(1, Math.round(level))) as Level
  if (target === p.level) return result(p, p)
  return result(p, { ...p, level: target, xp: 0 })
}

export function reset(): Progress {
  return createProgress()
}

/** 给界面用的一组派生值。 */
export function describeProgress(p: Progress) {
  const stage = stageOf(p.level)
  const need = needOf(p.level)
  const ratio = need === 0 ? 1 : Math.min(1, p.xp / need)
  return { stage, need, ratio, maxed: maxed(p.level), next: need === 0 ? null : stageOf((p.level + 1) as Level) }
}
