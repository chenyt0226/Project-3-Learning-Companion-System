import { validateAvatar } from 'open-bot-avatar'
import stages from './milkyfrog.json'

export const milkyfrogGrowth=stages.map(stage=>{
  const result=validateAvatar(stage)
  if(!result.ok) throw Error(stage.name+' '+result.errors.join(', '))
  return result.value
})
