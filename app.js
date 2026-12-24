'use strict';
const models = [
  {id:0,name:'Pro Copper',price:15999,mrp:21000,litres:7,tech:'RO + UV + MTDS',tag:'Copper series',finish:'White & copper',features:['8-stage purification','Active copper stage','Adjustable taste control'],desc:'A 7-litre countertop purifier with a dedicated copper stage and adjustable taste control.'},
  {id:1,name:'Elite Alkaline',price:18500,mrp:24500,litres:8,tech:'RO + UV + UF',tag:'Premium',finish:'Graphite black',features:['Alkaline cartridge','Ultrafiltration stage','Digital status display'],desc:'The largest tank in the collection, with an alkaline cartridge and a digital display in a graphite finish.'},
  {id:2,name:'Minimalist',price:10999,mrp:14500,litres:6,tech:'RO + UV',tag:'Compact',finish:'Ivory white',features:['Compact body','Energy saving mode','LED status indicators'],desc:'A compact 6-litre design for smaller counters, with a simple LED indicator and an energy saving mode.'}
];
const paths = {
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
const $=id=>document.getElementById(id);
const dialog=document.querySelector('dialog');
const money=n=>'₹'+n.toLocaleString('en-IN');
const discount=p=>Math.round(100*(p.mrp-p.price)/p.mrp);
const photo=p=>`<span class="photo p${p.id}" role="img" aria-label="${p.name} in ${p.finish}"></span>`;
const price=p=>`<div class="price"><strong>${money(p.price)}</strong><del>${money(p.mrp)}</del><span>${discount(p)}% off</span></div>`;
const addBtn=p=>`<button class="primary full" data-do="add" data-id="${p.id}">${icon('bag')}Add to cart</button>`;
const key='aquapure-shop-v1';
let stored={};
try{stored=JSON.parse(localStorage.getItem(key))||{}}catch{}
const cart=models.map(({id})=>{
 const n=stored.cart?.[id];
 return Number.isInteger(n)&&n>=0&&n<=10?n:0;
});
const saved=new Set(models.filter(p=>Array.isArray(stored.saved)&&stored.saved.includes(p.id)).map(p=>p.id));
let timer;
function notify(message){
 clearTimeout(timer);
 $('toast').textContent=message;
 timer=setTimeout(()=>$('toast').textContent='',2200);
}
function sync(){
 const count=cart.reduce((a,b)=>a+b,0);
 $('count').textContent=count;
 $('wish').hidden=!saved.size;
 $('wish').textContent=saved.size;
 document.querySelector('[data-do="cart"]').setAttribute('aria-label','Shopping cart, '+count+' items');
 document.querySelectorAll('[data-do="like"]').forEach(b=>{
   const active=saved.has(+b.dataset.id);
   b.classList.toggle('liked',active);
   b.setAttribute('aria-pressed',String(active));
 });
 try{localStorage.setItem(key,JSON.stringify({cart,saved:[...saved]}))}catch{}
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
  <small>${p.tech} · ${p.litres} L storage</small>${price(p)}${addBtn(p)}</div></article>`).join('');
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
$('drop').innerHTML=models.map(p=>`<button data-do="view" data-id="${p.id}">${photo(p)}${p.name}</button>`).join('')+allLink;
function detail(p){
 show('AquaPure '+p.name,`<div class="detail"><div>${photo(p)}</div><div>
 <h3>${p.tech} · ${p.litres} L</h3>${price(p)}
 <p>${p.desc}</p><ul class="specs">${p.features.map(f=>'<li>'+f+'</li>').join('')}<li>2-year warranty</li></ul>
 <small>Includes delivery and standard installation</small>${addBtn(p)}
 <button data-do="compare" class="secondary full">Compare models</button></div></div>`,'wide');
}
function compare(){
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
 const options=(name,values)=>Object.entries(values).map(([value,label],i)=>`<label class="choice">${label}<input type="radio" name="${name}" value="${value}" ${i===0?'checked':''}></label>`).join('');
 show('Find my purifier',`<form id="finder">
 <fieldset><legend>How much storage do you need?</legend>${options('size',{6:'6 litres or more',7:'7 litres or more',8:'8 litres'})}</fieldset>
 <fieldset><legend>What’s your budget?</legend>${options('budget',{12000:'Up to ₹12,000',16000:'Up to ₹16,000',20000:'Up to ₹20,000'})}</fieldset>
 <button type="submit" class="primary full">See my match ${icon('arrow')}</button></form>`);
 $('finder').onsubmit=e=>{
  e.preventDefault();
  const form=new FormData(e.target);
  const size=+form.get('size'),budget=+form.get('budget');
  const best=models.filter(p=>p.litres>=size).sort((a,b)=>a.price-b.price)[0];
  const over=best.price-budget;
  show(over>0?'Closest match':'Your match',`<p class="note">${over>0?'No exact match. This model meets your storage requirement and costs '+money(over)+' more than your budget.':'The lowest-priced model with at least '+size+' L of storage within your budget.'}</p>${item(best)}<button class="secondary full" data-do="finder">Change preferences</button><button class="full link" data-do="compare">Compare all models</button>`);
 };
}
const empty=(symbol,title)=>`<div class="empty">${icon(symbol)}<h3>${title}</h3><a href="#shop" class="primary">Shop purifiers</a></div>`;
function savedList(){
 show('Wishlist',[...saved].map(id=>{
  const p=models[id];
  return `<div class="row">${photo(p)}<div><button data-do="view" data-id="${id}"><b>${p.name}</b></button><small>${money(p.price)}</small>
  <button class="link" data-do="add" data-id="${id}">Add to cart</button></div>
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
 show('Shopping cart',rows?rows+summary()+'<button class="primary full" data-do="checkout">Demo checkout '+icon('arrow')+'</button><a class="link full" href="#shop">Continue shopping</a>':empty('bag','Your cart is empty'),'drawer');
}
function checkout(){
 if(!total())return showCart();
 show('Demo checkout',`<p class="note">This is a test order. No payment will be collected and nothing will be shipped.</p>
 <h3>Delivery</h3><p>Sample customer<br>12 Demo Road, Pune, Maharashtra 411001</p>
 <label class="choice">Standard delivery with installation<input type="radio" checked name="delivery"></label>
 <h3>Review order</h3>
 ${selected().map(p=>`<div class="row">${photo(p)}<span>${p.name} × ${cart[p.id]}</span>${money(p.price*cart[p.id])}</div>`).join('')}
 ${summary()}<button data-do="place" class="primary full">Place demo order</button>
 <button data-do="cart" class="link full">Edit cart</button>`,'drawer');
}
function complete(){
 const amount=total();
 if(!amount)return showCart();
 cart.fill(0);sync();
 show('Demo checkout',`<div class="center">${icon('check')}<h3>Demo order complete</h3><p>Order total ${money(amount)} · Amount charged ₹0</p><p>No order was sent to a seller.</p><a href="#shop" class="primary">Return to shop</a></div>`);
}
const actions={
 dismiss:()=>document.querySelector('.notice').remove(),
 menu:()=>show('Menu',`<div class="menu">${allLink}<button data-do="compare">Compare</button><button data-do="finder">Purifier Finder</button><a href="#help">Support</a></div>`,'drawer'),
 shopmenu:()=>drop($('drop').hidden),close:()=>dialog.close(),search,finder,compare,cart:showCart,saved:savedList,
 view:id=>detail(models[id]),checkout,place:complete,
 like:id=>{
  if(saved.has(id))saved.delete(id);else saved.add(id);
  sync();
  if(dialog.open)savedList();else notify(saved.has(id)?'Saved to wishlist':'Removed from wishlist');
 },
 add:id=>{cart[id]=Math.min(10,cart[id]+1);sync();showCart()},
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
render();
