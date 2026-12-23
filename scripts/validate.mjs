import { readFileSync } from 'node:fs'
import { validateAvatar } from 'open-bot-avatar'
// The public validator checks v1. The pinned engine's strict CLI also checks these two metrics.
import { analyzeBody } from '../node_modules/open-bot-avatar/dist/validate.js'
import { faceRoom } from '../node_modules/open-bot-avatar/dist/volume.js'
import { silhouetteSeams } from '../node_modules/open-bot-avatar/dist/seams.js'

const result = validateAvatar(JSON.parse(readFileSync('companion/xingya.json', 'utf8')))
if (!result.ok) throw Error(result.errors.join('\n'))
const body = analyzeBody(result.value.body.path)
const face = faceRoom(result.value, body)
const seams = silhouetteSeams(body.polys)
if (!face.ok || seams.length) throw Error(JSON.stringify({ face, seams }))
if (body.subpaths.length !== 9 || body.subpaths.some(p => p.hole)) {
  throw Error('The Xingya finish expects nine solid parts')
}
console.log(result.value.name, 'v1 OK', face, 'seams', seams.length)
import { avatarFrame } from 'open-bot-avatar'
const milkyfrogGrowth=JSON.parse(readFileSync('companion/milkyfrog.json','utf8'))
if(milkyfrogGrowth.length!==6) throw Error('Expected six growth stages')
for (const def of milkyfrogGrowth) {
  const body=analyzeBody(def.body.path)
  if (!faceRoom(def,body).ok || silhouetteSeams(body.polys).length || body.subpaths.some(p=>p.hole))
    throw Error('BOT geometry: '+def.name)
  for (const state of ['idle','working','done']) {
    const frame=avatarFrame(def,{state,time:1,stateAge:.3})
    if(frame.surface.eyes.length!==2 || !frame.root.every(Number.isFinite)) throw Error(def.name+' '+state)
  }
  console.log(def.name,'BOT v1 OK')
}

