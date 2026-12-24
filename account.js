
'use strict';
const api=(path,...args)=>requestData('customer/'+path,...args);
const esc=escapeText;
let user,serial=0;
const pass=(name,label,mode='new-password')=>`<label>${label}<input type="password" name="${name}" autocomplete="${mode}" minlength="12" maxlength="128" required></label>`;
const submitBtn=s=>`<div role="alert"></div><button class="primary full" type="submit">${s}</button>`;
async function proof(username,password){
 const encoder=new TextEncoder();
 const key=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveBits']);
 const out=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt:encoder.encode('aquapure-customer:'+location.host+':'+username)},key,256);
 return [...new Uint8Array(out)].map(v=>v.toString(16).padStart(2,'0')).join('');
}
function bind(id,fn){
 const form=$(id);
 form.onsubmit=async e=>{
  e.preventDefault();
  const button=form.querySelector('button'),alert=form.querySelector('[role="alert"]');
  alert.textContent='';button.disabled=true;
  try{await fn(Object.fromEntries(new FormData(form)))}catch(error){alert.textContent=error.message}
  finally{button.disabled=false}
 };
}
function sign(register=false){
 $('entry').innerHTML=`<div><div class="eyebrow">Customer account</div>
 <h1>${register?'Create account':'Welcome back'}</h1>
 <p>${register?'Choose a username and a password of at least 12 characters.':'Sign in to track your orders and read replies from AquaPure.'}</p>
 <form id="signin" class="fields">
 ${register?'<label>Full name<input name="name" autocomplete="name" minlength="2" maxlength="80" required></label>':''}
 <label>Username<input name="username" autocomplete="username" required pattern="[A-Za-z0-9_]{4,32}" title="4–32 letters, numbers or underscores" autocapitalize="none" maxlength="32"></label>
 ${pass('password','Password',register?'new-password':'current-password')}
 ${register?pass('again','Confirm password'):''}
 ${submitBtn(register?'Create account':'Sign in →')}</form>
 <button class="link full" id="switch">${register?'Already registered? Sign in':'New here? Create an account'}</button></div>`;
 $('switch').onclick=()=>sign(!register);
 bind('signin',async d=>{
  if(register&&d.password!==d.again)throw Error('Passwords must match.');
  const username=d.username.toLowerCase();
  await api(register?'register':'login',{username,name:d.name,proof:await proof(username,d.password)});
  location.reload();
 });
}
function profile(){
 $('feed').innerHTML=`<form id="profile" class="fields card"><h3>@${esc(user.username)}</h3>
 <label>Full name<input name="name" required minlength="2" maxlength="80" value="${esc(user.name)}"></label>${submitBtn('Save name')}</form>
 <form class="fields card" id="password"><h3>Change password</h3>${pass('old','Current password','current-password')}${pass('next','New password (12+ characters)')}${pass('again','Confirm password')}${submitBtn('Change password and sign out')}</form>`;
 bind('profile',async d=>{await api('profile',d,'PATCH');user.name=d.name;$('welcome').textContent=d.name;$('profile').querySelector('button').textContent='Name saved'});
 bind('password',async d=>{
  if(d.next!==d.again)throw Error('Passwords must match.');
  await api('password',{proof:await proof(user.username,d.old),next:await proof(user.username,d.next)});location.reload();
 });
}
function card(r){
 const when=new Date(r.created*1000).toLocaleDateString('en-IN',{dateStyle:'medium'});
 return `<article><div class="pair"><b>${esc(r.id)} · ${when}</b><span class="pill">${esc(r.status)}</span></div>
 ${r.items?`${r.items.map(i=>`<div class="pair"><span>${esc(i.name)} × ${i.qty}</span>${money(i.qty*i.price)}</div>`).join('')}
 <div class="pair"><b>Test order total</b><b>${money(r.total)}</b></div>
 ${r.tracking?`<p>Tracking · ${esc(r.tracking)}</p>`:''}
 ${r.status==='New'?`<button class="link" data-cancel="${esc(r.id)}">Cancel test order</button>`:''}`:
 `<h3>${esc(r.subject)}</h3><p>${esc(r.message)}</p>${r.reply?`<div class="note"><b>AquaPure reply</b>\n${esc(r.reply)}</div>`:''}`}</article>`;
}
async function load(offset=0){
 const ticket=++serial;
 const tab=['#profile','#messages'].includes(location.hash)?location.hash.slice(1):'orders';
 document.querySelectorAll('.switcher a').forEach(a=>a.toggleAttribute('aria-current',a.hash==='#'+tab));
 $('warning').textContent='';
 if(tab==='profile')return profile();
 $('feed').textContent='Loading…';
 try{
  const d=await api(tab+'?offset='+offset);
  if(ticket!==serial)return;
  $('feed').innerHTML=(d.list.map(card).join('')||`<article><h3>No ${tab} yet</h3><p>Only ${tab} placed while signed in appear here.</p><a class="link" href="/#${tab==='orders'?'shop':'contact'}">${tab==='orders'?'Shop purifiers':'Contact us'} →</a></article>`)+
  `<div class="pair"><button class="link" id="prev" ${!offset?'hidden':''}>← Previous</button><button class="link" id="more" ${!d.more?'hidden':''}>Next →</button></div>`;
  $('prev').onclick=()=>load(offset-20);$('more').onclick=()=>load(offset+20);
 }catch(e){if(e.status===401)location.reload();else $('feed').textContent=e.message}
}
$('feed').onclick=async e=>{
 const id=e.target.dataset.cancel;
 if(!id||!confirm('Cancel this test order?'))return;
 try{await api('cancel',{id});load()}catch(error){$('warning').textContent=error.message}
};
$('logout').onclick=async()=>{try{await api('logout',{});location.reload()}catch(e){$('warning').textContent=e.message}};
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
api('session').then(s=>{
 user=s.customer;
 if(!user)return sign();
 $('entry').hidden=true;$('home').hidden=$('logout').hidden=false;
 $('welcome').textContent=user.name;
 window.onhashchange=()=>load();
 load();
}).catch(e=>{$('entry').textContent=e.message});

