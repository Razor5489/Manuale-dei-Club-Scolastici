
'use strict';
const data=JSON.parse(document.getElementById('book-data').textContent),count=data.pages.length;
const $=id=>document.getElementById(id);
const stage=$('stage'),book=$('book'),viewport=$('viewport'),shell=$('shell'),canvas=$('canvas');
$('pageInput').max=count;
const MOBILE_BREAKPOINT=900;
function safeGetSound(){try{return localStorage.getItem('manuale-club-sound')==='on'}catch{return false}}
function safeSetSound(v){try{localStorage.setItem('manuale-club-sound',v?'on':'off')}catch(e){}}
let single=window.matchMedia(`(max-width:${MOBILE_BREAKPOINT}px)`).matches,current=0,busy=false,zoomed=false,
    soundOn=safeGetSound(),idleTimer=null,audioCtx=null,manualMode=false;
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const isCompact=()=>window.matchMedia(`(max-width:${MOBILE_BREAKPOINT}px)`).matches||viewport.clientWidth<=MOBILE_BREAKPOINT;
const indexPair=n=>single?[-1,n]:n===0?[-1,0]:[n*2-1,n*2<count?n*2:-1];
const last=()=>single?count-1:Math.floor(count/2);
const currentPage=()=>single?current:current===0?0:current*2-1;
const preload=new Map();

function pageKind(i){return data.pages[i]?.kind ?? 'blank'}
function pageTitle(i){return data.pages[i]?.title ?? ''}
function loadImage(i){
  const art=data.pages[i]?.art;
  if(!art)return Promise.resolve();
  if(!preload.has(art)){
    preload.set(art,new Promise(resolve=>{
      const image=new Image();
      image.onload=image.onerror=resolve;
      image.src=art;
    }));
  }
  return preload.get(art);
}
function imageAt(i){
  return document.querySelector(`#folio-${i}`)?.innerHTML ?? '';
}
function setPage(el,i){
  el.innerHTML=imageAt(i);el.classList.toggle('blank',i<0||i>=count);el.dataset.kind=pageKind(i);el.dataset.page=String(i+1)
}
function classes(){
  stage.classList.toggle('single',single);stage.classList.toggle('cover',!single&&current===0);
  stage.classList.toggle('end',!single&&current===last()&&count%2===0);stage.classList.toggle('zoomed',zoomed);shell.classList.toggle('zoomed',zoomed)
}
function controls(){
  const[l,r]=indexPair(current),valid=[l,r].filter(i=>i>=0);
  $('status').textContent=valid.length===2?'Pagine '+(valid[0]+1)+'–'+(valid[1]+1)+' di '+count:'Pagina '+(valid[0]+1)+' di '+count;
  $('pageInput').value=valid[0]+1;
  $('prev').disabled=$('edgePrev').disabled=busy||current===0;$('next').disabled=$('edgeNext').disabled=busy||current===last();
  $('mode').disabled=busy||isCompact();$('zoom').disabled=busy;
  $('mode').textContent=single?'Due pagine':'Una pagina';$('zoom').textContent=zoomed?'Adatta':'Ingrandisci';
  $('zoom').setAttribute('aria-pressed',String(zoomed));$('sound').setAttribute('aria-pressed',String(soundOn));$('sound').textContent=soundOn?'Suono':'Muto';
  $('reading').textContent=valid.map(i=>data.pages[i].text).join('\n\n');
  valid.forEach(i=>{loadImage(i);loadImage(i+1);loadImage(i+2);loadImage(i-1)})
}
function render(){classes();const[l,r]=indexPair(current);setPage($('left'),l);setPage($('right'),r);controls()}
function syncResponsiveMode(){
  const compact=isCompact();
  if(compact&&!single){const p=currentPage();single=true;current=p;render()}
  else if(!compact&&!manualMode&&single){const p=currentPage();single=false;current=p===0?0:Math.floor((p+1)/2);render()}
}
function resize(){
  syncResponsiveMode();stage.classList.toggle('zoomed',zoomed);shell.classList.toggle('zoomed',zoomed);
  const compact=isCompact(),ratio=595.276/841.89,pages=single?1:2,padX=compact?20:96,padY=compact?18:62;
  const availableW=Math.max(180,viewport.clientWidth-padX),availableH=Math.max(250,viewport.clientHeight-padY);
  const fittedPageW=Math.min(availableW/pages,availableH*ratio,760),fittedH=fittedPageW/ratio;
  const scale=zoomed?(compact?1.52:1.62):1,height=fittedH*scale,pageW=height*ratio,stageW=pageW*pages;
  stage.style.setProperty('--height',height+'px');stage.style.setProperty('--width',pageW+'px');
  canvas.style.width=zoomed?Math.max(viewport.clientWidth,stageW+(compact?34:120))+'px':'100%';
  canvas.style.minHeight=zoomed?Math.max(viewport.clientHeight,height+(compact?34:84))+'px':'100%';
  viewport.style.overflow=zoomed?'auto':'hidden'
}
function face(image,back=false){
  const d=document.createElement('div');d.className='face '+(back?'back':'front');d.dataset.kind=pageKind(image);d.innerHTML=imageAt(image);return d
}
function isHeavyTurn(indices){return indices.some(i=>pageKind(i)==='cover'||pageKind(i)==='endpaper')}
function isDividerTurn(indices){return indices.some(i=>pageKind(i)==='divider')}

function makeNoiseBuffer(duration){
  audioCtx=audioCtx||new (window.AudioContext||window.webkitAudioContext)();
  const len=Math.max(1,Math.floor(audioCtx.sampleRate*duration)),buf=audioCtx.createBuffer(1,len,audioCtx.sampleRate),ch=buf.getChannelData(0);
  let smooth=0;for(let i=0;i<len;i++){const white=Math.random()*2-1;smooth=smooth*.82+white*.18;ch[i]=smooth*.78+white*.22}return buf
}
function rustleSound(heavy=false){
  if(!soundOn)return;
  try{
    audioCtx=audioCtx||new (window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==='suspended')audioCtx.resume();
    const duration=(heavy?.28:.21)+Math.random()*.035,src=audioCtx.createBufferSource(),high=audioCtx.createBiquadFilter(),low=audioCtx.createBiquadFilter(),gain=audioCtx.createGain();
    src.buffer=makeNoiseBuffer(duration);src.playbackRate.value=.95+Math.random()*.08;
    high.type='highpass';high.frequency.value=heavy?115:210;high.Q.value=.3;low.type='lowpass';low.frequency.value=heavy?1750:2450;low.Q.value=.4;
    const now=audioCtx.currentTime,peak=heavy?.22:.18;gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(peak,now+.035);
    gain.gain.exponentialRampToValueAtTime(.06,now+duration*.62);gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
    src.connect(high);high.connect(low);low.connect(gain);gain.connect(audioCtx.destination);src.start(now)
  }catch(e){}
}
function settleSound(heavy=false){
  if(!soundOn)return;
  try{
    audioCtx=audioCtx||new (window.AudioContext||window.webkitAudioContext)();
    const osc=audioCtx.createOscillator(),gain=audioCtx.createGain(),now=audioCtx.currentTime;
    osc.type='sine';osc.frequency.setValueAtTime(heavy?92:118,now);osc.frequency.exponentialRampToValueAtTime(heavy?70:88,now+.055);
    gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(heavy?.025:.015,now+.006);gain.gain.exponentialRampToValueAtTime(.0001,now+.07);
    osc.connect(gain);gain.connect(audioCtx.destination);osc.start(now);osc.stop(now+.075)
  }catch(e){}
}
/* Chromium fix: no CSS filter on the rotating 3D leaf; filters can flatten its two faces and reveal mirrored text. */
function turnFrames(forward,heavy=false){
  const s=forward?-1:1;
  if(heavy)return[
    {transform:'rotateY(0deg) translateZ(0) scaleX(1)',offset:0},
    {transform:`rotateY(${s*18}deg) translateZ(3px) scaleX(.999)`,offset:.18},
    {transform:`rotateY(${s*78}deg) translateZ(13px) scaleX(.992)`,offset:.48},
    {transform:`rotateY(${s*145}deg) translateZ(7px) scaleX(.997)`,offset:.82},
    {transform:`rotateY(${s*180}deg) translateZ(0) scaleX(1)`,offset:1}
  ];
  return[
    {transform:'rotateY(0deg) translateZ(0) scaleX(1) skewY(0deg)',offset:0},
    {transform:`rotateY(${s*20}deg) translateZ(4px) scaleX(.998) skewY(${s*.12}deg)`,offset:.14},
    {transform:`rotateY(${s*65}deg) translateZ(17px) scaleX(.985) skewY(${s*.38}deg)`,offset:.38},
    {transform:`rotateY(${s*103}deg) translateZ(25px) scaleX(.968) skewY(${s*.52}deg)`,offset:.56},
    {transform:`rotateY(${s*151}deg) translateZ(9px) scaleX(.991) skewY(${s*.22}deg)`,offset:.83},
    {transform:`rotateY(${s*180}deg) translateZ(0) scaleX(1) skewY(0deg)`,offset:1}
  ]
}
async function turnTo(target){
  target=Math.max(0,Math.min(last(),target));if(busy||target===current)return;
  busy=true;controls();
  const forward=target>current,[ol,or]=indexPair(current),[nl,nr]=indexPair(target),involved=[ol,or,nl,nr].filter(i=>i>=0);
  const heavy=isHeavyTurn(involved),divider=isDividerTurn(involved);rustleSound(heavy);
  await Promise.all([loadImage(nl),loadImage(nr)]);
  if(reduce.matches){current=target;busy=false;render();resize();settleSound(heavy);return}
  const leaf=document.createElement('div');leaf.className='leaf '+(forward?'forward':'backward');leaf.dataset.kind=heavy?'cover':divider?'divider':'paper';
  if(single){setPage($('right'),nr);leaf.append(face(or),face(nr,true))}
  else{
    if(forward){setPage($('left'),ol);setPage($('right'),nr);leaf.append(face(or),face(nl,true))}
    else{setPage($('left'),nl);setPage($('right'),or);leaf.append(face(ol),face(nr,true))}
    const was=current;current=target;classes();current=was
  }
  book.append(leaf);
  const duration=heavy?650:divider?580:500;
  const motion=leaf.animate(turnFrames(forward,heavy),{duration,easing:heavy?'cubic-bezier(.22,.58,.20,1)':'cubic-bezier(.18,.67,.18,1)',fill:'forwards'});
  try{await motion.finished}catch(e){}
  current=target;leaf.remove();busy=false;render();resize();viewport.scrollTop=0;settleSound(heavy);wake()
}
const next=()=>turnTo(current+1),prev=()=>turnTo(current-1);
$('next').onclick=$('edgeNext').onclick=next;$('prev').onclick=$('edgePrev').onclick=prev;
function goPage(n){n=Math.max(0,Math.min(count-1,n));return turnTo(single?n:n===0?0:Math.floor((n+1)/2))}
$('jump').onsubmit=e=>{e.preventDefault();const n=Number($('pageInput').value);if(Number.isFinite(n))goPage(n-1)};
$('mode').onclick=()=>{if(busy||isCompact())return;const p=currentPage();manualMode=true;single=!single;current=single?p:p===0?0:Math.floor((p+1)/2);render();resize()};
$('zoom').onclick=()=>{zoomed=!zoomed;resize();controls();if(!zoomed)viewport.scrollTo({top:0,left:0});else viewport.scrollTo({top:0,left:Math.max(0,(canvas.scrollWidth-viewport.clientWidth)/2),behavior:'smooth'})};
$('sound').onclick=()=>{soundOn=!soundOn;safeSetSound(soundOn);controls();wake()};
$('full').onclick=async()=>{try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen();else await document.exitFullscreen()}catch{$('full').title='Schermo intero non disponibile'}};
for(const chapter of data.chapters){const op=document.createElement('option');op.value=chapter.page;op.textContent=chapter.title;$('chapters').append(op)}
$('chapters').onchange=e=>{if(e.target.value!=='')goPage(Number(e.target.value)-1);e.target.value=''};
document.addEventListener('keydown',e=>{
  wake();if(['INPUT','SELECT','TEXTAREA'].includes(document.activeElement.tagName))return;
  if(e.key==='ArrowRight'||e.key==='PageDown'){e.preventDefault();next()}if(e.key==='ArrowLeft'||e.key==='PageUp'){e.preventDefault();prev()}
  if(e.key==='Home'){e.preventDefault();turnTo(0)}if(e.key==='End'){e.preventDefault();turnTo(last())}
  if(e.key.toLowerCase()==='f'&&!e.ctrlKey&&!e.metaKey){$('full').click()}
});
let swipe=null;
book.addEventListener('touchstart',e=>{wake();const t=e.changedTouches[0];swipe={x:t.clientX,y:t.clientY}},{passive:true});
book.addEventListener('touchend',e=>{if(!swipe||zoomed){swipe=null;return;}const t=e.changedTouches[0],dx=t.clientX-swipe.x,dy=t.clientY-swipe.y;if(Math.abs(dx)>42&&Math.abs(dx)>Math.abs(dy)*1.3){dx<0?next():prev()}swipe=null},{passive:true});
function wake(){shell.classList.remove('idle');clearTimeout(idleTimer);idleTimer=setTimeout(()=>{if(!shell.contains(document.activeElement)||document.activeElement===document.body)shell.classList.add('idle')},4500)}
['mousemove','mousedown','touchstart','wheel'].forEach(ev=>document.addEventListener(ev,wake,{passive:true}));
let resizeTimer=null;window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(resize,80)});document.addEventListener('fullscreenchange',resize);
render();resize();wake();

/* Codex Defensionis - single-page turns share the left binding in both directions. */
(() => {
  'use strict';
  if (window.__arsSinglePageTurn || typeof window.turnTo !== 'function') return;
  window.__arsSinglePageTurn = true;
  const originalTurnTo = window.turnTo;

  window.turnTo = async function (target) {
    if (!single || reduce.matches) return originalTurnTo(target);
    target = Math.max(0, Math.min(last(), target));
    if (busy || target === current) return;

    const previous = current;
    const forward = target > previous;
    const involved = [previous, target];
    const heavy = isHeavyTurn(involved);
    const divider = isDividerTurn(involved);
    let leaf = null;
    busy = true;
    controls();
    rustleSound(heavy);
    try {
      await loadImage(target);
      // Una sola faccia: il foglio non oltrepassa il bordo della pagina.
      setPage($('right'), forward ? target : previous);
      leaf = document.createElement('div');
      leaf.className = 'leaf ' + (forward ? 'forward' : 'backward');
      // Returning a page retraces the forward turn around the same binding.
      leaf.style.transformOrigin = 'left center';
      leaf.dataset.kind = heavy ? 'cover' : divider ? 'divider' : 'paper';
      leaf.append(face(forward ? previous : target));
      book.append(leaf);

      const frames = forward ? [
        {transform:'rotateY(0deg) translateZ(0)', opacity:1, offset:0},
        {transform:'rotateY(-32deg) translateZ(2px)', opacity:1, offset:0.38},
        {transform:'rotateY(-72deg) translateZ(1px)', opacity:1, offset:0.78},
        {transform:'rotateY(-89.7deg) translateZ(0)', opacity:0, offset:1}
      ] : [
        {transform:'rotateY(-89.7deg) translateZ(0)', opacity:0, offset:0},
        {transform:'rotateY(-72deg) translateZ(1px)', opacity:1, offset:0.22},
        {transform:'rotateY(-32deg) translateZ(2px)', opacity:1, offset:0.62},
        {transform:'rotateY(0deg) translateZ(0)', opacity:1, offset:1}
      ];
      const duration = heavy ? 650 : divider ? 580 : 500;
      const motion = leaf.animate(frames, {
        duration, easing:'cubic-bezier(.18,.67,.18,1)', fill:'forwards'
      });
      try { await motion.finished; } catch (_) {}
    } finally {
      current = target;
      if (leaf) leaf.remove();
      busy = false;
      render();
      resize();
      viewport.scrollTop=0;
      settleSound(heavy);
      wake();
    }
  };
})();

/* Reading refinements. Page artwork and editorial text remain authoritative. */
(() => {
  'use strict';
  const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
  const save = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };
  const folio = i => data.pages[i]?.folio || String(i + 1);
  const title = i => data.pages[i]?.title || pageTitle(i);
  let selectedPage = null;
  const activePage = () => indexPair(current).includes(selectedPage) ? selectedPage : currentPage();
  const bookmarkKey = 'manuale-club-bookmarks-v2';
  const positionKey = 'manuale-club-last-page-v2';
  const oldBookmarks = read('manuale-club-bookmarks', []);
  // The two Blink folios were inserted immediately before the Herbology chapter.
  const migratePage = i => Number.isInteger(i) && i >= 9 ? i + 2 : i;
  const migrated = Array.isArray(oldBookmarks) ? oldBookmarks.map(migratePage) : [];
  let bookmarks = read(bookmarkKey, migrated);
  if (!Array.isArray(bookmarks)) bookmarks = [];
  bookmarks = bookmarks.filter(i => Number.isInteger(i) && i >= 0 && i < count);
  const tools = document.querySelector('.tools');
  const indexButton = document.createElement('button');
  indexButton.id = 'open-index'; indexButton.textContent = 'Indice & ricerca';
  indexButton.setAttribute('aria-haspopup','dialog'); tools.prepend(indexButton);
  const bookmark = document.createElement('button');
  bookmark.id = 'bookmark-page'; bookmark.textContent = 'Segna pagina'; tools.append(bookmark);
  const options = document.createElement('details'); options.className = 'reader-options';
  options.innerHTML = '<summary>Opzioni</summary><div class="options-content"></div>';
  tools.append(options);
  const moveOptions = () => {
    for (const selector of ['#sound','#full']) {
      const el = document.querySelector(selector);
      if (el && el.parentElement !== options.lastElementChild) options.lastElementChild.append(el);
    }
  };
  moveOptions();
  const dialog = document.createElement('dialog'); dialog.id = 'reader-index';
  dialog.innerHTML = '<div class="index-heading"><div><small>TABULA MATERIARUM</small><h2>Il tuo volume</h2></div><button id="close-index" aria-label="Chiudi indice">×</button></div><label for="book-search">Cerca un incantesimo, una pianta o una pozione</label><input type="search" id="book-search" placeholder="Es. Portus, Elleboro, Veraverto…"><div class="index-filters"><button id="show-all" aria-pressed="true">Tutto il volume</button><button id="show-saved" aria-pressed="false">Segnalibri</button></div><p id="search-count" role="status"></p><nav id="index-results" aria-label="Pagine del volume"></nav>';
  document.body.append(dialog);
  const search = $('book-search'); let savedOnly = false;
  const normalized = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const results = () => {
    const query = normalized(search.value.trim()); const list = $('index-results'); list.replaceChildren();
    data.pages.forEach((page,i) => {
      if (savedOnly && !bookmarks.includes(i)) return;
      if (query && !normalized(page.text+' '+folio(i)).includes(query)) return;
      const button = document.createElement('button'); button.className = 'index-entry';
      const name = document.createElement('span'); name.textContent = title(i);
      const number = document.createElement('small'); number.textContent = folio(i);
      button.append(name,number); button.onclick = () => { dialog.close(); goPage(i); };
      list.append(button);
    });
    $('search-count').textContent = list.children.length ? `${list.children.length} ${list.children.length===1?'pagina':'pagine'}${savedOnly ? (list.children.length===1?' segnata':' segnate') : ''}` : 'Nessuna pagina trovata.';
  };
  const openIndex = () => { results(); dialog.showModal(); search.focus(); };
  indexButton.onclick = openIndex; $('close-index').onclick = () => dialog.close();
  dialog.addEventListener('click', e => {if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
  dialog.addEventListener('keydown', e => e.stopPropagation());
  dialog.addEventListener('close', () => indexButton.focus());
  search.oninput = results;
  $('show-all').onclick = () => { savedOnly=false; $('show-all').setAttribute('aria-pressed','true');$('show-saved').setAttribute('aria-pressed','false');results(); };
  $('show-saved').onclick = () => { savedOnly=true; $('show-all').setAttribute('aria-pressed','false');$('show-saved').setAttribute('aria-pressed','true');results(); };
  const tabs = document.createElement('nav'); tabs.className = 'ribbon-tabs'; tabs.setAttribute('aria-label','Segnalibri dei capitoli');
  const sections = data.sections;
  sections.forEach(([label,page],i) => {
    const b=document.createElement('button');b.textContent=label;b.title=title(page);b.setAttribute('aria-label',label+' · '+title(page));b.dataset.page=page;
    b.onclick=()=>goPage(page);tabs.append(b);
  });
  stage.append(tabs);
  const baseControls = window.controls;
  window.controls = function (...args) {
    baseControls.apply(this,args);
    const visible=indexPair(current).filter(i=>i>=0&&i<count);
    $('status').textContent=(visible.length===2?'Pagine ':'Pagina ')+visible.map(folio).join(' · ');
    $('status').title='Posizione nel lettore: '+visible.map(i=>i+1).join('–')+' di '+count;
    if(document.activeElement!==$('pageInput'))$('pageInput').value=folio(visible[0]);
    const marked=bookmarks.includes(activePage());bookmark.textContent=marked?'Pagina segnata':'Segna pagina';bookmark.setAttribute('aria-pressed',String(marked));bookmark.title='Segnalibro: pagina '+folio(activePage());bookmark.disabled=busy;
    const p=activePage(); let active=0;sections.forEach((s,i)=>{if(p>=s[1])active=i;});
    [...tabs.children].forEach((b,i)=>{b.disabled=busy;b.setAttribute('aria-current',i===active&&p>=1?'page':'false');});
    if(!busy)save(positionKey,activePage());
  };
  const input=$('pageInput');input.type='text';input.removeAttribute('min');input.removeAttribute('max');input.setAttribute('aria-label','Numero stampato sulla pagina');input.title='Numero stampato nel libro';
  const canonical=s=>String(s).trim().toUpperCase().replace(/^0+(?=\d)/,'');
  $('jump').onsubmit=e=>{e.preventDefault();const n=data.pages.findIndex((_,i)=>canonical(folio(i))===canonical(input.value));if(n<0){input.setCustomValidity('Inserisci un numero stampato nel libro.');input.reportValidity();}else{input.setCustomValidity('');goPage(n);}};
  input.oninput=()=>input.setCustomValidity('');
  bookmark.onclick=()=>{const p=activePage();bookmarks=bookmarks.includes(p)?bookmarks.filter(i=>i!==p):[...bookmarks,p];save(bookmarkKey,bookmarks);controls();};
  // Long jumps crossfade once; adjacent pages retain their paper turn.
  window.goPage = async function(n) {
    n=Math.max(0,Math.min(count-1,n));const target=single?n:n===0?0:Math.floor((n+1)/2);
    if(busy)return;
    selectedPage=n;
    if(target===current){controls();return;}
    if(Math.abs(target-current)===1)return turnTo(target);
    busy=true;controls();
    try {
      await Promise.all(indexPair(target).map(loadImage));
      current=target;render();
      if(!reduce.matches)await book.animate([{opacity:.35},{opacity:1}],{duration:180,easing:'ease-out'}).finished;
    } catch {} finally {busy=false;render();wake();viewport.scrollTo({top:0,left:0});}
  };
  // A single page uses the available width on small screens, with native vertical scroll.
  const baseResize=window.resize;
  window.resize=function(){
    baseResize();
    if(isCompact()&&!zoomed){const w=Math.max(180,viewport.clientWidth-36);stage.style.setProperty('--width',w+'px');stage.style.setProperty('--height',(w*841.89/595.276)+'px');canvas.style.minHeight=(w*841.89/595.276+52)+'px';viewport.style.overflow='auto';}
  };
  $('mode').onclick=()=>{if(busy||isCompact())return;const p=activePage();manualMode=true;single=!single;current=single?p:p===0?0:Math.floor((p+1)/2);render();resize();};
  const saved=read(positionKey,migratePage(read('manuale-club-last-page',0)));
  if(Number.isInteger(saved)&&saved>0&&saved<count){selectedPage=saved;current=single?saved:Math.floor((saved+1)/2);}
  function linkedPage(){
    const hash=location.hash.slice(1);
    const number=hash.match(/^p=(\d+)$/);
    if(number)return Math.min(count-1,Number(number[1]));
    if(!hash)return null;
    const i=data.pages.findIndex(page=>page.slug===hash);
    return i<0?null:i;
  }
  const linked=linkedPage();
  if(linked!==null){
    selectedPage=linked;
    current=single?linked:linked===0?0:Math.floor((linked+1)/2);
  }
  window.addEventListener('hashchange',()=>{
    const page=linkedPage();
    if(page!==null)goPage(page);
  });
  render();resize();
})();

