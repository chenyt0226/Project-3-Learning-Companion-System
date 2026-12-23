const {chromium}=require(process.env.BANXUE_LIB?process.env.BANXUE_LIB+'/playwright':'playwright'),path=require('path'),{pathToFileURL}=require('url'),assert=require('assert')
;(async()=>{const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||(process.platform==='win32'?'msedge':undefined),headless:true})
try{
let url=process.argv[2]||pathToFileURL(path.join(process.env.V2DIR,'伴学星芽.html')).href
let errors=[]
await Promise.all([[1440,900],[390,844],[1280,720]].map(async([width,height])=>{
let p=await b.newPage({viewport:{width,height},isMobile:width<600,hasTouch:width<600,reducedMotion:'reduce'})
p.setDefaultTimeout(15000);p.on('pageerror',e=>{console.log('ERR',e.message);errors.push(e.message)})
let resp=await p.goto(url,{waitUntil:'load',timeout:40000});console.log(width,resp.status(),await p.title())
const click=async action=>await p.locator((await p.locator('dialog[open]').count()?'dialog ':'')+'[data-a="'+action+'"]:visible').first().click()
const shot=async name=>{if(!process.argv[2]){await p.mouse.move(1,1);await p.evaluate(()=>document.activeElement.blur());await p.screenshot({path:path.join(__dirname,name+width+'.png'),animations:'disabled'})}}
await shot('home');await click('go:shop');await shot('shop');await click('pickproduct:2');await click('pickproduct:1');await click('buy:1');await click('trade:1:buy');await click('use:1');await click('trade:1:use');await shot('feed');await click('upgrade');await click('go:home')
await click('tour');await shot('tour');await click('demo');await shot('teacher');await click('preview');await click('publish');await click('go:desktop');await shot('desktop');await click('petmenu');await p.locator('.deskmenu [data-a="go:home"]').click()
await click('task:0');await click('finish:0');await click('go:shop');await click('buy:1');await click('trade:1:buy');await click('use:1');await click('trade:1:use');await click('upgrade');await click('go:home')
let out=await p.evaluate(()=>[s.money,s.earned,s.xp,s.lv,s.food,s.bag[1]]);console.log('demo',width,out);assert.deepEqual(out,[96,206,2,9,100,0])
await click('go:tasks');await click('task:2');await p.fill('#work','示例作业');await click('finish:2');await click('tour');await click('go:overview');await shot('overview');await click('go:review');await click('audit:2');await click('approve:2');assert.equal(await p.evaluate(()=>s.money),111)
if(!process.argv[2]){let pages=await p.evaluate(()=>[...allnav.map(n=>n[0]),...Object.keys(extras)])
for(let k of pages){let info=await p.evaluate(k=>{jump(k);return [document.body.scrollWidth,innerWidth,document.querySelector('main').innerText.length,[...document.querySelectorAll('main svg.ic, .mast svg.ic')].filter(x=>!x.innerHTML).length]},k)
if(info[0]>info[1]+1||info[2]<8||info[3]) console.log('review',width,k,info)}
console.log('views',width,pages.length)}
}))
assert.equal(errors.length,0)
}finally{await b.close()}})().catch(e=>{console.error(e.message);process.exitCode=1})
