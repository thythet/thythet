import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {parseHTML} from 'linkedom';
import {install} from '../transcripts.js';
const tick=()=>new Promise(resolve=>setTimeout(resolve,5));
const src=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const {window,document}=parseHTML(src);
const saved=new Map();
const localStorage={getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)};
const audioUrls=['https://res.cloudinary.com/test/video/upload/a.mp3','https://res.cloudinary.com/test/video/upload/b.mp3'];
const post={id:'demo',authorUid:'me',title:'Khmer',images:['sample'],audioUrls,audioPublic:[false,true]};
const user={uid:'me',getIdToken:async()=>'token'};
const feed=document.querySelector('#feed');
const factory=src.slice(src.indexOf('function postHTML('),src.indexOf('function stopFeedLoadObserver('));
const setupCaptions=new Function('requestAnimationFrame',
  src.slice(src.indexOf('function setupCaptions('),src.indexOf('function setupAudio('))+'\nsetupCaptions();');
const style=fs.readFileSync(new URL('../transcripts.css',import.meta.url),'utf8');
const collapsedRule=style.match(/([^{}\n]*\+ \.tx-open)\{display:none\}/)[1];

const html=new Function('post','currentUser',`
 const safeImageURL=String,safeAudioURL=String,escapeHTML=String,icons={},cleanImageViewEnabled=false;
 const hasSharedPostLink=()=>true,isAdmin=()=>false,userLikedPostIds=new Set();
 const followIconButton=fake,followerStatusHTML=fake,isSavedPost=fake,postPublishDateText=fake,
    renderSeenStack=fake,seenUserCount=fake,shareCountForPost=fake,timeAgo=fake,audienceLabel=fake;
 function fake(){return '';}
 ${factory}
 return postHTML(post)
`);
const rows=[{start:0,end:2,text:'ព្រះយេស៊ូវស្គាល់ខ្ញុំច្បាស់។'},{start:2,end:5,text:'អាម៉ែន!'}];
const payloads=[];
const fetch=async (endpoint,opts)=>{
  if(!opts.body) return Response.json({version:1});
  const args=JSON.parse(opts.body);
  payloads.push(args);
  return Response.json({status:'published',rows:args.url===audioUrls[0]?rows:[{start:0,end:5,text:'Second'}]});
};
Object.assign(globalThis,{window,document,MutationObserver:window.MutationObserver,localStorage,fetch});
test('real post template, caption and dialog interactions with a simulated player and service',async()=>{
  let person=user;
  const api={feed,user:()=>person,blocked:()=>false,admin:()=>false,post:()=>post,allowed:()=>true,project:'demo',sharedTranscription:true};
  feed.innerHTML=html(post,user);
  const tx=install(api);
  const find=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
  const d=find('.tx-dialog');d.showModal=()=>d.open=true;d.close=()=>{d.open=false;d.dispatchEvent(new window.Event('close'));};
  tx.mount();tx.mount();
  assert.equal(all('.tx-open').length,1);
  assert.equal(all('.tx-cc').length,2);
  assert.equal(all('.owner-tools .tx-download').length,1);
  const transcript=find('.tx-open'),details=find('.more-link');
  setupCaptions(fn=>fn());
  assert.ok(details.querySelector('svg'));
  assert.equal(details.getAttribute('aria-expanded'),'false');
  assert.ok(transcript.matches(collapsedRule));
  details.click();
  assert.equal(details.getAttribute('aria-expanded'),'true');
  assert.ok(!transcript.matches(collapsedRule));
  details.click();
  assert.ok(transcript.matches(collapsedRule));
  const [a,b]=all('[data-audio-ui] audio');
  for(const audio of [a,b]){
    audio.duration=6;audio.currentTime=0;audio.paused=true;
    audio.play=async()=>{audio.paused=false;audio.dispatchEvent(new window.Event('play'));};
    audio.pause=()=>{audio.paused=true;audio.dispatchEvent(new window.Event('pause'));};
  }
  await a.play();await tick();
  const overlay=find('.tx-overlay');
  assert.equal(overlay.textContent,rows[0].text);
  a.currentTime=2.1;a.dispatchEvent(new window.Event('timeupdate'));
  assert.equal(overlay.textContent,rows[1].text);
  a.pause();assert.equal(overlay.hidden,false);
  assert.ok(transcript.matches(collapsedRule));
  details.click();
  find('.tx-open').click();await tick();
  assert.equal(d.open,true);
  assert.equal(all('.tx-line').length,2);
  assert.equal(find('.tx-line.current span').textContent,rows[1].text);
  find('.tx-line').click();await tick();
  assert.equal(a.currentTime,0);assert.equal(a.paused,false);
  find('[aria-label="Download"]').click();
  assert.equal(all('.tx-export').length,4);
  find('[aria-label="Back to transcript"]').click();
  find('[aria-label="Aa"]').click();
  assert.equal(all('.tx-fonts button').length,6);
  const readerSize=find('[data-size]');readerSize.value='25';readerSize.oninput();
  d.close();
  find('.tx-cc').click();
  assert.equal(find('[data-size]').value,'18');
  const count=all('.tx-choices button').find(btn=>btn.textContent==='3');count.click();
  assert.equal(overlay.children.length,3);
  const on=find('[aria-label="Show subtitles"]');on.checked=false;on.onchange();assert.ok(overlay.hidden);
  on.checked=true;on.onchange();assert.ok(!overlay.hidden);d.close();
  a.dispatchEvent(new window.Event('transcriptstop'));
  assert.equal(overlay.hidden,true);
  find('.post').dataset.activeAudioIndex='1';
  await b.play();await tick();
  assert.equal(overlay.textContent,'Second');
  find('.tx-download').click();assert.equal(all('.tx-export').length,4);
  assert.match(find('.tx-info').textContent,/Khmer-2/);
  person=null;tx.accountChanged();assert.ok(overlay.hidden&&!d.open);
  feed.innerHTML=html(post,null);tx.mount();
  assert.equal(all('.edit-post-btn').length,0);assert.equal(all('[data-audio-ui]').length,1);
  assert.equal(all('.tx-download').length,1);
  Object.defineProperties(find('.caption-text'),{scrollWidth:{value:500},clientWidth:{value:150}});
  setupCaptions(fn=>fn());
  assert.equal(find('.more-link').textContent,'more');
  assert.ok(find('.tx-open').matches(collapsedRule));
  find('.more-link').click();
  assert.equal(find('.more-link').textContent,'less');
  assert.ok(!find('.tx-open').matches(collapsedRule));
  find('.more-link').click();
  assert.ok(find('.tx-open').matches(collapsedRule));
  find('.more-link').click();
  find('.tx-open').click();await tick();
  assert.equal(payloads.at(-1).url,audioUrls[1]);assert.equal(all('.tx-manage').length,0);
  assert.equal(find('.tx-line span').textContent,'Second');
});
