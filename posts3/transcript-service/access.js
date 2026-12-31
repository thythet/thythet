// Resolve the recording by source, never the position in the filtered carousel.
export function recording(post,url) {
  if(!post||typeof url!=='string'||!url||url.length>4096) return null;
  const urls=Array.isArray(post.audioUrls)?[...post.audioUrls]:[];
  urls.push(post.audioUrl);
  const index=urls.indexOf(url);
  return index<0?null:{index,public:post.audioPublic?.[index]===true};
}
export async function permission(post,url,user,read,adminEmail) {
  const track=recording(post,url);
  if(!track||post.deleted||post.deletedAt||!post.authorUid||!Array.isArray(post.images)||!post.images.length) return null;
  const uid=user?.uid;
  const email=user?.email_verified?user.email?.toLowerCase():null;
  const admin=!!email&&email===adminEmail;
  if(!admin&&(post.blockedByAdmin||uid&&await read('sermonUsers/'+uid+'/blocked'))) return null;
  if(admin||uid===post.authorUid) return 'manage';
  if(post.status!=='published'||(!uid&&!track.public))return null;
  if(!post.audience||post.audience==='public') return 'read';
  if(!uid) return null;
  const author=post.authorUid;
  const group=post.audience;
  if(group==='selected'&&Array.isArray(post.audienceUsers)&&post.audienceUsers.some(id=>
    typeof id==='string'&&(id===uid||email&&email===id.toLowerCase()))) return 'read';
  if(['followers','followers_following'].includes(group)&&await read('sermonFollows/'+author+'/'+uid))return 'read';
  if(['following','followers_following'].includes(group)&&await read('sermonFollows/'+uid+'/'+author))return 'read';
  return null;
}
export function sourceAllowed(source) {
  try{
    const u=new URL(source);
    return u.protocol==='https:'&&u.hostname==='res.cloudinary.com'&&!u.port&&!u.username&&!u.password&&
      /^\/[\w-]+\/(?:video|raw)\/upload\//.test(u.pathname)&&/\.mp3$/i.test(u.pathname);
  }catch{return false;}
}

export function reserve(previous,now,seconds){
  const recent=(previous||[]).filter(r=>r.at>now-86400000);
  const total=entries=>entries.reduce((sum,r)=>sum+r.seconds,0);
  const hourly=recent.filter(r=>r.at>now-3600000);
  if(total(hourly)+seconds>1800||total(recent)+seconds>7200)return undefined;
  return [...recent,{at:now,seconds}];
}
