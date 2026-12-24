import {icon} from './icons.js';
import {catalog,tools,defaults} from './tools.js';
import {transform,maxBytes} from './engine.js';

const $=id=>document.getElementById(id);
const input=$('input'), output=$('output'), dialog=$('dialog');
const wide=matchMedia('(min-width: 981px)');
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const encode=new TextEncoder();
const bytes=s=>encode.encode(s).length;
const count=n=>n.toLocaleString('en-US');
const size=n=>count(n)+(n===1?' byte':' bytes');
const click=(id,handler)=>$(id).addEventListener('click',handler);
const pressed=(node,on)=>node.setAttribute('aria-pressed',String(on));
const clean=s=>s.replace(/\r\n?/g,'\n');
const storageKey='dx.preview.preferences.v2';
let prefs={};
try{prefs=JSON.parse(localStorage.getItem(storageKey))||{}}catch{}
let favorites=new Set((Array.isArray(prefs.favorites)?prefs.favorites:[]).filter(id=>Object.hasOwn(catalog,id)));
let auto=prefs.auto!==false, light=prefs.light===true, keepHistory=prefs.history!==false;
let sequence=0,history=[],active,spaces=[],expanded,notification;
let timer,worker,deadline,generation=0;
const current=()=>catalog[active.id];
function notify(message){
  clearTimeout(notification);
  $('toast').textContent=message;
  notification=setTimeout(()=>$('toast').textContent='',2700);
}
function save(){
  try{localStorage.setItem(storageKey,JSON.stringify({auto,light,history:keepHistory,favorites:[...favorites],font:prefs.font}))}
  catch{notify('Preferences will last for this tab only.')}
}
function openDialog(title,markup){
  $('dialogTitle').textContent=title;
  $('modal').innerHTML=markup;
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
  $('modal').querySelector('input[type=search]')?.focus();
}
function closeDialog(){
  dialog.close();
  $('modal').replaceChildren();
}
function applyPrefs(){
  document.documentElement.classList.toggle('light',light);
  document.documentElement.dataset.font=['13','14','15','16','18'].includes(prefs.font)?prefs.font:'15';
  $('theme').innerHTML=icon(light?'moon':'sun');
  $('theme').title=light?'Dark theme':'Light theme';
  $('auto').setAttribute('aria-checked',String(auto));
  $('run').hidden=auto;
  refreshEditors();
}
function blank(id='base64'){
  return {name:'Workspace '+(++sequence),id,value:'',mode:0,options:defaults(catalog[id]),result:'',raw:null,fileName:'',sample:false,wrap:[true,true],config:false,valid:false};
}
function newSpace(id='base64',sample=false){
  if(spaces.length>=10)return notify('Close a workspace to add another. The limit is 10.');
  const w=blank(id);
  if(sample){w.sample=true;w.value=catalog[id].sample}
  spaces.push(w);
  showSpace(w);
}
function showSpace(w){
  active=w;
  $('spaceName').textContent=w.name;
  input.value=w.value;
  input.readOnly=!!w.raw;
  input.placeholder=w.id==='uuid'?'Enter a quantity from 1 to 1,000…':'Paste text or drop a file here…';
  for(const area of [input,output])area.scrollTop=area.scrollLeft=0;
  $('encoding').textContent=w.raw?'File':'UTF-8';
  renderTool();
  applyPrefs();
  queue(w.sample||w.valid);
}
function switchTool(id,opts={}){
  if(!Object.hasOwn(catalog,id))return;
  const w=active;
  const sample=opts.value===undefined&&(w.sample||(!w.value&&!w.raw));
  const value=opts.value??(sample?catalog[id].sample:w.raw?'':w.value);
  const fileName=!w.raw&&!sample&&value===w.value?w.fileName:'';
  Object.assign(w,{id,value,mode:opts.mode??0,options:opts.options??defaults(catalog[id]),config:['regex','case'].includes(id),raw:null,fileName,sample,valid:false});
  if(opts.sample!==undefined)w.sample=opts.sample;
  closeDialog();
  toggleNav(false);
  showSpace(w);
  if(opts.run)queue(true);
}
function toggleNav(open){
  if(wide.matches){
    if(open===false)return;
    document.body.classList.toggle('collapsed');
    $('nav').setAttribute('aria-expanded',String(!document.body.classList.contains('collapsed')));
  }else{
    const state=open??!document.body.classList.contains('drawer');
    document.body.classList.toggle('drawer',state);
    $('shade').hidden=!state;
    $('nav').setAttribute('aria-expanded',String(state));
    $('sidebar').inert=!state;
    if(state)$('search').focus();
  }
}
function onWidth(){
  document.body.classList.remove('collapsed','drawer');
  $('shade').hidden=true;
  $('sidebar').inert=!wide.matches;
  $('nav').setAttribute('aria-expanded',String(wide.matches));
  $('nav').innerHTML=icon(wide.matches?'panel':'menu');
}
function renderNavigation(){
  $('groups').innerHTML=Array.from(new Set(tools.map(t=>t.category)),category=>`
    <details open><summary>${category}${icon('down')}</summary>
    ${tools.filter(t=>t.category===category).map(t=>`<button data-tool="${t.id}">${icon(t.icon)}${t.name}</button>`).join('')}</details>`).join('');
}
function markFavorites(){
  $('favCount').textContent=favorites.size;
  pressed($('star'),favorites.has(active.id));
  $('star').title=favorites.has(active.id)?'Remove from favorites':'Add to favorites';
  for(const button of $('groups').querySelectorAll('button')){
    button.classList.toggle('pinned',favorites.has(button.dataset.tool));
  }
}
function renderTool(){
  const t=current();
  $('title').textContent=t.name;
  document.title=t.name+' · DecoderX Pro';
  $('category').textContent=t.category;
  $('description').textContent=t.description;
  $('swap').hidden=t.modes.length<2;
  $('options').hidden=!t.options.length;
  $('options').previousElementSibling.hidden=!t.options.length;
  $('modes').innerHTML=t.modes.map((name,i)=>`<button data-mode="${i}" aria-pressed="${i===active.mode}">${icon(t.modes.length===1?'bolt':i?'left':'arrow')}${name}</button>`).join('');
  const currentButton=$('groups').querySelector('[data-tool="'+t.id+'"]');
  $('groups').querySelector('[aria-current]')?.removeAttribute('aria-current');
  currentButton.setAttribute('aria-current','true');
  currentButton.parentElement.open=true;
  if(wide.matches){
    const nav=$('groups'),y=currentButton.getBoundingClientRect(),box=nav.getBoundingClientRect();
    if(y.top<box.top||y.bottom>box.bottom)nav.scrollTop+=y.top-box.top-70;
  }
  markFavorites();
  renderOptions();
  $('quickList').innerHTML=['url','json','sha256','hex','base64'].filter(id=>id!==t.id).slice(0,4).map(id=>{
    const tool=catalog[id];
    return `<button data-tool="${id}"><span class="tile">${icon(tool.icon)}</span>${tool.name}${icon('upRight')}</button>`;
  }).join('');
}
function renderOptions(){
  const t=current();
  $('config').hidden=!active.config||!t.options.length;
  $('options').setAttribute('aria-expanded',String(!$('config').hidden));
  $('config').innerHTML=t.options.map(([key,label,values])=>{
    const v=active.options[key];
    if(Array.isArray(values))return `<label>${label}<select data-opt="${key}">${values.map(a=>`<option ${v===a?'selected':''}>${a}</option>`).join('')}</select></label>`;
    if(typeof values==='object')return `<label>${label}<input type="text" data-opt="${key}" value="${esc(v)}" autocomplete="off" maxlength="512"></label>`;
    return `<label><input data-opt="${key}" type="checkbox" ${v?'checked':''}>${label}</label>`;
  }).join('')+'<button id="reset">Reset</button>';
  click('reset',()=>{active.options=defaults(t);renderOptions();queue()});
}
function highlight(s){
  let out='',offset=0;
  for(const match of s.matchAll(/"(?:[^"\\]|\\.)*"|\b(?:false|null|true)\b|-?\b\d+(?:\.\d+)?/g)){
    const token=match[0];
    const kind=token[0]==='"'?/^\s*:/.test(s.slice(match.index+token.length,match.index+token.length+256))?'field':'literal':'constant';
    out+=esc(s.slice(offset,match.index))+'<span class="'+kind+'">'+esc(token)+'</span>';
    offset=match.index+token.length;
  }
  return out+esc(s.slice(offset))+'\n';
}
function syncScroll(area){
  const gutter=area.parentNode.querySelector('.gutter');
  gutter.scrollTop=area.scrollTop;
  if(area===input){
    $('syntax').scrollTop=area.scrollTop;
    $('syntax').scrollLeft=area.scrollLeft;
  }
}
const measure=document.createElement('canvas').getContext('2d');
function updateEditor(area){
  const isIn=area===input, prefix=isIn?'in':'out',s=area.value;
  const wrap=active.wrap[isIn?0:1];
  const paint=isIn&&s.length<40000&&/^\s*[\[{]/.test(s)&&!active.raw;
  area.classList.toggle('nowrap',!wrap);
  area.classList.toggle('paint',paint);
  if(isIn){
    $('syntax').classList.toggle('nowrap',!wrap);
    $('syntax').innerHTML=paint?highlight(s):'';
  }
  const gutter=area.parentNode.querySelector('.gutter');
  const style=getComputedStyle(area);
  measure.font=style.fontSize+' '+style.fontFamily;
  const length=Math.max(1,Math.floor((area.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight))/measure.measureText('0').width));
  const lines=s.split('\n',5000);
  gutter.textContent=lines.map((line,i)=>{
    const rows=wrap?Math.min(2000,Math.max(1,Math.ceil(line.replaceAll('\t','  ').length/length))):1;
    return i+1+'\n'.repeat(rows-1);
  }).join('\n')+'\n';
  pressed($(prefix+'Wrap'),wrap);
  let chars=s.length;
  for(let i=0;i<s.length;i++)if(s.codePointAt(i)>65535){chars--;i++}
  $(prefix+'Count').textContent=isIn&&active.raw?size(active.raw.byteLength):count(chars)+(chars===1?' char':' chars')+'  ·  '+size(bytes(s));
  syncScroll(area);
}
function refreshEditors(){
  if(!active)return;
  updateEditor(input);updateEditor(output);
}
function remember(w){
  if(!keepHistory||w.raw||w.fileName||w.sample||!w.value||w.value.length>65536)return;
  const item={id:w.id,value:w.value,mode:w.mode,options:{...w.options},time:new Date()};
  const last=history[0];
  if(last&&last.id===w.id&&last.mode===w.mode&&item.time-last.time<3000)history.shift();
  history.unshift(item);history.length=Math.min(20,history.length);
}
function cancel(){
  generation++;
  worker?.terminate();worker=null;
  clearTimeout(deadline);clearTimeout(timer);
}
function updateResult({value='',error='',elapsed,pending='',valid=false}={}){
  active.result=value;
  active.valid=valid;
  output.value=error||value;
  output.classList.toggle('error',!!error);
  $('status').textContent=error?'Check input':pending;
  $('elapsed').textContent=valid?Math.max(0.1,elapsed).toFixed(1)+' ms':'';
  $('elapsed').hidden=!valid;
  $('copy').disabled=$('download').disabled=!valid;
  $('next').disabled=!valid||bytes(value)>maxBytes;
  $('swap').disabled=$('next').disabled||active.raw!==null;
  updateEditor(output);
}
function queue(force=false){
  cancel();
  const w=active,jobId=generation;
  updateEditor(input);
  $('clear').disabled=!w.value&&!w.raw;
  if(!w.value&&!w.raw){updateResult();return}
  if(!force&&!auto){updateResult({pending:'Ready to run'});return}
  if(bytes(w.value)>maxBytes){updateResult({error:'Text exceeds 1 MB. Use a smaller input.'});return}
  updateResult({pending:'Processing…'});
  timer=setTimeout(()=>{
    const job={id:w.id,value:w.value,raw:w.raw,options:w.options,mode:w.mode};
    const done=data=>{
      if(jobId!==generation)return;
      clearTimeout(deadline);
      worker?.terminate();worker=null;
      if(!data.error)remember(w);
      updateResult({...data,valid:!data.error});
    };
    if(!['regex','diff','gzip','deflate'].includes(w.id)&&!w.raw&&w.value.length<8192){
      const start=performance.now();
      transform(job).then(value=>done({value,elapsed:performance.now()-start})).catch(e=>done({error:e instanceof URIError?'Invalid URL escape sequence. Check the percent escapes.':e.message.slice(0,260)}));
    }else{
      worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'});
      worker.onmessage=e=>done(e.data);
      worker.onerror=()=>done({error:'The background task could not run. Reload this page to retry.'});
      deadline=setTimeout(()=>done({error:'Operation stopped after 5 seconds. Try a smaller input or simpler expression.'}),5000);
      worker.postMessage(job);
    }
  },force?0:160);
}
function replace(value,{sample=false,raw=null,fileName='',force=false}={}){
  active.sample=sample;
  active.raw=raw;
  active.fileName=fileName;
  input.readOnly=!!raw;
  $('encoding').textContent=raw?'File':'UTF-8';
  input.value=value;
  active.value=input.value;
  input.scrollTop=input.scrollLeft=0;
  queue(force);
}
async function sample(mode=active.mode){
  const w=active,t=current();
  let value=t.sample;
  if(mode===1){
    try{value=await transform({id:t.id,value,mode:0,options:w.options})}
    catch(e){return notify(e.message)}
  }
  if(active===w&&w.id===t.id&&mode===active.mode)replace(value,{sample:true,force:true});
}
function chooseMode(mode){
  if(mode===active.mode){
    if(current().modes.length===1)queue(true);
    return;
  }
  active.mode=mode;
  renderTool();
  if(active.sample)sample(mode);
  else queue();
}
function swap(){
  if($('swap').disabled)return;
  const w=active;
  const result=w.result,mode=w.mode;
  if(current().modes.length===2)w.mode=1-mode;
  renderTool();
  replace(result,{force:true});

}


function detect(){
  const s=active.value.trim();
  if(!s||active.raw)return [];
  const ids=[];
  if(/^[{[]/.test(s))try{JSON.parse(s);ids.push('json')}catch{}
  if(/^https?:\/\//i.test(s))ids.push('query');
  if(/%[a-f\d]{2}/i.test(s))ids.push('url');
  if(/\\u[a-f\d]{4}/i.test(s))ids.push('unicode');
  if(/&(#\d+|#x[\da-f]+|[a-z]+);/i.test(s))ids.push('html');
  if(/^-?(\d{10}|\d{13})$/.test(s))ids.push('epoch');
  if(/^([01]{8}\s*)+$/.test(s))ids.push('binary');
  const compact=s.replace(/\s/g,'');
  if(/^[a-f\d]+$/i.test(compact)&&compact.length%2===0)ids.push('hex');
  if(/^[a-z2-7]+=*$/i.test(compact)&&compact.length%8===0)ids.push('base32');
  if(/^[a-z\d+/]+={0,2}$/i.test(compact)&&compact.length>=4&&compact.length%4!==1)ids.push('base64');
  if(/^[\w-]+={0,2}$/i.test(compact)&&/[-_]/.test(compact))ids.push('base64url');
  if(/^[.\/\s-]+$/.test(s))ids.push('morse');
  if(s.includes(',')&&s.includes('\n'))ids.push('csv');
  return ids;
}
function picker(kind='all'){
  const titles={all:'All tools',fav:'Favorites',detect:'Possible formats',next:'Use output as input'};
  let list=kind==='fav'?Array.from(favorites):kind==='detect'?detect():tools.map(t=>t.id);
  const empty=kind==='fav'?'Select the star next to a tool to save it here.':kind==='detect'?'No format recognized. Try another sample or choose a tool manually.':'No matching tools.';
  openDialog(titles[kind],(kind==='detect'?'<p>Suggestions are based on text patterns. Choose a format to try it.</p>':
    `<label class="searchBox">${icon('search')}<input type="search" id="query" aria-label="Search tools" placeholder="Search by name or function…" autocomplete="off"></label>`)+'<div id="results"></div>');
  let cursor=0;
  function draw(){
    const q=$('query')?.value.toLowerCase().trim()||'';
    const filtered=list.map(id=>catalog[id]).filter(t=>[t.id,t.name,t.category,t.description].join(' ').toLowerCase().includes(q));
    $('results').innerHTML=filtered.map((t,i)=>`<button data-pick="${t.id}" class="${i===0?'selected':''}">${icon(t.icon)}<span>${t.name}</span><small>${t.category}</small>${icon('right')}</button>`).join('')||'<p>'+empty+'</p>';
    $('results').scrollTop=0;cursor=0;
  }
  draw();
  if($('query')){
    $('query').oninput=draw;
    $('query').onkeydown=e=>{
      const nodes=[...$('results').children];
      if(!nodes[0]?.dataset.pick)return;
      if(e.key==='Enter')nodes[cursor].click();
      if(!['ArrowDown','ArrowUp'].includes(e.key))return;
      e.preventDefault();
      nodes[cursor].classList.remove('selected');
      cursor=(cursor+(e.key==='ArrowDown'?1:-1)+nodes.length)%nodes.length;
      nodes[cursor].classList.add('selected');
      nodes[cursor].scrollIntoView({block:'nearest'});
    };
  }
  $('results').onclick=e=>{
    const id=e.target.closest('button')?.dataset.pick;
    if(!id)return;
    if(kind==='next')switchTool(id,{value:active.result,run:true});
    else if(kind==='detect'){
      const options=defaults(catalog[id]);
      if(id==='epoch'&&active.value.trim().length===13)options.unit='Milliseconds';
      switchTool(id,{value:active.value,mode:catalog[id].category==='Encoding'?1:0,options,run:true});
    }else switchTool(id);
  };
}
function historyDialog(){
  openDialog('History',`<p>${keepHistory?'Recent text conversions stay in this tab. Samples, files and inputs over 64K characters are excluded.':'History is off. Enable it in Settings.'}</p>
    <div class="rows">${history.map((h,i)=>`<button data-history="${i}">${icon(catalog[h.id].icon)}<span>${catalog[h.id].name} · ${catalog[h.id].modes[h.mode]}<small>${esc(h.value.slice(0,54))}</small></span><small>${h.time.toLocaleTimeString()}</small></button>`).join('')||'<p>No conversions saved.</p>'}</div>
    ${history.length?'<button id="wipe" class="secondary">Clear history</button>':''}`);
  if($('wipe'))click('wipe',()=>{history=[];historyDialog()});
  $('modal').querySelectorAll('[data-history]').forEach(b=>b.onclick=()=>{
    const h=history[+b.dataset.history];switchTool(h.id,{...h,options:{...h.options},run:true});
  });
}
function manage(){
  openDialog('Workspaces',`<div class="rows">${spaces.map((w,i)=>`<div class="wrow">
    <button data-index="${i}">${icon(catalog[w.id].icon)}<span>${esc(w.name)}<small>${catalog[w.id].name}</small></span>${w===active?icon('check'):''}</button>
    <button data-rename="${i}" aria-label="Rename workspace">${icon('pen')}</button>
    <button data-remove="${i}" aria-label="Close workspace">${icon('close')}</button></div>`).join('')}</div>
    <button class="secondary" id="create">${icon('plus')}New workspace</button>`);
  click('create',()=>{closeDialog();newSpace()});
  $('modal').querySelectorAll('[data-index]').forEach(b=>b.onclick=()=>{closeDialog();showSpace(spaces[+b.dataset.index])});
  $('modal').querySelectorAll('[data-rename]').forEach(b=>b.onclick=()=>{
    const w=spaces[+b.dataset.rename];
    openDialog('Rename workspace','<input id="rename" type="text" maxlength="32" aria-label="Workspace name"><button id="commit" class="solid">Save name</button>');
    $('rename').value=w.name;$('rename').select();
    click('commit',()=>{const name=$('rename').value.trim();if(name){w.name=name;$('spaceName').textContent=active.name;manage()}});
    $('rename').onkeydown=e=>{if(e.key==='Enter')$('commit').click()};
  });
  $('modal').querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{
    const i=+b.dataset.remove,w=spaces[i];
    const remove=()=>{
      spaces.splice(i,1);
      if(!spaces.length)newSpace();
      else if(w===active)showSpace(spaces[Math.max(0,i-1)]);
      manage();
    };
    if(!w.value||w.sample)return remove();
    openDialog('Close '+w.name+'?','<p>Unsaved content in this workspace will be lost.</p><button id="discard" class="secondary">Close workspace</button>');
    click('discard',remove);
  });
}
function settings(){
  openDialog('Settings',`<div class="preferences">
    <label>Editor font size<select id="fontSize">${[13,14,15,16,18].map(n=>`<option value="${n}" ${n===+(prefs.font||15)?'selected':''}>${n} px</option>`).join('')}</select></label>
    <label>Light theme<input type="checkbox" id="isLight" ${light?'checked':''}></label>
    <label>Run automatically<input type="checkbox" id="instant" ${auto?'checked':''}></label>
    <label>Keep history in this tab<input type="checkbox" id="remember" ${keepHistory?'checked':''}></label>
    <p>Turning off history clears previous entries. Only favorites and preferences persist after a reload.</p></div>`);
  $('fontSize').onchange=e=>{prefs.font=e.target.value;applyPrefs();save()};
  $('isLight').onchange=()=>$('theme').click();
  $('instant').onchange=()=>$('auto').click();
  $('remember').onchange=e=>{keepHistory=e.target.checked;if(!keepHistory)history=[];save()};
}
function shortcuts(){
  const modifier=/Mac|iPhone|iPad/.test(navigator.platform)?'⌘':'Ctrl';
  openDialog('Keyboard shortcuts','<div class="preferences">'+[
    ['Find a tool',modifier+' K'],['Run conversion',modifier+' Enter'],['New workspace',modifier+' Shift Enter'],['Close dialog or expanded editor','Esc']
  ].map(([a,b])=>'<div>'+a+'<kbd>'+b+'</kbd></div>').join('')+'</div>');
}
function about(){
  openDialog('About DecoderX Pro',`<p>Version 2.0 · By Mr Shiva</p><p>${tools.length} tools for working with text, structured data and checksums. Conversions run in this browser. Text and imported files are not sent to a server.</p>
    <p>Workspaces and history are kept in memory. Reloading clears both. Favorites and preferences are saved in this browser.</p>
    <p>Import up to 1 MB of UTF-8 text, or use a checksum tool to hash raw file bytes. Output is limited to 4 MB.</p>
    <p><a href="Inter-license.txt">Inter license</a> · <a href="DMMono-license.txt">DM Mono license</a></p>`);
}
async function loadFile(file){
  if(!file)return;
  if(file.size>maxBytes)return notify('Choose a file up to 1 MB.');
  const w=active,id=w.id;
  try{
    const buffer=await file.arrayBuffer();
    if(active!==w||id!==w.id)return;
    if(id.startsWith('sha'))replace(file.name,{raw:buffer,fileName:file.name});
    else{
      const value=new TextDecoder('utf-8',{fatal:true}).decode(buffer);
      if(value.includes('\0'))throw Error('Binary');
      replace(clean(value),{fileName:file.name});
    }
  }catch{notify('Choose a UTF-8 text file. Checksum tools also support binary files.')}
}
function expand(prefix){
  if(expanded){
    $(expanded+'Panel').classList.remove('expanded');
    $(expanded+'Max').innerHTML=icon('expand');
    $(expanded+'Max').title='Expand '+(expanded==='in'?'input':'output');
    $(expanded+'Max').setAttribute('aria-label',$(expanded+'Max').title);
    expanded=null;
    dialog.close();
    document.body.classList.remove('maximized');
  }else{
    expanded=prefix;
    document.body.classList.add('maximized');
    $(prefix+'Panel').classList.add('expanded');
    $(prefix+'Max').innerHTML=icon('collapse');
    $(prefix+'Max').setAttribute('aria-label','Exit expanded view');
    $(prefix+'Max').title='Exit expanded view';
    (prefix==='in'?input:output).focus();
  }
  refreshEditors();
}
for(const i of document.querySelectorAll('[data-i]'))i.outerHTML=icon(i.dataset.i);
click('nav',()=>toggleNav());
click('shade',()=>toggleNav(false));
wide.addEventListener('change',onWidth);
click('workspaces',manage);click('newSpace',()=>newSpace());
click('settings',settings);click('shortcuts',shortcuts);click('history',historyDialog);
click('privacy',about);click('about',about);
click('theme',()=>{light=!light;applyPrefs();save()});
click('auto',()=>{auto=!auto;applyPrefs();save();if(auto)queue(true)});
click('star',()=>{
  const id=active.id;
  if(favorites.has(id))favorites.delete(id);else favorites.add(id);
  save();markFavorites();
  notify(favorites.has(id)?'Saved to favorites':'Removed from favorites');
});
click('favorites',()=>picker('fav'));click('search',()=>picker());click('all',()=>picker());
click('next',()=>picker('next'));click('detect',()=>picker('detect'));
for(const id of ['groups','quickList'])click(id,e=>{
  const key=e.target.closest('[data-tool]')?.dataset.tool;
  if(key){if(key===active.id)toggleNav(false);else switchTool(key);window.scrollTo(0,0)}
});
click('modes',e=>{
  const button=e.target.closest('button');
  if(button)chooseMode(+button.dataset.mode);
});
click('options',()=>{active.config=!active.config;renderOptions()});
$('config').oninput=e=>{
  const el=e.target;
  active.options[el.dataset.opt]=el.type==='checkbox'?el.checked:el.value;
  if(active.sample&&active.mode===1)sample();else queue();
};
click('run',()=>queue(true));click('swap',swap);
click('sample',()=>sample());
click('clear',()=>{replace('');input.focus()});
click('paste',async()=>{
  try{
    const w=active,s=await navigator.clipboard.readText();
    if(!s)return notify('Your clipboard has no text.');
    if(bytes(s)>maxBytes)return notify('Paste up to 1 MB of text.');
    if(active===w)replace(s);
  }catch{input.focus();input.select();notify('Press Ctrl+V or ⌘V in the input editor.')}
});
click('copy',async()=>{
  try{await navigator.clipboard.writeText(active.result);notify('Output copied')}
  catch{output.focus();output.select();notify('Press Ctrl+C or ⌘C to copy the selected output.')}
});
click('upload',()=>$('file').click());
$('file').onchange=e=>{loadFile(e.target.files[0]);e.target.value=''};
click('download',()=>{
  const url=URL.createObjectURL(new Blob([active.result],{type:'text/plain;charset=utf-8'}));
  const link=document.createElement('a');link.href=url;
  const ext=active.id==='json'||active.id==='csv'&&!active.mode?'json':'txt';
  link.download='decoderx-'+active.id+'.'+ext;link.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
});
for(const [i,prefix] of ['in','out'].entries()){
  click(prefix+'Wrap',()=>{active.wrap[i]=!active.wrap[i];refreshEditors()});
  click(prefix+'Max',()=>expand(prefix));
}
const drop=$('inPanel');
drop.ondragover=e=>{e.preventDefault();drop.classList.add('dropping')};
drop.ondragleave=()=>drop.classList.remove('dropping');
drop.ondrop=e=>{
  e.preventDefault();drop.classList.remove('dropping');
  if(e.dataTransfer.files.length)loadFile(e.dataTransfer.files[0]);
  else if(e.dataTransfer.getData('text/plain'))replace(e.dataTransfer.getData('text/plain'));
};
input.oninput=()=>{active.sample=false;active.fileName='';active.value=input.value;queue()};
input.onfocus=()=>{if(active.sample)input.select()};
input.onpointerup=()=>{if(active.sample&&input.selectionStart===input.selectionEnd)input.select()};
for(const area of [input,output])area.onscroll=()=>syncScroll(area);
click('close',closeDialog);
dialog.addEventListener('cancel',()=>{$('modal').replaceChildren()});
dialog.onclick=e=>{
  if(e.target===dialog){
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDialog();
  }
};
document.addEventListener('keydown',e=>{
  if(dialog.open)return;
  if(e.key==='Escape'){if(expanded)expand(expanded);else toggleNav(false);return}
  if(e.ctrlKey||e.metaKey){
    if(e.key.toLowerCase()==='k'){e.preventDefault();if(expanded)expand(expanded);picker()}
    if(e.key==='Enter'){e.preventDefault();if(e.shiftKey){if(expanded)expand(expanded);newSpace()}else queue(true)}
  }
});
onWidth();
renderNavigation();
newSpace('base64',true);
document.fonts.ready.then(refreshEditors);
const observer=new ResizeObserver(refreshEditors);
observer.observe(input);observer.observe(output);

