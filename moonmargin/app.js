const favoriteIcon='<svg class="star-icon" viewBox="0 0 32 32" aria-hidden="true" focusable="false"><path class="star-body" d="M15.39,6.21 Q16.00,4.90 16.61,6.21 L18.68,10.66 Q19.29,11.97 20.73,12.15 L25.59,12.74 Q27.03,12.92 25.97,13.90 L22.39,17.24 Q21.33,18.23 21.60,19.65 L22.54,24.46 Q22.82,25.88 21.55,25.18 L17.27,22.80 Q16.00,22.10 14.73,22.80 L10.45,25.18 Q9.18,25.88 9.46,24.46 L10.40,19.65 Q10.67,18.23 9.61,17.24 L6.03,13.90 Q4.97,12.92 6.41,12.74 L11.27,12.15 Q12.71,11.97 13.32,10.66 L15.39,6.21 Z"/><path class="star-spark" d="M27 3v4m-2-2h4M3 25v3m-1.5-1.5h3"/></svg>';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function load(k,def){try{return JSON.parse(localStorage.getItem('mm-'+k))??def}catch{return def}}
function put(k,v){localStorage.setItem('mm-'+k,JSON.stringify(v))}
let saved=load('saved',{}),done=load('done',{}),daily=load('daily',{}),scale=load('scale',20),view='today',filter='All',active,day,selected=false;
const all=()=>Object.values(Object.fromEntries([...ARTICLES,...Object.values(daily),...Object.values(saved),...Object.values(quoteArticles)].map(a=>[a.id,a]))).sort((a,b)=>(b.date||'').localeCompare(a.date||''));
function datestr(){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date())}
function initial(){const n=Math.floor((Date.parse(day)-Date.parse('2026-11-18'))/86400000);return daily[day]||ARTICLES[((n%ARTICLES.length)+ARTICLES.length)%ARTICLES.length]}
function wordMarkup(text){
 const pattern=/[A-Za-z]+(?:[’'][A-Za-z]+)*/g;
 let html='',last=0,match;
 while((match=pattern.exec(text))){
  const w=match[0],key=w.toLowerCase();
  html+=esc(text.slice(last,match.index))+'<span role="button" tabindex="0" class="word '+(active.focus?.includes(key)?'focus ':'')+(wordFavorites[key]?'saved-word':'')+'" data-word="'+esc(w)+'" title="'+(wordFavorites[key]?'Double-click to remove':'Click for definition; double-click to save')+'">'+esc(w)+'</span>';
  last=pattern.lastIndex;
 }
 return html+esc(text.slice(last))
}
function clipDomId(c,index){return c.id||[c.articleId,c.first,c.start,c.text,index].join('|')}
function clipRanges(index){
 return clips.map((c,i)=>({c,i,segments:c.segments||[{index:c.first,start:c.start,end:c.first===c.last?c.start+c.text.length:active.paragraphs[c.first].length}]}))
  .flatMap(x=>x.segments.map(seg=>({...x,...seg}))).filter(x=>x.c.articleId===active.id&&x.index===index).sort((a,b)=>a.start-b.start)
}
function words(p,index){
 const ranges=clipRanges(index);
 if(!ranges.length)return wordMarkup(p);
 let html='',cursor=0;
 ranges.forEach(r=>{
  const start=Math.max(cursor,r.start),end=Math.min(p.length,r.end);
  if(end<=start)return;
  html+=wordMarkup(p.slice(cursor,start))+'<mark class="saved-expression" data-clip-ids="'+esc(clipDomId(r.c,r.i))+'">'+wordMarkup(p.slice(start,end))+'</mark>';
  cursor=end;
 });
 return html+wordMarkup(p.slice(cursor))
}
function levelName(level){return level==='\u8fdb\u9636'?'Advanced':level}
function item(a){return '<button class="item" data-open="'+esc(a.id)+'"><strong>'+esc(a.title)+'</strong><small>'+esc(levelName(a.level))+' · '+esc(a.topic)+'</small></button>'}
function render(animate=false){
 clearChoice();jarEngine?.destroy();jarEngine=null;
 document.documentElement.style.setProperty('--read',scale+'px');$('#today').className=view==='today'?'active':'';$('#saved').className=view==='saved'?'active':'';
 const heading='<div class="heading"><h1>'+(view==='saved'?'My Favorites':'Today’s Reading')+'</h1><span class="date">'+new Date(day+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'2-digit',year:'numeric'}).toUpperCase()+'</span></div>';
 if(view==='saved'){renderLibrary(heading);return}
 const a=active,n=Object.keys(done).length,length=a.paragraphs.join(' ').split(/\s+/).length;
 $('#main').innerHTML=heading+'<div class="grid"><section><div class="hero"><div class="heroText"><span class="ey">✧ &nbsp; '+(a.id===initial().id?'THE DAILY READ':'READING ARCHIVE')+'</span><h2>'+esc(a.title)+'</h2><div class="meta"><span class="tag">'+esc(levelName(a.level))+'</span><span>'+esc(a.topic)+'</span><span>· '+Math.max(1,Math.ceil(length/120))+' min</span></div></div><img src="moon.jpg" alt="Woodcut-style moonlit mountains"></div><article class="panel paper"><div class="bar"><h3>Reading</h3><div class="actions"><button id="size" title="Adjust text size">Aa</button><button id="bookmark" class="favorite-star" aria-label="'+(saved[a.id]?'Remove article from favorites':'Save article')+'" title="'+(saved[a.id]?'Remove article from favorites':'Save article')+'" aria-pressed="'+Boolean(saved[a.id])+'">'+favoriteIcon+'</button></div></div><p class="hint">Click a word for its definition; double-click to save it. Select any sentence or expression to save it.</p><div class="text" lang="en">'+a.paragraphs.map((p,i)=>'<p data-paragraph="'+i+'">'+words(p,i)+'</p>').join('')+'</div>'+(a.source?'<p><a href="'+esc(a.source)+'" target="_blank" rel="noopener">Wikipedia · Original article and authors</a> · CC BY-SA 4.0</p>':'')+'<button class="done" id="finish" '+(done[a.id]?'disabled':'')+'>'+(done[a.id]?'✓ Finished · Star added to the jar':'✧ Finish reading and collect a star')+'</button></article></section><aside><section class="panel jarpanel"><h3>✧ &nbsp;My Star Jar</h3><div class="jarArt"><i class="spark" aria-hidden="true" style="top:18px;left:13px">✧</i><i class="spark" aria-hidden="true" style="right:6px;top:57px">✦</i><i class="spark" aria-hidden="true" style="left:17px;top:91px;font-size:13px">✧</i><div class="glass" role="img" aria-label="A draggable jar filled with collected stars"><canvas id="jarCanvas" aria-hidden="true"></canvas></div></div><span class="count">'+n+'</span> stars<p class="jarHint">Pick up the jar, then let gravity take over</p></section><section class="panel side"><h3>More Readings</h3><select id="filter" aria-label="Reading level">'+['All',...new Set(all().map(v=>levelName(v.level)))].map(v=>'<option '+(v===filter?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select>'+ (all().filter(b=>b.id!==a.id&&!done[b.id]&&(filter==='All'||levelName(b.level)===filter)).map(item).join('')||'<p>No unread articles at this level.</p>')+'</section></aside></div>';
 $('#size').onclick=()=>{scale=scale>=24?18:scale+2;put('scale',scale);render()};$('#bookmark').onclick=e=>{const button=e.currentTarget,on=!saved[a.id];if(on)saved[a.id]=a;else delete saved[a.id];put('saved',saved);button.setAttribute('aria-pressed',on);button.setAttribute('aria-label',on?'Remove article from favorites':'Save article');button.title=on?'Remove article from favorites':'Save article';button.classList.remove('star-just-toggled');void button.offsetWidth;button.classList.add('star-just-toggled');notice(on?'Article saved':'Article removed from favorites')};$('#finish').onclick=()=>{if(done[a.id])return;done[a.id]=true;put('done',done);render(true)};$('#filter').onchange=e=>{filter=e.target.value;render()};initJarPhysics(n,animate)
}
let lookup=0;
async function showWord(raw){
 const id=++lookup,w=raw.toLowerCase(),d=WORDS[w];
 const p=active.paragraphs.find(s=>s.toLowerCase().match(new RegExp('\\b'+w+'\\b')))||'';
 const sentence=p.match(/[^.!?]+[.!?]?/g)?.find(s=>s.toLowerCase().includes(w))?.trim()||p;
 const body=def=>{if(id!==lookup)return;$('#definition').innerHTML='<span class="ey">WORD CARD</span><h2>'+esc(raw)+'</h2>'+def+'<hr><small>IN CONTEXT</small><p lang="en">'+esc(sentence)+'</p>'};
 if(!$('#card').open)$('#card').showModal();
 body('<p>Looking up this word…</p>');
 try{
  const res=await fetch('https://api.dictionaryapi.dev/api/v2/entries/en/'+encodeURIComponent(w),{signal:AbortSignal.timeout(5500)});
  if(!res.ok)throw new Error('Dictionary request failed');
  const data=await res.json(),entry=data[0],meaning=entry.meanings?.[0],definition=meaning?.definitions?.[0]?.definition;
  if(!definition)throw new Error('No definition');
  const isEnglish=v=>v&&!/[\\u3400-\\u9fff]/.test(v);
  const extras=d?[['WORD FORMATION & ORIGIN',d.formation],['WORD FAMILY',d.family],['COLLOCATIONS',d.collocation],['EXAMPLE',d.example]].filter(x=>isEnglish(x[1])):[];
  body('<p>'+esc(meaning.partOfSpeech||d?.pos||'')+' '+esc(entry.phonetic||d?.ipa||'')+'</p><strong>'+esc(definition)+'</strong>'+extras.map(([k,v])=>'<p><small>'+k+'</small><br>'+esc(v)+'</p>').join(''))
 }catch{
  body('<p>Definition unavailable right now.</p><p><a target="_blank" rel="noopener" href="https://dictionary.cambridge.org/dictionary/english/'+encodeURIComponent(w)+'">Open Cambridge Dictionary ↗</a></p>')
 }
}
function toggleWordFavorite(raw,paragraphIndex){
 const key=raw.toLowerCase(),on=!wordFavorites[key];
 if(on){wordFavorites[key]={word:raw,articleId:active.id,paragraph:Number(paragraphIndex||0)};quoteArticles[active.id]=active;put('quoteArticles',quoteArticles)}
 else delete wordFavorites[key];
 put('wordFavorites',wordFavorites);
 document.querySelectorAll('[data-word]').forEach(el=>{if(el.dataset.word.toLowerCase()===key){el.classList.toggle('saved-word',on);el.title=on?'Double-click to remove':'Click for definition; double-click to save'}});
 notice(on?'Word saved':'Word removed from favorites')
}
let wordClickTimer;
$('#close').onclick=()=>$('#card').close();$('#card').onclick=e=>{if(e.target===$('#card'))$('#card').close()};$('#main').onclick=e=>{let el=e.target.closest('[data-open],[data-word]');if(!el)return;if(el.dataset.word){if(!window.getSelection()?.isCollapsed)return;clearTimeout(wordClickTimer);if(e.detail>1)return;wordClickTimer=setTimeout(()=>showWord(el.dataset.word),230)}else{active=all().find(a=>a.id===el.dataset.open);selected=true;view='today';render();window.scrollTo(0,0)}};
$('#main').ondblclick=e=>{const el=e.target.closest('[data-word]');if(!el)return;e.preventDefault();clearTimeout(wordClickTimer);toggleWordFavorite(el.dataset.word,el.closest('p')?.dataset.paragraph)};
$('#main').onkeydown=e=>{if(e.target.dataset.word&&['Enter',' '].includes(e.key)){e.preventDefault();showWord(e.target.dataset.word)}};
$('#saved').innerHTML=favoriteIcon+' Favorites';$('#saved').onclick=()=>{view=view==='saved'?'today':'saved';render()};$('#today').onclick=()=>{view='today';selected=false;active=initial();render()};
function articleFromFeed(j,key){
 const t=j?.tfa;if(!t?.extract)return null;
 return {id:'wiki-'+t.title,title:t.titles.normalized,topic:'Wikipedia',level:'Advanced',date:key,paragraphs:[t.extract],focus:[],source:'https://en.wikipedia.org/wiki/'+encodeURIComponent(t.title)}
}
let recentForDay='';
async function loadRecentReadings(){
 if(recentForDay===day)return;
 recentForDay=day;
 const base=new Date(day+'T12:00:00+08:00');
 const keys=Array.from({length:14},(_,i)=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date(base-i*86400000)));
 const results=await Promise.all(keys.map(async key=>{
  try{const res=await fetch('./feed/'+key.replaceAll('-','/')+'.json',{signal:AbortSignal.timeout(6000)});if(!res.ok)return null;return [key,articleFromFeed(await res.json(),key)]}catch{return null}
 }));
 let changed=false;
 results.forEach(pair=>{if(pair?.[1]&&daily[pair[0]]?.id!==pair[1].id){daily[pair[0]]=pair[1];changed=true}});
 Object.keys(daily).sort().slice(0,-45).forEach(key=>{delete daily[key];changed=true});
 if(changed)put('daily',daily)
}
async function refresh(){
 day=datestr();active=initial();render();
 await loadRecentReadings();
 if(!daily[day]){
  try{const path=day.replaceAll('-','/'),res=await fetch('https://api.wikimedia.org/feed/v1/wikipedia/en/featured/'+path,{signal:AbortSignal.timeout(6000)});const article=articleFromFeed(await res.json(),day);if(article){daily[day]=article;put('daily',daily)}}catch{}
 }
 if(!selected){active=initial();render()}
}
const clips=load('clips',[]), quoteArticles=load('quoteArticles',{}), wordFavorites=load('wordFavorites',{});
let choice=null, section='clips';
const picker=document.createElement('button');
picker.className='clipPicker';picker.hidden=true;picker.innerHTML=favoriteIcon;picker.setAttribute('aria-label','Save selected expression');picker.title='Save selected expression';
document.body.append(picker);
function clearChoice(){choice=null;picker.hidden=true}
document.addEventListener('selectionchange',()=>{
 const sel=getSelection(), box=$('.text');
 if(!sel?.rangeCount||sel.isCollapsed||!box){clearChoice();return}
 const range=sel.getRangeAt(0);
 if(!box.contains(range.startContainer)||!box.contains(range.endContainer)){clearChoice();return}
 const para=node=>(node.nodeType===1?node:node.parentElement).closest('p');
 const paragraphs=[...box.children],first=paragraphs.indexOf(para(range.startContainer)),last=paragraphs.indexOf(para(range.endContainer));
 const text=sel.toString().trim();
 if(!text||first<0||last<first){clearChoice();return}
 const before=range.cloneRange();before.selectNodeContents(paragraphs[first]);before.setEnd(range.startContainer,range.startOffset);
 const segments=[];
 for(let i=first;i<=last;i++){
  const start=i===first?before.toString().length:0;
  const end=i===last?(i===first?start+range.toString().length:new Range()):paragraphs[i].textContent.length;
  segments.push({index:i,start,end:typeof end==='number'?end:paragraphs[i].textContent.length});
 }
 if(first!==last){
  const tail=range.cloneRange();tail.selectNodeContents(paragraphs[last]);tail.setEnd(range.endContainer,range.endOffset);segments[segments.length-1].end=tail.toString().length;
 }
 choice={id:'clip-'+Date.now().toString(36),articleId:active.id,first,last,start:before.toString().length,text,segments};
 const rect=range.getBoundingClientRect(),wasHidden=picker.hidden;
 picker.style.left=Math.max(26,Math.min(innerWidth-26,rect.right+14))+'px';
 picker.style.top=Math.max(26,Math.min(innerHeight-26,rect.bottom+8))+'px';
 picker.hidden=false;
 if(wasHidden){picker.classList.remove('selection-spark');void picker.offsetWidth;picker.classList.add('selection-spark')}

});
picker.onpointerdown=e=>e.preventDefault();
picker.onclick=()=>{
 if(!choice)return;
 const record={...choice};
 if(!clips.some(c=>c.articleId===record.articleId&&c.first===record.first&&c.start===record.start&&c.text===record.text)){
 quoteArticles[active.id]=active;put('quoteArticles',quoteArticles);
 clips.unshift(record);put('clips',clips)}
 getSelection().removeAllRanges();const savedRecord=record;clearChoice();const y=scrollY;render();scrollTo(0,y);focusSavedExpression(savedRecord,false);notice('Saved to “Sentences & Expressions”')
};
function notice(msg){const n=document.createElement('div');n.className='readNotice';n.setAttribute('role','status');n.textContent=msg;document.body.append(n);setTimeout(()=>n.remove(),1500)}
let jarEngine=null;
function initJarPhysics(total,dropNew=false){
 const glass=$('.glass'),canvas=$('#jarCanvas'),art=$('.jarArt');if(!glass||!canvas||!art)return;
 const ctx=canvas.getContext('2d'),W=112,H=120,dpr=Math.min(devicePixelRatio||1,2);
 canvas.width=W*dpr;canvas.height=H*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);
 const style=getComputedStyle(glass);
 let particles=[],frame,last=performance.now(),angle=-7*Math.PI/180,angularV=0,dragging=false,lastPoint=null,dropTimer;
 let jarX=parseFloat(style.left)||39,jarY=parseFloat(style.top)||27,jarVx=0,jarVy=0;
 const limit=28,baseCount=Math.min(Math.max(0,total-(dropNew?1:0)),limit);
 const palette=['#d99d36','#e6b85a','#c98b2e','#f0c873'];
 function addStar(falling=false,index=particles.length){
  if(particles.length>=limit)return;
  const lane=index%7,row=Math.floor(index/7);
  particles.push({x:20+lane*12+(row%2)*4,y:falling?8:Math.max(16,78-row*13-(index%3)*3),vx:falling?(index%2?.45:-.45):0,vy:falling?1.2:0,r:6.3+(index%3)*.45,rot:index*.83,vr:(index%2?.018:-.015),color:palette[index%palette.length]})
 }
 for(let i=0;i<baseCount;i++)addStar(false,i);
 function bounds(p){
  const inset=8+(p.y<28?(28-p.y)*.16:0),bottom=H-8-Math.max(0,Math.abs(p.x-W/2)-W*.29)*.2;
  if(p.x-p.r<inset){p.x=inset+p.r;p.vx=Math.abs(p.vx)*.5}
  if(p.x+p.r>W-inset){p.x=W-inset-p.r;p.vx=-Math.abs(p.vx)*.5}
  if(p.y-p.r<7){p.y=7+p.r;p.vy=Math.abs(p.vy)*.38}
  if(p.y+p.r>bottom){p.y=bottom-p.r;p.vy=-Math.abs(p.vy)*.42;p.vx*=.94}
 }
 function collide(){
  for(let i=0;i<particles.length;i++)for(let j=i+1;j<particles.length;j++){
   const a=particles[i],b=particles[j],dx=b.x-a.x,dy=b.y-a.y,min=a.r+b.r,dist=Math.hypot(dx,dy)||.01;
   if(dist>=min)continue;
   const nx=dx/dist,ny=dy/dist,over=(min-dist)/2;a.x-=nx*over;a.y-=ny*over;b.x+=nx*over;b.y+=ny*over;
   const rel=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;if(rel<0){const impulse=-rel*.68;a.vx-=impulse*nx;a.vy-=impulse*ny;b.vx+=impulse*nx;b.vy+=impulse*ny}
  }
 }
 function starPath(x,y,r,rot){
  ctx.beginPath();for(let i=0;i<10;i++){const rr=i%2?r:r*.44,a=rot-Math.PI/2+i*Math.PI/5,px=x+Math.cos(a)*rr,py=y+Math.sin(a)*rr;i?ctx.lineTo(px,py):ctx.moveTo(px,py)}ctx.closePath()
 }
 function draw(){
  ctx.clearRect(0,0,W,H);
  particles.forEach(p=>{ctx.save();ctx.shadowColor='rgba(128,82,24,.24)';ctx.shadowBlur=3;starPath(p.x,p.y,p.r,p.rot);ctx.fillStyle=p.color;ctx.fill();ctx.lineWidth=.8;ctx.strokeStyle='rgba(143,91,28,.55)';ctx.stroke();ctx.restore()})
 }
 function tick(now){
  const dt=Math.min(2,(now-last)/16.667||1);last=now;
  let containerAx=0,containerAy=0;
  if(!dragging){
   const oldVx=jarVx,oldVy=jarVy,maxL=Math.max(7,art.clientWidth-glass.offsetWidth-7),maxT=Math.max(27,art.clientHeight-glass.offsetHeight-5);
   jarVy+=.38*dt;jarX+=jarVx*dt;jarY+=jarVy*dt;angle+=angularV*dt;
   angularV+=((-7*Math.PI/180-angle)*.006-angularV*.028)*dt;
   if(jarX<7){jarX=7;jarVx=Math.abs(jarVx)*.42;angularV+=.018}
   if(jarX>maxL){jarX=maxL;jarVx=-Math.abs(jarVx)*.42;angularV-=.018}
   if(jarY<27){jarY=27;jarVy=Math.abs(jarVy)*.35}
   if(jarY>maxT){
    jarY=maxT;
    if(jarVy>0){jarVy=-jarVy*.34;if(Math.abs(jarVy)<.72)jarVy=0;angularV+=jarVx*.0025}
    jarVx*=Math.pow(.965,dt)
   }
   containerAx=(jarVx-oldVx)/Math.max(dt,.01);containerAy=(jarVy-oldVy)/Math.max(dt,.01)
  }
  glass.style.left=jarX+'px';glass.style.top=jarY+'px';glass.style.setProperty('--jar-angle',(angle*180/Math.PI)+'deg');
  const inertialX=Math.max(-1.25,Math.min(1.25,containerAx)),inertialY=Math.max(-1.25,Math.min(1.25,containerAy));
  const gx=-Math.sin(angle)*.24-inertialX*.55,gy=Math.cos(angle)*.24-inertialY*.55;
  particles.forEach(p=>{p.vx=(p.vx+gx*dt)*.992;p.vy=(p.vy+gy*dt)*.992;p.x+=p.vx*dt;p.y+=p.vy*dt;p.rot+=p.vr*dt+p.vx*.002;bounds(p)});
  collide();particles.forEach(bounds);draw();frame=requestAnimationFrame(tick)
 }
 function point(e){return{x:e.clientX,y:e.clientY,t:performance.now()}}
 function down(e){
  e.preventDefault();dragging=true;glass.classList.add('dragging');glass.setPointerCapture(e.pointerId);lastPoint=point(e);jarVx=0;jarVy=0
 }
 function move(e){
  if(!dragging||!lastPoint)return;
  const q=point(e),dx=q.x-lastPoint.x,dy=q.y-lastPoint.y,step=Math.max(.35,(q.t-lastPoint.t)/16.667),maxL=Math.max(7,art.clientWidth-glass.offsetWidth-7),maxT=Math.max(27,art.clientHeight-glass.offsetHeight-5);
  jarX=Math.max(7,Math.min(maxL,jarX+dx));jarY=Math.max(27,Math.min(maxT,jarY+dy));
  jarVx=Math.max(-18,Math.min(18,dx/step));jarVy=Math.max(-18,Math.min(18,dy/step));
  angle=Math.max(-.48,Math.min(.48,-7*Math.PI/180+jarVx*.028));angularV=jarVx*.0025;
  particles.forEach(p=>{p.vx-=dx*.16;p.vy-=dy*.16});lastPoint=q
 }
 function up(e){if(!dragging)return;dragging=false;glass.classList.remove('dragging');lastPoint=null;try{glass.releasePointerCapture(e.pointerId)}catch{}}
 glass.addEventListener('pointerdown',down);glass.addEventListener('pointermove',move);glass.addEventListener('pointerup',up);glass.addEventListener('pointercancel',up);
 frame=requestAnimationFrame(tick);
 if(dropNew){art.closest('.jarpanel')?.scrollIntoView({block:'center',behavior:'smooth'});dropTimer=setTimeout(()=>addStar(true,total),260)}
 jarEngine={addStar,destroy(){cancelAnimationFrame(frame);clearTimeout(dropTimer);glass.removeEventListener('pointerdown',down);glass.removeEventListener('pointermove',move);glass.removeEventListener('pointerup',up);glass.removeEventListener('pointercancel',up)}}
}
function renderLibrary(heading){
 const articles=Object.values(saved).reverse(),favoriteWords=Object.entries(wordFavorites);
 let cards,title,empty;
 if(section==='clips'){title='Sentences & Expressions';cards=clips.map((c,i)=>'<button class="shelfCard" data-clip="'+i+'"><strong lang="en">'+esc(c.text)+'</strong><small>'+esc(quoteArticles[c.articleId]?.title)+'</small></button>').join('');empty='Select a sentence or expression in the article, then tap the star.'}
 else if(section==='words'){title='Saved Words';cards=favoriteWords.map(([key,w])=>'<button class="shelfCard wordShelf" data-saved-word="'+esc(key)+'"><strong lang="en">'+esc(w.word)+'</strong><small>'+esc(quoteArticles[w.articleId]?.title||'Reading favorite')+' · Double-click to remove</small></button>').join('');empty='Double-click any word in the article to save it.'}
 else{title='Saved Articles';cards=articles.map(a=>'<button class="shelfCard" data-open="'+esc(a.id)+'"><strong>'+esc(a.title)+'</strong><small>'+esc(a.topic)+' · '+esc(levelName(a.level))+'</small></button>').join('');empty='Tap the star above an article to save it.'}
 $('#main').innerHTML=heading+'<div class="shelf"><aside class="panel"><h3>'+favoriteIcon+' Favorites</h3>'+[['clips','Sentences & Expressions',clips.length],['words','Words',favoriteWords.length],['articles','Articles',articles.length]].map(([key,name,n])=>'<button data-section="'+key+'" aria-pressed="'+(section===key)+'">'+name+' <small>'+n+'</small></button>').join('')+'</aside><section><h3>'+title+'</h3><div class="shelfGrid">'+(cards||empty)+'</div></section></div>';
 document.querySelectorAll('[data-section]').forEach(b=>b.onclick=()=>{section=b.dataset.section;render()});
 document.querySelectorAll('[data-clip]').forEach(b=>b.onclick=()=>clipDetail(Number(b.dataset.clip)));
 document.querySelectorAll('[data-saved-word]').forEach(b=>b.ondblclick=()=>{delete wordFavorites[b.dataset.savedWord];put('wordFavorites',wordFavorites);render()})
}
function focusSavedExpression(c,smooth=true){
 const index=clips.indexOf(c),id=clipDomId(c,index<0?0:index);
 const mark=[...document.querySelectorAll('.saved-expression')].find(el=>el.dataset.clipIds?.split(' ').includes(id));
 const paragraph=mark?.closest('p')||$('.text')?.children[c.first];if(!paragraph)return;
 (mark||paragraph).scrollIntoView({block:'center',behavior:smooth?'smooth':'auto'});
 paragraph.classList.remove('clip-paragraph-focus');mark?.classList.remove('clip-focus');void paragraph.offsetWidth;
 paragraph.classList.add('clip-paragraph-focus');mark?.classList.add('clip-focus');
 setTimeout(()=>{paragraph.classList.remove('clip-paragraph-focus');mark?.classList.remove('clip-focus')},1150)
}
function clipDetail(i){
 const c=clips[i],a=quoteArticles[c.articleId];if(!a)return;
 $('#definition').innerHTML='<button id="unclip" class="favorite-star" aria-label="Remove saved expression" aria-pressed="true">'+favoriteIcon+'</button><blockquote>'+esc(c.text)+'</blockquote><small>'+esc(a.title)+' · Paragraph '+(c.first+1)+'</small>'+a.paragraphs.slice(c.first,c.last+1).map(p=>'<p>'+esc(p)+'</p>').join('')+'<button class="done" id="readSource">Return to article</button>';
 $('#card').showModal();
 $('#unclip').onclick=()=>{clips.splice(i,1);put('clips',clips);if(!clips.some(x=>x.articleId===a.id)){delete quoteArticles[a.id];put('quoteArticles',quoteArticles)}$('#card').close();render()};
 $('#readSource').onclick=()=>{$('#card').close();view='today';active=a;selected=true;render();requestAnimationFrame(()=>requestAnimationFrame(()=>focusSavedExpression(c,true)))}
}

refresh();setInterval(()=>{if(day!==datestr())refresh()},30000);
