// All times are seconds relative to the player. Preserve the speaker's punctuation
// and whitespace when splitting unspaced Khmer writing into display groups.
export function clock(t, precise=false) {
  const ms=Math.max(0,precise?Math.round(t*1000):Math.floor(t)*1000);
  const pad=n=>String(Math.floor(n)).padStart(2,'0');
  return (precise||ms>=3600000?pad(ms/3600000)+':':'')+
    pad(ms/60000%60)+':'+pad(ms/1000%60)+(precise?'.'+String(ms%1000).padStart(3,'0'):'');
}
function seconds(s) {
  return s.replace(',','.').split(':').reduce((v,n)=>v*60+Number(n),0);
}
export function validate(rows) {
  if(!Array.isArray(rows)||!rows.length||rows.length>24000||JSON.stringify(rows).length>2500000)
    throw Error('Choose a nonempty transcript under 2.5 MB.');
  let last=-1;
  return rows.map(({start,end,text},i)=>{
    if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||start<last||end<=start||end>86400||
       typeof text!=='string'||!text.trim()||text.includes('\0')) throw Error('Check timing or text at line '+(i+1)+'.');
    last=start;
    return {start,end,text};
  });
}

export function parseTranscript(source,duration=0) {
  const lines=source.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trim().split('\n');
  const items=[];
  const time='(?:\\d{1,2}:)?\\d{1,3}:\\d{2}(?:[.,]\\d{1,3})?';
  const stamp=new RegExp('^\\[?('+time+')\\]?(?:\\s*-->\\s*('+time+')[^\\n]*|\\s+(.*)|$)');
  const sub=lines.some(l=>l.includes('-->'));
  for(let i=0;i<lines.length;i++){
    const line=lines[i].trim();
    if(!line||line==='WEBVTT'||(sub&&lines[i+1]?.includes('-->'))) continue;
    const m=line.match(stamp);
    if(m) items.push({start:seconds(m[1]),end:m[2]?seconds(m[2]):null,text:m[3]||''});
    else if(items.length) items.at(-1).text+=(items.at(-1).text?'\n':'')+line;
  }
  if(!items.length) throw Error('Use TXT with [00:00] timestamps, SRT or WebVTT. Plain text has no playback times.');
  for(const [i,x] of items.entries()){
    if(x.end==null) x.end=items[i+1]?.start??(Number.isFinite(duration)&&duration>x.start?duration:x.start+6);
  }
  if(sub) for(const item of items){
    item.text=item.text.replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&');
  }
  return validate(items);
}

let segmenter;
try {segmenter=new Intl.Segmenter('km',{granularity:'word'});} catch {}
function split(text) {
  if(!segmenter) return text.match(/\s*\S+\s*/gu)||[];
  const parts=[];
  let prefix='';
  for(const {segment,isWordLike} of segmenter.segment(text)){
    if(isWordLike) {parts.push(prefix+segment);prefix='';}
    else if(prefix||!parts.length||/^[«“(]$/u.test(segment)) prefix+=segment;
    else parts[parts.length-1]+=segment;
  }
  if(prefix) {if(!parts.length) parts.push(prefix);else parts[parts.length-1]+=prefix;}
  return parts;
}
export function cues(rows,size='auto') {
  const max=size==='auto'?7:Number(size)||5;
  const out=[];
  let group=[];
  function flush(){
    if(!group.length) return;
    out.push({start:group[0].start,end:group.at(-1).end,text:group.map(a=>a.text).join('').trim(),words:group});
    group=[];
  }
  for(const row of rows){
    const pieces=split(row.text);
    const weights=pieces.map(t=>Math.max(1,t.trim().length));
    const total=weights.reduce((a,b)=>a+b,0);
    let cursor=0;
    for(const [j,text] of pieces.entries()){
      const start=row.start+(row.end-row.start)*cursor/total;
      cursor+=weights[j];
      const end=row.start+(row.end-row.start)*cursor/total;
      if(group.length&&(start-group.at(-1).end>.55||group.length>=max||
         (size==='auto'&&(end-group[0].start>4.2||group.map(w=>w.text).join('').length>32)))) flush();
      group.push({text,start,end});
      if(/[។៕.!?…][»”]?\s*$|\n/u.test(text)) flush();
    }
    if(row.end-row.start>1.75) flush();
  }
  flush();
  return out;
}
export function locate(rows,time){
  let lo=0,hi=rows.length;
  while(lo<hi){const mid=(lo+hi)>>1;if(rows[mid].start<=time) lo=mid+1;else hi=mid;}
  return lo&&time<rows[lo-1].end?lo-1:-1;
}
export function serialize(rows,format='txt') {
  if(format==='txt') return rows.map(x=>x.text.trim()).join('\n');
  if(format==='timed') return rows.map(x=>'['+clock(x.start,true)+'] '+x.text.trim()).join('\n\n');
  const at=n=>format==='srt'?clock(n,true).replace('.',','):clock(n,true);
  return (format==='vtt'?'WEBVTT\n\n':'')+rows.map(({start,end,text},i)=>{
    const safe=text.trim().replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\n{2,}/g,'\n');
    return (format==='srt'?(i+1)+'\n':'')+at(start)+' --> '+at(Math.max(start+.001,end))+'\n'+safe;
  }).join('\n\n')+'\n';
}
// Reuse precise word boundaries for passages the editor did not modify.
export function preserveTiming(edited,prior) {
  const groups=cues(prior,'auto'), old=new Map(groups.map(g=>[clock(g.start,true),g]));
  return validate(edited.flatMap(row=>{
    const g=old.get(clock(row.start,true));
    return g && g.text===row.text && Math.abs(row.end-g.end)<.001?g.words:[row];
  }));
}
