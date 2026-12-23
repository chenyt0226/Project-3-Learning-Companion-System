import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { execFileSync } from 'node:child_process'

const url = process.argv[2] || pathToFileURL(resolve('dist/伴学星芽.html')).href
const channel = process.env.BROWSER_CHANNEL || (process.platform==='win32' ? 'msedge' : undefined)
const browser = await chromium.launch({ channel, headless:true })
await mkdir('test-results',{recursive:true})
const errors = []
async function exercise(width,height) {
  const mobile = width<600
  const page = await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile})
  await page.addInitScript(() => {
    // Preserve only the test frame buffer so the pixel assertions can read it.
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function(type,options) {
      return get.call(this,type,type==='webgl2'?{...options,preserveDrawingBuffer:true}:options)
    }
    const handlers = new Set()
    const add = window.addEventListener, remove = window.removeEventListener
    window.addEventListener = function(type,fn,...rest) {
      if (type==='pointermove') handlers.add(fn)
      return add.call(this,type,fn,...rest)
    }
    window.removeEventListener = function(type,fn,...rest) {
      if (type==='pointermove') handlers.delete(fn)
      return remove.call(this,type,fn,...rest)
    }
    window.pointerListeners = () => handlers.size
  })
  page.setDefaultTimeout(15000)
  page.on('pageerror',e => {console.error(e.message);errors.push(e.message)})
  page.on('console',m => { if (m.type()==='error') errors.push(m.text()) })
  const click = async action => {
    const scope = await page.locator('dialog[open]').count() ? 'dialog ' : ''
    const button = page.locator(scope+'[data-a="'+action+'"]:visible').first()
    await (mobile ? button.tap() : button.click())
  }
  const shot = async name => {
    assert.ok(await page.evaluate(() => document.body.scrollWidth<=innerWidth+1))
    await page.screenshot({path:'test-results/'+name+width+'.png'})
  }
  const state = name => page.waitForSelector('study-avatar[data-state="'+name+'"]:visible')
  await page.goto(url)
  const bot=page.locator('.showcase study-avatar')
  await bot.locator('canvas[data-renderer=bot]').waitFor()
  assert.match(await bot.getAttribute('aria-label'),/奶豆/)
  if(width===1280){
    for(const [lv,name] of [[1,'奶蛋'],[2,'奶豆'],[11,'奶鼠'],[21,'奶狗'],[31,'奶蛙'],[41,'奶格玛'],[50,'奶格玛']]){
      await page.evaluate(l=>{s.lv=l;render()},lv)
      assert.ok((await bot.getAttribute('aria-label')).includes(name))
    }
    for(const [level,from,to] of [[1,'奶蛋','奶豆'],[10,'奶豆','奶鼠'],[20,'奶鼠','奶狗'],[30,'奶狗','奶蛙'],[40,'奶蛙','奶格玛']]){
      await page.evaluate(value=>{s.lv=value;s.xp=need()+3;jump('pet')},level)
      await click('upgrade')
      const player=page.locator('dialog[open] .milk-growth')
      await player.locator('canvas[data-phase=before]').waitFor()
      assert.equal(await player.locator('strong').textContent(),from+' → '+to)
      if(level===40){
        await player.locator('canvas[data-phase=after]').waitFor()
        await player.locator('canvas[data-phase=settled]').waitFor()
        await shot('growth')
      }
      await click('close')
      await page.locator('dialog study-avatar').waitFor({state:'detached'})
      assert.equal(await page.locator('.mile.current b').textContent(),to)
      assert.deepEqual(await page.evaluate(()=>[s.lv,s.xp]),[level+1,3])
      assert.ok((await bot.getAttribute('aria-label')).includes(to))
    }
    await page.evaluate(()=>{s.lv=8;s.xp=need();render()})
    await click('upgrade')
    await page.locator('dialog[open] .splash study-avatar[data-state=celebrate]').waitFor()
    assert.equal(await page.locator('dialog .milk-growth').count(),0)
    await click('close')
    await page.evaluate(()=>{s.lv=8;s.xp=24;s.happy=false;s.bubble='';studyCompanion.setState('idle');jump('home')})
  }
  await shot('bot')
  // Keep the existing 3D interaction checks on the original selectable model.
  await page.evaluate(()=>studyCompanion.setCharacter())
  const hero = page.locator('.showcase canvas')
  await state('idle')
  await page.locator('.showcase canvas[data-renderer="webgl"]').waitFor()
  await page.waitForTimeout(400)
  await shot('idle')
  // Measure the actual dark iris pixels, including a full blink cycle.
  function ink() {
    return hero.evaluate(canvas => {
      const n = canvas.width
      const copy=document.createElement('canvas')
      copy.width=copy.height=n
      const ctx=copy.getContext('2d')
      ctx.drawImage(canvas,0,0)
      const pixels = ctx.getImageData(0,0,n,n).data
      let area=0,sum=0
      for (let y=Math.floor(.3*n);y<.5*n;y++) for (let x=Math.floor(.29*n);x<.71*n;x++) {
        const k=(y*n+x)*4
        if (pixels[k+3]>240 && pixels[k+1]<70 && pixels[k+2]>pixels[k+1]+6) { area++; sum+=x/n }
      }
      return { area,center:sum/area }
    })
  }
  if (!mobile) {
    await page.mouse.move(0,240)
    await page.waitForTimeout(400)
    const left = await ink()
    await page.mouse.move(width-1,240)
    await page.waitForTimeout(450)
    const right = await ink()
    assert.ok(right.center-left.center>.025,JSON.stringify({left,right}))
    await hero.hover({force:true})
    assert.ok(await page.locator('.showcase').evaluate(e=>e.matches(':hover')))
    console.log('gaze',width,left.center,right.center)
    if (width===1280) {
      const samples = []
      const start = Date.now()
      while (Date.now()-start<8000) {
        samples.push((await ink()).area)
        if (Math.min(...samples)<Math.max(...samples)*.56) break
        await page.waitForTimeout(24)
      }
      assert.ok(Math.min(...samples)<Math.max(...samples)*.56,'Blink not detected')
      console.log('blink pixels',Math.min(...samples),Math.max(...samples))
      const rect=await hero.boundingBox()
      const x=rect.x+rect.width*.5,y=rect.y+rect.height*.46
      await page.mouse.move(x,y)
      await page.mouse.down()
      for (const [turn,name] of [[.25,'profile'],[.5,'back']]) {
        await page.mouse.move(x-rect.width*turn,y,{steps:12})
        await page.waitForTimeout(300)
        await shot(name)
      }
      await page.mouse.up()
      assert.equal(await page.locator('.showcase study-avatar').getAttribute('data-state'),'idle')
      assert.ok((await ink()).area<Math.max(...samples)*.28,'Back still has eyes')
      await page.mouse.dblclick(x,y)
      await page.waitForTimeout(2400)
      assert.ok((await ink()).area>0,'Double click did not restore the front')
      await page.mouse.click(x,y)
      assert.equal(await hero.getAttribute('data-hit'),'head')
      await page.waitForTimeout(2200)
      await page.mouse.click(x,rect.y+rect.height*.77)
      assert.equal(await hero.getAttribute('data-hit'),'body')
      await page.waitForTimeout(2200)
    }
  }
  await click('petTap')
  await state('celebrate')
  await page.locator('.talk').waitFor({state:'visible'})
  await page.waitForTimeout(480)
  await shot('celebrate')
  await state('idle')
  await page.locator('.talk').waitFor({state:'hidden'})
  await click('task:0')
  await page.locator('.study-coach canvas[data-renderer=webgl]').waitFor()
  await click('explain:0')
  await state('thinking')
  await page.waitForTimeout(270)
  await shot('thinking')
  await state('working')
  await page.waitForTimeout(500)
  await shot('working')
  await state('idle')
  assert.match(await page.locator('.study-coach output').textContent(),/左右极限/)
  await click('explain:0')
  await click('close')
  await state('idle')
  await click('task:0')
  await click('finish:0')
  await page.locator('dialog .splash study-avatar[data-state="celebrate"] canvas').waitFor()
  await page.waitForTimeout(320)
  await shot('reward')
  assert.equal(await page.evaluate(()=>s.money),106)
  await click('close')
  await click('tour')
  await click('go:desktop')
  await page.locator('#deskcat canvas').waitFor()
  await shot('desktop')
  await click('petmenu')
  await page.locator('.deskmenu [data-a="go:home"]').click()
  await state('idle')
  await page.evaluate(() => {
    for(let i=0;i<20;i++) { jump('tasks'); jump('home') }
    for(let i=0;i<80;i++) studyCompanion.setState(['celebrate','thinking','idle','working'][i%4])
  })
  await page.waitForTimeout(2250)
  assert.equal(await page.locator('study-avatar[data-state="working"] canvas').count(),1)
  assert.equal(await page.evaluate(()=>pointerListeners()),1)
  await page.evaluate(()=>jump('tasks'))
  assert.equal(await page.evaluate(()=>pointerListeners()),0)
  await page.evaluate(()=>jump('home'))
  await page.emulateMedia({colorScheme:'dark'})
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.evaluate(() => studyCompanion.setState('idle'))
  await page.locator('.showcase canvas[data-renderer=webgl]').waitFor()
  await page.waitForTimeout(500)
  await shot('night')
  const still = await hero.evaluate(el=>el.toDataURL())
  await page.waitForTimeout(200)
  assert.ok(await hero.evaluate(el=>el.toDataURL())===still,'Reduced motion did not settle')
  await page.evaluate(() => {
    studyCompanion.setCharacter({version:1,id:'seed',name:'种子',body:{path:'M12 50A38 38 0 1 1 88 50A38 38 0 1 1 12 50Z'},eyes:{x:50,y:50,spacing:16,scale:1}})
  })
  await page.locator('[aria-label="种子"] canvas').waitFor()
  await page.evaluate(() => { studyCompanion.setCharacter(); studyCompanion.setTutor(async function*(){ throw Error('test failure') }) })
  await click('task:1')
  await click('explain:1')
  await state('idle')
  assert.match(await page.locator('.study-coach output').textContent(),/加载失败/)
  await page.close()
  console.log('OK',width,height)
}

try {
  const gallery=await browser.newPage({viewport:{width:1060,height:850}})
  gallery.on('pageerror',e=>errors.push(e.message))
  await gallery.goto(process.argv[2]?new URL('/milk',url).href:pathToFileURL(resolve('dist/奶蛙成长.html')).href)
  await gallery.waitForFunction(()=>document.querySelectorAll('canvas[data-renderer=bot]').length===6)
  const frames=()=>gallery.locator('canvas').evaluateAll(nodes=>nodes.map(c=>{
    const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data
    let n=0, sum=0
    for(let i=3;i<data.length;i+=16)if(data[i]>180){n++;sum+=data[i-2]+i}
    return n>data.length/250?sum:0
  }))
  await gallery.waitForTimeout(600)
  const first=await frames()
  assert.ok(first.every(Boolean),'Missing visible sprite')
  const changed=new Set()
  for(let j=0;j<10;j++){
    await gallery.waitForTimeout(140)
    ;(await frames()).forEach((n,i)=>{if(n && n!==first[i]) changed.add(i)})
  }
  assert.equal(changed.size,6)
  for(const mode of ['thinking','working','celebrate','idle']){
    await gallery.click('[data-mode='+mode+']')
    assert.equal(await gallery.locator('study-avatar[data-state='+mode+']').count(),6)
  }
  await gallery.click('#showGrowth')
  const player=gallery.locator('dialog[open] .milk-growth')
  const pose=()=>player.locator('canvas').evaluate(canvas=>canvas.toDataURL())
  for(let destination=2;destination<=6;destination++){
    if(destination>2) await gallery.click('#advance')
    await player.locator('canvas[data-phase=before]').waitFor()
    assert.equal(await player.locator('study-avatar').getAttribute('stage'),String(destination))
    const source=await pose()
    await player.locator('canvas[data-phase=after]').waitFor()
    await player.locator('canvas[data-phase=settled]').waitFor()
    assert.notEqual(await pose(),source)
  }
  await gallery.click('#replay')
  await player.locator('study-avatar[stage="6"] canvas[data-phase=before]').waitFor()
  await gallery.click('#advance')
  await player.locator('study-avatar[stage="2"] canvas[data-phase=before]').waitFor()
  await gallery.keyboard.press('Escape')
  await gallery.locator('dialog study-avatar').waitFor({state:'detached'})
  await gallery.emulateMedia({reducedMotion:'reduce'})
  await gallery.waitForTimeout(300)
  await gallery.screenshot({path:'test-results/milk-gallery.png',fullPage:true})
  await gallery.setViewportSize({width:375,height:810})
  await gallery.emulateMedia({colorScheme:'dark'})
  await gallery.waitForTimeout(250)
  assert.ok(await gallery.evaluate(()=>document.body.scrollWidth<=innerWidth))
  await gallery.screenshot({path:'test-results/milk-mobile.png',fullPage:true})
  await gallery.click('#showGrowth')
  await player.locator('canvas[data-phase=settled]').waitFor()
  const reducedPose=await pose()
  await gallery.waitForTimeout(250)
  assert.equal(await pose(),reducedPose)
  await gallery.locator('dialog').screenshot({path:'test-results/growth-mobile.png'})
  await gallery.click('#dismiss')
  await gallery.locator('dialog study-avatar').waitFor({state:'detached'})
  await gallery.close()
  console.log('OK BOT gallery')
  const armorUrl = process.argv[2] ? new URL('/armor', url).href : pathToFileURL(resolve('dist/铁甲成长.html')).href
  const armor = await browser.newPage({ viewport: { width: 1180, height: 900 } })
  armor.on('pageerror', e => errors.push(e.message))
  armor.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  await armor.goto(armorUrl)
  await armor.waitForFunction(() => {
    const cs = [...document.querySelectorAll('.armor-card canvas[data-renderer="webgl"]')]
    return cs.length === 6 && cs.every(c => c.width !== 300)
  })
  assert.equal(await armor.locator('.armor-card').count(), 6)
  const armorLabels = await armor.locator('.armor-card armor-avatar').evaluateAll(nodes => nodes.map(node => node.getAttribute('aria-label')))
  armorLabels.forEach((label, i) => assert.ok(label.startsWith(`第${i + 1}阶段 · `), label))
  const armorArt = armor.locator('.armor-card .stage-art').first()
  const firstArmorPose = await armorArt.screenshot()
  await armor.waitForTimeout(280)
  const nextArmorPose = await armorArt.screenshot()
  assert.ok(!firstArmorPose.equals(nextArmorPose), 'Armor cards should animate')
  for (const mode of ['thinking', 'working', 'celebrate', 'idle']) {
    await armor.click('.modes [data-mode="' + mode + '"]')
    assert.equal(await armor.locator('.armor-card armor-avatar[data-state="' + mode + '"]').count(), 6)
  }
  assert.equal(await armor.locator('#actions button').count(), 8)
  const firstArmorCard = armor.locator('.armor-card').first()
  const firstArmorAvatar = firstArmorCard.locator('armor-avatar')
  await firstArmorCard.click()
  assert.equal(await firstArmorAvatar.getAttribute('data-action'), 'wave')
  await firstArmorCard.click()
  assert.equal(await firstArmorAvatar.getAttribute('data-action'), 'salute')
  await armor.click('.modes [data-mode="idle"]')
  assert.equal(await firstArmorAvatar.getAttribute('data-action'), null)
  await armor.click('#showGrowth')
  const armorPlayer = armor.locator('dialog[open] .player')
  for (let destination = 2; destination <= 6; destination++) {
    if (destination > 2) await armor.click('#advance')
    await armorPlayer.locator('canvas[data-phase="before"]').waitFor()
    assert.equal(await armorPlayer.locator('armor-avatar').getAttribute('stage'), String(destination))
    const before = await armorPlayer.screenshot()
    await armorPlayer.locator('canvas[data-phase="after"]').waitFor()
    const after = await armorPlayer.screenshot()
    assert.ok(!before.equals(after), 'Growth should change the rendered armor')
    await armorPlayer.locator('canvas[data-phase="settled"]').waitFor()
    assert.match(await armor.locator('#evolution-title').textContent(), /→/)
    if (destination === 6) await armor.screenshot({ path: 'test-results/armor-growth.png' })
  }
  await armor.click('#replay')
  await armorPlayer.locator('armor-avatar[stage="6"] canvas[data-phase="before"]').waitFor()
  await armor.click('#advance')
  await armorPlayer.locator('armor-avatar[stage="2"] canvas[data-phase="before"]').waitFor()
  await armor.keyboard.press('Escape')
  await armor.locator('dialog armor-avatar').waitFor({ state: 'detached' })
  await armor.emulateMedia({ reducedMotion: 'reduce' })
  await armor.click('#showGrowth')
  await armorPlayer.locator('canvas[data-phase="settled"]').waitFor()
  const reducedArmor = await armorPlayer.screenshot()
  await armor.waitForTimeout(220)
  assert.ok((await armorPlayer.screenshot()).equals(reducedArmor), 'Reduced motion should settle the armor')
  await armor.click('#dismiss')
  await armor.setViewportSize({ width: 375, height: 810 })
  await armor.emulateMedia({ colorScheme: 'dark' })
  await armor.waitForTimeout(250)
  assert.ok(await armor.evaluate(() => document.body.scrollWidth <= innerWidth))
  await armor.screenshot({ path: 'test-results/armor-mobile.png', fullPage: true })
  await armor.close()
  console.log('OK armor gallery')
  await Promise.all([[1280,720],[390,844],[768,1024]].map(args=>exercise(...args)))
  const fallback=await browser.newPage({viewport:{width:360,height:740}})
  fallback.on('pageerror',e=>errors.push(e.message))
  await fallback.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(type,opts){
      return type==='webgl2'?null:get.call(this,type,opts)
    }
  })
  await fallback.goto(url)
  await fallback.evaluate(()=>studyCompanion.setCharacter())
  await fallback.locator('.showcase canvas[data-renderer=canvas]').waitFor()
  await fallback.locator('.showcase').click()
  await fallback.locator('study-avatar[data-state=celebrate]').waitFor()
  await fallback.close()
  console.log('OK Canvas fallback')
  assert.deepEqual(errors,[])
} finally {
  await browser.close()
}
execFileSync(process.execPath,['A星芽交互原型-V2/check.cjs',url],{stdio:'inherit'})


