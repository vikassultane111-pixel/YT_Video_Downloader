// Search, help text, sample data and settings for each conversion.
export const example = `{
  "name": "DecoderX",
  "version": "2.0",
  "message": "Hello, World!",
  "active": true
}`;
const enc = ['Encode','Decode'];
const padding = ['padding','Include padding',true];
const upper = ['upper','Uppercase',false];
const spacing = ['spacing','Separate bytes with spaces',true];
const indent = ['indent','Indentation',['2 spaces','4 spaces','Tab']];
const type = ['type','Case',['Uppercase','Lowercase','Title case','Sentence case','camelCase','snake_case','kebab-case']];
const tools = [];
function group(category, list) {
  for(const [id,name,icon,description,sample=example,modes=enc,options=[],format='text'] of list)
    tools.push({category,id,name,icon,description,sample,modes,options,format});
}
group('Encoding',[
  ['base64','Base64','cube','Convert UTF-8 text to Base64 and back.',example,enc,[['urlSafe','URL-safe alphabet',false],padding,['lines','Wrap at 76 characters',false]],'json'],
  ['url','URL Encoding','link','Convert text to and from URL-safe percent encoding.','Hello, World! / café + tea',enc,[['form','Use + for spaces',false]]],
  ['html','HTML Entities','code','Escape markup for display or restore common HTML entities.','<p title="Example">Tea & coffee</p>',enc,[['nonAscii','Encode non-ASCII characters',false]]],
  ['hex','Hexadecimal','hash','Convert UTF-8 text to hexadecimal bytes and back.','Hello, World!',enc,[spacing,upper]],
  ['binary','Binary','binary','Convert text to and from eight-bit binary groups.','Hello!',enc,[spacing]],
  ['unicode','Unicode Escape','language','Read and write Unicode escape sequences, including emoji.','Hello, नमस्ते 👋',enc,[upper]],
  ['base32','Base32','box','Convert UTF-8 text using the RFC 4648 Base32 alphabet.','Hello, DecoderX!',enc,[padding]],
  ['base64url','Base64 URL','globe','Use the URL-safe alphabet for Base64 text.','https://example.com/café?q=tea',enc,[['padding','Include padding',false]]],
  ['octal','Octal','octal','Represent UTF-8 bytes as three-digit octal groups.','Hello!',enc,[spacing]],
  ['morse','Morse Code','radio','Translate letters, numbers and common punctuation to Morse.','HELLO WORLD']
]);
group('Formatters',[
  ['json','JSON Formatter','braces','Validate JSON and switch between readable and compact formats.',example,['Format','Minify'],[indent],'json'],
  ['csv','CSV to JSON','table','Convert a CSV with a header row to a JSON array and back.','city,country\nMumbai,India\nTokyo,Japan',['To JSON','To CSV'],[['delimiter','Delimiter',['Comma','Semicolon','Tab']],indent]],
  ['query','URL Parser','globe','Inspect the parts of an absolute URL without connecting to it.','https://example.com/shop?sort=price&limit=20#offers',['Parse'],[indent]],
  ['jsonString','JSON String','quote','Quote text as a JSON string or unescape a quoted string.','Line one\nLine two: "Hello!"',['Escape','Unescape']],
  ['hexdump','Hex Dump','columns','View byte offsets, hexadecimal values and printable characters.','Hello, DecoderX!\nEnjoy the view.',['Inspect'],[upper]]
]);
group('Checksums',[
  ...['256','512','384','1'].map(bits=>['sha'+bits,'SHA-'+bits,'fingerprint',bits==='1'?'Legacy checksum for compatibility checks only.':'Compute a SHA-'+bits+' checksum of UTF-8 text or file bytes.','Hello, World!',['Hash'],[['digest','Output format',['Hex','Base64']],upper]]),
]);
group('Text tools',[
  ['case','Case Converter','type','Change capitalization or turn a phrase into an identifier.','hello world from DecoderX',['Convert'],[type]],
  ['lines','Line Tools','list','Sort, trim and deduplicate lines in your text.','Paris\nMumbai\nTokyo\nParis\nLondon',['Clean'],[['trim','Trim whitespace',true],['unique','Remove duplicates',true],['empty','Skip empty lines',true],['sort','Sort order',['Original','A to Z','Z to A','Reverse']]]],
  ['reverse','Reverse Text','reverse','Reverse characters while keeping emoji and accents together.','Hello, World!',['Reverse'],[['perLine','Reverse each line separately',true]]],
  ['stats','Text Statistics','chart','Count lines, words, Unicode characters and UTF-8 bytes.',example,['Analyze']],
  ['regex','Regex Tester','regex','Find matches in text using a JavaScript regular expression.','Order 1045\nOrder 1193\nOrder 2218',['Find matches'],[['pattern','Pattern',{value:'\\d+'}],['flags','Flags',{value:'g'}]]],
  ['diff','Text Diff','compare','Compare two texts separated by a line containing three hyphens.','Apples\nOranges\nPlums\n---\nApples\nMangoes\nPlums',['Compare'],[['ignore','Ignore surrounding spaces',false]]]
]);
group('Utilities',[
  ['uuid','UUID Generator','key','Generate random version 4 identifiers on this device.','5',['Generate'],[upper]],
  ['epoch','Epoch Converter','clock','Convert a Unix timestamp or an ISO date with a time zone.','1798156800',['To date','To epoch'],[['unit','Timestamp unit',['Seconds','Milliseconds']]]],
  ['gzip','Gzip','archive','Compress text to Gzip Base64, or restore compressed text.',example,['Compress','Decompress']],
  ['deflate','Deflate','archive','Compress text to Deflate Base64, or restore compressed text.',example,['Compress','Decompress']]
]);
export {tools};
export const catalog=Object.fromEntries(tools.map(t=>[t.id,t]));
export function defaults(tool) {
  return Object.fromEntries(tool.options.map(([key,,v])=>[key,Array.isArray(v)?v[0]:v?.value??v]));
}

