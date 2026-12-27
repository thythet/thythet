'use strict'
const label=(t,html)=>`<label>${t}${html}</label>`
const input=(t,key,val='',attrs='')=>label(t,`<input name="${key}" value="${val}" ${attrs}>`)
const number=(t,key,val,min=0)=>input(t,key,val,`type="number" min="${min}" max="10000000" inputmode="numeric" required`)
const pair=(a,b)=>`<div class="pair">${a}${b}</div>`
async function readPhoto(file){
 const im=await createImageBitmap(file)
 try{
  const c=document.createElement('canvas'),scale=Math.min(1,1150/Math.max(im.width,im.height))
  c.width=Math.max(1,im.width*scale);c.height=Math.max(1,im.height*scale)
  const ctx=c.getContext('2d')
  ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(im,0,0,c.width,c.height)
  const jpeg=c.toDataURL('image/jpeg',.82);check(photoOK(jpeg),'badPhoto');return jpeg
 }finally{im.close()}
}

const fieldName=(icon,text)=>`<span class="field-name">${ico(icon)}${text}</span>`
const dateInput=(title,date=dateHere())=>input(T(title),'date',date,`type="date" required max="${dateHere()}"`)
const actionBar=(label=T('save'))=>`<div class="add-foot">${hintError()}<div class="actions">
 <button type="button" class="back">${T('cancel')}</button><button type="submit" class="primary">${label}</button></div></div>`
function uploadBox(){
 return `<div class="paper-upload"><label>${ico('camera')}<img alt="" hidden><span></span><small>${T('optional')}</small><input name="attachment" type="file" accept="image/*" aria-label="${T('photo')}"></label>
 <button type="button" aria-label="${T('removePhoto')}" hidden>✕</button></div>`
}
function bindForm(html,initial=''){
 modal(pop,`<form class="add-flow" novalidate>${html}</form>`)
 const f=pop.querySelector('form'),q=s=>f.querySelector(s),field=k=>f.elements.namedItem(k),next=q('[type=submit]'),err=q('[role=alert]')
 const file=field('attachment'),box=q('.paper-upload'),remove=box.querySelector('button'),preview=box.querySelector('img')
 let pic=initial,generation=0
 function setPic(src){
  pic=src;preview.hidden=remove.hidden=!src
  const full=q('.attached')
  if(full){full.hidden=!src;full.href=src;if(src)full.querySelector('img').src=src;else full.querySelector('img').removeAttribute('src')}
  if(src)preview.src=src
  else preview.removeAttribute('src')
  box.querySelector('span').textContent=T(src?'changePhoto':'addPhoto')
  box.querySelector('small').hidden=!!src
 }
 setPic(pic)
 const clear=()=>{err.hidden=true;f.querySelectorAll('[aria-invalid]').forEach(a=>a.removeAttribute('aria-invalid'))}
 remove.onclick=()=>{generation++;file.value='';next.disabled=false;setPic('');clear()}
 file.onchange=async()=>{
  const selected=file.files[0]
  if(!selected)return
  const v=++generation
  next.disabled=true;clear();box.querySelector('span').textContent=T('loadingPhoto')
  try{const src=await readPhoto(selected);if(v===generation)setPic(src)}
  catch{if(v===generation){file.value='';setPic(pic);if(f.isConnected)fail(new Error('badPhoto'))}}
  finally{if(v===generation)next.disabled=false}
 }
 q('.back').onclick=()=>pop.close()
 f.addEventListener('input',clear)
 function submit(fn){
  f.onsubmit=async e=>{
   e.preventDefault()
   if(next.disabled||saving)return
   const invalid=[...f.querySelectorAll('input,select')].find(x=>x.willValidate&&(!x.validity.valid||(x.required&&!x.value.trim())))
   if(invalid){
    const more=invalid.closest('details');if(more)more.open=true
    invalid.setAttribute('aria-invalid','true')
    invalid.focus();err.hidden=false;err.textContent=T(!invalid.value.trim()?'required':'invalid');return
   }
   try{await fn()}catch(e){fail(e)}
  }
 }
 return {f,q,field,next,submit,clear,photo:()=>pic}
}
function changePhoto(p){
 const form=bindForm(head(T('photo'),'camera')+`<div class="pad">${uploadBox()}</div>`+actionBar(),p.photo)
 form.submit(()=>writePaper({...p,photo:form.photo()}))
}
const countIcons={Sheet:'single',Pack:'pack',Ream:'layers',Box:'carton'}
function unitChoices(unit,options,title){
 return `<fieldset class="unit-choices" style="--cols:${options.length}"><legend>${T(title)}</legend>
 ${options.map(key=>`<label><input type="radio" name="unit" value="${key}" ${unit===key?'checked':''}><span>${ico(countIcons[key])}${T(key)}</span></label>`).join('')}</fieldset>
 <div class="count-fields"></div><div class="balance" aria-live="polite"><div>${T('balance')}<small></small></div><strong></strong></div>`
}
function counter(key,title,value,min=0){
 const name=T(title)
 return `<div class="count-row"><label for="q-${key}">${name}</label><div class="stepper">
 <button type="button" data-step="-1" aria-label="${T('dec',name)}">−</button>
 <input type="number" inputmode="numeric" id="q-${key}" name="${key}" min="${min}" max="10000000" step="1" value="${value}" required>
 <button type="button" data-step="1" aria-label="${T('inc',name)}">+</button></div></div>`
}
function bindCounts(form,init,mode,preview){
 const {f,q,field,clear}=form,box=q('.count-fields'),drafts=new Map([[init.unit,init]])
 let current=''
 const data=()=>({unit:current,per:current==='Sheet'?1:+field('per').value,amount:+(field('amount')?.value||0),extra:+(field('extra')?.value||0)})
 function balance(){
  const {amount,extra,per}=data()
  const valid=[...box.querySelectorAll('input')].every(i=>i.validity.valid)
  if(mode!=='edit'){
   const b=q('.balance'),qty=amount*per+extra
   try{
    b.classList.remove('warn')
    b.querySelector('strong').textContent=valid?sheets(preview?preview(data()):qty):'—'
   }catch(e){b.classList.add('warn');b.querySelector('strong').textContent=T('negative')}
   b.querySelector('small').textContent=valid&&current!=='Sheet'?`${n(amount)} × ${n(per)} + ${n(extra)}${preview?' = '+n(qty):''}`:''
  }
  for(const b of box.querySelectorAll('[data-step]')){
   const el=b.parentNode.querySelector('input')
   b.disabled=b.dataset.step==='-1'?+el.value<=+el.min:+el.value>=+el.max
  }
 }
 function change(unit){
  if(current)drafts.set(current,Object.fromEntries([...box.querySelectorAll('input')].map(i=>[i.name,i.value])))
  current=unit
  const d=drafts.get(unit)??{}
  box.innerHTML=(mode==='edit'?'':counter('amount','full'+unit,d.amount??(mode==='Buy'||mode==='Use'?1:0)))+
   (unit==='Sheet'?'':counter('per','per'+unit,d.per??(unit===init.fallback?init.defaultPer:packages[unit]),1)+(mode==='edit'?'':counter('extra','extra',d.extra??0)))
  balance()
 }
 q('.balance').hidden=mode==='edit'
 if(preview)q('.balance div').firstChild.nodeValue=T('newBalance')
 change(init.unit)
 f.addEventListener('change',e=>{if(e.target.name==='unit')change(e.target.value)})
 f.addEventListener('input',()=>{if(!q('.unit-choices').closest('[disabled]'))balance()})
 box.onclick=e=>{
  const b=e.target.closest('[data-step]');if(!b)return
  const el=b.parentNode.querySelector('input')
  if(b.dataset.step==='1')el.stepUp();else el.stepDown()
  clear();balance()
 }
 return {data,balance}
}
function paperForm(p=null){
 const editing=!!p,first=T('details'),second=T(editing?'packaging':'available')
 const sizeChoice=p?.size||size
 const info=`<fieldset class="information" aria-label="${first}">
 ${input(fieldName('pages',T('type')),'type',esc(p?.name??''),`placeholder="${T('example')}" maxlength="55" required`)}
 ${pair(label(fieldName('paper-size',T('size')),`<select name="size">${sizes().map(v=>`<option${v===sizeChoice?' selected':''}>${esc(v)}</option>`).join('')}<option value="">${T('other')}</option></select>`),
 input(fieldName('weight',T('weight')),'gsm',p?.gsm||80,'type="number" inputmode="numeric" min="1" max="10000000" required'))}
 <label hidden>${T('custom')}<input name="custom" placeholder="SRA3" maxlength="18" disabled required></label>
 ${input(fieldName('palette',T('color')),'tint',p?colorName(p):T('white'),'maxlength="24" required')}
 ${uploadBox()}</fieldset>`
 const threshold=number(T('threshold'),'min',p?.min??100)
 const stockFields=`<fieldset class="opening" aria-label="${second}" hidden disabled>
  <div class="paper-summary"></div>
  ${unitChoices(p?.unit||'Sheet',Object.keys(packages),editing?'unit':'how')}
  ${editing?`<div class="hint">${T('editHint')}</div>${threshold}`:`<details class="more"><summary>${fieldName('sliders',T('more'))}</summary>${threshold}${dateInput('onDate')}</details>`}
  </fieldset>`
 const form=bindForm(head(T(editing?'editPaper':'add'),editing?'edit':'paper-plus')+
  `<div class="step-title"><div><span>1</span>${first}</div><i></i><div><span>2</span>${second}</div></div>`+info+stockFields+actionBar(T('next')),p?.photo)
 const {q,f,field,next,submit,clear,photo}=form
 const infoEl=q('.information'),opening=q('.opening')
 const counts=bindCounts(form,p||{unit:'Sheet'},editing?'edit':'new')
 field('size').onchange=()=>{
  const custom=field('custom')
  custom.disabled=custom.parentNode.hidden=!!field('size').value
  if(!custom.disabled)custom.focus()
 }
 function detailsData(){
  const value=k=>field(k).value.trim()
  const tint=value('tint')
  return {name:value('type'),size:normalizeSize(value('size')||value('custom')),gsm:+value('gsm'),tint:Object.values(dictionary.white).includes(tint)?'White':tint}
 }
 function step(two){
  infoEl.disabled=infoEl.hidden=two
  opening.disabled=opening.hidden=!two
  f.querySelectorAll('.step-title div').forEach((el,i)=>el.setAttribute('aria-current',i===Number(two)?'step':'false'))
  q('.back').textContent=T(two?'back':'cancel');next.textContent=T(two?'save':'next')
  if(two){
   const d=detailsData()
   q('.paper-summary').innerHTML=`${photo()?`<img alt="" src="${photo()}">`:ico('layers')}<div class="grow"><b>${esc(d.name)}</b><small>${specs(d)}</small></div>`
   counts.balance()
  }
  clear();pop.scrollTop=0
  if(f.contains(document.activeElement)&&document.activeElement.matches('.back,[type=submit]'))(two?q('.unit-choices input:checked'):field('type')).focus({preventScroll:true})
 }
 step(false)
 q('.back').onclick=()=>opening.hidden?pop.close():step(false)
 submit(async()=>{
  if(opening.hidden)return step(true)
  const c=counts.data()
  const nextPaper={...p,...detailsData(),id:p?.id||uid(),unit:c.unit,per:c.per,min:+field('min').value,photo:photo(),deleted:0,
   logs:p?.logs??[{id:uid(),kind:'Add',...c,date:field('date').value,deleted:0,cost:null,note:'',photo:''}]}
  await writePaper(nextPaper,()=>{size=nextPaper.size;selected=nextPaper.id;filter=-1;page='home'})
  showItem(nextPaper.id);window.scrollTo(0,0)
 })
}
function movement(p,kind,l=null){
 const isBuy=kind==='Buy',basis=ledger(p).qty
 const title=l?T('editEntry'):T(kind)
 const unit=l?.unit??(kind==='Use'?'Sheet':p.unit)
 const init={unit,amount:kind==='Count'?Math.floor(basis/p.per):1,per:unit==='Sheet'?1:p.per,extra:kind==='Count'?basis%p.per:0,...l,fallback:p.unit,defaultPer:p.per}
 const choices=[...new Set([p.unit,'Sheet',unit])]
 const form=bindForm(head(title,l?'edit':art[kind])+`<div class="information">
 <div class="paper-summary">${paperArt(p)}<div class="grow"><b>${esc(p.name)}</b><small>${specs(p)}</small><small>${T('avail')} · ${sheets(basis)}</small></div></div>
 ${l?`<b class="row">${ico(art[kind])}${T(kind)}</b>`:''}
 ${dateInput('date',l?.date)}
 ${kind==='Count'?`<div class="hint">${T('countNote')}</div>`:''}
 ${unitChoices(unit,choices,'unit')}
 ${isBuy?pair(input(T('supplier'),'note',esc(l?.note||''),'maxlength="250"'),input(T('cost'),'cost',l?.cost!=null?(l.cost/100).toFixed(2):'','type="number" min="0" max="10000000000" step="0.01" inputmode="decimal" placeholder="0.00"')):input(T('note'),'note',esc(l?.note||''),'maxlength="250"')}
 ${l?.photo?`<a class="attached" href="${l.photo}" download="photo.jpg"><img src="${l.photo}" alt="${T('photo')}"></a>`:''}
 ${uploadBox()}
 ${l?`<button type="button" class="danger-soft remove-entry">${ico('trash')}${T('delete')}</button>`:''}</div>`+actionBar(),l?.photo)
 const {field,submit,photo,q}=form
 const id=l?.id||uid()
 function changed(c){
  const entry={id,kind,...c,date:field('date').value,deleted:0,note:field('note').value.trim(),photo:photo(),cost:isBuy&&field('cost').value!==''?Math.round(+field('cost').value*100):null}
  return {...p,logs:l?p.logs.map(x=>x.id===l.id?entry:x):[...p.logs,entry]}
 }
 const counts=bindCounts(form,init,kind,c=>ledger(changed(c)).qty)
 if(l)q('.remove-entry').onclick=()=>trash(p,l)
 submit(()=>writePaper(changed(counts.data()),()=>{filter=-1}))
}
