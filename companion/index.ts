import { evolution, setCharacter, setGrowthStage, setState } from './avatar'
import { ARMOR_ACTIONS, ARMOR_STAGES } from './armor'
import css from './style.css'

const style = document.createElement('style')
style.textContent = css
document.head.append(style)

type Task = { n: string, desc: string, manual?: boolean }
type Tutor = (task: Readonly<Task>, signal: AbortSignal) => AsyncIterable<string>
const guidance = new Map([
  ['高等数学 · 极限与连续','先试着代入目标值。如果得到 0/0，试试因式分解或有理化。判断连续时，再核对左右极限与函数值是否相等。'],
  ['大学英语 · 阅读精练','先用一句英文概括作者的观点。选一个文中的例子，再用 “I agree because…” 或 “I disagree because…” 写出你的理由。'],
  ['数据结构 · 二叉树遍历','先圈出根节点。前序、中序、后序分别在左子树之前、左右子树之间、右子树之后访问根。对每棵子树重复同一规则。']
])

async function* localTutor(task: Task, signal: AbortSignal) {
  const hint = guidance.get(task.n) ?? (task.manual
    ? '读一遍任务要求，先列出要提交的材料。完成后对照要求逐项检查，再提交给老师。'
    : '把任务拆成几个小步骤。每完成一步就检查一次，全部做完后再确认完成。')
  const wait = (ms: number) => new Promise<void>(resolve => {
    const finish = () => {
      clearTimeout(timer)
      signal.removeEventListener('abort',finish)
      resolve()
    }
    const timer = window.setTimeout(finish,ms)
    signal.addEventListener('abort',finish,{once:true})
  })
  await wait(750)
  for (const chunk of hint.match(/.{1,2}/gu)!) {
    if (signal.aborted) return
    yield chunk
    await wait(83)
  }
}

let tutor: Tutor = localTutor
let current: AbortController | undefined
function cancel() {
  if (!current) return
  current.abort()
  current = undefined
  setState('idle')
}
function coach(index: number) {
  return '<div class="study-coach"><study-avatar class="kitty"></study-avatar><div>' +
    '<small>星芽伴学' + (tutor===localTutor ? ' · 本地示例' : '') + '</small>' +
    '<output aria-live="off"></output><button type="button" data-a="explain:' + index + '">给我一点提示</button></div></div>'
}
async function explain(task: Task) {
  const output = document.querySelector<HTMLOutputElement>('dialog[open] .study-coach output')
  const button = output?.nextElementSibling as HTMLButtonElement | undefined
  if (!output || !button || current) return
  const run = current = new AbortController()
  button.disabled = true
  button.textContent = '正在思考…'
  output.textContent = ''
  setState('thinking')
  try {
    for await (const chunk of tutor({ n:task.n, desc:task.desc, manual:task.manual },run.signal)) {
      if (run.signal.aborted || !output.isConnected) return
      if (!chunk) continue
      if (!output.textContent) {
        setState('working')
        button.textContent = '正在讲解…'
      }
      output.append(chunk)
    }
    if (!output.textContent) output.textContent = '暂时没有提示，请再试一次。'
  } catch {
    if (!run.signal.aborted) output.textContent = '提示加载失败，请再试一次。'
  } finally {
    if (current===run) {
      current = undefined
      button.disabled = false
      button.textContent = '再讲一次'
      setState('idle')
    }
  }
}

let pokes = 0
let hide: number | undefined
function poke() {
  const bubble = document.querySelector<HTMLElement>('.showcase .talk')
  if (bubble) {
    const messages = ['今天也一起加油！','慢慢来，我陪你。','又多学会了一点！']
    bubble.textContent = messages[pokes++ % messages.length]
    bubble.hidden = false
    clearTimeout(hide)
    hide = window.setTimeout(() => { bubble.hidden = true },2100)
  }
  if (!current) setState('celebrate')
}
document.querySelector('dialog')?.addEventListener('close',event => {
  const modal = event.target as HTMLDialogElement
  if (modal.open) return
  cancel()
  modal.querySelectorAll('study-avatar').forEach(view => view.remove())
})
Object.assign(window,{ studyCompanion:{
  evolution, setState, setCharacter, setGrowthStage, poke, coach, explain, cancel,
  setTutor(provider: Tutor = localTutor) { cancel(); tutor = provider }
}, armorGrowth: { stages: ARMOR_STAGES, actions: ARMOR_ACTIONS } })
