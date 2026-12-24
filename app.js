'use strict';
const api=(path,...args)=>requestData('store/'+path,...args);
let models=[],customer=null,settings={open:true};
const byId=id=>models.find(p=>p.id===id);
const paths = {
 person:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2',
 truck:'M2 17V5h12v12H8m6-9h4l4 5v4h-2m-6 0h2M8 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0m13 0a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M16 9v4h5',
 x:'M6 6l12 12M6 18 18 6',down:'m6 9 6 6 6-6',menu:'M3 6h18M3 12h18M3 18h18',
 search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0M16 16l5 5',
 heart:'M12 21 3.6 12.6C-1.8 6.2 6-.8 12 5.8 18-.8 25.8 6.2 20.4 12.6Z',
 bag:'M4 7.5h16l1 13a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1ZM8 9V6a4 4 0 0 1 8 0v3',
 arrow:'M3 12h17m-7-7 7 7-7 7',plus:'M5 12h14M12 5v14',minus:'M5 12h14',
 drop:'M12 2C10 6 4.8 10.2 4.8 15a7.2 7.2 0 0 0 14.4 0C19.2 10.2 14 6 12 2ZM8.5 15q0 2.5 2.5 3',
 shield:'M12 2q4 2.8 9 3v6q0 7-9 11-9-4-9-11V5q5-.2 9-3ZM8 12l3 3 5-6',
 tool:'M21 5a6 6 0 0 1-7.6 7.8l-8.2 8.1a2 2 0 0 1-2.8-2.8l8.2-8.2a6 6 0 0 1 7.6-7.5l-4.1 4 3 3z',
 help:'M3 14v-2a9 9 0 1 1 18 0v5q0 5-9 5M3 11h4v8H5a2 2 0 0 1-2-2zm18 0h-4v8h2a2 2 0 0 0 2-2z',
 sort:'M3 7h5m4 0h9M3 17h10m4 0h4M12 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0m5 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 check:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M7 12l3 3 7-7',
 trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7'
};
const icon = name=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
document.querySelectorAll('[data-icon]').forEach(i=>i.outerHTML=icon(i.dataset.icon));
const dialog=document.querySelector('dialog');
const discount=p=>Math.round(100*(p.mrp-p.price)/p.mrp);
const price=p=>`<div class="price"><strong>${money(p.price)}</strong>${p.mrp>p.price?`<del>${money(p.mrp)}</del><span>${discount(p)}% off</span>`:''}</div>`;
const addBtn=p=>p.soldOut?'<button class="secondary full" disabled>Out of stock</button>':`<button class="primary full" data-do="add" data-id="${p.id}">${icon('bag')}Add to cart</button>`;
let key;
let stored={};

const cart={};const saved=new Set();
let timer;
function notify(message){
 clearTimeout(timer);
 $('toast').textContent=message;
 timer=setTimeout(()=>$('toast').textContent='',2200);
}
function sync(){
 const count=Object.values(cart).reduce((a,b)=>a+b,0);
 $('count').textContent=count;
 $('wish').hidden=!saved.size;
 $('wish').textContent=saved.size;
 document.querySelector('[data-do="cart"]').setAttribute('aria-label','Shopping cart, '+count+' items');
 document.querySelectorAll('[data-do="like"]').forEach(b=>{
   const active=saved.has(+b.dataset.id);
   b.classList.toggle('liked',active);
   b.setAttribute('aria-pressed',String(active));
 });
 try{if(key)localStorage.setItem(key,JSON.stringify({cart,saved:[...saved]}))}catch{}
}
function render(){
 const order=$('order').value;
 const list=[...models];
 if(order==='size')list.sort((a,b)=>b.litres-a.litres);
 if(['asc','desc'].includes(order))list.sort((a,b)=>(a.price-b.price)*(order==='asc'?1:-1));
 $('products').innerHTML=list.map(p=>`<article>
  <button class="visual" data-do="view" data-id="${p.id}" aria-label="View ${p.name}">${photo(p)}</button>
  <span class="tag">${p.tag}</span>
  <button class="icon" data-do="like" data-id="${p.id}" aria-label="Save ${p.name}">${icon('heart')}</button>
  <div class="info"><h3><button data-do="view" data-id="${p.id}">${p.name}</button></h3>
  <small>${p.tech} · ${p.litres} L storage</small>${price(p)}${addBtn(p)}</div></article>`).join('')||'<p>New models coming soon.</p>';
 sync();
}
function drop(show=false){
 $('drop').hidden=!show;
 document.querySelector('[data-do="shopmenu"]').setAttribute('aria-expanded',String(show));
}
function show(title,html,style=''){
 drop();
 $('title').textContent=title;
 $('content').innerHTML=html;
 dialog.className=style;
 if(!dialog.open)dialog.showModal();
 dialog.scrollTop=0;
 (dialog.querySelector('input[type="search"]')||dialog.querySelector('[data-do="close"]')).focus({preventScroll:true});
}
const allLink='<a href="#shop">Shop all purifiers '+icon('arrow')+'</a>';
function detail(p){
 show('AquaPure '+p.name,`<div class="detail"><div>${photo(p)}</div><div>
 <h3>${p.tech} · ${p.litres} L</h3>${price(p)}
 <p>${p.desc}</p><ul class="specs">${p.features.map(f=>'<li>'+f+'</li>').join('')}<li>2-year warranty</li></ul>
 <small>Includes delivery and standard installation</small>${addBtn(p)}
 <button data-do="compare" class="secondary full">Compare models</button><button class="link full" data-do="ask" data-id="${p.id}">Ask about this model</button></div></div>`,'wide');
}
function compare(){
 if(!models.length)return notify("No purifiers available.");
 const row=(name,fn)=>`<tr><th scope="row">${name}</th>${models.map(p=>'<td>'+fn(p)+'</td>').join('')}</tr>`;
 show('Compare purifiers',`<div class="tablewrap"><table><thead><tr><th>Model</th>${models.map(p=>`<th scope="col">${photo(p)}${p.name}</th>`).join('')}</tr></thead><tbody>
 ${row('Price',p=>money(p.price))}${row('Storage',p=>p.litres+' L')}${row('Filtration',p=>p.tech)}
 ${row('Feature',p=>p.features[0])}${row('Colour',p=>p.finish)}${row('Warranty',()=> '2 years')}
 ${row('Details',p=>`<button data-do="view" data-id="${p.id}" aria-label="View ${p.name}">View →</button>`)}</tbody></table></div>`,'wide');
}
const item=p=>`<button class="row item" data-do="view" data-id="${p.id}">${photo(p)}<span><strong>${p.name}</strong><small>${p.tech} · ${p.litres} L</small></span>${money(p.price)}${icon('arrow')}</button>`;
function search(){
 show('Search purifiers',`<label class="searchbox">${icon('search')}<input type="search" aria-label="Search" placeholder="Try copper, 8 L or RO" maxlength="80"></label><div id="matches"></div>`);
 const field=dialog.querySelector('input');
 function filter(){
  const clean=s=>s.toLowerCase().replace(/\s/g,'');
  const q=clean(field.value);
  $('matches').innerHTML=models.filter(p=>clean(['AquaPure',p.name,p.tech,p.litres+'L',p.finish,...p.features].join(' ')).includes(q)).map(item).join('')||'<p>No matches. Try a model name or storage capacity.</p>';
 }
 field.oninput=filter;
 field.onkeydown=e=>{if(e.key==='Enter')$('matches').querySelector('button')?.click()};
 filter();
}
function finder(){
 if(!models.length)return notify("No purifiers available.");
 const options=(name,values)=>Object.entries(values).map(([value,label],i)=>`<label class="choice">${label}<input type="radio" name="${name}" value="${value}" ${i===0?'checked':''}></label>`).join('');
 show('Find my purifier',`<form id="finder">
 <fieldset><legend>How much storage do you need?</legend>${options('size',Object.fromEntries(models.map(p=>[p.litres,p.litres+' litres or more'])))}</fieldset>
 <fieldset><legend>What’s your budget?</legend>${options('budget',Object.fromEntries(models.map(p=>[p.price,'Up to '+money(p.price)])))}</fieldset>
 <button type="submit" class="primary full">See my match ${icon('arrow')}</button></form>`);
 $('finder').onsubmit=e=>{
  e.preventDefault();
  const form=new FormData(e.target);
  const size=+form.get('size'),budget=+form.get('budget');
  const best=models.filter(p=>!p.soldOut&&p.litres>=size).sort((a,b)=>a.price-b.price)[0];
  if(!best)return show('No match','<p>No available model meets that capacity.</p><button class="link full" data-do="finder">Change preferences</button>');
  const over=best.price-budget;
  show(over>0?'Closest match':'Your match',`<p class="note">${over>0?'No exact match. This model meets your storage requirement and costs '+money(over)+' more than your budget.':'The lowest-priced model with at least '+size+' L of storage within your budget.'}</p>${item(best)}<button class="secondary full" data-do="finder">Change preferences</button><button class="full link" data-do="compare">Compare all models</button>`);
 };
}
const empty=(symbol,title)=>`<div class="empty">${icon(symbol)}<h3>${title}</h3><a href="#shop" class="primary">Shop purifiers</a></div>`;
function savedList(){
 show('Wishlist',[...saved].map(id=>{
  const p=byId(id);
  return `<div class="row">${photo(p)}<div><button data-do="view" data-id="${id}"><b>${p.name}</b></button><small>${money(p.price)}</small>
  <button class="link" data-do="add" data-id="${id}" ${p.soldOut?"disabled":""}>${p.soldOut?"Out of stock":"Add to cart"}</button></div>
  <button class="icon" data-do="like" data-id="${id}" aria-label="Remove ${p.name} from wishlist">${icon('x')}</button></div>`;
 }).join('')||empty('heart','Your wishlist is empty'),'drawer');
}
const selected=()=>models.filter(p=>cart[p.id]);
const total=()=>selected().reduce((sum,p)=>sum+cart[p.id]*p.price,0);
function summary(){
 return `<div class="sum">Subtotal<span>${money(total())}</span></div>
 <div class="sum">Delivery &amp; installation<span class="free">Free</span></div>
 <div class="sum total">Total<span>${money(total())}</span></div>`;
}
function showCart(){
 const rows=selected().map(p=>{
  const n=cart[p.id];
  const change=(action,symbol,label,limit)=>`<button data-do="${action}" data-id="${p.id}" aria-label="${label} ${p.name}" ${limit?'disabled':''}>${icon(symbol)}</button>`;
  return `<div class="row cartrow">${photo(p)}<div><strong>${p.name}</strong><small>${money(p.price)} each</small>
  <div class="qty">${change('minus','minus','Decrease',n===1)}${n}${change('plus','plus','Increase',n===10)}</div></div>
  <aside><b>${money(n*p.price)}</b><br>${change('remove','trash','Remove')}</aside></div>`;
 }).join('');
 show('Shopping cart',rows?rows+summary()+'<button class="primary full" data-do="checkout">Test checkout '+icon('arrow')+'</button><a class="link full" href="#shop">Continue shopping</a>':empty('bag','Your cart is empty'),'drawer');
}
const actions={
 dismiss:()=>document.querySelector('.notice').remove(),
 menu:()=>show('Menu',`<div class="menu">${allLink}<button data-do="compare">Compare</button><button data-do="finder">Purifier Finder</button><a href="/account">My account</a><a href="#help">Support</a><button data-do="contact">Contact us</button></div>`,'drawer'),
 shopmenu:()=>drop($('drop').hidden),close:()=>dialog.close(),search,finder,compare,cart:showCart,saved:savedList,
 view:id=>detail(byId(id)),checkout,contact:()=>contact(),ask:contact,
 like:id=>{
  if(saved.has(id))saved.delete(id);else saved.add(id);
  sync();
  if(dialog.open)savedList();else notify(saved.has(id)?'Saved to wishlist':'Removed from wishlist');
 },
 add:id=>{if(byId(id).soldOut)return;cart[id]=Math.min(10,cart[id]+1);sync();showCart()},
 plus:id=>{cart[id]=Math.min(10,cart[id]+1);sync();showCart()},
 minus:id=>{cart[id]=Math.max(1,cart[id]-1);sync();showCart()},
 remove:id=>{cart[id]=0;sync();showCart()}
};
document.addEventListener('click',e=>{
 if(!e.target.closest('.shopmenu'))drop();
 if(e.target.closest('a[href^="#"]'))dialog.close();
 const b=e.target.closest('button[data-do]');
 if(b)actions[b.dataset.do](Number(b.dataset.id));
});
dialog.addEventListener('click',e=>{
 if(e.target!==dialog)return;
 const r=dialog.getBoundingClientRect();
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')drop()});
document.addEventListener('focusin',e=>{if(!e.target.closest('.shopmenu'))drop()});
$('order').onchange=render;

const field=(label,name,max,extra='')=>`<label>${label}<input name="${name}" maxlength="${max}" required ${extra}></label>`;
const identity=()=> (customer?'<div class="note">Signed in as <b>'+escapeText(customer.username)+'</b> · <a class="link" href="/account">My account</a></div>':'<p class="guest"><a href="/account" class="link">Sign in</a> for order updates and support replies, or continue as a guest.</p>')+field('Name','name',80,'minlength="2" autocomplete="name"')+field('Email','email',150,'type="email" autocomplete="email"');
function submitCustomer(route,items){
 const form=$('customer');
 if(customer)form.elements.namedItem('name').value=customer.name;
 const key=crypto.randomUUID();
 form.onsubmit=async e=>{
  e.preventDefault();
  const button=form.querySelector('[type="submit"]');
  const data=Object.fromEntries(new FormData(form));
  button.disabled=true; $('issue').textContent='Sending…';
  try{
   const r=await api(route,{...data,key,items,buyer:customer?.id??null});
   if(items){
    for(const i of items)cart[i.id]=Math.max(0,(cart[i.id]||0)-i.qty);
    sync();
   }
   show(items?'Test checkout':'Contact us',`<div class="center">${icon('check')}<h3>${items?'Test order saved':'Message sent'}</h3><p>Reference <b>${escapeText(r.id)}</b></p><p>${items?'Order total '+money(r.total)+' · Amount charged ₹0. No items will be shipped.':'Your message is in the store inbox.'}</p>${customer?'<a class="link full" href="/account#'+route+'">View in my account</a>':""}<a href="#shop" class="primary">Return to shop</a></div>`);
  }catch(err){button.disabled=false;form.querySelector('[role="alert"]').textContent=err.message}
 };
}
function contact(id){
 const subject=id===undefined?'':byId(id)?.name||'';
 show('Contact us',`<p class="note">Send a question to the AquaPure test store. Your message and email will be saved for the store owner. Please avoid sensitive details.</p>
 <form class="fields" id="customer">${identity()}${field('Subject','subject',100,`value="${subject}" placeholder="Product, order or service"`)}
 <label>Message<textarea name="message" maxlength="1800" minlength="5" required rows="5" placeholder="How can we help?"></textarea></label>
 <div id="issue" role="alert"></div><button class="primary full" type="submit">Send message ${icon('arrow')}</button></form>`);
 submitCustomer('messages');
}
function checkout(){
 if(!settings.open)return show('Checkout paused','<p>Orders are paused. You can still contact us about a product.</p><button class="link full" data-do="contact">Contact us</button>');
 if(!total())return showCart();
 const items=selected().map(p=>({id:p.id,version:p.version,qty:cart[p.id]}));
 show('Test checkout',`<p class="note">Use sample details. This saves a test order in the store database. No payment or shipment will be made.</p>
 <form id="customer" class="fields" autocomplete="off">${identity()}
 ${field('Mobile number','phone',10,'type="tel" inputmode="numeric" pattern="[6-9][0-9]{9}" placeholder="10 digits"')}
 <label>Delivery address<textarea name="address" rows="2" minlength="6" required maxlength="320" placeholder="House, street, city and state"></textarea></label>
 ${field('PIN code','pin',6,'inputmode="numeric" pattern="[1-9][0-9]{5}"')}
 <h3>Review order</h3>${selected().map(p=>`<div class="row">${photo(p)}<span>${p.name} × ${cart[p.id]}</span>${money(p.price*cart[p.id])}</div>`).join('')}
 ${summary()}<div id="issue" role="alert"></div><button type="submit" class="primary full">Place test order</button>
 <button type="button" data-do="cart" class="link full">Edit cart</button></form>`,'drawer');
 submitCustomer('orders',items);
}
async function start(){
 try{
  const [catalog,prefs,session]=await Promise.all([api('catalog'),api('settings'),requestData('customer/session')]);
  settings=prefs;customer=session.customer;
  key='aquapure-shop-v1'+(customer?'-customer-'+customer.id:'');
  try{stored=JSON.parse(localStorage.getItem(key))||{}}catch{}
  models=catalog.map(displayProduct);
  if(customer)document.querySelector('.profile-link').classList.add('signed');
  $('banner').textContent=settings.banner;
  const banner=document.querySelector('.notice');
  if(banner)banner.hidden=!settings.banner;
  document.querySelector('h1').innerHTML=escapeText(prefs.headline)+'<br><span>'+escapeText(prefs.accent)+'</span>';
  document.querySelector('.copy p').textContent=prefs.summary;
  if(prefs.support)$('support').innerHTML='<a href="mailto:'+escapeText(prefs.support)+'">'+escapeText(prefs.support)+'</a>';
  const faq=$('faqs');
  const disclaimer=faq.lastElementChild;
  faq.innerHTML=prefs.faqs.map(([title,text])=>'<details><summary>'+escapeText(title)+'</summary><p>'+escapeText(text)+'</p></details>').join('');
  faq.append(disclaimer);
  for(const p of models){
   const n=stored.cart?.[p.id];
   cart[p.id]=Number.isInteger(n)&&n>0&&n<=10?n:0;
   if(p.soldOut)cart[p.id]=0;
   if(Array.isArray(stored.saved)&&stored.saved.includes(p.id))saved.add(p.id);
  }
  $('drop').innerHTML=models.map(p=>`<button data-do="view" data-id="${p.id}">${photo(p)}${p.name}</button>`).join('')+allLink;
  const featured=byId(settings.featured);
  const spot=document.querySelector('.spot');
  if(featured){
   document.querySelector('.hero .eyebrow').innerHTML='AquaPure '+featured.name;
   spot.dataset.id=featured.id;
   spot.setAttribute('aria-label','View featured product');
   if(featured.id!==0||featured.custom){
    document.querySelector('.hero').classList.add('alternate');
    spot.insertAdjacentHTML('beforebegin','<div class="highlight">'+photo(featured)+'</div>');
   }
   spot.hidden=false;
  }
  render();
  if(location.hash==='#contact')contact();
 }catch{
  $('products').innerHTML='<p>Unable to load purifiers. <a class="link" href="/">Reload store</a></p>';
 }
}
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
start();

