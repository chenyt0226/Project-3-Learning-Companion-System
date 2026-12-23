/**
 * 六阶多边形养成配置：几何、配色、装饰与积分/经验参数。
 * 所有数值集中在 STAGES 与 ECONOMY 两处，改这里即可调整成长节奏。
 */
import { validateAvatar, type AvatarDefinition } from 'open-bot-avatar'
import { roundedPolygonPath, type Polygon } from './geometry'

export type Level = 1 | 2 | 3 | 4 | 5 | 6

/** 叠加在角色外的装饰层（不参与 open-bot-avatar 的轮廓校验）。 */
export type Decor = 'ground' | 'studs' | 'core' | 'side' | 'particles' | 'halo' | 'crown'

export interface Stage {
  level: Level
  /** 多边形边数，也是“成长感”的主指标 */
  sides: number
  name: string
  tagline: string
  /** 角色主色 */
  color: string
  radius: number
  round: number
  /** 升到下一阶所需经验；满级为 0 */
  xpNeed: number
  decor: readonly Decor[]
}

/** 每阶的几何与视觉差异：边数 +1、半径 32→37、配色由青绿走向金色。
 *  三角形顶端最窄，半径需要略大才能容下双眼留白（见 validateAvatar）。 */
export const STAGES: readonly Stage[] = [
  { level: 1, sides: 3, name: '圆角三角', tagline: '刚出发，先把形状站稳', color: '#2f8f86', radius: 32, round: 8, xpNeed: 20, decor: ['ground'] },
  { level: 2, sides: 4, name: '圆角方形', tagline: '多一条边，多一层配色', color: '#2c9b83', radius: 32.5, round: 9, xpNeed: 30, decor: ['ground', 'studs'] },
  { level: 3, sides: 5, name: '五边形', tagline: '核心亮起来了', color: '#35a475', radius: 33.5, round: 7.5, xpNeed: 45, decor: ['ground', 'studs', 'core'] },
  { level: 4, sides: 6, name: '六边形', tagline: '侧边挂件与立体阴影', color: '#52a851', radius: 34.5, round: 7, xpNeed: 60, decor: ['ground', 'studs', 'core', 'side'] },
  { level: 5, sides: 7, name: '七边形', tagline: '微光粒子与双层光影', color: '#8aab34', radius: 36, round: 6.5, xpNeed: 80, decor: ['ground', 'studs', 'core', 'side', 'particles'] },
  { level: 6, sides: 8, name: '八边形 · 完全体', tagline: '满级光环与皇冠', color: '#d9a21b', radius: 37, round: 6, xpNeed: 0, decor: ['ground', 'studs', 'core', 'side', 'particles', 'halo', 'crown'] },
]

/** 积分与经验：投喂一次扣多少积分、加多少经验；调试按钮一次加多少学习积分。 */
export const ECONOMY = {
  /** 投喂消耗的积分 */
  feedCost: 10,
  /** 投喂获得的经验 */
  feedXp: 12,
  /** 初始可用积分 */
  startPoints: 60,
  /** “+100 模拟学习积分”一次加的量 */
  studyPoints: 100,
  /** 升阶庆祝时长（毫秒），结束后回 idle。库原版 done 一轮 3.87 秒，这里按相同比例缩到 2 秒内跑完 */
  celebrateMs: 2000,
  /** 单阶升阶的轮廓变形时长（毫秒）。比转圈的加速段长，形变发生在转圈过程中 */
  morphMs: 1600,
  /** 一次跨多阶时每一阶的变形时长（毫秒） */
  chainMs: 500,
} as const

/** 双眼位置：三角形上窄下宽，间距 16、略低于中心才能对六阶都满足 1.2 单位留白。 */
export const EYES = { x: 50, y: 46, spacing: 16, scale: 1 } as const

/** 多边形几何（viewBox 100×100，中心略低于视觉中心，给头顶装饰留位置）。 */
export function polygonOf(stage: Stage): Polygon {
  return { sides: stage.sides, cx: 50, cy: 52, radius: stage.radius, round: stage.round }
}

/** 由阶段配置生成 open-bot-avatar 的角色定义，并走它的 v1 契约校验。 */
export function definitionOf(stage: Stage): AvatarDefinition {
  const result = validateAvatar({
    version: 1,
    id: 'poly-' + stage.sides,
    name: stage.name,
    body: { path: roundedPolygonPath(polygonOf(stage)) },
    eyes: { ...EYES },
  })
  if (!result.ok) throw Error('poly-' + stage.sides + ': ' + result.errors.join('; '))
  return result.value
}

export const DEFINITIONS: readonly AvatarDefinition[] = STAGES.map(definitionOf)
export const LEVELS: readonly Level[] = STAGES.map(s => s.level)
/** 最高阶：Lv.6 八边形 */
export const MAX_LEVEL = 6 as const

export function stageOf(level: Level): Stage {
  const stage = STAGES.find(s => s.level === level)
  if (!stage) throw Error('unknown level ' + level)
  return stage
}

/** 升到下一阶所需经验；满级返回 0（不再扣减）。 */
export function needOf(level: Level): number {
  return level >= MAX_LEVEL ? 0 : stageOf(level).xpNeed
}

export function clampLevel(n: number): Level {
  return (Math.min(MAX_LEVEL, Math.max(1, Math.round(n))) as Level)
}
