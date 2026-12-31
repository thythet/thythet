import {test} from 'node:test';
import assert from 'node:assert/strict';
import {clock,cues,locate,parseTranscript,preserveTiming,serialize,validate} from '../transcript-service/timing.js';
import {permission,sourceAllowed,reserve} from '../transcript-service/access.js';
import {toRows} from '../transcript-service/audio.js';
const kh='ព្រះយេស៊ូវស្គាល់ខ្ញុំច្បាស់។';
const data='\uFEFFសេចក្ដីអធិប្បាយ\n\n[00:00] '+kh+'\nក្រុមជំនុំ៖ អាម៉ែន!\n\n[00:15] មុនពេលដែលព្រះបង្កើតយើង\n[01:02:03.450] '+kh;
test('Khmer transcript with heading, speaker responses and long timestamps',()=>{
  const rows=parseTranscript(data,3750);
  assert.equal(rows.length,3);assert.equal(rows[1].end,3723.45);
  assert.equal(rows[2].end,3750);
  assert.ok(rows[0].text.includes('ក្រុមជំនុំ'));
  assert.equal(clock(3723.45,true),'01:02:03.450');
  assert.equal(clock(3723.45),'01:02:03');
  assert.throws(()=>parseTranscript('no timestamps'));
  assert.throws(()=>parseTranscript('00:09 A\n00:02 B'));
});
test('changing word count preserves Khmer content and supports seeking and pauses',()=>{
  const rows=parseTranscript(data);
  for(const count of ['3','5','6','8','auto']){
    const lines=cues(rows,count);
    assert.ok(lines.every(x=>x.words.length<=(Number(count)||7)));
    assert.equal(lines.map(x=>x.text).join('').replace(/\s/g,''),rows.map(x=>x.text).join('').replace(/\s/g,''));
    assert.equal(locate(lines,0),0);
    assert.equal(locate(lines,lines.at(-1).end),-1);
  }
  assert.equal(locate([{start:0,end:1},{start:4,end:6}],2),-1);
});
test('opening quote before bracketed Khmer preserves transcription order',()=>{
  const text='ក្រុមជំនុំ៖ «[សំឡេងអានព្រមគ្នា] អាម៉ែន!»';
  for(const n of ['3','5','6','8','auto']){
    const groups=cues([{text,start:0,end:10}],n);
    assert.equal(groups.flatMap(g=>g.words).map(w=>w.text).join(''),text);
  }
});
test('SRT, VTT and timed text round-trip',()=>{
  const rows=[{start:.66,end:7.5,text:kh},{start:8,end:10,text:'អាម៉ែន!'}];
  for(const format of ['srt','vtt']) assert.deepEqual(parseTranscript(serialize(rows,format)),rows);
  assert.equal(parseTranscript(serialize(rows,'timed'),10)[0].start,.66);
  assert.equal(serialize(rows),kh+'\nអាម៉ែន!');
  assert.match(serialize(rows,'vtt'),/^WEBVTT\n\n00:00:00.660 -->/);
  assert.match(serialize(rows,'srt'),/^1\n00:00:00,660 -->/);
});
test('editing a line leaves other original word timestamps intact',()=>{
  const original=[{text:'Hello ',start:.7,end:.9},{text:'world!',start:1,end:1.3},{text:'Bye.',start:2,end:3}];
  const edited=parseTranscript(serialize(cues(original),'srt').replace('Bye.','Goodbye.'));
  assert.deepEqual(preserveTiming(edited,original).slice(0,2),original.slice(0,2));
  assert.throws(()=>validate([{start:3,end:4,text:''}]));
});
test('access follows the exact track and current post permissions',async()=>{
  const post={images:['img'],authorUid:'owner',audioUrls:['private','public'],audioPublic:[false,true],status:'published',audience:'public'};
  const viewer={uid:'user',email:'user@example.org',email_verified:true};
  const access=(url,user,p={},read=async()=>false)=>permission({...post,...p},url,user,read,'admin@example.org');
  assert.equal(await access('public',null),'read');
  assert.equal(await access('private',null),null);
  assert.equal(await access('gone',viewer),null);
  assert.equal(await access('private',viewer),'read');
  assert.equal(await access('private',{uid:'owner'}),'manage');
  assert.equal(await access('public',viewer,{status:'pending'}),null);
  assert.equal(await access('public',viewer,{deleted:true}),null);
  assert.equal(await access('public',viewer,{blockedByAdmin:true}),null);
  assert.equal(await access('private',viewer,{},async()=>true),null);
  assert.equal(await access('private',viewer,{audience:'only_me'}),null);
  assert.equal(await access('private',viewer,{audience:'followers'},async p=>p==='sermonFollows/owner/user'),'read');
  assert.equal(await access('private',viewer,{audience:'selected',audienceUsers:['user@example.org']}),'read');
  assert.equal(await access('private',{...viewer,email_verified:false},{audience:'selected',audienceUsers:['user@example.org']}),null);
});
test('only uploaded MP3s can be fetched and quota windows expire',()=>{
  assert.ok(sourceAllowed('https://res.cloudinary.com/abc/video/upload/v123/audio.mp3'));
  assert.equal(sourceAllowed('https://example.org/audio.mp3'),false);
  assert.equal(sourceAllowed('https://res.cloudinary.com/name/video/fetch/http://example.org/audio.mp3'),false);
  let now=100000000,ledger=[];
  for(let i=0;i<3;i++)ledger=reserve(ledger,now,600);
  assert.equal(reserve(ledger,now,10),undefined);
  assert.ok(reserve(ledger,now+3600001,60));
  assert.equal(reserve(Array(4).fill(ledger).flat().map(e=>({...e,at:now-7200000})),now,60),undefined);
});
test('word or segment fallback with chunk offset',()=>{
  assert.deepEqual(toRows({words:[{word:kh,start:0,end:3}]},600,2),[{text:kh,start:600,end:602}]);
  assert.deepEqual(toRows({segments:[{text:kh,start:0,end:2}]},0,2),[{text:kh,start:0,end:2}]);
});
