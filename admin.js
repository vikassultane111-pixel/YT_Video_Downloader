
'use strict';
const esc=escapeText,modal=document.querySelector('dialog');
const api=(path,...args)=>requestData('admin/'+path,...args);
let buyer=null;
const titles={products:'Products',orders:'Orders',messages:'Messages',customers:'Customers'};
let tab='products',offset=0,summary,rows=[],serial=0,toastTimer,auth;
const date=t=>new Date(t*1000).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'})+' IST';
function toast(text){
 clearTimeout(toastTimer);$('toast').textContent=text;
 toastTimer=setTimeout(()=>$('toast').textContent='',2500);
}
function error(e){
 if(e.status===401&&!$('dashboard').hidden){location.reload();return}
 $('notice').textContent=e.message;
}
function toggle(active){
 $('login').hidden=active;
 $('dashboard').hidden=$('logout').hidden=$('account').hidden=!active;
}
function openForm(title,content,onSubmit){
 $('title').textContent=title;
 $('content').innerHTML=`<form id="edit" class="fields">${content}</form>`;
 submit($('edit'),onSubmit);
 if(!modal.open)modal.showModal();
 modal.scrollTop=0;
}
const feedback='<div role="alert"></div>';
function submit(form,fn){
 form.onsubmit=async e=>{
  e.preventDefault();
  const button=form.querySelector('[type="submit"]');
  const alert=form.querySelector('[role="alert"]');
  button.disabled=true;alert.textContent='Saving…';
  try{
   await fn(Object.fromEntries(new FormData(form)));
   alert.textContent='';
  }catch(err){
   if(err.status===401&&!$('dashboard').hidden&&form.id!=='change')error(err);
   alert.textContent=err.message;
  }finally{button.disabled=false}
 };
}
async function proof(password){
 const encoder=new TextEncoder();
 const key=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveBits']);
 const output=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt:encoder.encode(auth.salt)},key,256);
 return [...new Uint8Array(output)].map(v=>v.toString(16).padStart(2,'0')).join('');
}
const pass=(label,name,ac='new-password')=>`<label>${label}<input name="${name}" type="password" minlength="14" maxlength="128" required autocomplete="${ac}"></label>`;
const confirmPassword=pass('Confirm password','again');
async function init(){
 auth=await api('session');
 toggle(auth.active);
 if(auth.active)return load();
 const setup=auth.setup;
 if(auth.expired){$('login').innerHTML='<p>The setup code expired. Ask the store owner for a new code.</p>';return}
 $('login').innerHTML=`<form id="signin" class="fields">
 <div class="eyebrow">Store admin</div><h1>${setup?'Set up your account':'Welcome back'}</h1>
 <p>${setup?'Enter the single-use owner code and choose a password of at least 14 characters.':'Sign in to manage products, orders and messages.'}</p>
 ${setup?'<label>Setup code<input name="code" required type="password" autocomplete="one-time-code" maxlength="100"></label>'+pass('New password','password')+confirmPassword:pass('Password','password','current-password')}
 ${feedback}<button type="submit" class="primary full">${setup?'Activate admin':'Sign in'} →</button></form>`;
 submit($('signin'),async d=>{
  if(setup&&d.password!==d.again)throw Error('Passwords must match.');
  await api(setup?'activate':'login',{proof:await proof(d.password),code:d.code?.trim()});
  $('signin').reset();location.reload();
 });
}
$('account').onclick=()=>{
 openForm('Change password',`<p class="sub">Use 14 or more characters. Saving signs you out on all devices.</p>${pass('Current password','current','current-password')}${pass('New password','next')}${confirmPassword}${feedback}<button type="submit" class="primary full">Save password</button>`,async d=>{
  if(d.next!==d.again)throw Error('Passwords must match.');
  await api('password',{proof:await proof(d.current),next:await proof(d.next)});
  location.reload();
 });
 $('edit').id='change';
};
$('logout').onclick=async()=>{try{await api('logout',{});location.reload()}catch(e){error(e)}};
$('close').onclick=()=>modal.close();
modal.onclose=()=>{$('content').replaceChildren()};
function drawTabs(){
 const p=summary.products;
 const list={products:[p.length,p.filter(x=>x.live).length+' published'],orders:[summary.orders.total,summary.orders.fresh+' new'],messages:[summary.messages.total,summary.messages.fresh+' unread'],customers:[summary.customers.total,summary.customers.active+' active']};
 $('tabs').innerHTML=Object.entries(titles).map(([key,title])=>`<button data-tab="${key}" aria-pressed="${key===tab}">${title}<strong>${list[key][0]}</strong><small>${list[key][1]}</small></button>`).join('');
}
function badge(status){
 const color=['New','Unread','Sold out'].includes(status)?'alert':['Cancelled','Hidden','Resolved','Disabled'].includes(status)?'gray':'';
 return `<span class="pill ${color}">${esc(status)}</span>`;
}
function record(r,i){
 const button=`<button class="record" data-row="${i}">`;
 if(tab==='products'){
  const p=displayProduct(r);
  return `${button}<span class="row">${photo(p)}<span><b>${p.name}</b><small>${p.tech} · ${p.litres} L</small></span></span>
   <span>${money(p.price)}</span>${badge(p.live?p.soldOut?'Sold out':'Published':'Hidden')}<span class="link">Edit →</span></button>`;
 }
 if(tab==='customers')return `${button}<span class="row"><span><b>${esc(r.name)}</b><small>@${esc(r.username)}</small></span></span><span>${r.orders} orders · ${r.messages} messages</span>${badge(r.active?'Active':'Disabled')}<span class="link">Manage →</span></button>`;
 const order=tab==='orders';
 return `${button}<span class="row"><span><b>${esc(order?r.id:r.subject)}</b><small>${esc(order?r.customer.name:r.name)} · ${date(r.created)}</small></span></span><span>${order?money(r.total):esc(r.id)}</span>${badge(r.status)}<span class="link">Open →</span></button>`;
}
function choices(arr,value){return arr.map(s=>`<option ${s===value?'selected':''}>${esc(s)}</option>`).join('')}
async function load(reset=false){
 const ticket=++serial;
 $('buyerFilter').hidden=!buyer;
 $('buyerName').textContent=buyer?'Showing @'+buyer.username:'';
 $('settings').disabled=true;
 if(reset){$('query').value='';offset=0;$('status').value=''}
 const status=$('status').value,term=$('query').value.trim(),products=tab==='products';
 $('notice').textContent='';$('heading').textContent=titles[tab];
 $('create').hidden=!products;
 $('records').innerHTML='<div class="empty">Loading…</div>';
 $('pages').hidden=true;
 try{
  const [info,result]=await Promise.all([api('dashboard'),products?null:api(tab+'?'+new URLSearchParams({status,q:term,offset,...(buyer?{buyer:buyer.id}:{})}))]);
  if(ticket!==serial)return;
  summary=info;drawTabs();$('settings').disabled=false;
  $('query').placeholder='Search '+titles[tab].toLowerCase();
  $('status').innerHTML='<option value="">All statuses</option>'+choices(products?['Published','Sold out','Hidden']:tab==='customers'?['Active','Disabled']:info.statuses[tab],status);
  rows=products?info.products.filter(p=>(!status||status===(p.live?(p.soldOut?'Sold out':'Published'):'Hidden'))&&[p.name,p.tech,p.tag,p.finish].join(' ').toLowerCase().includes(term.toLowerCase())):result.list;
  if(offset&&!rows.length){offset=Math.max(0,offset-25);return load()}
  $('records').innerHTML=rows.map(record).join('')||`<div class="empty">${term||status?'No matches. Try a different search or filter.':'No '+tab+' yet.'}</div>`;
  $('pages').hidden=products||(!offset&&!result.more);
  $('prev').disabled=!offset;$('next').disabled=!result?.more;$('page').textContent='Page '+(1+offset/25);
 }catch(e){if(ticket===serial){$('records').replaceChildren();error(e)}}
}
$('tabs').onclick=e=>{const b=e.target.closest('[data-tab]');if(b){buyer=null;tab=b.dataset.tab;load(true)}};
$('reload').onclick=()=>load();
$('filter').onsubmit=e=>{e.preventDefault();offset=0;load()};
$('status').onchange=()=>{offset=0;load()};
$('query').oninput=()=>{if(!$('query').value){offset=0;load()}};
$('next').onclick=()=>{offset+=25;load()};
$('prev').onclick=()=>{offset-=25;load()};
$('records').onclick=e=>{
 const b=e.target.closest('[data-row]');
 if(b)(tab==='products'?editProduct:tab==='customers'?customerEditor:manage)(rows[+b.dataset.row]);
};
$('create').onclick=()=>editProduct();
function saved(message){modal.close();toast(message);load()}
function manage(r){
 const order=tab==='orders',who=order?r.customer:r;
 const subject=order?'AquaPure order '+r.id:'Re: '+r.subject;
 openForm((order?'Order ':'Message ')+r.id,`
 <p class="sub">${date(r.created)} · ${order?'Test order · No payment taken':'Customer enquiry'}</p>
 <h3>${esc(who.name)}</h3><p>${esc(who.email)}${order?' · '+esc(who.phone):''}</p>
 <div class="contact"><a class="link" href="mailto:${encodeURIComponent(who.email).replace('%40','@')}?subject=${encodeURIComponent(subject)}">Reply by email ↗</a>
 ${order?`<a class="link" href="tel:+91${esc(who.phone)}">Call customer</a>`:''}</div>
 ${order?`<div class="note">${esc(who.address)} · ${esc(who.pin)}</div>
 ${r.items.map(i=>`<div class="row"><span>${esc(i.name)} × ${i.qty}</span><b>${money(i.price*i.qty)}</b></div>`).join('')}
 <div class="sum"><b>Total</b><b>${money(r.total)}</b></div>`:`<div class="note"><b>${esc(r.subject)}</b>\n\n${esc(r.message)}</div>`}
 ${order?`<label>Tracking reference<input name="tracking" maxlength="160" value="${esc(r.tracking)}"></label>`:r.buyer?`<label>Reply to customer<textarea name="reply" rows="4" maxlength="1800">${esc(r.reply)}</textarea></label>`:''}
 <label>Status<select name="status">${choices(summary.statuses[tab],r.status)}</select></label>
 <label>Private notes<textarea name="note" rows="3" maxlength="1000">${esc(r.note)}</textarea></label>
 <small>${r.buyer?'Customers see status and '+(order?'tracking details.':'your reply.'):'Guest submission. Email replies open in your mail app.'} Private notes stay in admin.</small>${feedback}
 <button type="submit" class="primary full">Save changes</button>`,async d=>{
  if(!order&&d.reply?.trim()&&['Unread','Open'].includes(d.status))d.status='Replied';
  await api(tab,{...d,id:r.id,version:r.version},'PATCH');saved('Changes saved');
 });
}
async function compress(file){
 if(!file.size)return null;
 if(file.size>6000000||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Choose a PNG, JPG or WebP under 6 MB.');
 const pic=await createImageBitmap(file);
 const canvas=document.createElement('canvas');
 for(const size of [850,650,460]){
  const ratio=Math.min(1,size/Math.max(pic.width,pic.height));
  canvas.width=Math.max(1,Math.round(pic.width*ratio));canvas.height=Math.max(1,Math.round(pic.height*ratio));
  canvas.getContext('2d').drawImage(pic,0,0,canvas.width,canvas.height);
  const data=canvas.toDataURL('image/webp',.82);
  if(data.startsWith('data:image/webp;')&&data.length<189000){pic.close();return data.split(',')[1]}
 }
 pic.close();throw Error('Image too complex. Choose a smaller image.');
}
function editProduct(p){
 const input=(key,label,max,value=p?.[key]??'',type='text')=>`<label>${label}<input name="${key}" required value="${esc(value)}" type="${type}" ${type==='number'?`min="1" max="${max}"`:`maxlength="${max}"`}></label>`;
 openForm(p?'Edit product':'Add product',`
 ${input('name','Product name',60)}
 <div class="pair">${input('price','Selling price (₹)',10000000,p?.price,'number')}${input('mrp','MRP (₹)',10000000,p?.mrp,'number')}</div>
 <div class="pair">${input('litres','Capacity (litres)',999,p?.litres,'number')}${input('tech','Filtration',64)}</div>
 <div class="pair">${input('finish','Colour / finish',48)}${input('tag','Product label',30,p?.tag??'New')}</div>
 <label>Description<textarea name="desc" required maxlength="600" rows="3">${esc(p?.desc)}</textarea></label>
 <label>Features, one per line<textarea required name="features" rows="3" maxlength="887" placeholder="Up to 8 features">${esc(p?.features.join('\n'))}</textarea></label>
 <label>Product image<select name="picture" id="picture">${p?.custom?'<option value="keep">Keep uploaded photo</option>':''}${['White & copper','Graphite black','Ivory white'].map((s,i)=>`<option value="${i}" ${!p?.custom&&i===(p?.picture??0)?'selected':''}>${s}</option>`).join('')}</select></label>
 <label>Or upload a new photo<input type="file" name="upload" accept="image/png,image/jpeg,image/webp"><small>PNG, JPEG or WebP up to 6 MB. A new upload replaces the selected image.</small></label>
 <label class="check"><input name="soldOut" type="checkbox" ${p?.soldOut?'checked':''}>Out of stock</label>
 <label class="check"><input name="live" type="checkbox" ${p&&!p.live?'':'checked'}>Publish in store</label>
 ${feedback}<div class="actions">${p?'<button type="button" class="danger" id="delete">Delete product</button>':''}<button type="submit" class="primary">${p?'Save changes':'Add product'}</button></div>`,async d=>{
  const image=await compress(d.upload);
  delete d.upload;
  const data={...d,price:+d.price,mrp:+d.mrp,litres:+d.litres,features:d.features.split('\n').map(s=>s.trim()).filter(Boolean),live:!!d.live,soldOut:!!d.soldOut,
   picture:d.picture==='keep'?p.picture:+d.picture,keepImage:!image&&d.picture==='keep',image,id:p?.id,version:p?.version};
  await api('products',data,p?'PATCH':'POST');saved(p?'Product updated':'Product added');
 });
 if(p)$('delete').onclick=()=>{
  openForm('Delete product?',`<p class="note">Remove ${esc(p.name)} from the catalogue? Previous orders will be kept. This cannot be undone.</p>${feedback}<div class="actions delete"><button type="button" id="cancel">Cancel</button><button type="submit" class="secondary danger">Delete permanently</button></div>`,async()=>{
   await api('products',{id:p.id,version:p.version},'DELETE');saved('Product deleted');
  });
  $('cancel').onclick=()=>editProduct(p);
 };
}

function customerEditor(r){
 openForm('Customer · @'+r.username,`<p class="sub">Joined ${date(r.created)}</p>
 <div class="contact"><button type="button" class="link" id="seeOrders">Orders (${r.orders}) →</button><button type="button" class="link" id="seeMessages">Messages (${r.messages}) →</button></div>
 <label>Display name<input name="name" minlength="2" maxlength="80" value="${esc(r.name)}" required></label>
 <label>Private notes<textarea name="note" maxlength="1000">${esc(r.note)}</textarea></label>
 <label class="check"><input type="checkbox" name="active" ${r.active?'checked':''}>Allow account sign-in</label>
 <p class="sub">Disabling sign-in ends the customer’s active sessions. Their orders and messages are retained.</p>
 ${feedback}<button type="submit" class="primary full">Save customer</button>`,async d=>{
  await api('customers',{id:r.id,version:r.version,...d,active:!!d.active},'PATCH');saved('Customer saved');
 });
 for(const k of ['Orders','Messages'])$('see'+k).onclick=()=>{
  modal.close();buyer=r;tab=k.toLowerCase();load(true);
 };
}
function storefront(){
 const r=summary.settings;
 const input=(name,label,max,optional=false)=>`<label>${label}<input name="${name}" maxlength="${max}" value="${esc(r[name])}" ${optional?'':'required'}></label>`;
 const faq=(pair=['',''])=>`<fieldset class="question">
 <label>Question<input required maxlength="120" value="${esc(pair[0])}"></label>
 <label>Answer<textarea required maxlength="560">${esc(pair[1])}</textarea></label>
 <button type="button" class="danger" data-remove>Remove question</button></fieldset>`;
 openForm('Storefront settings',`
 <h3>Homepage</h3><p class="sub">Changes appear when shoppers load the store.</p>
 ${input('banner','Announcement · leave blank to hide',100,true)}
 <div class="pair">${input('headline','Headline',36)}${input('accent','Highlighted line',36)}</div>
 <label>Featured purifier<select name="featured">
 <option value="-1">General collection</option>
 ${summary.products.filter(p=>p.live).map(p=>`<option value="${p.id}" ${r.featured===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select></label>
 <label>Homepage description<textarea name="summary" maxlength="180" required>${esc(r.summary)}</textarea></label>
 <label class="check"><input type="checkbox" name="open" ${r.open?'checked':''}>Accept test orders</label>
 <h3>Customer support</h3>
 <p class="sub">These details appear publicly in the help centre.</p>
 ${input('support','Public contact email (optional)',150,true)}
 <div id="questions">${r.faqs.map(pair=>faq(pair)).join('')}</div>
 <button type="button" class="link" id="addFAQ">+ Add question</button>
 ${feedback}<button type="submit" class="primary full">Save storefront</button>`,async d=>{
  const faqs=[...$('questions').children].map(el=>[el.querySelector('input').value,el.querySelector('textarea').value]);
  await api('settings',{...d,version:r.version,featured:+d.featured,open:!!d.open,faqs},'PATCH');
  saved('Storefront updated');
 });
 $('edit').elements.namedItem('support').type='email';
 $('questions').onclick=e=>{if(e.target.hasAttribute('data-remove'))e.target.closest('fieldset').remove()};
 $('addFAQ').onclick=()=>{
  if($('questions').children.length<10)$('questions').insertAdjacentHTML('beforeend',faq());
  else $('edit').querySelector('[role="alert"]').textContent='You can add up to 10 questions.';
 };
}
$('settings').onclick=storefront;
$('allRecords').onclick=()=>{buyer=null;load(true)};


window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
init().catch(e=>{$('login').innerHTML='<p>Could not open admin. <a class="link" href="/admin">Retry</a></p>';error(e)});

