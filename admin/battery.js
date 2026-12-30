'use strict';
// Characters beside the battery. Drafts live in the PRIVATE project (battery/), Publish copies what is shown to the public one in a single commit.
// Everything happens in this page with the key the owner logged in with on the Wallpapers page; no robot is needed.
const R='/repos/dhanud72/clipwall-admin',P='/repos/dhanud72/clipwall-wallpapers',RAW='https://raw.githubusercontent.com/dhanud72/clipwall-wallpapers/main/battery/',CATS=['Animals','Cute','Gods','Runners','Fighters','Dancers','Chill'];
const ME={name:'ClipWall Admin',email:'41898282+github-actions[bot]@users.noreply.github.com'}; // no private address in the public project
const $=i=>document.getElementById(i),el=(t,p={},...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k);return e},nap=t=>new Promise(r=>setTimeout(r,t));
let key='';try{key=localStorage.getItem('cw-key')||''}catch{}if(!key)location.replace('./');
let S={v:1,items:[]},live={hide:[],items:[]},built=new Map(),edits=new Map(),saving=false,ready=false,working='',trouble='',bad=[],told=[],tab='all',sel=new Set();
const say=t=>{$('say').textContent=t;clearTimeout(say.t);say.t=setTimeout(()=>$('say').textContent='',4000)};
async function api(path,{method='GET',body,raw}={}){for(let t=0;;t++){
  const r=await fetch('https://api.github.com'+path,{method,cache:'no-store',headers:{authorization:'Bearer '+key,accept:raw?'application/vnd.github.raw+json':'application/vnd.github+json','x-github-api-version':'2022-11-28'},body:body&&JSON.stringify(body)});
  if(r.ok)return raw?r.blob():r.status===204?null:r.json();
  if(r.status===401){location.replace('./');throw Error('Please log in again')}
  const m=await r.text().catch(()=>'');if((r.status===403||r.status===429)&&/rate limit|abuse/i.test(m)&&t<30){trouble='GitHub asks for a short break. It goes on by itself.';draw();await nap(1000*Math.min(120,+r.headers.get('retry-after')||60));trouble='';continue}
  const e=Error(r.status===403?'Your key is not allowed to do this':r.status===404?'Not found':'GitHub answered '+r.status);e.status=r.status;throw e}}
const b64=async b=>{const u=new Uint8Array(await new Blob([b]).arrayBuffer());let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};
const text=async(repo,p)=>{try{return await(await api(repo+'/contents/'+p,{raw:true})).text()}catch(e){if(e.status===404)return null;throw e}};
/** Several files in one commit on main; `make` is asked again when somebody else was faster. A file set to null is deleted. */
async function commit(repo,message,make){for(let t=0;;t++)try{
  const head=(await api(repo+'/git/ref/heads/main')).object.sha,base=(await api(repo+'/git/commits/'+head)).tree.sha,files=await make(),tree=[];
  for(const[path,b]of files)tree.push({path,mode:'100644',type:'blob',sha:b===null?null:(await api(repo+'/git/blobs',{method:'POST',body:{content:await b64(b),encoding:'base64'}})).sha});
  const x=await api(repo+'/git/trees',{method:'POST',body:{base_tree:base,tree}}),c=await api(repo+'/git/commits',{method:'POST',body:{message,tree:x.sha,parents:[head],author:ME,committer:ME}});
  await api(repo+'/git/refs/heads/main',{method:'PATCH',body:{sha:c.sha}});return}catch(e){if(e.status!==409&&e.status!==422||t>5)throw e;await nap(700*(t+1))}}

/* ---- changes: shown at once, saved a moment later on top of whatever is newest ---- */
const merge=(s,m)=>{for(const i of s.items){const x=m.get(i.id);if(x)Object.assign(i,x)}return s};
function set(ids,x){for(const i of ids)edits.set(i,{...edits.get(i),...x});merge(S,edits);draw();clearTimeout(set.t);set.t=setTimeout(save,1000)}
async function save(){if(saving||working||!edits.size)return;saving=true;const now=edits;edits=new Map();draw();
  try{await commit(R,'Battery: '+now.size+' changes',async()=>{const s=merge(JSON.parse(await text(R,'battery/state.json')),now);return[['battery/state.json',JSON.stringify(s)]]});trouble=''}
  catch(e){for(const[k,v]of now)edits.set(k,{...v,...edits.get(k)});trouble='Not saved yet, trying again: '+e.message;setTimeout(save,8000)}
  saving=false;draw();if(edits.size&&!trouble)save()}
addEventListener('beforeunload',e=>{if(edits.size||saving||working)e.preventDefault()});

/* ---- a GIF -> one strip of at most 24 square pictures, as the app wants it ---- */
const type=f=>f.type&&f.type!=='application/octet-stream'?f.type:({gif:'image/gif',webp:'image/webp',png:'image/png',apng:'image/png',avif:'image/avif'})[f.name.split('.').pop().toLowerCase()]||'';
/** A plain colour that touches the edge becomes see-through. */
function clear(d,w,h){const c=[0,w-1,(h-1)*w,h*w-1].map(p=>p*4);if(c.some(p=>d[p+3]<200))return 'free';const m=[0,1,2].map(k=>c.reduce((s,p)=>s+d[p+k],0)/4);if(c.some(p=>[0,1,2].some(k=>Math.abs(d[p+k]-m[k])>22)))return 'mixed';
  const far=p=>Math.max(Math.abs(d[p]-m[0]),Math.abs(d[p+1]-m[1]),Math.abs(d[p+2]-m[2])),seen=new Uint8Array(w*h),q=[];const go=p=>{if(!seen[p]&&far(p*4)<34){seen[p]=1;q.push(p)}};
  for(let x=0;x<w;x++){go(x);go((h-1)*w+x)}for(let y=0;y<h;y++){go(y*w);go(y*w+w-1)}
  if(Math.max(...m)-Math.min(...m)>90)for(let p=0;p<w*h;p++)go(p); // a strong colour (green or blue screen) also goes in closed gaps
  while(q.length){const p=q.pop(),x=p%w;d[p*4+3]=0;if(x)go(p-1);if(x<w-1)go(p+1);if(p>=w)go(p-w);if(p<w*(h-1))go(p+w)}
  for(let p=0;p<w*h;p++)if(!seen[p]){const x=p%w,near=(x&&seen[p-1])||(x<w-1&&seen[p+1])||(p>=w&&seen[p-w])||(p<w*(h-1)&&seen[p+w]);if(near)d[p*4+3]=Math.min(255,Math.round(far(p*4)*3))}
  return 'cleared'}
async function strip(f){
  const t=type(f);if(!window.ImageDecoder)throw Error('please use Chrome or Edge');if(!t||!/^image\//.test(t)||!await ImageDecoder.isTypeSupported(t))throw Error('not a GIF, WebP or PNG');if(f.size>30e6)throw Error('too big, at most 30 MB');
  const dec=new ImageDecoder({data:await f.arrayBuffer(),type:t});await dec.tracks.ready.catch(()=>{throw Error('the file is damaged')});await dec.completed.catch(()=>{});const total=Math.min(400,dec.tracks.selectedTrack?.frameCount||1);
  let shots=[],time=0,W=0,H=0,k=1,cv,cx,how='free';
  for(let i=0;i<total&&time<6000;i++){const{image}=await dec.decode({frameIndex:i});if(!i){W=image.displayWidth;H=image.displayHeight;if(Math.max(W,H)>4000)throw Error('too large, at most 4000 pixels');k=Math.min(1,400/Math.max(W,H));cv=new OffscreenCanvas(Math.max(1,Math.round(W*k)),Math.max(1,Math.round(H*k)));cx=cv.getContext('2d',{willReadFrequently:true});cx.imageSmoothingQuality='high'}
    let ms=(image.duration||100000)/1000;if(ms<20)ms=100;cx.clearRect(0,0,cv.width,cv.height);cx.drawImage(image,0,0,cv.width,cv.height);image.close();shots.push({at:time,d:cx.getImageData(0,0,cv.width,cv.height)});time+=ms}
  dec.close();if(!shots.length)throw Error('no pictures in it');
  const n=shots.length===1?1:Math.max(2,Math.min(24,shots.length,Math.round(time/70))),ms=n===1?125:Math.round(Math.max(50,Math.min(300,time/n))),pick=Array.from({length:n},(_,i)=>shots.findLast(s=>s.at<=(i+.01)*time/n)||shots[0]),w=cv.width,h=cv.height;
  const first=clear(pick[0].d.data,w,h);how=first;if(first==='cleared')for(const s of new Set(pick.slice(1)))if(s!==pick[0])clear(s.d.data,w,h);
  let l=w,u=h,r=-1,b=-1;for(const s of new Set(pick)){const d=s.d.data;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(d[(y*w+x)*4+3]>16){if(x<l)l=x;if(x>r)r=x;if(y<u)u=y;if(y>b)b=y}}if(r<l)throw Error('it is completely empty');
  const cw=r-l+1,ch=b-u+1,small=Math.max(cw,ch)<=64,C=small?64:168,q=small?1:Math.min(1.5,C/Math.max(cw,ch)),out=new OffscreenCanvas(C*n,C),o=out.getContext('2d');o.imageSmoothingEnabled=!small;o.imageSmoothingQuality='high';
  pick.forEach((s,i)=>{cx.putImageData(s.d,0,0);o.drawImage(cv,l,u,cw,ch,Math.round(i*C+(C-cw*q)/2),Math.round(C-ch*q),Math.round(cw*q),Math.round(ch*q))});
  return{blob:await out.convertToBlob({type:'image/png'}),n,ms,how,tiny:Math.max(cw,ch)<120&&!small}}
async function addAll(list){
  if(working||!ready)return say('One moment, please');const files=[...list];if(!files.length)return;bad=[];told=[];const made=[];let k=0;
  for(const f of files){working='Preparing '+(++k)+' of '+files.length+': '+f.name;draw();await nap(10);try{const s=await strip(f),base=f.name.replace(/\.\w+$/,'').replace(/[_-]+/g,' ').trim().slice(0,40)||'Character',id='b-'+(base.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,24)||'gif')+'-'+crypto.randomUUID().slice(0,8);
      if(s.how==='mixed')told.push(f.name+' has a picture behind it and will show as a box');else if(s.how==='cleared')told.push('plain background removed from '+f.name);if(s.tiny)told.push(f.name+' is small and may look blurred');
      made.push({blob:s.blob,item:{id,name:base[0].toUpperCase()+base.slice(1),cat:'Animals',ms:s.ms,n:s.n,size:s.blob.size,box:s.how==='mixed'}})}catch(e){bad.push(f.name+' ('+e.message+')')}}
  while(made.length){const now=made.splice(0,10);working='Saving '+now.length+' (keep this page open)';draw();try{while(saving)await nap(200);await commit(R,'Battery: '+now.length+' new',async()=>{const s=JSON.parse(await text(R,'battery/state.json'));for(const m of now)if(!s.items.some(i=>i.id===m.item.id))s.items.push(m.item);return[['battery/state.json',JSON.stringify(s)],...now.map(m=>['battery/'+m.item.id+'.png',m.blob])]});
      for(const m of now){pics.set(m.item.id,createImageBitmap(m.blob));blobs.set(m.item.id,m.blob);S.items.push({...m.item})}}catch(e){bad.push(...now.map(m=>m.item.name+' ('+e.message+')'))}}
  working='';tab='yours';draw();if(edits.size)save()}

/* ---- pictures, moving only while they are in view ---- */
const pics=new Map(),blobs=new Map(),playing=new Map();
const blob=async i=>{if(blobs.has(i.id))return blobs.get(i.id);const b=new Blob([await api(R+'/contents/battery/'+i.id+'.png',{raw:true})],{type:'image/png'});blobs.set(i.id,b);return b};
const pic=i=>{if(!pics.has(i.id)){const p=i.built?fetchBuilt(i.id):blob(i).then(createImageBitmap);p.catch(()=>pics.delete(i.id));pics.set(i.id,p)}return pics.get(i.id)};
const fetchBuilt=async id=>createImageBitmap(new Blob([Uint8Array.from(atob(built.get(id)),c=>c.charCodeAt(0))],{type:'image/png'}));
const seen=new IntersectionObserver(l=>{for(const e of l){const c=e.target;if(!e.isIntersecting){playing.delete(c);continue}pic(c.item).then(b=>{if(c.isConnected)playing.set(c,b)}).catch(()=>{})}},{rootMargin:'100px'});
const tick=t=>{for(const[c,b]of playing){if(!c.isConnected){playing.delete(c);continue}const h=b.height,n=Math.max(1,Math.round(b.width/h)),f=Math.floor(t/(c.item.ms||125))%n;if(c.f===f)continue;c.f=f;if(c.width!==h)c.width=c.height=h;c.classList.toggle('px',h<=64);const x=c.getContext('2d');x.clearRect(0,0,h,h);x.drawImage(b,f*h,0,h,h,0,0,h,h)}requestAnimationFrame(tick)};requestAnimationFrame(tick);

/* ---- what the app gets ---- */
const shownOne=i=>!i.hide&&!i.gone,pub=()=>({v:1,hide:S.items.filter(i=>i.built&&!shownOne(i)).map(i=>i.id).sort(),items:S.items.filter(i=>!i.built&&shownOne(i)).map(i=>({id:i.id,name:i.name,cat:i.cat,url:RAW+i.id+'.png',ms:i.ms,size:i.size})).reverse()});
function changes(){const a=pub(),was=new Map(live.items.map(i=>[i.id,JSON.stringify(i)])),ids=new Set(a.items.map(i=>i.id)),h=new Set(live.hide);return{add:a.items.filter(i=>!was.has(i.id)).length,change:a.items.filter(i=>was.has(i.id)&&was.get(i.id)!==JSON.stringify(i)).length,gone:[...was.keys()].filter(i=>!ids.has(i)).length,hide:a.hide.filter(i=>!h.has(i)).length,back:live.hide.filter(i=>!a.hide.includes(i)).length}}
async function publish(){if(working||edits.size||saving)return;const a=pub(),was=new Set(live.items.map(i=>i.id)),now=new Set(a.items.map(i=>i.id)),fresh=S.items.filter(i=>now.has(i.id)&&!was.has(i.id));working='Publishing';draw();
  try{let k=0;const f=[];for(const i of fresh){working='Publishing: getting '+(++k)+' of '+fresh.length;draw();f.push(['battery/'+i.id+'.png',await blob(i)])}
    await commit(P,'Battery characters: '+a.items.length,async()=>{const l=await text(P,'battery.json'),old=l?JSON.parse(l).items.map(i=>i.id):[];return[['battery.json',JSON.stringify(a)],...f,...old.filter(i=>!now.has(i)).map(i=>['battery/'+i+'.png',null])]});
    live=a;bad=[];told=[];say('Published for everyone')}catch(e){bad=['Publishing did not finish: '+e.message+'. Please try again']}working='';draw()}

/* ---- drawing ---- */
const TABS={all:['All',i=>!i.gone],yours:['Yours',i=>!i.gone&&!i.built],built:['In the app',i=>!i.gone&&i.built],hidden:['Hidden',i=>i.hide&&!i.gone],gone:['Removed',i=>i.gone]},test=k=>TABS[k]?TABS[k][1]:i=>!i.gone&&i.cat===k;
const shown=()=>{const q=$('q').value.trim().toLowerCase();return S.items.filter(i=>test(tab)(i)&&(!q||(i.name+' '+i.cat).toLowerCase().includes(q))).sort((a,b)=>!!a.built-!!b.built||(a.built?0:S.items.indexOf(b)-S.items.indexOf(a)))},cards=new Map();
function card(i){const c=el('canvas',{width:64,height:64,item:i}),on=live.items.some(x=>x.id===i.id)||(i.built&&!live.hide.includes(i.id)),p=el('div',{className:'pic'},c);seen.observe(c);
  p.append(el('span',{className:'tag '+(!shownOne(i)?'':i.box?'warn':on?'live':''),textContent:i.gone?'Removed':i.hide?'Hidden':i.box?'Has a background':on?'Online':'Ready'}));const pick=el('button',{className:'pick',textContent:'\u2713',ariaLabel:'Choose '+i.name,ariaPressed:sel.has(i.id),onclick:()=>{sel.has(i.id)?sel.delete(i.id):sel.add(i.id);draw()}});p.onclick=pick.onclick;
  const b=el('div',{className:'in'});if(i.built)b.append(el('b',{textContent:i.name}));else{const n=el('input',{value:i.name,maxLength:40,ariaLabel:'Name'}),g=el('select',{ariaLabel:'Group'},...CATS.map(x=>new Option(x,x)));g.value=i.cat;n.onchange=()=>set([i.id],{name:n.value.trim().slice(0,40)||i.name});n.onkeydown=e=>{if(e.key==='Enter')n.blur()};g.onchange=()=>set([i.id],{cat:g.value});b.append(n,g)}
  b.append(el('div',{className:'sm'},...(i.gone?[el('button',{textContent:'Put back',onclick:()=>set([i.id],{gone:false})})]:[el('button',{textContent:i.hide?'Show':'Hide',onclick:()=>set([i.id],{hide:!i.hide})}),el('button',{textContent:'Remove',onclick:()=>remove([i.id])})])));
  return el('div',{className:'it'+(shownOne(i)?'':' off')+(sel.has(i.id)?' sel':'')},p,pick,b)}
const remove=ids=>{ids.forEach(i=>sel.delete(i));set(ids,{gone:true});say(ids.length+' removed. Nothing is lost: see Removed.')};
function draw(){const N=changes(),ch=N.add+N.change+N.gone+N.hide+N.back,s=ready?shown():[],keep=new Set(s.map(i=>i.id));
  $('sum').textContent=ready?S.items.filter(shownOne).length+' characters in the app':'';$('pub').disabled=!ready||!ch||!!working||saving||edits.size>0;$('pub').textContent=/^Publishing/.test(working)?'Publishing...':ch||!ready?'Publish'+(ch&&ready?' ('+ch+')':''):'Published';$('add').disabled=!ready||!!working;
  $('note').textContent=[working&&working+'...',trouble,bad.length&&'Problem: '+bad.join(', ')+'.',told.length&&'Good to know: '+told.join(', ')+'.',(saving||edits.size)&&!trouble&&'Saving...'].filter(Boolean).join(' ')||(ready?'Best: one character, see-through background, 1 to 2 seconds long, at least 200 pixels high.':'Loading...');
  $('nav').replaceChildren(...['all','yours','built',...CATS,'hidden','gone'].map(k=>el('button',{onclick:()=>{tab=k;scrollTo(0,0);draw()},ariaPressed:tab===k},TABS[k]?TABS[k][0]:k,el('span',{textContent:S.items.filter(test(k)).length}))));
  s.forEach((i,x)=>{const k=JSON.stringify(i)+sel.has(i.id)+live.items.some(y=>y.id===i.id)+live.hide.includes(i.id);let c=cards.get(i.id);const f=document.activeElement;if(!c||(c.k!==k&&!(c.e.contains(f)&&f.tagName==='INPUT'))){const e=card(i);c?.e.replaceWith(e);cards.set(i.id,c={k,e})}if($('grid').children[x]!==c.e)$('grid').insertBefore(c.e,$('grid').children[x]||null)});
  for(const[f,c]of cards)if(!keep.has(f)){c.e.remove();cards.delete(f)}$('none').hidden=!ready||s.length>0;$('none').textContent=tab==='yours'?'Tap "+ Add GIFs", or drop them here.':'Nothing here.';$('bar').hidden=!sel.size;$('cnt').textContent=sel.size+' chosen'}
(async()=>{if(!key)return;try{const[s,b,l]=await Promise.all([text(R,'battery/state.json'),text(R,'battery/builtin.json'),text(P,'battery.json')]);if(!s)throw Error('The Battery part is not set up yet');S=JSON.parse(s);built=new Map(Object.entries(JSON.parse(b||'{}')));if(l)live=JSON.parse(l);ready=true}catch(e){trouble=e.message}draw()})();
$('add').onclick=()=>$('pick').click();$('pick').onchange=e=>{addAll(e.target.files).catch(x=>{working='';bad.push(x.message);draw()});e.target.value=''};$('q').oninput=draw;$('light').onclick=()=>document.body.classList.toggle('lit');
$('bno').onclick=()=>{sel.clear();draw()};$('ball').onclick=()=>{shown().forEach(i=>sel.add(i.id));draw()};$('brem').onclick=()=>remove([...sel]);$('bhide').onclick=()=>set([...sel],{hide:true});$('bshow').onclick=()=>set([...sel],{hide:false,gone:false});
$('bcat').append(new Option('Move to...',''),...CATS.map(c=>new Option(c,c)));$('bcat').onchange=e=>{if(e.target.value)set([...sel].filter(k=>!S.items.find(i=>i.id===k).built),{cat:e.target.value});e.target.value=''};
$('pub').onclick=()=>{const N=changes(),o=[];if(N.add)o.push(N.add+' new');if(N.change)o.push(N.change+' changed');if(N.gone)o.push(N.gone+' taken down');if(N.hide)o.push(N.hide+' built-in ones hidden');if(N.back)o.push(N.back+' built-in ones back');$('what').textContent=o.join(', ')+'.\nEveryone sees it within a few minutes.';$('ask').showModal()};$('no').onclick=()=>$('ask').close();$('yes').onclick=()=>{$('ask').close();publish()};
let over=0;addEventListener('dragenter',e=>{e.preventDefault();over++;document.body.classList.add('over')});addEventListener('dragleave',()=>{if(--over<=0){over=0;document.body.classList.remove('over')}});addEventListener('dragover',e=>e.preventDefault());addEventListener('drop',e=>{e.preventDefault();over=0;document.body.classList.remove('over');addAll(e.dataTransfer.files).catch(x=>{working='';bad.push(x.message);draw()})});
