// 一次性几何校验入口，打包后用 node 跑，确认六阶轮廓都满足 open-bot-avatar 的 v1 契约。
import { analyzeBody } from '../node_modules/open-bot-avatar/dist/validate.js'
import { DEFINITIONS, STAGES } from './src/stages'

for (const [i, stage] of STAGES.entries()) {
  const def = DEFINITIONS[i]
  const body = analyzeBody(def.body.path)
  const b = body.bounds
  console.log(
    'Lv.' + stage.level, stage.sides + '边',
    'area', body.area,
    'bounds', [b.minX, b.minY, b.maxX, b.maxY].map(n => Math.round(n * 10) / 10).join('..'),
    'subpaths', body.subpaths.length,
    'path', def.body.path.slice(0, 48) + '…',
  )
}
