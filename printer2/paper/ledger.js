
'use strict'
const packages={Sheet:1,Pack:100,Ream:500,Box:2500}
const logKinds=['Add','Buy','Use','Count']
const uid=()=>crypto.randomUUID()
const clean=v=>v.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase()
const normalizeSize=s=>clean(s).toUpperCase().replace(/^A\s+(\d+)$/,'A$1')
const identity=p=>JSON.stringify([p.size,clean(p.name),p.gsm,clean(p.tint)])
const dateHere=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
const check=(v,msg='badFile')=>{if(!v)throw new Error(msg)}
const isNumber=(v,min=0,max=10000000)=>Number.isSafeInteger(v)&&v>=min&&v<=max
const textOK=(v,max)=>typeof v==='string'&&v.length<=max
const validID=k=>typeof k==='string'&&/^[a-f0-9-]{36}$/.test(k)
const photoOK=v=>v===''||(textOK(v,3600000)&&/^data:image\/jpeg;base64,[a-z0-9+/]+=*$/i.test(v))
function verifyPaper(p){
 check(validID(p.id)&&textOK(p.name,55)&&p.name.trim()&&textOK(p.tint,24)&&p.tint.trim())
 check(textOK(p.size,18)&&p.size&&normalizeSize(p.size)===p.size&&isNumber(p.gsm,1)&&isNumber(p.min))
 check(typeof p.unit==='string'&&Object.hasOwn(packages,p.unit)&&isNumber(p.per,1)&&(p.unit!=='Sheet'||p.per===1)&&photoOK(p.photo))
 check(Array.isArray(p.logs)&&isNumber(p.deleted,0,1e14))
 const ids=new Set()
 for(const l of p.logs){
  check(validID(l.id)&&!ids.has(l.id)&&logKinds.includes(l.kind)&&isNumber(l.deleted,0,1e14));ids.add(l.id)
  check(typeof l.date==='string'&&/^\d{4}-\d\d-\d\d$/.test(l.date)&&dateHere(new Date(l.date+'T12:00:00'))===l.date)
  check(typeof l.unit==='string'&&Object.hasOwn(packages,l.unit)&&isNumber(l.per,1)&&isNumber(l.amount)&&isNumber(l.extra))
  check(l.unit!=='Sheet'||(l.per===1&&!l.extra))
  check((l.cost===null||isNumber(l.cost,0,1e12))&&textOK(l.note,250)&&photoOK(l.photo))
  if(['Buy','Use'].includes(l.kind))check(l.amount*l.per+l.extra>0,'positive')
 }
 return ledger(p)
}
// Counts are physical observations. Later transactions start at that balance.
// Stable order within the day preserves the original sequence after restoring entries.
function ledger(p){
 let qty=0
 const rows=p.logs.filter(l=>!l.deleted).sort((a,b)=>a.date.localeCompare(b.date)).map(l=>{
  const counted=l.amount*l.per+l.extra,prev=qty
  qty=l.kind==='Count'?counted:prev+(l.kind==='Use'?-counted:counted)
  check(qty>=0,'negative');check(Number.isSafeInteger(qty),'tooLarge')
  return {...l,delta:qty-prev,after:qty}
 })
 return {qty,rows:rows.reverse()}
}
function validateStock(items){
 const names=new Set(),ids=new Set()
 let sum=0
 for(const p of items){
  const {qty}=verifyPaper(p)
  check(!ids.has(p.id));ids.add(p.id)
  if(p.deleted)continue
  const key=identity(p)
  check(!names.has(key),'duplicate');names.add(key);sum+=qty
 }
 check(Number.isSafeInteger(sum),'tooLarge')
}
function prepareImport(source,items){
 check(source?.format==='PaperStock/1'&&Array.isArray(source.items))
 validateStock(source.items)
 const fresh=source.items.filter(p=>!items.some(a=>a.id===p.id||(!p.deleted&&!a.deleted&&identity(a)===identity(p))))
 return {fresh,skipped:source.items.length-fresh.length}
}
function database(){
 return new Promise((resolve,reject)=>{
  const r=indexedDB.open('office.paper-stock.v1',1)
  r.onupgradeneeded=()=>r.result.createObjectStore('inventory')
  r.onerror=r.onblocked=()=>reject(new Error('dbError'))
  r.onsuccess=()=>{r.result.onversionchange=()=>r.result.close();resolve(r.result)}
 })
}
// Guard the revision inside a single transaction so stale tabs cannot overwrite a newer count.
function transact(db,next,version){
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('inventory',next?'readwrite':'readonly')
  const store=tx.objectStore('inventory'),read=store.get('data')
  let result,issue
  read.onsuccess=()=>{
   result=read.result??{rev:0,items:[]}
   if(!next)return
   if(result.rev!==version){issue='conflict';tx.abort();return}
   result={rev:version+1,items:next};store.put(result,'data')
  }
  tx.oncomplete=()=>resolve(result)
  tx.onabort=()=>reject(new Error(issue||(tx.error?.name==='QuotaExceededError'?'quota':'dbError')))
 })
}
