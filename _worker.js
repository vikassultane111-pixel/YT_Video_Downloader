
const origin='https://testenvvk.pages.dev';
const statuses={orders:['New','Confirmed','Processing','Shipped','Delivered','Cancelled'],messages:['Unread','Open','Replied','Resolved']};
const json=(data,status=200,cookie)=>Response.json(data,{status,headers:{
 'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
 ...(cookie?{'Set-Cookie':cookie}:{})
}});
const fail=(message='Please check your details.',status=400)=>{throw json({error:message},status)};
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const clean=(v,max,min=1)=>{
 if(typeof v!=='string'||v.trim().length<min||v.length>max||v.includes('\0'))fail();
 return v.trim();
};
function integer(n,min,max=10000000){
 if(!Number.isSafeInteger(n)||n<min||n>max)fail();
 return n;
}
function email(s){
 const v=clean(s,150);
 if(!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(v))fail('Enter a valid email address.');
 return v;
}
function product(r){return {...JSON.parse(r.data),id:r.id,live:!!r.live,version:r.version,custom:!!r.custom}}
const cols='id,data,live,version,image IS NOT NULL AS custom';
const conflict=()=>fail('This record changed. Refresh to see its latest version.',409);
async function readBody(req,limit){
 if(req.headers.get('content-type')?.split(';')[0]!=='application/json')fail('Expected JSON.',415);
 if(+req.headers.get('content-length')>limit||!req.body)fail('Invalid request size.',413);
 let size=0,str='';
 const decoder=new TextDecoder();
 for await(const part of req.body){
  if((size+=part.length)>limit)fail('Upload is too large.',413);
  str+=decoder.decode(part,{stream:true});
 }
 try{const b=JSON.parse(str+decoder.decode());if(b&&typeof b==='object'&&!Array.isArray(b))return b}catch{}
 fail();
}
async function handle(request,env){
 const url=new URL(request.url);
 if(!url.pathname.startsWith('/api/'))return env.ASSETS.fetch(request);
 if(url.origin!==origin||!env.AQUA_DB)fail('Use the main testenvvk store.',403);
 const db=env.AQUA_DB;
 const q=(sql,...args)=>args.length?db.prepare(sql).bind(...args):db.prepare(sql);
 const route=url.pathname.slice(5),method=request.method,now=Math.floor(Date.now()/1000);
 const get=method==='GET';
 if(!get&&(request.headers.get('origin')!==origin||!['POST','PATCH','DELETE'].includes(method)))fail('Request not allowed.',403);
 if(get&&route==='catalog'){
  const rows=await q(`SELECT ${cols} FROM products WHERE live=1 ORDER BY id`).all();
  return json(rows.results.map(product));
 }
 if(get&&route==='photo'){
  const r=await q('SELECT image FROM products WHERE id=? AND live=1 AND version=?',url.searchParams.get('id'),url.searchParams.get('v')).first();
  if(!r?.image)fail('Image unavailable.',404);
  return new Response(Uint8Array.from(atob(r.image),c=>c.charCodeAt(0)),{headers:{'Content-Type':'image/webp','Cache-Control':'public, max-age=3600','X-Content-Type-Options':'nosniff'}});
 }
 const cookie=(token,seconds)=>`__Host-aqua=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${seconds}`;
 const token=request.headers.get('cookie')?.match(/(?:^|;\s*)__Host-aqua=([a-f0-9-]{72})(?:;|$)/)?.[1];
 const sid=token?await hash(token):null;
 const session=async()=>sid&&await q('SELECT expires FROM sessions WHERE token=? AND expires>?',sid,now).first();
 async function limit(scope,max){
  const ip=request.headers.get('CF-Connecting-IP')||'local';
  const key=await hash(`${scope}:${ip}:${Math.floor(now/600)}`);
  const row=await q('INSERT INTO limits VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 RETURNING hits',key,now+610).first();
  if(row.hits>max)fail('Please wait a few minutes before trying again.',429);
  if(row.hits===1)await q('DELETE FROM limits WHERE expires<?',now).run();
 }
 if(get&&route==='session'){
  const r=await q('SELECT salt,verifier IS NULL AS setup, until_time FROM owner WHERE id=1').first();
  if(!r)fail('Admin setup is being prepared.',503);
  return json({active:!!await session(),salt:r.salt,setup:!!r.setup,expired:!!r.setup&&r.until_time<now});
 }
 if(route==='logout'&&method==='POST'){
  if(sid)await q('DELETE FROM sessions WHERE token=?',sid).run();
  return json({ok:true},200,cookie('',0));
 }
 if(method==='POST'&&['activate','login','password'].includes(route)){
  await limit('signin',10);
  const b=await readBody(request,2048);
  const verify=async value=>{
   if(!/^[a-f0-9]{64}$/.test(clean(value,64,64)))fail();
   return hash('aquapure-admin:'+value);
  };
  const proof=await verify(b.proof);
  const denied=()=>fail('Incorrect password or invalid or expired setup code.',401);
  if(route==='activate'){
   const activation=await hash(clean(b.code,100));
   if(!(await q('UPDATE owner SET activation=NULL,until_time=NULL,verifier=? WHERE id=1 AND activation=? AND until_time>=? AND verifier IS NULL RETURNING id',proof,activation,now).first()))denied();
  }else{
   if(!await q('SELECT id FROM owner WHERE verifier=?',proof).first())denied();
   if(route==='password'){
    if(!await session())denied();
    const next=await verify(b.next);
    if(next===proof)fail('Choose a different password.');
    await db.batch([q('UPDATE owner SET verifier=? WHERE verifier=?',next,proof),q('DELETE FROM sessions')]);
    return json({ok:true},200,cookie('',0));
   }
  }
  const fresh=crypto.randomUUID()+crypto.randomUUID();
  await db.batch([q('DELETE FROM sessions WHERE expires<=?',now),q('INSERT INTO sessions SELECT ?,? FROM owner WHERE verifier=?',await hash(fresh),now+28800,proof)]);
  return json({ok:true},200,cookie(fresh,28800));
 }
 if(method==='POST'&&['orders','messages'].includes(route)){
  await limit(route,10);
  const b=await readBody(request,16384);
  const key=clean(b.key,36,36);
  if(!/^[a-f0-9-]{36}$/.test(key))fail();
  const id=(route==='orders'?'AP-':'AQ-')+crypto.randomUUID().replaceAll('-','').slice(0,12).toUpperCase();
  const name=clean(b.name,80,2),mail=email(b.email);
  if(route==='messages'){
   await q('INSERT INTO messages(id,request_key,name,email,subject,message) VALUES(?,?,?,?,?,?) ON CONFLICT(request_key) DO NOTHING',id,key,name,mail,clean(b.subject,100),clean(b.message,1800,5)).run();
  }else{
   if(!Array.isArray(b.items)||!b.items.length||b.items.length>50||new Set(b.items.map(i=>i?.id)).size!==b.items.length)fail('Check your shopping cart.');
   const customer={name,email:mail,phone:clean(b.phone,10,10),address:clean(b.address,320,6),pin:clean(b.pin,6,6)};
   if(!/^[6-9]\d{9}$/.test(customer.phone)||!/^[1-9]\d{5}$/.test(customer.pin))fail('Check the phone number and PIN code.');
   const ids=b.items.map(i=>integer(i?.id,0));
   const {results}=await q(`SELECT ${cols} FROM products WHERE live=1 AND id IN (${ids.map(()=>'?')})`,...ids).all();
   const items=b.items.map(i=>{
    const r=results.find(p=>p.id===i.id);
    if(!r||r.version!==i.version)fail('The catalogue changed. Refresh the store and review your cart.',409);
    const p=product(r);
    return {id:p.id,name:p.name,price:p.price,qty:integer(i.qty,1,10)};
   });
   const total=items.reduce((v,i)=>v+i.qty*i.price,0);
   await q('INSERT INTO orders(id,request_key,customer,items,total) VALUES(?,?,?,?,?) ON CONFLICT(request_key) DO NOTHING',id,key,JSON.stringify(customer),JSON.stringify(items),total).run();
  }
  return json(await q(`SELECT id${route==='orders'?',total':''} FROM ${route} WHERE request_key=?`,key).first(),201);
 }
 if(!await session())fail('Sign in to continue.',401);
 if(get&&route==='admin'){
  const [products,orders,messages]=await db.batch([
   q(`SELECT ${cols} FROM products ORDER BY id`),
   q("SELECT COUNT(*) AS total,COUNT(CASE WHEN status='New' THEN 1 END) AS fresh FROM orders"),
   q("SELECT COUNT(*) AS total,COUNT(CASE WHEN status='Unread' THEN 1 END) AS fresh FROM messages")]);
  return json({products:products.results.map(product),orders:orders.results[0],messages:messages.results[0],statuses});
 }
 if(get&&['orders','messages'].includes(route)){
  const offset=integer(Number(url.searchParams.get('offset')),0);
  const filter=url.searchParams.get('status'),term=(url.searchParams.get('q')||'').trim().slice(0,80);
  const search=route==='orders'?'customer || items':'name || email || subject || message';
  const rows=await q(`SELECT * FROM ${route} WHERE (?='' OR status=?) AND instr(lower(id || ${search}),lower(?))>0 ORDER BY created DESC,rowid DESC LIMIT 26 OFFSET ?`,filter||'',filter||'',term,offset).all();
  const list=rows.results.slice(0,25).map(({request_key,...r})=>route==='orders'?{...r,customer:JSON.parse(r.customer),items:JSON.parse(r.items)}:r);
  return json({list,more:rows.results.length>25});
 }
 const b=await readBody(request,205000);
 if(['orders','messages'].includes(route)&&method==='PATCH'){
  if(!statuses[route].includes(b.status))fail();
  if(!await q(`UPDATE ${route} SET status=?,note=?,version=version+1 WHERE id=? AND version=? RETURNING id`,b.status,clean(b.note,1000,0),clean(b.id,24),integer(b.version,1)).first())conflict();
  return json({ok:true});
 }
 if(route==='products'&&method==='DELETE'){
  if(!await q('DELETE FROM products WHERE id=? AND version=? RETURNING id',integer(b.id,0),integer(b.version,1)).first())conflict();
  return json({ok:true});
 }
 if(route==='products'&&['POST','PATCH'].includes(method)){
  if(!Array.isArray(b.features)||!b.features.length||b.features.length>8)fail('Enter 1 to 8 features.');
  const p={name:clean(b.name,60),price:integer(b.price,1),mrp:integer(b.mrp,1),litres:integer(b.litres,1,999),tech:clean(b.tech,64),tag:clean(b.tag,30),finish:clean(b.finish,48),features:b.features.map(f=>clean(f,110)),desc:clean(b.desc,600),picture:integer(b.picture,0,2)};
  if(p.mrp<p.price)fail('MRP must be at least the selling price.');
  const image=b.image||null;
  if(image&&(!/^UklGR[a-zA-Z0-9+/]+=*$/.test(clean(image,190000))||atob(image.slice(0,16)).slice(8,12)!=='WEBP'))fail('Choose a smaller WebP image.');
  const args=[JSON.stringify(p),b.live===true?1:0,image];
  if(method==='POST')return json(await q('INSERT INTO products(data,live,image) VALUES(?,?,?) RETURNING id',...args).first(),201);
  if(!await q(`UPDATE products SET data=?,live=?,image=CASE WHEN ?=1 THEN image ELSE ? END,version=version+1 WHERE id=? AND version=? RETURNING id`,args[0],args[1],b.keepImage===true?1:0,image,integer(b.id,0),integer(b.version,1)).first())conflict();
  return json({id:b.id});
 }
 fail('Not found.',404);
}
export default {async fetch(request,env){
 try{return await handle(request,env)}catch(error){
  if(error instanceof Response)return error;
  console.error('AquaPure request failed',error.name);
  return json({error:'Could not process this request. Try again shortly.'},500);
 }
}};
