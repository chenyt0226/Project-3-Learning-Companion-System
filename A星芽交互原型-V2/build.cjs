const fs=require('fs'),path=require('path'),sharp=require(process.env.BANXUE_LIB+'/sharp'),lucide=require(process.env.BANXUE_LIB+'/lucide')
const dir=process.env.V2DIR,read=name=>fs.readFileSync(path.join(__dirname,name),'utf8')
;(async()=>{
let html=fs.readFileSync(process.env.V1FILE,'utf8')
let cut=(a,b,newtext='')=>{let x=html.indexOf(a),y=html.indexOf(b,x+1);if(x<0||y<0)throw Error(a+b);html=html.slice(0,x)+newtext+html.slice(y)}
cut('function cat(','const $=')
cut('function render()', 'const need=')
cut('function hero(', 'function taskDetail(')
cut('function art(', 'function effect(')
cut("case 'home':","case 'rank':","case 'home':return homeV2()\ncase 'tasks':return head('我的任务','必须任务自动分配，悬赏任务需要主动领取。',go('星星明细','wallet','ghost','History'))+tasklist()\ncase 'pet':return petPage()\ncase 'shop':case 'bag':return storeV2(page==='bag')\ncase 'catalog':return shop(page)\n")
html=html.replaceAll('团子','星芽').replaceAll('喵～今天也要记得休息。','谢谢你陪我读书。').replaceAll('蓝色领巾','青色领巾').replaceAll('绿色领巾','绿色领巾（示意）').replaceAll('这是离线交互原型','这是交互原型').replaceAll('右上角切换角色','点右上角「演示」切换角色').replaceAll('今日概览','家园').replaceAll('${scenery()}','')
html=html.replace('const need=',()=>read('apple.js')+'\nconst need=')
html=html.replace('switch(a){',`switch(a){
case 'tour':tour();break
case 'account':account();break
case 'pickproduct':picked=i;render();break
case 'petTap':s.happy=!s.happy;s.bubble=s.happy?'一起加油！':'';render();break
`)
html=html.replace('<div class="tile">${I(v[6])}</div>', '<div class="cardthumb">${art(j)}</div>').replace("case 'demo':s=newState();","case 'demo':picked=1;s=newState();").replace("case 'resetok':s=newState();","case 'resetok':picked=1;s=newState();").replace("case 'case':s=newState();","case 'case':picked=1;s=newState();").replace("function jump(k,f=''){close();","function jump(k,f=''){close();if(k==='shop'&&page!=='shop')picked=1;")
html=html.replace("btn('完成','close','primary'));break\ncase 'petmenu'", "go('回到家园','home','primary'));break\ncase 'petmenu'")
let moreIcons={}
for (let n of ['CircleUserRound','SquareCheckBig','CircleCheck','ChartNoAxesColumn','BookMarked','Soup','ArrowLeftRight','CirclePlay','Sparkles','Hand','Star','PanelTop','Monitor','Book','ShoppingBag'])moreIcons[n]=lucide[n].map(([k,v])=>'<'+k+' '+Object.entries(v).map(([a,b])=>a+'="'+b+'"').join(' ')+'/>').join('')
html=html.replace('const I=',()=> 'Object.assign(icons,'+JSON.stringify(moreIcons)+');\nconst I=')
let css=read('apple.css')+'\n'+read('compact.css')
let images=''
for(let [file,name] of [['xingya','xingya'],['joy','joy'],['plush','products']]){
const bytes=await sharp(path.join(__dirname,file+'.png')).webp({quality:91,alphaQuality:98,effort:5}).toBuffer()
images+='--'+name+':url(data:image/webp;base64,'+bytes.toString('base64')+');'
}
html=html.replace('</style>',()=>'\n:root{'+images+'}\n'+css+'\n</style>').replace('<head>','<head><meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="no-referrer"><meta name="theme-color" content="#ffffff"><meta name="description" content="伴学 · 和星芽一起完成今天的学习任务。学生端、教师端与桌宠交互演示。">').replace('伴学交互原型</title>','伴学 · 星芽</title>')
new Function(html.split('<script>')[1].split('</script>')[0])
fs.writeFileSync(path.join(dir,'伴学星芽.html'),html)
console.log('built',Buffer.byteLength(html))
})().catch(e=>{console.error(e);process.exitCode=1})
