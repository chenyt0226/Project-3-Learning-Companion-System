const sprout=`<svg width="34" height="34" viewBox="0 0 40 40" fill="none" aria-hidden="true"><defs><linearGradient id="leafblue" x1="0" y1="0" x2=".6" y2="1"><stop stop-color="#8cce55"/><stop offset="1" stop-color="#139879"/></linearGradient><linearGradient id="leafdark" x1=".8" y1="0" x2="0" y2="1"><stop stop-color="#85d579"/><stop offset="1" stop-color="#117d58"/></linearGradient></defs><path d="M19 22C5 24 0 13 2 7C9 4 23 10 19 22" fill="url(#leafblue)"/><path d="M20 21C19 9 30 2 38 5Q39 21 20 21" fill="url(#leafdark)"/><path d="M20 34Q20 18 10 13Q17 16 20 21Q24 13 32 10Q21 17 22 34Q21 36 20 34" fill="#147d62"/></svg>`
let picked=1,more=false,justPet=false
function livePet(){return '<study-avatar class="kitty"'+(s.outfit?.startsWith('绿色')?' green':'')+(s.keepHappy||s.motion==='睡觉'?' happy':'')+'></study-avatar>'}
function cat(happy=false,face=false){return `<span class="kitty ${happy?'happy':''} ${face?'mini':''}" role="img" aria-label="毛绒星芽"></span>`}
const studentTabs=[['home','家园','House'],['tasks','任务','SquareCheckBig'],['shop','商城','ShoppingBag'],['bag','背包','Backpack'],['rank','排行','ChartNoAxesColumn']]
const teacherTabs=[['overview','概览','PanelsTopLeft'],['manage','任务','ListChecks'],['review','审核','FileCheck2'],['classes','班级','School'],['teams','小组','Users'],['catalog','商品','Store'],['trank','排行','Trophy'],['settings','设置','Settings2']]
const milkStage=()=>s.lv===1?1:Math.ceil(s.lv/10)+1
let lastStage=0
function render(){
if(lastStage!==milkStage()){lastStage=milkStage();window.studyCompanion?.setGrowthStage(lastStage)}
const teacher=role==='t',links=teacher?teacherTabs:studentTabs,mainKey=page==='pet'?'home':page==='newtask'?'manage':page
document.body.className=(teacher?'academic ':'')+'screen-'+page
$('root').innerHTML=`<header class="mast"><div class="mastin"><button class="logotype" data-a="go:${teacher?'overview':'home'}">${sprout}伴学${teacher?'<small>教师</small>':''}</button>
<nav class="mainnav" aria-label="主要导航">${links.map(([k,t,ic])=>`<button data-a="go:${k}" class="${k===mainKey?'isactive':''}" ${k===mainKey?'aria-current="page"':''}>${I(ic,19)}<span>${t}</span></button>`).join('')}</nav>
<div class="rightnav">${teacher?'':go(money(s.money),'wallet','walletbtn" aria-label="星星余额 '+s.money)}<span class="navsep"></span>${btn('演示 '+I('ChevronDown',13),'tour','tourbtn')}${btn(I('CircleUserRound',26),'account','userbtn" aria-label="个人菜单')}</div></div></header>
<main class="main">${teacher?`<div class="classline">${btn(esc(s.className)+' '+I('ChevronDown',14),'classinfo','classbt','School')}${go('学生端','home','link','ArrowLeftRight')}</div>`:''}${view()}</main>`
visibility();document.title=title(page)+' · 伴学'
}
function tour(){pop('体验伴学',`<div class="tourlist">${[['home','学生端','学习、购物，陪星芽长大','GraduationCap'],['overview','教师端','发布任务，审核学生提交','Presentation'],['desktop','桌宠预览','查看气泡和右键菜单','Monitor'],['guide','演示指南','用三分钟走完一次完整流程','CirclePlay'],['map','全部页面','查看页面与异常场景','Map']].map(([k,h,t,i])=>`<button class="touritem" data-a="go:${k}">${I(i,22)}<span class="grow">${h}<small>${t}</small></span>${I('ChevronRight',16)}</button>`).join('')}</div><p class="sub">演示数据仅在本页生效，刷新即可恢复。请使用虚构资料。</p>`,btn('恢复初始数据','reset','ghost','RotateCcw')+btn('开始演示','demo','primary','Play'))}
function account(){pop(role==='s'?'林小满':'陈老师',`<p class="sub">${esc(s.className)}　${role==='s'?esc(s.group):'任课教师'}</p><div class="tourlist">${[['profile','个人资料','CircleUserRound'],...(role==='s'?[['pet','伙伴成长','PawPrint'],['group','我的班级','Users'],['wallet','星星明细','Star']]:[]),['login','登录与注册','LogOut']].map(([k,l,i])=>go(l,k,'touritem',i)).join('')}</div>`)}
function feature(detail=false){
const ready=s.lv<50&&s.xp>=need(), content=[['生命','Heart',s.hp,'#35bb79'],['饱食','Soup',s.food,'#ffb632'],['心情','Smile',s.mood,'#9687ea']]
return `<section class="feature"><div class="petwords"><div class="overline">${detail?'成长阶段 '+milkStage()+' / 6':go('我的伙伴 '+I('ChevronRight',16),'pet','partnerlink')}</div>
<div class="petheading"><h1>星芽</h1><span>Lv.${s.lv}</span></div>
<div class="xp" aria-label="升级经验">${bar(s.lv===50?100:100*s.xp/need(),'#0878f5')}<span>${s.xp} / ${s.lv===50?'满级':need()}</span></div>
<div class="levels">${content.map(([t,i,v,col])=>`<div>${I(i,20)}<label>${t}</label>${bar(v,col)}<span>${v}</span></div>`).join('')}</div>
<div class="pet-actions">${btn('投喂','feedpick','primary','Soup')+btn('互动','interact','plainbt','Sparkles')}${ready&&s.hp?btn('升级','upgrade','promote','ChevronsUp'):''}</div>
${!s.hp?'<p class="warning">星芽有些虚弱，请先投喂。</p>':ready?'<p class="uptext">经验已满，确认后升到 Lv.'+(s.lv+1)+'。</p>':''}</div>
<button data-a="petTap" class="showcase ${s.motion==='跳舞'?'motion3':''}" aria-label="摸摸星芽">${livePet()}<span role="status" class="talk" ${s.bubble?'':'hidden'}>${esc(s.bubble)}</span></button></section>`}
function homeV2(){let todo=pending().slice(0,3)
return feature()+`<section class="daily"><div class="dtitle"><h2>近期任务</h2>${go('全部任务 '+I('ChevronRight',13),'tasks','alltask')}</div><div class="todolist">${todo.length?todo.map(t=>{let i=s.tasks.indexOf(t);return `<div class="todo"><button class="todotitle" data-a="task:${i}">${I(['BookOpen','BookMarked','CodeXml','Bookmark'][t.icon]||'Book',22)}<span>${esc(t.n)}</span></button><span class="due">${esc(t.at)}</span>${money('+'+t.r)}${btn(t.manual?'去提交':'去完成','task:'+i,'primary small')}</div>`}).join(''):'<div class="nomore">'+I('CircleCheck',22)+' 待办都完成了。'+go('看看悬赏','tasks')+'</div>'}</div></section>`}
function petPage(){return feature(true)+`<section class="growth"><div class="row"><h2>成长记录</h2><div class="actions">${btn('装扮','dress','ghost small','Shirt')+go('桌宠预览','desktop','soft small','Monitor')}</div></div><p class="sub">经验达标后，每次确认升一级。周末与班级假期暂停饱食消耗。</p><div class="milestones">${[1,2,3,4,5,6].map(j=>`<div class="mile ${milkStage()===j?'current':''}"><study-avatar class="kitty" stage="${j}"></study-avatar><b>${["奶蛋","奶豆","奶鼠","奶狗","奶蛙","奶格玛"][j-1]}</b><small>Lv.${["1","2–10","11–20","21–30","31–40","41–50"][j-1]}</small></div>`).join('')}</div></section>`}
function art(i){return `<div class="art">${i<6?`<span class="goods" style="background-position:${[0,50,100][i%3]}% ${i<3?'0':'100'}%" aria-hidden="true"></span>`:`<span class="actionart ${i===6?'wave':'turn'}">${cat(i===6)}${I(i===6?'Hand':'RotateCw',28)}</span>`}</div>`}
function storeV2(bag=false){
let filter=tab||'全部',categories=['全部','食品','玩具','动作']
let ids=s.items.map((_,i)=>i).filter(i=>(bag?s.bag[i]>0:!s.hidden.includes(i))&&(filter==='全部'||categories[i<4?1:i<6?2:3]===filter))
if(!ids.includes(picked))picked=ids[0]
let i=picked,item=s.items[i]
let left=ids.map(j=>`<button data-a="pickproduct:${j}" aria-pressed="${i===j}" class="shelfitem ${i===j?'selected':''}">${art(j)}<strong>${s.items[j][0]}</strong>${bag?'<small>持有 '+s.bag[j]+' 件</small>':!j?'<small>'+(s.claimed?'今日已领取':'免费领取')+'</small>':money(s.items[j][1])}</button>`).join('')
let detail=''
if(item){let isFeed=i<4,cta=bag?btn(isFeed?'投喂':'使用','use:'+i,'primary fullbtn')+btn('赠送给同学','gift:'+i,'link'):!i&&s.claimed?go('查看背包','bag','soft fullbtn'):i>=4&&s.bag[i]?go('已拥有，打开背包','bag','soft fullbtn'):s.money<item[1]?go('余额不足，去做任务','tasks','soft fullbtn'):btn(i?'购买':'免费领取','buy:'+i,'primary fullbtn')+(i?btn('帮同学购买','give:'+i,'link'):'')
detail=`<section class="itemdetail" id="detail"><div class="peek">${cat(true)}</div><div class="iteminside"><div class="bigproduct">${art(i)}</div><div class="detailspec"><h2>${item[0]}</h2>${bag?'<span>持有 '+s.bag[i]+' 件</span>':money(item[1])}<div class="props">${isFeed?'<span>'+I('Soup')+' 饱食 +'+item[2]+'</span>':'<span>'+I(i<6?'Volleyball':'Sparkles')+(i<6?' 玩具':' 动作')+'</span>'}<span>${I('GraduationCap')} 经验 +${item[5]}</span></div><p>${isFeed?'生命 +'+item[3]+'　心情 +'+item[4]+(i?'，投喂时生效':'，每天可领一份'):s.bought.includes(i)?'已获得首次自购经验':'首次自购获得经验和心情'}</p></div><div class="detailcta">${cta}</div></div></section>`}
return `<div class="shophead"><h1>${bag?'我的背包':'星星商城'}</h1>${go(bag?'逛逛商城':'我的背包',bag?'shop':'bag','link',bag?'ShoppingBag':'Backpack')}</div><div class="shopsplit"><div class="choices">${tabs(categories)}${left?'<div class="shelf">'+left+'</div>':empty(bag?'背包里暂时没有这类物品。':'暂无上架商品')+go('查看全部','shop','soft')}</div>${detail}</div>`}
