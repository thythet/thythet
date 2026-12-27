
'use strict'
const icons={home:'home',history:'receipt',alerts:'alerts',add:'paper-plus',report:'reports',settings:'manage',recovery:'recovery',printer:'printers',lang:'language',fullscreen:'expand'}
const outline={
 home:'M3 11 12 3l9 8v10h-6v-7H9v7H3z',
 history:'M4 3h16v18l-4-2-4 2-4-2-4 2zM8 8h8M8 12h6',
 alerts:'M5 11a7 7 0 0 1 14 0l2 6H3zM10 20a2 2 0 0 0 4 0M12 2v2',
 add:'M12 3v18M3 12h18',report:'M4 2h11l5 5v15H4zM14 2v6h6M8 18v-4m4 4V9m4 9v-6',
 settings:'M10 2h4l1 3 2 1 3-1 2 4-2 2v2l2 2-2 4-3-1-2 1-1 3h-4l-1-3-2-1-3 1-2-4 2-2v-2L2 9l2-4 3 1 2-1zM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 recovery:'M4 4v6h6M4 10a8.5 8.5 0 1 1 1 7M12 7v6l4 2',
 printer:'M6 8V3h12v5M6 17H2V8h20v9h-4M6 14h12v7H6zM17 11h1',
 fullscreen:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6'
}
const navKeys=Object.keys(icons)
const defaults=side=>({visible:true,style:'modern',labels:false,auto:false,idle:side==='bottom',name:true,logo:true,hidden:[],
 tabs:side==='top'?['home','alerts','report','lang']:['home','history','add','report','settings']})
function readBar(side){
 const d=defaults(side)
 try{
  const v=JSON.parse(readPref('paper2:'+side))
  if(!v||!Array.isArray(v.tabs)||v.tabs.length!==d.tabs.length||new Set(v.tabs).size!==v.tabs.length||!v.tabs.every(k=>navKeys.includes(k)))return d
  d.tabs=v.tabs
  d.style=v.style==='classic'?'classic':'modern'
  for(const key of ['visible','labels','auto','idle','name','logo'])if(typeof v[key]==='boolean')d[key]=v[key]
  if(d.auto)d.idle=false
  if(Array.isArray(v.hidden))d.hidden=v.hidden.filter(k=>d.tabs.includes(k))
 }catch{}
 return d
}
const bars={top:readBar('top'),bottom:readBar('bottom')}
const hasShortcut=k=>Object.values(bars).some(p=>p.visible&&p.tabs.includes(k)&&!p.hidden.includes(k))
const shortcutLabel=k=>T(k==='add'?'addShort':k==='fullscreen'&&document.fullscreenElement?'exitfull':k)
const showName=(side,key)=>side==='top'&&key==='visible'?'showTop':key==='visible'?'showBottom':key
const checked=v=>v?' checked':''
const toggle=(key,name,v)=>`<input type="checkbox" role="switch" class="toggle" name="${key}" aria-label="${esc(name)}"${checked(v)}>`
function preference(k,v){
 try{localStorage.setItem('paper2:'+k,v)}catch{throw new Error('dbError')}
}
function writeBar(side,p){
 preference(side,JSON.stringify(p))
 bars[side]=p;render()
}
function navHTML(side,p,alerts=0,demo=false){
 const top=side==='top'
 const brand=top&&(p.name||p.logo)?`<div class="brand">${p.logo?'<img alt="" src="icon.svg">':''}${p.name?`<b>${T('app')}</b>`:''}</div>`:''
 const visible=p.tabs.filter(k=>!p.hidden.includes(k))
 const tabs=visible.map(k=>{
  const label=shortcutLabel(k)
  const picture=k==='lang'?`<b class="lang-code">${L(lang)}</b>`:p.style==='modern'?ico(icons[k]):`<svg class="line-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${outline[k]}"/></svg>`
  const badge=k==='alerts'&&alerts?`<em>${n(alerts)}</em>`:''
  const content=picture+(p.labels?`<span>${label}</span>`:'')+badge
  const cl='nav-item '+k+(k===page?' active':'')
  return demo?`<div class="${cl}">${content}</div>`:`<button data-do="${k}" class="${cl}" title="${label}" aria-label="${label}${badge?' '+n(alerts):''}"${k===page?' aria-current="page"':''}>${content}</button>`
 }).join('')
 return `<div class="bar ${side}-bar ${p.style}${p.labels?' labeled':''}">${brand}${tabs?`<div class="shortcuts">${tabs}</div>`:''}</div>`
}
const timers={}
function barEl(side){return $(side==='top'?'#mast':'#dock')}
function renderMenus(alerts){
 for(const [side,p] of Object.entries(bars)){
  const el=barEl(side)
  clearTimeout(timers[side]);el.classList.remove('away')
  el.hidden=!p.visible||(p.tabs.every(k=>p.hidden.includes(k))&&!(side==='top'&&(p.logo||p.name)))
  el.innerHTML=el.hidden?'':navHTML(side,p,alerts)
 }
 document.body.classList.toggle('docked',!$('#dock').hidden)
 document.body.classList.toggle('with-labels',bars.bottom.labels)
}
function motion(scroll){
 if(document.querySelector('dialog[open]'))return
 for(const [side,p] of Object.entries(bars)){
  const el=barEl(side)
  if(el.hidden||(!p.idle&&!(scroll&&p.auto)))continue
  clearTimeout(timers[side])
  el.classList.toggle('away',p.auto)
  timers[side]=setTimeout(()=>el.classList.toggle('away',p.idle&&!el.querySelector(':focus-visible')),2000)
 }
}
window.addEventListener('scroll',()=>motion(true),{passive:true})
document.addEventListener('pointerdown',()=>motion(false),{passive:true})
document.addEventListener('keydown',e=>{if(e.key==='Tab')for(const side in bars){clearTimeout(timers[side]);barEl(side).classList.remove('away')}})
document.addEventListener('fullscreenchange',()=>{if(db)render()})
function settingsPage(){
 const row=(key,icon=icons[key],extra='')=>btn(key,`<span class="grow">${T(key.split(':').pop())}</span>${extra}<span class="arrow">›</span>`,icon,'pref-row')
 const quick=side=>`<div class="quick row">${row('menu:'+side,side==='top'?'top':'nav')}
 ${toggle('quick-'+side,T(showName(side,'visible')),bars[side].visible)}</div>`
 return `<div class="pref-stack">
  <div class="card">${row('lang','language',`<span class="muted">${languages[lang]}</span>`)}${row('recovery')}${row('printer')}</div>
  <div class="card">${quick('top')}${quick('bottom')}${document.fullscreenEnabled?row(document.fullscreenElement?'exitfull':'fullscreen','expand'):''}</div>
  <div class="card"><div class="data-title"><b>${T('data')}</b><small>${T('local')} · ${T('types',n(stock.filter(p=>!p.deleted).length))}</small></div>
  ${row('export','download')}${row('import','upload')}<input hidden id="backup-input" type="file" accept=".json,application/json">
  <small class="data-help">${T('backupHelp')}</small></div>
  <div class="extra-links">${['home','history','add','report','alerts'].map(k=>btn(k,shortcutLabel(k),icons[k])).join('')}</div></div>`
}
document.addEventListener('change',e=>{
 const i=e.target
 if(i.id==='backup-input'){importBackup(i.files[0]);i.value='';return}
 if(!i.name?.startsWith('quick-'))return
 const side=i.name.slice(6)
 try{writeBar(side,{...bars[side],visible:i.checked})}catch(err){i.checked=!i.checked;fail(err)}
})
function menuAction(a,key){
 if(a==='lang')return modal(pop,head(T('lang'),'language')+`<div class="choices">${Object.entries(languages).map(([k,name])=>btn('language:'+k,`<span lang="${k==='kh'?'km':k}">${name}</span>`+(lang===k?ico('check'):''),'','wide')).join('')}</div>`)
 if(a==='language'){
  preference('lang',key);lang=key;pop.close();return render()
 }
 if(a==='menu')return menuSettings(key)
}
function menuSettings(side){
 let p=structuredClone(bars[side])
 const top=side==='top'
 const flags=['visible','labels',...(top?['logo','name']:[]),'auto','idle']
 const preview=()=>navHTML(side,p,0,true)
 const slots=()=>p.tabs.map((k,i)=>`<div class="slot row">${ico(icons[k])}
  <select class="grow" name="slot-${i}" aria-label="${T('slot',n(i+1))}">${navKeys.map(opt=>`<option value="${opt}"${k===opt?' selected':''}>${T(opt)}</option>`).join('')}</select>
  ${toggle('tab-'+i,T('show',T(k)),!p.hidden.includes(k))}</div>`).join('')
 function paint(){
  modal(pop,head(T(side),top?'top':'nav')+`<form class="nav-settings">
   <div class="prefs">
   <div class="demo" aria-hidden="true">${preview()}</div>
   <div class="segment">${['classic','modern'].map(v=>`<button type="button" data-style="${v}" aria-pressed="${p.style===v}">${T(v)}</button>`).join('')}</div>
   <section class="options">${flags.map(k=>`<label class="setting row"><span class="grow">${T(showName(side,k))}${['auto','idle'].includes(k)?`<small>${T(k+'Help')}</small>`:''}</span>${toggle(k,T(showName(side,k)),p[k])}</label>`).join('')}</section>
   <details class="more options"><summary>${fieldName('edit',T('shortcuts'))}</summary><div class="slots">${slots()}</div></details>
   <button type="button" class="reset-bars">${ico('recovery')}${T('reset')}</button></div>
   ${actionBar()}</form>`)
  const f=pop.querySelector('form'),q=s=>f.querySelector(s)
  const update=()=>{q('.demo').innerHTML=preview()}
  f.onchange=e=>{
   const i=e.target,[part,idx]=i.name.split('-')
   if(part==='slot'){
    const old=p.tabs[idx],swap=p.tabs.indexOf(i.value)
    if(swap>=0)p.tabs[swap]=old
    p.tabs[idx]=i.value;p.hidden=p.hidden.filter(k=>p.tabs.includes(k))
    q('.slots').innerHTML=slots()
    q(`[name="${i.name}"]`).focus({preventScroll:true})
   }else if(part==='tab'){
    const key=p.tabs[idx]
    p.hidden=p.hidden.filter(k=>k!==key)
    if(!i.checked)p.hidden.push(key)
   }else if(flags.includes(part)){
    p[part]=i.checked
    if(i.checked&&['auto','idle'].includes(part)){
     const other=part==='auto'?'idle':'auto'
     p[other]=q(`[name="${other}"]`).checked=false
    }
   }
   update()
  }
  for(const b of f.querySelectorAll('[data-style]'))b.onclick=()=>{
   p.style=b.dataset.style
   for(const x of f.querySelectorAll('[data-style]'))x.setAttribute('aria-pressed',String(b===x))
   update()
  }
  q('.back').onclick=()=>pop.close()
  q('.reset-bars').onclick=()=>{p=defaults(side);paint()}
  f.onsubmit=e=>{
   e.preventDefault()
   try{writeBar(side,p);pop.close();notice(T('saved'))}catch(err){fail(err)}
  }
 }
 paint()
}
