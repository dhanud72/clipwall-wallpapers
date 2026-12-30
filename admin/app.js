'use strict';
// The page has no secrets: everything is read from and written to the PRIVATE project with the key the owner logs in with.
const R='/repos/dhanud72/clipwall-admin',PUB='dhanud72/clipwall-wallpapers',PER=450,CATS=['gods','space','planets','nature','animals','earth','art'];
const $=i=>document.getElementById(i),el=(t,p={},...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k);return e},cap=s=>s?s[0].toUpperCase()+s.slice(1):'',nap=t=>new Promise(r=>setTimeout(r,t));
let key='',S={items:[]},live=[],job={},tab='all',sel=new Set(),edits=new Map(),saving=false,saveErr='',up=null,limit=60;const cards=new Map(),urls=new Map();
const say=t=>{$('say').textContent=t;clearTimeout(say.t);say.t=setTimeout(()=>$('say').textContent='',4000)};
/* GitHub allows about 80 writes a minute and 500 an hour: when it asks for a break, wait and go on by itself. */
let pause=0;
async function api(path,o={}){for(let t=0;;t++)try{return await ask(path,o)}catch(e){if(!e.wait||t>90)throw e;pause=Date.now()+e.wait*1000;draw();await nap(e.wait*1000);pause=0}}
async function ask(path,{method='GET',body,raw,quiet}={}){
  const r=await fetch('https://api.github.com'+path,{method,cache:'no-store',headers:{authorization:'Bearer '+key,accept:raw?'application/vnd.github.raw+json':'application/vnd.github+json','x-github-api-version':'2022-11-28'},body:body&&JSON.stringify(body)});
  if(r.ok)return raw?r.blob():r.status===204?null:r.json();
  const e=Error(r.status===401?'The key is wrong or no longer valid':r.status===404?'Not found':r.status===403||r.status===429?'GitHub said no, or asked us to slow down':'GitHub answered '+r.status);e.status=r.status;if(r.status===403||r.status===429){const m=await r.text().catch(()=>''),left=r.headers.get('x-ratelimit-remaining')==='0';if(left||r.headers.get('retry-after')||/rate limit|abuse/i.test(m))e.wait=Math.min(900,Math.max(1,+r.headers.get('retry-after')||(left?+r.headers.get('x-ratelimit-reset')-Date.now()/1000:60)))}if(r.status===401&&!quiet)logout('Your key is no longer valid. Please log in again.');throw e}
const b64=t=>{const u=new TextEncoder().encode(t);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)},unb64=t=>new TextDecoder().decode(Uint8Array.from(atob(t.replace(/\s/g,'')),c=>c.charCodeAt(0)));
async function file(p){const j=await api(R+'/contents/'+p);return{sha:j.sha,text:j.content?unb64(j.content):await(await api(R+'/git/blobs/'+j.sha,{raw:true})).text()}}
const maybe=async p=>{try{return JSON.parse((await file(p)).text)}catch(e){if(e.status===404)return null;throw e}};
async function put(p,text,message,sha){if(sha===undefined)try{sha=(await api(R+'/contents/'+p)).sha}catch(e){if(e.status!==404)throw e}return api(R+'/contents/'+p,{method:'PUT',body:{message,content:b64(text),...(sha&&{sha})}})}

/* ---- pictures: loaded when they come into view, then kept on this device ---- */
async function media(p){if(urls.has(p))return urls.get(p);const c=await caches.open('clipwall-admin').catch(()=>null),k='https://clipwall.invalid/'+p;let b=await c?.match(k).then(r=>r?.blob());if(!b){b=await api(R+'/contents/'+p.split('/').map(encodeURIComponent).join('/'),{raw:true});b=new Blob([b],{type:p.endsWith('.mp4')?'video/mp4':'image/jpeg'});await c?.put(k,new Response(b)).catch(()=>{})}const u=URL.createObjectURL(b);urls.set(p,u);return u}
const queue=[];let busy=0;const pump=()=>{while(busy<6&&queue.length){const[img,p]=queue.pop();if(!img.isConnected)continue;busy++;media(p).then(u=>img.src=u).catch(()=>{}).finally(()=>{busy--;pump()})}};
const seen=new IntersectionObserver(l=>{for(const e of l)if(e.isIntersecting){seen.unobserve(e.target);queue.push([e.target,e.target.dataset.p])}pump()},{rootMargin:'300px'});

/* ---- changes: shown at once, saved a moment later on top of whatever is newest ---- */
const apply=(items,m)=>{for(const i of items){const x=m.get(i.id);if(x)Object.assign(i,x)}};
function set(ids,x){for(const id of ids)edits.set(id,{...edits.get(id),...x});apply(S.items,edits);draw();clearTimeout(set.t);set.t=setTimeout(save,1200)}
async function save(){
  if(saving||!edits.size)return;saving=true;const now=edits;edits=new Map();draw();
  try{for(let t=0;;t++)try{const f=await file('state.json'),s=JSON.parse(f.text);apply(s.items,now);await put('state.json',JSON.stringify(s),'Changes: '+now.size,f.sha);apply(s.items,edits);S=s;break}catch(e){if(e.status!==409&&e.status!==422||t>5)throw e;await nap(600*(t+1))}saveErr=''}
  catch(e){for(const[k,v]of now)edits.set(k,{...v,...edits.get(k)});saveErr=e.message;setTimeout(save,8000)}
  saving=false;draw();if(edits.size&&!saveErr)save()}
addEventListener('beforeunload',e=>{if(edits.size||saving||up)e.preventDefault()});

/* ---- new files ---- */
const read=f=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result.slice(r.result.indexOf(',')+1));r.onerror=()=>no(Error('This file could not be read'));r.readAsDataURL(f)});
let failed=[];
async function addAll(list){
  if(!up)failed=[];
  const fs=[...list];if(!fs.length)return;if(up){up.files.push(...fs);up.all+=fs.length;return draw()}
  up={files:fs,n:0,all:fs.length};let good=0,told=0,box=[];const start=async()=>{told=good;try{await put('prepare.json',JSON.stringify({at:Date.now()}),'Prepare');job.prepare={on:true,wait:true,at:Date.now()}}catch(e){say('Could not start preparing: '+e.message)}};
  // Files go in groups of 8, and preparing starts after every 40: if the page is closed half-way, what was sent is not lost.
  const post=async()=>{const now=box;box=[];if(!now.length)return;for(let t=0;;t++)try{let head=null,base;try{head=(await api(R+'/git/ref/heads/inbox')).object.sha;base=(await api(R+'/git/commits/'+head)).tree.sha}catch(e){if(e.status!==404)throw e}
      const tree=await api(R+'/git/trees',{method:'POST',body:{...(base&&{base_tree:base}),tree:now.flatMap(f=>[{path:'in/'+f.id+'/file',mode:'100644',type:'blob',sha:f.sha},{path:'in/'+f.id+'/meta.json',mode:'100644',type:'blob',content:JSON.stringify({name:f.name,rights:f.rights})}])}}),c=await api(R+'/git/commits',{method:'POST',body:{message:now.length+' new files',tree:tree.sha,parents:head?[head]:[]}});
      head?await api(R+'/git/refs/heads/inbox',{method:'PATCH',body:{sha:c.sha}}):await api(R+'/git/refs',{method:'POST',body:{ref:'refs/heads/inbox',sha:c.sha}});break}catch(e){if(e.status!==409&&e.status!==422||t>5){say(now.length+' files could not be sent: '+e.message);up.lost=(up.lost||0)+now.length;return}await nap(700*(t+1))}
    good+=now.length;if(good-told>=40)await start()};
  draw();let wake=await navigator.wakeLock?.request('screen').catch(()=>null);
  while(up.files.length){const f=up.files.shift();up.name=f.name;draw();try{
    if(!/^(image|video)\//.test(f.type)&&!/\.(mkv|gif|webp|mp4|mov|webm|3gp|jpe?g|png)$/i.test(f.name))throw Error('not a picture or video');if(/hei[cf]$/i.test(f.name+f.type))throw Error('HEIC photos do not work, please use JPG');if(f.size>70e6)throw Error('too big, at most 70 MB');if(!f.size)throw Error('empty file');
    const film=await api(R+'/git/blobs',{method:'POST',body:{content:await read(f),encoding:'base64'}});box.push({id:crypto.randomUUID(),sha:film.sha,name:f.name,rights:$('auto').checked})}catch(e){failed.push(f.name+' ('+e.message+')');say(f.name+': '+e.message)}up.n++;draw();if(box.length>=8||!up.files.length)await post()}
  if(up.lost)failed.push(up.lost+' files were not sent, please add them again');up=null;wake?.release?.();if(good>told)await start();draw()}

/* ---- looking for news ---- */
const fresh=j=>j&&Date.now()-j.at<20*60e3;
async function look(){
  if(!key||document.hidden)return;try{
    const was=job,first=!look.n;const[p,q,s0,l0]=await Promise.all([maybe('status-prepare.json'),maybe('status-publish.json'),first&&file('state.json'),first&&maybe('published.json')]);job={prepare:was.prepare?.wait&&(!p||p.at<was.prepare.at)&&fresh(was.prepare)?was.prepare:p,publish:was.publish?.wait&&(!q||q.at<was.publish.at)&&fresh(was.publish)?was.publish:q};
    if(was.prepare?.on||was.publish?.on||!look.n){if(!edits.size&&!saving){const s=JSON.parse((s0||await file('state.json')).text);if(!edits.size&&!saving)S=s}live=(first?l0:await maybe('published.json'))||[]}
    if(was.publish?.on&&job.publish&&!job.publish.on)say(job.publish.error?'Publishing did not finish':'Published for everyone');look.n=1;look.err=''}catch(e){look.err=e.message}draw()}
(async()=>{for(;;){await nap(job.prepare?.on||job.publish?.on?6000:45000);if(key)await look()}})();document.addEventListener('visibilitychange',()=>{if(!document.hidden&&key)look()});

/* ---- drawing ---- */
const entry=i=>{const at=f=>'https://github.com/'+PUB+'/releases/download/part'+(1+Math.floor(i.n/PER))+'/'+f;return{id:i.id,cat:i.cat,title:i.title,credit:i.credit||'ClipWall',thumb:at(i.thumb),url:at(i.file),video:i.video,size:i.size}};
const ready=i=>i.rights&&!i.hide&&!i.gone,TABS={all:['All',i=>!i.gone],check:['Needs you',i=>!i.gone&&(i.unsure||!i.rights)],hidden:['Hidden',i=>i.hide&&!i.gone],gone:['Removed',i=>i.gone]},test=k=>TABS[k]?TABS[k][1]:i=>!i.gone&&i.cat===k;
const changes=()=>{const now=S.items.filter(ready).map(entry),was=new Map(live.map(e=>[e.id,e])),ids=new Set(now.map(e=>e.id));return{live:was.size,ready:now.length,add:now.filter(e=>!was.has(e.id)).length,change:now.filter(e=>was.has(e.id)&&JSON.stringify(was.get(e.id))!==JSON.stringify(e)).length,gone:[...was.keys()].filter(i=>!ids.has(i)).length}};
const shown=()=>{const q=$('q').value.trim().toLowerCase();return S.items.filter(i=>test(tab)(i)&&(!q||(i.title+' '+i.cat).toLowerCase().includes(q))).sort((a,b)=>b.n-a.n)};
function card(i){
  const title=el('input',{value:i.title,maxLength:60,ariaLabel:'Name'}),cat=el('select',{ariaLabel:'Category'},...CATS.map(c=>new Option(cap(c),c)));cat.value=i.cat;
  const ok=el('input',{type:'checkbox',checked:!!i.rights}),img=el('img',{alt:''}),pic=el('div',{className:'pic'},img),pick=el('button',{className:'pick',textContent:'\u2713',ariaLabel:'Choose '+i.title,ariaPressed:sel.has(i.id)});const p='thumbs/'+i.thumb;if(urls.has(p))img.src=urls.get(p);else{img.dataset.p=p;seen.observe(img)}
  if(i.preview){let v,want=false;const on=async()=>{want=true;try{const u=await media('previews/'+i.preview);if(!want||v||!pic.isConnected)return;v=el('video',{src:u,muted:true,loop:true,autoplay:true,playsInline:true});pic.append(v)}catch(e){say(e.message)}},off=()=>{want=false;v?.remove();v=null};if(matchMedia('(hover:hover)').matches){pic.onmouseenter=on;pic.onmouseleave=off}else pic.onclick=()=>want?off():on()}
  pic.append(el('span',{className:'tag '+(i.gone?'':ready(i)?'live':i.hide?'':'warn'),textContent:i.gone?'Removed':i.hide?'Hidden':!i.rights?'Rights?':i.unsure?'Right category?':live.some(e=>e.id===i.id)?'Online':'Ready'}));
  title.onchange=()=>set([i.id],{title:title.value.trim().slice(0,60)||i.title});title.onkeydown=e=>{if(e.key==='Enter')title.blur()};cat.onchange=()=>set([i.id],{cat:cat.value,unsure:false});ok.onchange=()=>set([i.id],{rights:ok.checked});
  const c=el('div',{className:'it'+(i.hide||i.gone?' off':'')+(i.unsure?' ask':'')+(sel.has(i.id)?' sel':'')},pic,pick);pick.onclick=()=>{sel.has(i.id)?sel.delete(i.id):sel.add(i.id);c.classList.toggle('sel');pick.ariaPressed=sel.has(i.id);bar()};
  c.append(el('div',{className:'in'},title,cat,el('label',{className:'r'},ok,'I may use this one'),el('div',{className:'sm'},...(i.gone?[el('button',{textContent:'Put back',onclick:()=>set([i.id],{gone:false})})]:[el('button',{textContent:i.hide?'Show':'Hide',onclick:()=>set([i.id],{hide:!i.hide})}),el('button',{textContent:'Remove',onclick:()=>remove([i.id])})]))));return c}
function remove(ids){set(ids,{gone:true});ids.forEach(i=>sel.delete(i));say(ids.length+' removed. Nothing is lost: see Removed.');draw()}
/* one tap for all that is shown here: this tab and this search, also what is further down the page */
const unticked=()=>shown().filter(i=>!i.rights&&!i.gone).map(i=>i.id);let undo=[];
function tools(){const n=unticked().length;$('allok').hidden=!n;$('allok').textContent='\u2713 I may use all '+n+(tab==='all'&&!$('q').value.trim()?'':' shown here');$('undo').hidden=!undo.length}
function bar(){tools();$('bar').hidden=!sel.size;$('cnt').textContent=sel.size+' chosen'}
function note(){const a=job.prepare,b=job.publish,o=[];if(up)o.push('Sending '+(up.n+1)+' of '+up.all+': '+up.name+'. Keep this page open.');if(failed.length)o.push('Not added: '+failed.slice(0,5).join(', ')+(failed.length>5?' and '+(failed.length-5)+' more':'')+'.');if(pause>Date.now())o.push('GitHub asks for a short break. It goes on by itself in about '+Math.ceil((pause-Date.now())/60000)+' min.');if(a?.on&&fresh(a))o.push(a.all?'Preparing and sorting '+a.done+' of '+a.all+'...':'Getting ready, this takes a minute or two. You can close the page.');else if(a?.error&&fresh(a))o.push('Preparing stopped: '+a.error);if(a?.bad?.length&&fresh(a))o.push('Could not use: '+a.bad.map(x=>x.name+' ('+x.why+')').join(', '));
  if(b?.on&&fresh(b))o.push((b.text||'Publishing')+(b.all?' '+(b.done||0)+' of '+b.all:'')+'... You can close the page.');else if(b?.error)o.push('Publishing did not finish: '+b.error);if(saveErr)o.push('Not saved yet, trying again: '+saveErr);else if(edits.size||saving)o.push('Saving...');if(look.err)o.push(look.err);if(!o.length&&look.n)o.push(live.length+' online for everyone.');return o.join(' ')}
function draw(){
  const a=S.items.filter(i=>!i.gone),N=changes(),ch=N.add+N.change+N.gone,on=job.publish?.on&&fresh(job.publish);$('sum').textContent=!look.n?'Loading your wallpapers...':a.length+' wallpapers, '+N.ready+' ready for the app, '+Math.round(a.filter(ready).reduce((s,i)=>s+i.size,0)/1e6)+' MB';$('note').textContent=note();$('pub').disabled=!ch||on||!N.ready||edits.size||saving;$('pub').textContent=on?'Publishing...':ch?'Publish ('+ch+')':'Published';
  $('nav').replaceChildren(...['all','check',...CATS,'hidden','gone'].map(k=>el('button',{onclick:()=>{tab=k;limit=60;scrollTo(0,0);draw()},ariaPressed:tab===k},TABS[k]?TABS[k][0]:cap(k),el('span',{textContent:S.items.filter(test(k)).length}))));
  const all=shown(),s=all.slice(0,limit),keep=new Set(s.map(i=>i.id)),on2=new Set(live.map(e=>e.id));s.forEach((i,x)=>{const k=JSON.stringify(i)+on2.has(i.id)+sel.has(i.id);let c=cards.get(i.id);if(!c||c.k!==k){const f=document.activeElement;if(!(c&&c.e.contains(f)&&f.tagName==='INPUT'&&f.type!=='checkbox')){const e=card(i);c?.e.replaceWith(e);cards.set(i.id,c={k,e})}}if($('grid').children[x]!==c.e)$('grid').insertBefore(c.e,$('grid').children[x]||null)});
  for(const[f,c]of cards)if(!keep.has(f)){c.e.remove();cards.delete(f)}$('none').hidden=all.length>0;$('none').textContent=S.items.length?'Nothing here.':!look.n?'Loading your wallpapers...':'Tap "Add wallpapers" to begin.';bar()}
addEventListener('scroll',()=>{if(innerHeight+scrollY>document.body.scrollHeight-1500&&limit<shown().length){limit+=60;draw()}},{passive:true});

/* ---- log in ---- */
function logout(why=''){key='';try{localStorage.removeItem('cw-key')}catch{}caches.delete('clipwall-admin').catch(()=>{});$('app').hidden=true;$('login').hidden=false;$('err').textContent=why;S={items:[]};live=[];cards.forEach(c=>c.e.remove());cards.clear();$('bar').hidden=true}
async function login(k){key=k;const r=await api(R,{quiet:true}).catch(e=>{throw e.status===404?Error('This key cannot open the ClipWall project'):e});if(!r.permissions?.push)throw Error('This key may only read, not change anything');look.n=0;await look();if(look.err)throw Error(look.err);try{localStorage.setItem('cw-key',k)}catch{}$('login').hidden=true;$('app').hidden=false;$('err').textContent='';draw()}
$('login').onsubmit=async e=>{e.preventDefault();$('err').textContent='One moment...';const k=$('pass').value.trim();try{await login(k);if(window.PasswordCredential)navigator.credentials.store(new PasswordCredential({id:$('user').value||'ClipWall',password:k,name:'ClipWall Admin'})).catch(()=>{});$('pass').value=''}catch(e){key='';$('err').textContent=e.message}};
$('out').onclick=()=>logout();$('bcat').append(new Option('Move to...',''),...CATS.map(c=>new Option(cap(c),c)));$('bcat').onchange=e=>{if(e.target.value)set([...sel],{cat:e.target.value,unsure:false});e.target.value=''};
$('allok').onclick=()=>{const ids=unticked();undo=ids;set(ids,{rights:true});say(ids.length+' ticked: I may use these');clearTimeout(tools.t);tools.t=setTimeout(()=>{undo=[];tools()},30000)};$('undo').onclick=()=>{const ids=undo;undo=[];clearTimeout(tools.t);set(ids,{rights:false});say('Undone')};
try{$('auto').checked=localStorage.getItem('cw-auto')==='1'}catch{}$('auto').onchange=()=>{try{localStorage.setItem('cw-auto',$('auto').checked?'1':'0')}catch{}};
$('add').onclick=()=>$('pick').click();$('pick').onchange=e=>{addAll(e.target.files);e.target.value=''};$('q').oninput=()=>{limit=60;draw()};$('bno').onclick=()=>{sel.clear();draw()};$('ball').onclick=()=>{shown().forEach(i=>sel.add(i.id));draw()};$('brem').onclick=()=>remove([...sel]);
const DO={rights:{rights:true},show:{hide:false},hide:{hide:true}};document.querySelectorAll('#bar [data-set]').forEach(b=>b.onclick=()=>set([...sel],DO[b.dataset.set]));
$('pub').onclick=()=>{const n=changes(),l=[];if(n.add)l.push(n.add+' new');if(n.change)l.push(n.change+' changed');if(n.gone)l.push(n.gone+' taken down');$('what').textContent=l.join(', ')+'.\n\nEveryone on the internet can see and download what you publish. Publish only what you made or may use.';$('ask').showModal()};$('no').onclick=()=>$('ask').close();
$('yes').onclick=async()=>{$('ask').close();try{await put('publish.json',JSON.stringify({at:Date.now()}),'Publish');job.publish={on:true,wait:true,text:'Starting to publish, this takes a minute',at:Date.now()};draw()}catch(e){say(e.message)}};
let deep=0;addEventListener('dragenter',e=>{if(key&&e.dataTransfer?.types.includes('Files')){deep++;document.body.classList.add('over')}});addEventListener('dragleave',()=>{if(--deep<=0){deep=0;document.body.classList.remove('over')}});addEventListener('dragover',e=>e.preventDefault());addEventListener('drop',e=>{e.preventDefault();deep=0;document.body.classList.remove('over');if(key)addAll(e.dataTransfer.files)});
(async()=>{let k='';try{k=localStorage.getItem('cw-key')||''}catch{}if(!k)return logout();try{await login(k)}catch(e){if(/wrong|cannot open/.test(e.message))return logout(e.message);$('login').hidden=false;$('err').textContent=e.message+'. Check your internet and open the page again.'}})();
