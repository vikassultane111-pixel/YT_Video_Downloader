
const escapeText=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
async function requestData(path,body,method=body?'POST':'GET'){
 const res=await fetch('/api/'+path,{method,credentials:'same-origin',cache:'no-store',...(body?{body:JSON.stringify(body),headers:{'Content-Type':'application/json'}}:{})});
 const data=await res.json().catch(()=>null);
 if(!data||!res.ok){
  const error=new Error(data?.error||'Could not connect to the store. Please try again.');
  error.status=res.status;
  throw error;
 }
 return data;
}
const money=n=>'₹'+n.toLocaleString('en-IN');
const $=id=>document.getElementById(id);
function displayProduct(p){
 const result={...p};
 for(const k of ['name','tag','desc','tech','finish'])result[k]=escapeText(p[k]);
 result.features=p.features.map(escapeText);
 return result;
}
const photo=p=>p.custom&&p.live?`<img class="photo custom" src="/api/store/photo?id=${p.id}&amp;v=${p.version}" alt="${p.name}">`:`<span class="photo p${p.picture}" role="img" aria-label="${p.name} in ${p.finish}"></span>`;

