const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});
export const maxBytes = 1024*1024;
const outputLimit=4*maxBytes;
function fail(message){throw new Error(message)}
function text(bytes) {
  try {return decoder.decode(bytes)}
  catch {fail('This data is not valid UTF-8 text. Check the format and source.')}
}
function hex(n,digits=2){return n.toString(16).padStart(digits,'0')}
function b64(bytes) {
  let data='';
  for(let i=0;i<bytes.length;i+=16384)data+=String.fromCharCode(...bytes.subarray(i,i+16384));
  return btoa(data);
}
function un64(s,urlSafe=false){
  let value=s.replace(/\s+/g,'');
  if(urlSafe)value=value.replaceAll('-','+').replaceAll('_','/');
  if(!/^[a-zA-Z0-9+/]*={0,2}$/.test(value))fail('Invalid Base64 alphabet or misplaced padding. Check the URL-safe option.');
  try {return Uint8Array.from(atob(value),ch=>ch.charCodeAt(0))}
  catch {fail('Invalid Base64 length or padding. Check for missing characters.')}
}
function base32(value,reverse,padding) {
  const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let result='',buffer=0,count=0;
  if(reverse){
    const s=value.toUpperCase().replace(/\s/g,'');
    const raw=s.replace(/=+$/,'');
    if(!/^[A-Z2-7]+$/.test(raw)||![0,2,4,5,7].includes(raw.length%8)||(raw!==s&&(s.length%8||s.length-raw.length>6)))fail('Invalid Base32 data or padding.');
    const bytes=[];
    for(const ch of raw){
      buffer=(buffer<<5)|alphabet.indexOf(ch);
      count+=5;
      if(count>=8){count-=8;bytes.push((buffer>>>count)&255)}
    }
    if(buffer&((1<<count)-1))fail('Invalid Base32 trailing bits.');
    return text(new Uint8Array(bytes));
  }
  for(const n of encoder.encode(value)){
    buffer=(buffer<<8)|n;
    count+=8;
    while(count>=5){count-=5;result+=alphabet[(buffer>>>count)&31]}
  }
  if(count)result+=alphabet[(buffer<<(5-count))&31];
  return padding?result.padEnd(Math.ceil(result.length/8)*8,'='):result;
}
function byteNotation(s,radix,width,reverse,o){
  if(!reverse){
    const bytes=encoder.encode(s);
    if(bytes.length*(width+Number(o.spacing))>outputLimit)fail('Encoded output exceeds 4 MB. Use a smaller input.');
    const result=Array.from(bytes,n=>n.toString(radix).padStart(width,'0')).join(o.spacing?' ':'');
    return o.upper?result.toUpperCase():result;
  }
  const raw=s.replace(/\s+/g,'');
  if(!raw||raw.length%width||!({16:/^[a-f\d]+$/i,8:/^[0-7]+$/,2:/^[01]+$/})[radix].test(raw))
    fail('Expected groups of '+width+' base-'+radix+' digits.');
  const bytes=new Uint8Array(raw.length/width);
  for(let i=0;i<bytes.length;i++){
    const n=parseInt(raw.slice(i*width,i*width+width),radix);
    if(n>255)fail('Octal byte is out of range.');
    bytes[i]=n;
  }
  return text(bytes);
}
const entities={'&':'amp','<':'lt','>':'gt','"':'quot',"'":'#39','\u00a0':'nbsp'};
const chars={...Object.fromEntries(Object.entries(entities).map(([k,v])=>[v,k])),apos:"'",copy:'©',reg:'®',euro:'€',trade:'™',mdash:'—',ndash:'–',hellip:'…'};
function html(s,reverse,all) {
  if(!reverse)return s.replace(all?/[&<>"'\u0080-\u{10ffff}]/gu:/[&<>"'\u00a0]/g,ch=>'&'+(entities[ch]??'#'+ch.codePointAt(0))+';');
  return s.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi,(m,key)=>{
    if(!key.startsWith('#'))return Object.hasOwn(chars,key)?chars[key]:m;
    const n=key[1].toLowerCase()==='x'?parseInt(key.slice(2),16):Number(key.slice(1));
    if(n>0x10ffff||(n>=0xd800&&n<=0xdfff))fail('Invalid Unicode code point.');
    return String.fromCodePoint(n);
  });
}
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,?!-/';
const marks='.- -... -.-. -.. . ..-. --. .... .. .--- -.- .-.. -- -. --- .--. --.- .-. ... - ..- ...- .-- -..- -.-- --.. ----- .---- ..--- ...-- ....- ..... -.... --... ---.. ----. .-.-.- --..-- ..--.. -.-.-- -....- -..-.'.split(' ');
function morse(s,reverse){
  const lookup=(seq,items,t)=>items[seq.indexOf(t)]??fail('Unsupported Morse character or sequence.');
  if(reverse)return s.trim().split(/\s*\/\s*/).map(w=>w.split(/\s+/).map(t=>lookup(marks,alphabet,t)).join('')).join(' ');
  return s.trim().toUpperCase().split(/\s+/).map(w=>[...w].map(t=>lookup(alphabet,marks,t)).join(' ')).join(' / ');
}
function indent(o){return o.indent==='Tab'?'\t':o.indent==='4 spaces'?'    ':'  '}
// Validate with JSON.parse, then preserve original number literals, escape spelling and key order.
function formatJSON(s,compact,o){
  JSON.parse(s);
  let out='',depth=0,previous='';
  const newline=()=>compact?'':'\n'+indent(o).repeat(depth);
  for(const match of s.matchAll(/"(?:[^"\\]|\\.)*"|[{}[\],:]|[^\s{}[\],:"]+/g)){
    const token=match[0];
    const opened=previous==='['||previous==='{';
    if(token===']'||token==='}'){
      depth--;
      if(!opened)out+=newline();
    } else if(opened||previous===',')out+=newline();
    if(token==='['||token==='{')depth++;
    if(depth>256)fail('JSON nesting exceeds 256 levels.');
    out+=token===':'&&!compact?': ':token;
    if(out.length>outputLimit)fail('Formatted JSON exceeds 4 MB.');
    previous=token;
  }
  return out;
}
function csv(s,reverse,o) {
  const sep={Comma:',',Semicolon:';',Tab:'\t'}[o.delimiter]||',';
  if(reverse){
    const rows=JSON.parse(s);
    if(!Array.isArray(rows)||!rows.length||rows.some(r=>!r||Array.isArray(r)||typeof r!=='object'))fail('Use a JSON array of objects.');
    const fields=Array.from(new Set(rows.flatMap(row=>Object.keys(row))));
    if(!fields.length||fields.length*rows.length>250000)fail('Use 1 to 250,000 CSV cells.');
    function quote(x) {
      const t=typeof x==='object'&&x!==null?JSON.stringify(x):String(x??'');
      return /["\r\n]/.test(t)||t.includes(sep)?'"'+t.replaceAll('"','""')+'"':t;
    }
    return [fields.map(quote).join(sep),...rows.map(r=>fields.map(k=>quote(Object.hasOwn(r,k)?r[k]:'')).join(sep))].join('\r\n');
  }
  const rows=[];
  let row=[],field='',quoted=false,ended=false;
  s=s.replace(/^\uFEFF/,'');
  for(let i=0;i<=s.length;i++){
    const c=s[i];
    if(quoted){
      if(c===undefined)fail('Unclosed quoted CSV field.');
      if(c!=='"')field+=c;
      else if(s[i+1]==='"'){field+='"';i++}
      else {quoted=false;ended=true}
    }else if(c===sep||c==='\n'||c==='\r'||c===undefined){
      if(c===undefined&&!field&&!row.length&&!ended)break;
      row.push(field);field='';ended=false;
      if(c!==sep){
        if(c==='\r'&&s[i+1]==='\n')i++;
        rows.push(row);row=[];
      }
    }else if(ended)fail('Unexpected text after a quoted CSV field.');
    else if(c==='"'){if(field)fail('Unexpected quote inside a CSV field.');quoted=true}
    else field+=c;
  }
  const keys=rows.shift();
  if(!keys||new Set(keys).size!==keys.length||keys.some(k=>!k.trim()))fail('Use unique, non-empty column headers.');
  if(keys.length*rows.length>250000||keys.join('').length*rows.length>outputLimit)fail('Too many cells for JSON output.');
  return JSON.stringify(rows.map((r,i)=>{
    if(r.length!==keys.length)fail('Unexpected field count on record '+(i+2)+'.');
    return Object.fromEntries(keys.map((k,j)=>[k,r[j]]));
  }),null,indent(o));
}
function compare(s,ignore) {
  const parts=s.split(/\r?\n---\r?\n/);
  if(parts.length!==2)fail('Separate the two versions with a line containing only ---.');
  const [a,b]=parts.map(p=>p.split(/\r?\n/).map(line=>ignore?line.trim():line));
  if(Math.max(a.length,b.length)>1500)fail('Compare up to 1,500 lines per version.');
  const longest=Array.from({length:a.length+1},()=>new Uint16Array(b.length+1));
  for(let i=a.length-1;i>=0;i--)for(let j=b.length-1;j>=0;j--)
    longest[i][j]=a[i]===b[j]?1+longest[i+1][j+1]:Math.max(longest[i+1][j],longest[i][j+1]);
  let i=0,j=0;
  const out=[];
  while(i<a.length||j<b.length){
    if(a[i]===b[j]){out.push('  '+a[i++]);j++}
    else if(i<a.length&&(j===b.length||longest[i+1][j]>=longest[i][j+1]))out.push('- '+a[i++]);
    else out.push('+ '+b[j++]);
  }
  return out.join('\n');
}
function convertCase(s,type){
  const lower=s.toLowerCase();
  const cap=v=>v.slice(0,1).toUpperCase()+v.slice(1);
  if(type==='Uppercase')return s.toUpperCase();
  if(type==='Lowercase')return lower;
  if(type==='Sentence case')return cap(lower);
  if(type==='Title case')return lower.replace(/[\p{L}\p{N}]+/gu,cap);
  const words=s.replace(/([a-z])([A-Z])/g,'$1 $2').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu)||[];
  if(type==='camelCase')return words.map((v,i)=>i?cap(v):v).join('');
  return words.join(type==='snake_case'?'_':'-');
}
async function compress(s,id,reverse){
  const bytes=reverse?un64(s):encoder.encode(s);
  const stream=new Blob([bytes]).stream().pipeThrough(reverse?new DecompressionStream(id):new CompressionStream(id));
  const reader=stream.getReader(),parts=[];
  let length=0;
  for(;;){
    const {value,done}=await reader.read();
    if(done)break;
    length+=value.byteLength;
    if(length>outputLimit){await reader.cancel();fail('Decompressed text exceeds 4 MB.')}
    parts.push(value);
  }
  const result=new Uint8Array(await new Blob(parts).arrayBuffer());
  return reverse?text(result):b64(result);
}
async function run({id,value:s,mode=0,options:o={},raw}){
  const reverse=mode===1;
  if(id.startsWith('sha')){
    const bytes=new Uint8Array(await crypto.subtle.digest('SHA-'+id.slice(3),raw??encoder.encode(s)));
    if(o.digest==='Base64')return b64(bytes);
    const result=Array.from(bytes,n=>hex(n)).join('');
    return o.upper?result.toUpperCase():result;
  }
  switch(id){
    case 'base64':
    case 'base64url':{
      const urlSafe=id==='base64url'||o.urlSafe;
      if(reverse)return text(un64(s,urlSafe));
      let result=b64(encoder.encode(s));
      if(urlSafe)result=result.replaceAll('+','-').replaceAll('/','_');
      if(!o.padding)result=result.replace(/=+$/,'');
      return o.lines?result.match(/.{1,76}/g)?.join('\n')??'':result;
    }
    case 'base32':return base32(s,reverse,o.padding);
    case 'url':
      if(reverse)return decodeURIComponent(o.form?s.replaceAll('+',' '):s);
      return o.form?encodeURIComponent(s).replaceAll('%20','+'):encodeURIComponent(s);
    case 'html':return html(s,reverse,o.nonAscii);
    case 'hex':return byteNotation(s,16,2,reverse,o);
    case 'binary':return byteNotation(s,2,8,reverse,o);
    case 'octal':return byteNotation(s,8,3,reverse,o);
    case 'unicode':{
      if(reverse){
        if(/\\u(?![a-f0-9]{4})/i.test(s))fail('Expected four hex digits after each \\u.');
        return s.replace(/\\u([a-f\d]{4})/gi,(_,h)=>String.fromCharCode(parseInt(h,16)));
      }
      if(s.length*6>outputLimit)fail('Escaped text exceeds 4 MB.');
      return s.replace(/[\s\S]/g,c=>'\\u'+(o.upper?hex(c.charCodeAt(0),4).toUpperCase():hex(c.charCodeAt(0),4)));
    }
    case 'morse':return morse(s,reverse);
    case 'json':return formatJSON(s,reverse,o);
    case 'jsonString':{
      if(!reverse)return JSON.stringify(s);
      const val=JSON.parse(s);
      if(typeof val!=='string')fail('Enter a quoted JSON string.');
      return val;
    }
    case 'query':{
      const url=new URL(s.trim());
      const {protocol,hostname,port,pathname,hash}=url;
      return JSON.stringify({protocol,hostname,port,pathname,parameters:[...url.searchParams.entries()],hash},null,indent(o));
    }
    case 'csv':return csv(s,reverse,o);
    case 'hexdump':{
      const bytes=encoder.encode(s),rows=[];
      if(bytes.length>700000)fail('Hex dump is too large.');
      for(let i=0;i<bytes.length;i+=16){
        const part=Array.from(bytes.subarray(i,i+16));
        const codes=part.map(n=>hex(n)).join(' ').padEnd(47);
        rows.push(hex(i,8)+'  '+(o.upper?codes.toUpperCase():codes)+'  '+part.map(n=>n>=32&&n<127?String.fromCharCode(n):'.').join(''));
      }
      return rows.join('\n');
    }
    case 'case':return convertCase(s,o.type);
    case 'lines':{
      let lines=s.split(/\r?\n/);
      if(o.trim)lines=lines.map(v=>v.trim());
      if(o.empty)lines=lines.filter(v=>v.length);
      if(o.unique)lines=Array.from(new Set(lines));
      if(o.sort==='Reverse')lines.reverse();
      else if(o.sort!=='Original')lines.sort((a,b)=>a.localeCompare(b)*(o.sort==='A to Z'?1:-1));
      return lines.join('\n');
    }
    case 'reverse':{
      const segmenter=new Intl.Segmenter(undefined,{granularity:'grapheme'});
      const flip=v=>Array.from(segmenter.segment(v),t=>t.segment).reverse().join('');
      return o.perLine?s.split(/\r?\n/).map(flip).join('\n'):flip(s);
    }
    case 'stats':return JSON.stringify({lines:s.split(/\r?\n/).length,words:s.match(/\S+/gu)?.length||0,characters:[...s].length,bytes:encoder.encode(s).length},null,2);
    case 'regex':{
      const pattern=new RegExp(o.pattern,o.flags),matches=[];
      for(const match of s.matchAll(pattern.global?pattern:new RegExp(pattern.source,pattern.flags+'g'))){
        matches.push({index:match.index,match:match[0]});
        if(!pattern.global||matches.length>=1000)break;
      }
      return JSON.stringify(matches,null,2);
    }
    case 'diff':return compare(s,o.ignore);
    case 'uuid':{
      if(!/^\d+$/.test(s.trim())||+s<1||+s>1000)fail('Enter how many UUIDs to generate (1–1,000).');
      const ids=Array.from({length:+s},()=>crypto.randomUUID()).join('\n');
      return o.upper?ids.toUpperCase():ids;
    }
    case 'epoch':{
      const scale=o.unit==='Milliseconds'?1:1000;
      if(reverse&&!/(?:Z|[+-]\d\d:\d\d)$/i.test(s.trim()))fail('Use ISO format with a time zone, for example 2026-01-01T00:00:00Z.');
      if(!reverse&&!/^-?\d+(?:\.\d+)?$/.test(s.trim()))fail('Enter a numeric timestamp.');
      const d=new Date(reverse?Date.parse(s.trim()):Number(s)*scale);
      if(!Number.isFinite(d.getTime()))fail('Invalid date or timestamp.');
      return reverse?String(d.getTime()/scale):d.toISOString();
    }
    case 'gzip':
    case 'deflate':return compress(s,id,reverse);
    default:fail('Unknown tool.');
  }
}
export async function transform(job) {
  if((job.raw?.byteLength??encoder.encode(job.value).length)>maxBytes)fail('Input exceeds 1 MB.');
  const result=await run(job);
  if(encoder.encode(result).length>outputLimit)fail('Output exceeds 4 MB.');
  return result;
}

