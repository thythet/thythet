'use strict'
const $=q=>document.querySelector(q),dlg=$('#detail'),pop=$('#form'),ask=$('#ask')
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const ico=k=>`<svg class="i" viewBox="0 0 32 32" aria-hidden="true"><use href="#shortcut-${k}"/></svg>`
const btn=(a,label,k='',cl='')=>`<button type="button" data-do="${a}" class="${cl}">${k?ico(k):''}${label}</button>`
const artwork=`<svg class="stack-art" viewBox="0 0 150 98" aria-hidden="true">
 <defs>
  <linearGradient id="topSheet" x1="0" y1="0" x2="1" y2="1"><stop stop-color="white"/><stop offset="1" stop-color="#d0f6f7"/></linearGradient>
  <linearGradient id="blue" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#26d2ca"/><stop offset="1" stop-color="#0090a2"/></linearGradient>
 </defs>
 <ellipse cx="77" cy="73" rx="60" ry="15" fill="#18647a" opacity=".08"/>
 ${['#046079','#008ba2','url(#blue)','#86e4e2','url(#topSheet)'].map((fill,i)=>`<g transform="translate(0 ${32-8*i})"><path d="M12 30Q9 28 13 26L85 4Q88 3 91 4L138 25Q142 27 137 30L65 57Q62 58 58 56Z" fill="${fill}" stroke="${i===4?'#9fdadd':'#007990'}" stroke-opacity="${i===4?'.7':'.36'}" stroke-width="1.1"/></g>`).join('')}
 <path fill="#69d6da" d="M63 57q10-6 12-16 11 6 23 3z"/><path d="m63 57 35-13q-20 8-23-3" opacity=".3" fill="#038e99"/>
</svg>`
const paperArt=p=>p.photo?img(p):`<span class="paper-art">${ico(/gloss|photo/i.test(p.name)?'print-photo':/sticker|label/i.test(p.name)?'peel':/card/i.test(p.name)?'cardstock':/kraft/i.test(p.name)?'kraft':'pages')}</span>`
function img(p,cls='thumb'){
 if(p.photo)return `<img alt="${esc(p.name)}" class="${cls}" src="${p.photo}">`
 let c='#0089a3',k=p.tint==='Brown'?'#dfb788':p.tint==='Ivory'?'#fff4da':'#f9fcff'
 return `<svg class="${cls}" viewBox="0 0 200 124" role="img" aria-hidden="true">
 <ellipse cx="101" cy="102" rx="80" ry="10" fill="#164655" opacity=".11"/>
 <g transform="translate(7,3)">
 <path d="M5 61 100 31 181 49V77L87 112 5 89Z" fill="${c}"/>
 <path d="M5 61 87 83V112L5 89Z" opacity=".25"/><path d="M87 83 181 49V77L87 112Z" opacity=".12"/>
 <path d="M9 64 85 85V104L9 83Z" fill="${k}"/>
 ${[0,1,2,3].map(i=>`<path d="m10 ${69+i*4} 74 21" stroke="#000" opacity=".12"/>`).join('')}
 <g transform="matrix(.78 .216 -.92 .334 100 8)">
 <rect width="104" height="103" fill="${k}" stroke="#a8bac3"/><path d="M0 0H64Q20 25 94 103H0Z" fill="${c}"/><path d="M0 47Q36 54 63 103H0Z" fill="white" opacity=".18"/>
 <text x="7" y="88" fill="white" font-size="33" font-family="Arial" font-weight="bold">${esc(p.size.slice(0,3))}</text>
 <path stroke="${c}" stroke-width="4" d="M69 15h27m-30 8h30m-26 8h26"/>
 </g><g transform="matrix(.93 -.34 0 1 94 99)" fill="white" font-weight="bold" font-family="Arial" font-size="13"><text>${p.gsm} GSM</text><path stroke="white" stroke-width="2" d="M72 0v-12m4 12v-12m6 12v-12"/></g></g></svg>`
}

let db,rev=0,stock=[],size=readPref('paper2:size')||'A4',page='home',filter=-1,selected='',saving=false,toastTimer
const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('paper2:changes'):null
const types=['in','low','out'],colors=['green','gold','red']
const art={Buy:'cart',Use:'remove',Count:'count',Add:'paper-plus'}
const state=p=>!p.qty?2:p.qty<=p.min?1:0
const pill=p=>`<span class="pill ${colors[state(p)]}">${T(types[state(p)])}</span>`
const sheetsText=p=>p.per===1?sheets(p.qty):[p.qty>=p.per?units(p.unit,Math.floor(p.qty/p.per)):'',p.qty%p.per?T('loose',n(p.qty%p.per)):''].filter(Boolean).join(' + ')||sheets(0)
const colorName=p=>esc(Object.values(dictionary.white).includes(p.tint)?T('white'):p.tint)
const specs=p=>`${esc(p.size)} · ${n(p.gsm)} gsm · ${colorName(p)}`
const sizes=()=>[...new Set(['A4','A3',...stock.filter(p=>!p.deleted).map(p=>p.size)])]
const group=()=>stock.filter(p=>!p.deleted&&p.size===size).map(p=>({...p,...ledger(p)}))
const item=()=>stock.find(p=>p.id===selected)
const total=ps=>ps.reduce((v,p)=>v+p.qty,0)
const errorMessage=e=>T(Object.hasOwn(dictionary,e.message)?e.message:'dbError')
const named=(a,t,html,cl='square')=>`<button type="button" data-do="${a}" aria-label="${esc(t)}" title="${esc(t)}" class="${cl}">${html}</button>`
const head=(title,k)=>`<div class="head"><h2 class="row">${ico(k)}${title}</h2>${named('close',T('close'),'✕')}</div>`
const hintError=()=>`<div class="neg" hidden role="alert"></div>`
function modal(el,html){
 el.innerHTML=html
 const h=el.querySelector('h2')
 if(h){h.id=el.id+'-title';el.setAttribute('aria-labelledby',h.id)}
 if(!el.open)el.showModal()
 el.scrollTop=0
}
function notice(s){
 const o=$('output')
 clearTimeout(toastTimer);o.textContent=s;toastTimer=setTimeout(()=>o.textContent='',3000)
}
function fail(e){
 const msg=errorMessage(e)
 const panel=[ask,pop,dlg].find(d=>d.open)
 if(!panel)return notice(msg)
 const alert=panel.querySelector('[role=alert]')||panel.appendChild(document.createElement('div'))
 alert.hidden=false;alert.className='neg problem';alert.setAttribute('role','alert')
 alert.innerHTML=esc(msg)+(e.message==='conflict'?btn('reload',T('reload')):'')
 alert.scrollIntoView({block:'nearest'})
}
function confirmChange(title,body,ok,fn,danger=true){
 modal(ask,head(title,danger?'trash':'recovery')+`<div class="pad"><p>${body}</p>${hintError()}<div class="actions">${btn('close',T('cancel'))}<button class="${danger?'danger':'primary'}" id="accept">${ok}</button></div></div>`)
 $('#accept').onclick=async()=>{try{await fn()}catch(e){fail(e)}}
}
function render(){
 document.documentElement.lang=lang==='kh'?'km':lang
 document.title=T('app')
 if(!sizes().includes(size))size='A4'
 try{localStorage.setItem('paper2:size',size)}catch{}
 const ps=group()
 const list=page==='alerts'?ps.filter(state):ps.filter(p=>filter===-1||state(p)===filter)
 const tabs=`<div class="tabs" role="group" aria-label="${T('size')}">${sizes().map((v,i)=>`<button data-do="size:${i}" aria-pressed="${v===size}">${esc(v)}</button>`).join('')}</div>`
 const rows=list.map(p=>`<button class="paper" data-do="open:${p.id}">${paperArt(p)}<span class="grow"><b>${esc(p.name)}</b><small>${n(p.gsm)} gsm · ${colorName(p)}</small></span><span class="end"><b>${n(p.qty)}</b>${state(p)?`<small class="${colors[state(p)]}">${T(types[state(p)])}</small>`:''}</span></button>`).join('')
 const blank=(key,k,sub='')=>`<div class="blank">${ico(k)}<b>${T(key,esc(size))}</b>${sub?`<small>${T(sub)}</small>`:''}</div>`
 let body=''
 if(page==='home'){
  body=`<section class="inventory card">
   <div class="count"><div class="grow"><div class="caption">${T('total',esc(size))}</div><strong>${n(total(ps))}</strong></div>${artwork}</div>
   ${ps.length?`<div class="line list-head"><span>${T('type')}</span>${named('filterMenu',T('filter'),(filter<0?T('left'):T(types[filter]))+ico('sliders'),'')}</div>${rows||btn('all',T('none'),'','wide')}`:blank('empty','pages','emptyNote')}
   </section>
   <div class="controls">${btn('report',T('report'),'chart')}${btn('add',T('add'),'addpage','add')}</div>`
 }else if(page==='history'){
  const all=ps.flatMap(p=>p.rows.map(l=>({p,l}))).sort((a,b)=>b.l.date.localeCompare(a.l.date))
  body=`<section class="card page-list">${all.map(({p,l})=>logRow(p,l,true)).join('')||blank('noLogs','receipt')}</section>`
 }else if(page==='alerts')body=`<section class="card inventory">${rows||blank('noAlerts','check')}</section>`
 else if(page==='settings')body=settingsPage()
 else if(page==='recovery')body=recoveryPage()||`<section class="card">${blank('noTrash','recovery')}</section>`
 const title=page==='home'?'':`<div class="page-title row">${named(page==='recovery'?'settings':'home',T('back'),ico('back'))}<h1>${T(page)}</h1></div>`
 $('main').innerHTML=title+(['home','alerts','history'].includes(page)?tabs:'')+body+
  `<div class="utility">${page==='settings'?'':btn('printer',T('printer'),'printers','quiet')}${!hasShortcut('settings')&&page!=='settings'?btn('settings',T('settings'),'manage','quiet'):''}</div>`
 const tab=$('.tabs [aria-pressed=true]')
 if(tab)tab.parentNode.scrollLeft=tab.offsetLeft-tab.parentNode.offsetLeft
 $('#print').innerHTML=report(ps)
 renderMenus(ps.filter(state).length)
 if(dlg.open){if(item()&&!item().deleted)dlg.innerHTML=detail(item());else dlg.close()}
}
function logRow(p,l,showName=false){
 return `<button class="log wide" data-do="entry:${p.id}:${l.id}">
 ${ico(art[l.kind])}<span class="grow"><b>${T(l.kind)}</b><small>${showName?esc(p.name)+' · '+n(p.gsm)+' gsm · ':''}${fmt(l.date)}</small>${l.unit==='Sheet'?'':`<small>${n(l.amount)} × ${n(l.per)}${l.extra?' + '+n(l.extra):''}</small>`}${l.note?`<small>${esc(l.note)}</small>`:''}</span>
 ${l.photo?ico('gallery'):''}<span class="end"><b class="${l.delta<0?'neg':'qty'}">${l.kind==='Count'?'= ':l.delta>0?'+':''}${n(l.kind==='Count'?l.after:l.delta)}</b><small>${l.cost===null?T('Sheet'):money(l.cost)}</small></span><span class="arrow">›</span></button>`
}
function detail(p){
 p={...p,...ledger(p)}
 return head(esc(p.name),'layers')+`<div class="pad">
 <div class="picture">${named('zoom',T('photo'),img(p,'big'),'zoom')}${named('photo',T(p.photo?'changePhoto':'addPhoto'),ico('camera'),'camera square')}</div>
 <div class="line"><b class="grow">${specs(p)}</b>${pill(p)}</div>
 <small>${p.unit!=='Sheet'?`${units(p.unit,1)} = ${sheets(p.per)} · `:''}${T('alertAt',sheets(p.min))}</small>
 <div class="line summary"><div class="grow"><small>${T('avail')}</small><div class="num">${n(p.qty)} <span>${T('Sheet')}</span></div>${p.unit==='Sheet'?'':`<small>${sheetsText(p)}</small>`}</div>${btn('editPaper',T('edit'),'edit')}</div>
 <div class="actions">${btn('Buy',T('buy'),'cart','primary')}${btn('Use',T('use'),'remove')}${btn('Count',T('count'),'count')}</div>
 <h3 class="sub">${T('stockHistory')} (${n(p.rows.length)})</h3>
 ${p.rows.map(l=>logRow(p,l)).join('')||`<small>${T('noLogs')}</small>`}
 ${btn('deletePaper',T('delete'),'trash','wide danger-soft')}</div>`
}
function showItem(id){
 selected=id
 if(!item()||item().deleted)return
 modal(dlg,detail(item()))
}
function recoveryPage(){
 const entries=[]
 for(const p of stock){
  function row(l){
   const deleted=l?l.deleted:p.deleted
   entries.push({deleted,html:`<div class="recover row">${ico(l?art[l.kind]:'layers')}<div class="grow"><b>${esc(p.name)}</b><small>${specs(p)}</small>
   <small>${l?`${T(l.kind)} · ${fmt(l.date)} · ${sheets(l.amount*l.per+l.extra)}`:T('paper')+' · '+fmt(dateHere(new Date(deleted)))}</small>${l?.note?`<small>${esc(l.note)}</small>`:''}</div>${btn('restore:'+p.id+(l?':'+l.id:''),T('restore'),'recovery')}</div>`})
  }
  if(p.deleted)row(null)
  else p.logs.filter(l=>l.deleted).forEach(row)
 }
 return entries.length?`<div class="card page-list">${entries.sort((a,b)=>b.deleted-a.deleted).map(v=>v.html).join('')}</div>`:''
}
function report(ps){
 return `<div class="report"><h2>${T('reportTitle',esc(size))}</h2><p class="muted">${fmt(dateHere())} · ${T('types',n(ps.length))}</p>
 <table><thead><tr><th>${T('paper')}</th><th>${T('avail')}</th><th>${T('Sheet')}</th></tr></thead>
 <tbody>${ps.map(p=>`<tr><td><b>${esc(p.name)}</b><small>${n(p.gsm)} gsm · ${colorName(p)}</small></td><td>${sheetsText(p)}<small>${T(types[state(p)])}</small></td><td>${n(p.qty)}</td></tr>`).join('')}</tbody></table><h3 class="line">${T('totalSize',esc(size))}<span>${n(total(ps))}</span></h3></div>`
}
function download(name,data,type){
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob([data],{type}))
 a.download=name;a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000)
}
function csv(){
 const cell=v=>'"'+String(v).replace(/^[\s]*[=+@\x2D]/,"'$&").replaceAll('"','""')+'"'
 const ps=group()
 const rows=[[T('date'),T('size'),T('type'),T('weight'),T('color'),T('avail'),T('Sheet')],...ps.map(p=>[dateHere(),p.size,p.name,p.gsm,Object.values(dictionary.white).includes(p.tint)?T('white'):p.tint,T(types[state(p)]),p.qty]),['','','','','',T('balance'),total(ps)]]
 download('Paper-'+size.replace(/[^\w-]/g,'_')+'-'+dateHere()+'.csv','\ufeff'+rows.map(row=>row.map(cell).join(',')).join('\r\n'),'text/csv;charset=utf-8')
}
async function commit(items,after){
 if(saving)return
 validateStock(items)
 saving=true;document.body.classList.add('saving')
 try{
  const result=await transact(db,items,rev)
  stock=items;rev=result.rev;channel?.postMessage(rev)
  if(ask.open)ask.close()
  if(pop.open)pop.close()
  after?.();render()
 }finally{saving=false;document.body.classList.remove('saving')}
}
async function writePaper(p,after){
 const next=stock.some(x=>x.id===p.id)?stock.map(x=>x.id===p.id?p:x):[...stock,p]
 await commit(next,after)
}
function trash(p,l=null){
 confirmChange(T(l?'deleteEntry':'deletePaper'),`<b>${esc(p.name)} · ${esc(p.size)}</b><br>${l?T(l.kind)+' · '+fmt(l.date)+'<br>':''}${T(l?'deleteLog':'deleteNote')}`,T('delete'),()=>{
  const deleted=Date.now()
  return writePaper(l?{...p,logs:p.logs.map(a=>a.id===l.id?{...a,deleted}:a)}:{...p,deleted},()=>{
   if(!l)dlg.close()
   if(!dlg.open)notice(T('deleted'))
  })
 })
}
async function restore(id,lid){
 const p=stock.find(v=>v.id===id)
 await writePaper(lid?{...p,logs:p.logs.map(l=>l.id===lid?{...l,deleted:0}:l)}:{...p,deleted:0},()=>notice(T('restored')))
}
async function importBackup(file){
 if(!file)return
 let plan
 try{plan=prepareImport(JSON.parse(await file.text()),stock)}catch{return notice(T('badFile'))}
 if(!plan.fresh.length)return notice(T('noNew'))
 confirmChange(T('import'),T('importInfo',n(plan.fresh.length),n(plan.skipped)),T('restore'),()=>commit([...stock,...plan.fresh],()=>notice(T('restored'))),false)
}
function go(key){
 page=key;filter=-1;render();window.scrollTo(0,0)
}
async function handle(button){
 const [a,k,j]=button.dataset.do.split(':')
 if(a==='close')return button.closest('dialog').close()
 if(a==='reload')return location.reload()
 if(a==='printer')return location.assign('../')
 if(a==='open')return showItem(k)
 if(a==='entry'){
  if(!dlg.open)showItem(k)
  const l=item().logs.find(v=>v.id===j)
  return movement(item(),l.kind,l)
 }
 if(a==='zoom')return modal(pop,head(esc(item().name),'gallery')+img(item(),'photo-full'))
 if(a==='photo')return changePhoto(item())
 if(a==='size'){size=sizes()[Number(k)];filter=-1;return render()}
 if(a==='filterMenu')return modal(pop,head(T('filter'),'sliders')+`<div class="choices">${[T('all',esc(size)),...types.map(k=>T(k))].map((t,i)=>btn('filter:'+(i-1),t+(i===filter+1?ico('check'):''),'','wide')).join('')}</div>`)
 if(a==='filter'||a==='all'){pop.close();filter=a==='all'?-1:+k;return render()}
 if(a==='report')return modal(pop,head(T('report'),'reports')+`<div class="pad">${report(group())}<div class="actions">${btn('csv','CSV','download')}${btn('print',T('print'),'printers','primary')}</div></div>`)
 if(a==='print')return window.print()
 if(a==='csv')return csv()
 if(a==='add')return paperForm()
 if(a==='editPaper')return paperForm(item())
 if(a==='deletePaper')return trash(item())
 if(a==='restore')return restore(k,j)
 if(logKinds.includes(a))return movement(item(),a)
 if(a==='export')return download('Paper-Stock-'+dateHere()+'.json',JSON.stringify({format:'PaperStock/1',items:stock}),'application/json')
 if(a==='import')return $('#backup-input').click()
 if(a==='fullscreen'||a==='exitfull'){
  if(!document.fullscreenEnabled)return notice(T('unavailable'))
  return (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen({navigationUI:'hide'})).catch(()=>notice(T('unavailable')))
 }
 if(['home','alerts','settings','recovery','history'].includes(a))return go(a)
 return menuAction(a,k)
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-do]')
 if(b&&!saving)handle(b).catch(fail)
})
for(const panel of [ask,pop,dlg]){
 panel.addEventListener('cancel',e=>{if(saving)e.preventDefault()})
 panel.addEventListener('close',()=>{if(!panel.open){panel.replaceChildren();refresh()}})
}
async function refresh(){
 if(!db||document.querySelector('dialog[open]')||saving)return
 try{
  const current=await transact(db)
  if(current.rev>rev&&!saving&&!document.querySelector('dialog[open]')){stock=current.items;rev=current.rev;render()}
 }catch(e){fail(e)}
}
async function start(){
 try{
  db=await database()
  const v=await transact(db)
  stock=v.items;rev=v.rev
  if(channel)channel.onmessage=refresh
  window.addEventListener('focus',refresh)
  window.addEventListener('pageshow',refresh)
  render()
 }catch(e){
  $('main').innerHTML=`<div class="card pad">${T('dbError')}<div class="actions">${btn('reload',T('reload'))}</div></div>`
  console.error(e)
 }
}
start()
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js').catch(()=>{})
