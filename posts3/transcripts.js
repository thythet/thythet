import {clock,cues,locate,parseTranscript,preserveTiming,serialize,validate} from './transcript-service/timing.js';
import {draft,onDevice} from './transcript-store.js?v=free1';

const fonts=['Kantumruy Pro','Krasar','Noto Sans Khmer','Noto Serif Khmer','Battambang','Hanuman'];
const colors=['#ffffff','#ffe27a','#8fdaff'];
const sample='ព្រះយេស៊ូវស្គាល់ខ្ញុំច្បាស់។';
const subtitle={font:fonts[0],size:18,weight:700,ink:'#ffffff',opacity:74,leading:1.65,shadow:true,lit:false,accent:'#ffe27a',position:'bottom',count:'5',style:'glass',enabled:true};
const reader={font:'Battambang',size:20,weight:400,ink:'#ffffff',opacity:86,leading:1.9,shadow:false,lit:true,accent:'#8fdaff',times:true};
const defaults={subtitle,reader};
const glyph={
  download:'M12 3v12m-5-5 5 5 5-5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3',
  text:'M6 3h9l4 4v14H5V3h1m8 0v5h5M9 12h6m-6 4h6',
  close:'M6 6l12 12M6 18 18 6',next:'M9 5l7 7-7 7',back:'M15 5l-7 7 7 7',
  copy:'M9 9h12v12H9zM5 15H3V3h12v2',play:'M7 4v16l13-8z',pause:'M8 5v14m8-14v14'
};
const $=(selector,root=document)=>root.querySelector(selector);
const all=(selector,root=document)=>[...root.querySelectorAll(selector)];
const tag=(name,cls,text)=>{
  const el=document.createElement(name);if(cls) el.className=cls;
  if(text!==undefined) el.textContent=text;return el;
};
function icon(name){
  const el=document.createElementNS('http://www.w3.org/2000/svg','svg');
  el.setAttribute('viewBox','0 0 24 24');el.setAttribute('fill','none');
  el.setAttribute('stroke','currentColor');el.setAttribute('stroke-width','2');
  el.setAttribute('stroke-linecap','round');el.setAttribute('stroke-linejoin','round');
  el.setAttribute('aria-hidden','true');
  const path=document.createElementNS(el.namespaceURI,'path');path.setAttribute('d',glyph[name]);el.append(path);
  return el;
}
function button(label,fn,symbol,compact=false){
  const el=tag('button','tx-btn');
  el.type='button';el.title=label;el.setAttribute('aria-label',label);el.dataset.tx='';
  if(symbol) el.append(icon(symbol));
  if(!compact) el.append(document.createTextNode(label));
  el.onclick=fn;return el;
}
function prefGet(key){
  try{return JSON.parse(localStorage.getItem(key))||{};}catch{return {};}
}
function fontStyle(el,p,screen=false){
  el.style.fontFamily='"'+p.font+'", "Kantumruy Pro", sans-serif';
  el.style.fontSize=screen?'var(--tx-size)':p.size+'px';
  el.style.setProperty('--tx-size',p.size+'px');
  el.style.setProperty('--tx-full',Math.min(60,Math.round(+p.size*1.35))+'px');
  el.style.setProperty('--tx-focus',p.accent);
  el.style.lineHeight=p.leading;el.style.fontWeight=p.weight;el.style.color=p.ink;
  el.style.textShadow=p.shadow?'0 1px 4px #000a':'none';
  el.style.backgroundColor='rgba(3,9,17,'+(p.style==='clear'?0:p.opacity/100)+')';
  el.dataset.style=p.style||'reader';el.dataset.position=p.position||'bottom';
}
export function install(api){
  const {feed}=api;
  const endpoint='https://asia-southeast1-'+api.project+'.cloudfunctions.net/posts3Transcript';
  const viewer=()=>api.user()?.uid||'guest';
  let uid,settings,storageKey,remote=false,active=null,opened=null,screen='',generation=0;
  const memory=new Map(), jobs=new Map(), nodes=new WeakMap(), uploads=new Map();
  // A short-lived reference to the actual MP3 avoids downloading it after publishing.
  function rememberUpload(url,file,owner){
    if(!owner||owner!==viewer()||!url||!file) return;
    uploads.set(url,file);
    if(uploads.size>10) uploads.delete(uploads.keys().next().value);
  }
  const clearUploads=()=>uploads.clear();
  let queue=Promise.resolve(),toastTimer;
  const notice=tag('div','tx-notice');notice.setAttribute('role','status');notice.hidden=true;
  const dialog=tag('dialog','tx-dialog');dialog.setAttribute('aria-label','Khmer transcript');
  const auto=$('#tx-auto'), share=$('#tx-share'), method=$('#tx-method');
  document.body.append(dialog,notice);
  $('#tx-composer').hidden=false;
  const stylesheet=tag('link');stylesheet.rel='stylesheet';
  stylesheet.href='https://fonts.googleapis.com/css2?family=Battambang:wght@400;700&family=Hanuman:wght@400;700&family=Noto+Sans+Khmer:wght@400;500;700&family=Noto+Serif+Khmer:wght@400;500;700&display=swap';
  document.head.append(stylesheet);
  function message(value){
    const area=dialog.open?$('.tx-feedback',dialog):notice;
    if(!area) return;
    clearTimeout(toastTimer);area.textContent=value;area.hidden=false;
    toastTimer=setTimeout(()=>area.hidden=true,5000);
  }
  const save=()=>{try{localStorage.setItem(storageKey,JSON.stringify(settings));}catch{}};
  function methodLabel(){
    $('#tx-share-row').hidden=!remote||!auto.checked;
    method.textContent=!auto.checked?'Automatic transcription off. You can still import a transcript.':remote?
      'Groq · Audio is sent for Khmer transcription after publishing. Review the draft before sharing.':
      'Free on this device · No billing or API key needed. Keep this page open after publishing. First use downloads the speech model. Drafts stay in this browser.';
  }
  function accountChanged(){
    if(uid===viewer()) return;
    reset();uid=viewer();storageKey='posts3:captions:v1:'+uid;
    const saved=prefGet(storageKey);
    settings={auto:saved.auto!==false,share:!!saved.share};
    for(const scope of ['reader','subtitle']){
      const p={...defaults[scope]};
      for(const [k,v] of Object.entries(saved[scope]||{})) if(typeof p[k]===typeof v) p[k]=v;
      if(!fonts.includes(p.font)) p.font=defaults[scope].font;
      settings[scope]=p;
    }
    auto.defaultChecked=auto.checked=settings.auto;share.defaultChecked=share.checked=settings.share;
    all('.tx-cc',feed).forEach(el=>el.setAttribute('aria-pressed',String(settings.subtitle.enabled)));
    methodLabel();
  }
  function reset(){
    generation++;
    if(dialog.open) dialog.close();
    dialog.replaceChildren();opened=active=null;notice.hidden=true;
    for(const j of jobs.values()) j.abort();
    jobs.clear();memory.clear();clearUploads();
    all('.tx-overlay',feed).forEach(el=>{el.hidden=true;el.replaceChildren();});
  }
  accountChanged();
  auto.onchange=share.onchange=()=>{settings.auto=auto.defaultChecked=auto.checked;settings.share=share.defaultChecked=share.checked;save();methodLabel();};
  // Cloud processing is an explicit deployment choice. In device mode there is
  // no discovery request, no token request and no automatic switch to a paid API.
  async function checkSharedService(){
    if(api.sharedTranscription!==true) return;
    const probe=new AbortController();
    const timeout=setTimeout(()=>probe.abort(),5000);
    try{
      const res=await fetch(endpoint,{signal:probe.signal,credentials:'omit',referrerPolicy:'no-referrer'});
      remote=res.ok&&(await res.json()).version===1;
    }catch{remote=false;}
    finally{clearTimeout(timeout);methodLabel();}
  }
  const ready=checkSharedService();

  const keyFor=(id,url)=>JSON.stringify([viewer(),id,url]);
  const manage=t=>!!api.user()&&(api.admin()||api.post(t.id)?.authorUid===viewer());
  const allowed=t=>!!t&&t.key===keyFor(t.id,t.url)&&!api.blocked()&&api.allowed(api.post(t.id))&&
    (api.user()!=null||t.public===true)&&t.audio?.isConnected;
  const state=t=>memory.get(t.key)||{};
  function set(t,data){
    if(t.key!==keyFor(t.id,t.url)) return;
    const next={...data};
    if(next.rows?.length){
      next.segments=cues(next.rows,'auto');
      next.count=settings.subtitle.count;
      next.lines=cues(next.rows,next.count);
    }
    memory.set(t.key,next);
    if(active?.key===t.key) paint(active,true);
    for(const el of all('.tx-open',feed)){
      const track=selection(el.closest('.post'));
      if(track?.key===t.key) status(el,track);
    }
    if(opened?.key===t.key&&dialog.open&&screen==='read') {
      const progress=$('.tx-in-progress',dialog);
      if(progress&&data.progress) progress.textContent=data.progress;
      else showReader(opened);
    }
  }
  async function request(t,action,extra={}){
    if(!remote||api.sharedTranscription!==true) throw Error('Shared transcription is off.');
    const user=api.user(), headers={'Content-Type':'application/json'};
    if(user) headers.Authorization='Bearer '+await user.getIdToken();
    if(t.key!==keyFor(t.id,t.url)) throw Error('Account changed.');
    const response=await fetch(endpoint,{method:'POST',headers,credentials:'omit',redirect:'error',
      signal:AbortSignal.timeout(20000),referrerPolicy:'no-referrer',
      body:JSON.stringify({action,id:t.id,url:t.url,...extra})});
    const result=await response.json().catch(()=>({}));
    if(!response.ok) throw Error(result.error||'Could not reach the transcript service.');
    return result;
  }
  function accept(t,result){
    if(!allowed(t)) return;
    if(result.rows) result.rows=validate(result.rows);
    set(t,{...result,loaded:true});
    if(['queued','working','waiting'].includes(result.status)){
      const marker=state(t);
      setTimeout(()=>{if(allowed(t)&&state(t)===marker) load(t,true);},result.status==='waiting'?60000:12000);
    }
  }
  async function load(t,force=false){
    if(!allowed(t)||jobs.has(t.key)) return;
    const old=state(t);
    if(old.loading||(!force&&old.loaded&&old.rows&&(old.local||old.checked>Date.now()-60000))) return;
    if(!force&&old.checked>Date.now()-10000) return;
    const epoch=generation;
    set(t,{...old,loading:true,checked:Date.now()});
    const marker=state(t);
    try{
      const local=api.user()?await draft(t.key).catch(()=>null):null;
      await ready;
      if(epoch!==generation||!allowed(t)||marker!==state(t)) return;
      let result=local?{...local,local:true}:{status:'empty'};
      if(remote&&(!local||!manage(t))){
        const shared=await request(t,'read');
        if(!local||shared.rows) result=shared;
      }
      if(epoch===generation&&marker===state(t)) accept(t,{checked:Date.now(),...result});
    }catch(e){if(epoch===generation&&marker===state(t)) set(t,{status:'failed',error:e.message});}
  }
  function isBusy(t){return ['working','queued','waiting'].includes(state(t).status);}
  async function start(t,shareNow=false,replace=false,device=!remote,file=null){
    const epoch=generation;
    if(jobs.has(t.key)) return;
    const prev=state(t);
    const abort=new AbortController();jobs.set(t.key,abort);
    const show=progress=>{if(epoch===generation) set(t,{status:'working',progress});};
    show('Queued…');
    try{
      await ready;
      if(epoch!==generation) return;
      if(remote&&!device){
        const result=await request(t,'start',{publish:shareNow,replace});
        if(epoch!==generation) return;
        if(prev.local&&result.status==='queued') await draft(t.key,null);
        const current=live(t);
        if(current) accept(current,result);else memory.delete(t.key);
        message('Khmer transcription queued. You can close the page.');
      }else{
        const run=async()=>{
          if(epoch!==generation) return;
          message('Transcribing on this device. Keep this page open.');
          const rows=await onDevice(t.url,abort.signal,show,{file});
          if(epoch!==generation) return;
          const data={rows,status:'draft',local:true,loaded:true};
          try{await draft(t.key,data);}catch{
            set(t,{...data,error:'Could not save to this browser. Download the transcript now.'});
            message('Storage unavailable. Download your transcript before leaving.');return;
          }
          if(epoch!==generation) return;
          set(t,data);
          message('Khmer draft saved on this device.');
        };
        const next=queue.then(run);queue=next.catch(()=>{});await next;
      }
    }catch(e){
      if(epoch!==generation) return;
      const error=abort.signal.aborted?'Transcription cancelled.':e.message;
      set(t,{...prev,error,status:prev.rows?prev.status:'failed'});message(error);
    }finally{if(jobs.get(t.key)===abort) jobs.delete(t.key);}
  }
  function published(id,urls,owner,shareNow){
    if(owner!==viewer()||api.blocked()) return;
    for(const url of urls) start({id,url,key:keyFor(id,url)},shareNow,false,!remote,uploads.get(url));
  }

  function selection(post){
    if(!post) return;
    const index=post.dataset.activeAudioIndex||'0';
    const rows=all('[data-audio-ui]',post);
    const row=rows.find(el=>el.dataset.audioIndex===index)||rows[0];
    return nodes.get($('audio',row||post));
  }
  function live(t){
    return all('[data-audio-ui] audio',feed).map(el=>nodes.get(el)).find(a=>a?.key===t.key&&allowed(a));
  }
  function status(btn,t){
    const v=state(t);
    $('.tx-status',btn).textContent= v.progress||({draft:v.local?'On device':'Draft',queued:'Queued',working:'Transcribing…',waiting:'Waiting for free quota',failed:'Check transcript'})[v.status]||'';
  }
  function beforeRender(){
    for(const [key,v] of memory) if(v.loading) memory.delete(key);
    if(active) active.overlay.hidden=true;
    active=null;
    if(dialog.open&&opened){
      const target=opened;
      queueMicrotask(()=>{
        if(!dialog.open||opened!==target) return;
        const next=live(target);
        if(!next){dialog.close();return;}
        opened=next;
        if(screen==='read') showReader(next);
      });
    }
  }
  function mount(){
    accountChanged();
    for(const post of all('.post[data-post-id]',feed)){
      const rows=all('[data-audio-ui]',post);
      if(!rows.length||$('.tx-overlay',post)) continue;
      const media=$('.media',post);
      $('.tx-viewer-menu',post)?.classList.add('tx-mounted');
      const overlay=tag('div','tx-overlay');overlay.hidden=true;overlay.lang='km';overlay.dir='auto';
      media.append(overlay);
      const open=button('Transcript',()=>{const t=selection(post);if(allowed(t)){showReader(t);load(t,true);}},'text');
      open.classList.add('tx-open');
      open.append(tag('span','tx-status'),icon('next'));
      $('.post-content',post).after(open);
      const download=button('Download transcript',()=>{
        const t=selection(post);
        if(allowed(t)){if(state(t).rows) downloads(t);else {showReader(t);load(t,true).then(()=>{if(dialog.open&&opened?.key===t.key&&screen==='read'&&state(t).rows) downloads(t);});}}
      },'download',true);
      download.className='icon-tool tx-download';
      $('.owner-tools',post)?.prepend(download);
      const times=rows.map(row=>{
        const audio=$('audio',row);
        const id=post.dataset.postId,url=audio.getAttribute('src');
        const t={audio,id,url,post,overlay,key:keyFor(id,url),public:row.dataset.audioPublic==='true'};
        nodes.set(audio,t);
        const cc=button('Subtitle settings',()=>{if(allowed(t)) preferences(t,'subtitle');});
        cc.textContent='CC';cc.classList.add('tx-cc');cc.setAttribute('aria-pressed',String(settings.subtitle.enabled));
        if(!api.user()&&!t.public) cc.hidden=true;
        row.append(cc);
        function activate(){
          if(!allowed(t)) return;
          if(active&&active.audio!==audio) active.overlay.hidden=true;
          active=t;t.stopped=false;load(t);paint(t,true);
          status(open,t);
        }
        audio.addEventListener('play',activate);
        for(const ev of ['timeupdate','seeked','seeking','pause','ratechange']) audio.addEventListener(ev,()=>paint(t));
        for(const ev of ['ended','transcriptstop','emptied']) audio.addEventListener(ev,()=>{
          t.stopped=true;if(active===t) overlay.hidden=true;
          if(opened===t) syncReader(t);
        });
        if(!audio.paused) activate();
        return t;
      });
      const change=()=>{
        const t=selection(post);
        if(t) {open.hidden=!allowed(t);download.hidden=!allowed(t);status(open,t);}
      };
      change();
      new MutationObserver(()=>{
        change();if(active?.post===post)fitOverlay(active);
      }).observe(post,{attributes:true,attributeFilter:['data-active-audio-index','class']});
      if('ResizeObserver' in window){
        const resize=new ResizeObserver(()=>{if(active?.post===post)fitOverlay(active);});
        resize.observe(media);
      }
      if(!times.some(t=>allowed(t))) $('.tx-viewer-menu',post)?.setAttribute('hidden','');
      const pending=selection(post);
      if(pending&&isBusy(pending)&&!jobs.has(pending.key)) load(pending,true);
    }

  }
  function fitOverlay(t){
    const el=t.overlay,media=el.parentElement;
    if(!media?.clientHeight||el.hidden) return;
    el.style.fontSize='var(--tx-size)';
    // Fit tall Khmer marks and large custom sizes on small screens.
    const top=settings.subtitle.position==='top'?64:media.querySelector('.owner-tools.open')?55:6;
    const bottom=t.post.classList.contains('audio-tools-open')?82:api.admin()?78:48;
    const max=Math.max(52,media.clientHeight-top-bottom);
    let size=parseFloat(getComputedStyle(el).fontSize);
    while(el.offsetHeight>max&&size>12){
      size=Math.max(12,size-2);el.style.setProperty('font-size',size+'px','important');
    }
  }
  function paint(t,force=false){
    if(!allowed(t)) {if(active===t)t.overlay.hidden=true;return;}
    if(opened===t) syncReader(t);
    if(active!==t) return;
    const {audio,overlay}=t, p=settings.subtitle, lines=state(t).lines||[];
    const index=locate(lines,audio.currentTime);
    if(!p.enabled||t.stopped||audio.ended||index<0){overlay.hidden=true;return;}
    const cue=lines[index];
    if(force||t.last!==cue||overlay.hidden){
      t.last=cue;
      fontStyle(overlay,p,true);
      overlay.replaceChildren(...cue.words.map(w=>tag('span','',w.text)));
      overlay.hidden=false;
      fitOverlay(t);
    }
    if(p.lit){
      const n=locate(cue.words,audio.currentTime);
      [...overlay.children].forEach((s,i)=>s.classList.toggle('lit',i===n));
    }
  }
  function panel(t,mode,title,back=false){
    if(!allowed(t)) return;
    screen=mode;opened=t;
    dialog.dataset.mode=mode;
    const head=tag('header','tx-head'),body=tag('div','tx-body'),actions=tag('div','tx-actions');
    const feedback=tag('div','tx-feedback');feedback.setAttribute('role','status');feedback.hidden=true;
    if(back) head.append(button('Back to transcript',()=>showReader(opened),'back',true));
    head.append(tag('strong','',title),button('Close',()=>dialog.close(),'close',true));
    dialog.replaceChildren(head,actions,feedback,body);
    if(!dialog.open) dialog.showModal();
    return {actions,body};
  }
  dialog.addEventListener('close',()=>{if(!dialog.open){opened=null;screen='';dialog.replaceChildren();}});
  dialog.addEventListener('click',e=>{
    if(e.target===dialog&&screen!=='edit'){
      const b=dialog.getBoundingClientRect();
      if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom) dialog.close();
    }
  });
  async function persist(t,rows,publish=false){
    if(!allowed(t)||!api.user()||(!manage(t)&&remote)) return;
    let value={status:'draft',rows,local:true};
    if(remote){
      value=await request(t,'save',{rows,publish});
      if(state(t).local) await draft(t.key,null);
    }else await draft(t.key,value);
    if(!allowed(t)) return;
    accept(t,value);
    if(dialog.open&&opened?.key===t.key) showReader(t);
    message(!remote?'Draft saved in this browser.':publish?'Transcript published.':'Draft saved for review.');
  }
  function attempt(fn){
    return async e=>{
      const btn=e?.currentTarget;
      if(btn) btn.disabled=true;
      try{await fn();}catch(error){message(error.message);}
      finally{if(btn)btn.disabled=false;}
    };
  }
  function showReader(t){
    const page=panel(t,'read','Transcript');
    if(!page)return;
    const {body,actions}=page;
    const data=state(t),p=settings.reader;
    const info=tag('div','tx-info');
    const tracks=all('[data-audio-ui] audio',t.post);
    info.textContent=(api.post(t.id).title||'Sermon')+(tracks.length>1?' · Audio '+(1+tracks.indexOf(t.audio)):'');
    body.append(info);
    const play=button('Play or pause',attempt(async()=>{
      if(!allowed(t))return;
      if(t.audio.paused){all('audio').forEach(a=>{if(a!==t.audio&&!a.paused)a.pause();});await t.audio.play();}
      else t.audio.pause();
    }),'play',true);
    play.classList.add('tx-play');
    actions.append(play,button('Aa',()=>preferences(t,'reader')));
    if(data.rows){
      const toggle=button('Time',()=>{p.times=!p.times;save();showReader(t);});
      toggle.setAttribute('aria-pressed',String(p.times));
      actions.append(toggle,button('Copy transcript',attempt(async()=>{
        if(allowed(t)){await navigator.clipboard.writeText(serialize(data.segments));message('Text copied.');}
      }),'copy',true),button('Download',()=>downloads(t),'download'));
    }
    if(data.error) body.append(tag('div','tx-info tx-error',data.error));
    if(data.loading&&!data.rows) body.append(tag('p','tx-info','Loading transcript…'));
    if(isBusy(t)){
      const label=data.progress||({waiting:'Free quota reached. Retry scheduled.',working:'Transcribing in Khmer…',queued:'Queued for transcription…'})[data.status];
      body.append(tag('div','tx-info tx-in-progress',label));
      if(jobs.has(t.key)&&!remote) body.append(button('Cancel',()=>jobs.get(t.key)?.abort()));
    }
    if((manage(t)||(!remote&&api.user()))&&!isBusy(t)&&!data.loading){
      const tools=tag('div','tx-actions tx-manage');
      const picker=tag('input');picker.type='file';picker.hidden=true;picker.accept='.txt,.srt,.vtt,text/plain,text/vtt';
      picker.onchange=attempt(async()=>{
        const file=picker.files?.[0];if(!file)return;
        if(file.size>2500000) throw Error('Choose a file under 2.5 MB.');
        const incoming=parseTranscript(await file.text(),t.audio.duration);
        if(allowed(t)&&dialog.open&&opened===t) edit(t,incoming,true);
      });
      if(data.rows) tools.append(button('Edit',()=>edit(t,data.rows)));
      tools.append(picker,button('Import',()=>picker.click()),button(data.rows?'Regenerate':'Transcribe',()=>{
        if(!data.rows){start(t,false,false,!remote);return;}
        const check=panel(t,'confirm','Replace transcript?',true);
        if(!check)return;
        check.body.append(tag('p','tx-info','This replaces your edits with a new draft. Download a copy first if you want to keep the current version.'),
          button('Replace and transcribe',()=>{showReader(t);start(t,false,true);}));
      }));
      if(remote&&manage(t)&&!data.rows){
        tools.append(button('On device',()=>start(t,false,false,true)));
      }
      if(remote&&manage(t)&&data.rows&&data.status==='draft'){
        tools.append(button('Publish',attempt(()=>persist(t,data.rows,true))));
      }
      body.append(tools);
      let note=data.local?'Private draft on this device.':data.status==='draft'?'Private draft · Review before publishing.':'';
      if(!data.rows&&!remote) note='Free on this device. Keep the page open. Import timed TXT, SRT or VTT to skip transcription.';
      if(!data.rows&&remote) note='Transcribe with Groq or import timed TXT, SRT or VTT.';
      if(note) body.append(tag('small','tx-note',note));
    }
    if(!data.rows&&!data.loading&&!isBusy(t)&&!manage(t)&&(remote||!api.user())) body.append(tag('p','tx-info','No transcript has been published for this recording.'));
    if(data.rows){
      const list=tag('div','tx-list');list.lang='km';
      fontStyle(list,p);
      const move=()=>list.dataset.hold=String(Date.now()+5500);
      list.addEventListener('wheel',move,{passive:true});
      list.addEventListener('touchmove',move,{passive:true});
      const frag=document.createDocumentFragment();
      for(const part of data.segments){
        const row=button('',attempt(async()=>{
          if(!allowed(t))return;
          t.audio.currentTime=part.start;
          if(t.audio.paused)play.click();else paint(t);
        }));
        row.className='tx-line';row.removeAttribute('aria-label');
        row.title='Seek to '+clock(part.start);
        if(p.times) row.append(tag('time','',clock(part.start)));
        row.append(tag('span','',part.text));frag.append(row);
      }
      list.append(frag);body.append(list);
    }
    syncReader(t);
  }
  function syncReader(t){
    if(!dialog.open||screen!=='read'||opened!==t)return;
    const btn=$('.tx-play',dialog);
    const paused=String(t.audio.paused);
    if(btn&&btn.dataset.paused!==paused){
      btn.dataset.paused=paused;
      btn.replaceChildren(icon(t.audio.paused?'play':'pause'));
    }
    const list=$('.tx-list',dialog);if(!list)return;
    const n=locate(state(t).segments||[],t.audio.currentTime);
    if(list.dataset.current===String(n)) return;
    list.dataset.current=n;
    $('.current',list)?.classList.remove('current');
    const row=list.children[n];
    if(!row)return;
    if(settings.reader.lit)row.classList.add('current');
    if(Number(list.dataset.hold||0)<Date.now()) {
      const pane=list.parentElement;
      const y=row.getBoundingClientRect().top-pane.getBoundingClientRect().top;
      if(y<0||y>pane.clientHeight*.8) pane.scrollTop+=y-pane.clientHeight*.37;
    }
  }
  function edit(t,rows,imported=false){
    const page=panel(t,'edit',imported?'Review import':'Edit transcript',true);
    if(!page||!api.user()||(!manage(t)&&remote))return;
    const {actions,body}=page;
    const box=tag('textarea','tx-editor');box.setAttribute('aria-label','Timed transcript');box.lang='km';box.spellcheck=false;
    box.value=serialize(cues(rows,'auto'),'srt');
    // The editor is text-only. Keep literal characters intact.
    box.value=box.value.replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&');
    const original=box.value;
    body.append(tag('small','tx-note','Keep each time range above its text. Saving replaces this recording’s draft. Timings inside imported paragraphs are estimated.'),box);
    function commit(publish){
      const updated=box.value===original?rows:preserveTiming(parseTranscript(box.value,t.audio.duration),rows);
      return persist(opened,updated,publish);
    }
    actions.append(button(remote?'Save draft':'Save on device',attempt(()=>commit(false))));
    if(remote) actions.append(button('Save & publish',attempt(()=>commit(true))));
  }
  function downloads(t){
    const page=panel(t,'download','Download transcript',true);
    if(!page)return;
    const {body}=page;
    const tracks=all('[data-audio-ui] audio',t.post);
    const suffix=tracks.length>1?'-'+(tracks.indexOf(t.audio)+1):'';
    const stem=(api.post(t.id).title||'Khmer-Sermon').replace(/[\\/:*?"<>|]/g,'-').slice(0,90)+suffix;
    body.append(tag('p','tx-info',stem));
    for(const [format,name,ext] of [['txt','Plain Khmer text','.txt'],['timed','Text with timestamps','-timed.txt'],['srt','SubRip subtitles','.srt'],['vtt','WebVTT subtitles','.vtt']]){
      const b=button(name,()=>{
        if(!allowed(t))return;
        const data=state(t),text=serialize(['srt','vtt'].includes(format)?data.lines:data.segments,format);
        const blob=new Blob([text],{type:(format==='vtt'?'text/vtt':'text/plain')+';charset=utf-8'});
        const a=tag('a');a.href=URL.createObjectURL(blob);a.download=stem+ext;
        dialog.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
      },'download');
      b.classList.add('tx-export');b.append(tag('small','',format==='timed'?'TXT':format.toUpperCase()));body.append(b);
    }
  }
  function preferences(t,scope){
    const sub=scope==='subtitle';
    const page=panel(t,scope,sub?'Subtitles':'Reading settings',!sub);
    if(!page)return;
    const {body,actions}=page;
    const p=settings[scope];
    if(sub){
      actions.append(button('Transcript',()=>{showReader(t);load(t,true);},'text'));
    }
    actions.append(button('Reset',()=>{settings[scope]={...defaults[scope]};preferences(t,scope);}));
    const preview=tag('div','tx-example');
    const previewText=tag('div');previewText.lang='km';preview.append(previewText);body.append(preview);
    function refresh(){
      save();fontStyle(previewText,p);
      previewText.replaceChildren(document.createTextNode('ព្រះយេស៊ូវ'),tag('span',p.lit?'lit':'','ស្គាល់'),document.createTextNode('ខ្ញុំច្បាស់។'));
      if(!sub)return;
      for(const v of memory.values()) if(v.rows&&v.count!==p.count){v.lines=cues(v.rows,p.count);v.count=p.count;}
      all('.tx-cc',feed).forEach(el=>el.setAttribute('aria-pressed',String(p.enabled)));
      if(active)paint(active,true);
    }
    function group(label){
      const line=tag('div','tx-setting');line.append(tag('span','',label));body.append(line);
      return line;
    }
    function toggle(k,name){
      const line=group(name),box=tag('input');box.type='checkbox';box.checked=p[k];box.setAttribute('aria-label',name);
      box.onchange=()=>{p[k]=box.checked;refresh();};line.append(box);
    }
    function choices(k,name,opts,extra=''){
      const line=group(name),holder=tag('div','tx-choices '+extra);
      for(const [value,caption] of opts){
        const b=button(caption,()=>{
          p[k]=value;for(const child of holder.children)child.setAttribute('aria-pressed',String(child===b));
          if(k==='size') {const slider=$('input[data-size]',body);slider.value=value;slider.oninput();}
          refresh();
        });
        b.setAttribute('aria-pressed',String(p[k]===value));
        if(k==='font'){
          const ex=tag('span','',sample);ex.lang='km';ex.style.fontFamily='"'+value+'",sans-serif';b.append(ex);
        }
        holder.append(b);
      }
      line.append(holder);
    }
    function range(k,name,min,max,step,unit=''){
      const line=group(name),slider=tag('input'),val=tag('output');slider.type='range';
      Object.assign(slider,{min,max,step,value:p[k]});slider.setAttribute('aria-label',name);
      if(k==='size') slider.dataset.size='';
      slider.oninput=()=>{
        p[k]=Number(slider.value);val.textContent=p[k]+unit;
        if(k==='size') all('.tx-sizes button',body).forEach(b=>b.setAttribute('aria-pressed',String(Number(b.textContent)===p.size)));
        refresh();
      };
      val.textContent=p[k]+unit;line.append(slider,val);
    }
    function color(k,name){
      const line=group(name),picker=tag('input');picker.type='color';picker.value=p[k];picker.setAttribute('aria-label',name);
      picker.oninput=()=>{p[k]=picker.value;refresh();};
      for(const [i,hex] of colors.entries()){
        const el=button(['White','Yellow','Light blue'][i],()=>{picker.value=hex;picker.oninput();});
        el.textContent='';el.classList.add('tx-swatch');el.style.background=hex;line.append(el);
      }
      line.append(picker);
    }
    if(sub){
      toggle('enabled','Show subtitles');
      choices('count','Words per caption',['3','5','6','8','auto'].map(x=>[x,x==='auto'?'Auto':x]));
      choices('position','Position',[['top','Top'],['center','Center'],['bottom','Bottom']]);
      choices('style','Background',[['glass','Glass'],['clear','Clear'],['classic','Classic']]);
    }else toggle('times','Show timestamps');
    choices('size','Text size',[14,16,18,22,26].map(n=>[n,String(n)]),'tx-sizes');
    range('size','Custom size',12,sub?36:40,1,'px');
    choices('font','Khmer font',fonts.map(f=>[f,f]),'tx-fonts');
    choices('weight','Weight',[[400,'Regular'],[500,'Medium'],[700,'Bold']]);
    range('leading','Line spacing',1.5,2.3,.05);
    range('opacity','Opacity',0,100,1,'%');
    toggle('shadow','Text shadow');color('ink','Text color');
    toggle('lit',sub?'Highlight current word':'Highlight current line');color('accent','Highlight');
    refresh();
  }
  return {accountChanged,reset,beforeRender,mount,published,rememberUpload,clearUploads};
}
