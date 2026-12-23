/* Uses real Python HTTP endpoints with a simulated DOM. Run: node test_controls.cjs */
const {spawn}=require('node:child_process'),fs=require('node:fs'),vm=require('node:vm'),net=require('node:net'),assert=require('node:assert/strict');
class Node{
 constructor(tag='div'){this.tag=tag;this.children=[];this.style={};this._value='';this.textContent='';this.hidden=false;this.disabled=false;this.attrs={};this.dataset={};this.events={};this.className='';this.inert=false;this.classList={contains:n=>this.className.split(/\s+/).includes(n),toggle:(n,on)=>{const a=new Set(this.className.split(/\s+/).filter(Boolean));const active=on===undefined?!a.has(n):on;active?a.add(n):a.delete(n);this.className=[...a].join(' ');return active},add:n=>this.classList.toggle(n,true),remove:n=>this.classList.toggle(n,false)}}
 get value(){return this.tag==='select'?(this.children.some(c=>c.value===this._value)?this._value:(this.children[0]?.value??'')):this._value}
 set value(v){this._value=String(v)}
 append(...nodes){this.children.push(...nodes)}
 replaceChildren(...nodes){this.children=nodes;if(this.tag==='select')this._value=''}
 setAttribute(k,v){this.attrs[k]=String(v)}
 removeAttribute(k){delete this.attrs[k]}
 addEventListener(n,f){this.events[n]=f}
 focus(){this.focused=true}
 scrollIntoView(){}
 remove(){this.removed=true}
 click(){if(this.tag==='a')this.clicked=true}
}
const nodeText=n=>[String(n.textContent),...n.children.map(nodeText)].join(' ');
const ids=new Map(),html=fs.readFileSync('index.html','utf8'),names=[...html.matchAll(/<([a-z][\w-]*)[^>]*\bid="([^"]+)"/gi)];
for(const [,tag,id] of names){ids.set(id,new Node(tag))}
const $=id=>{assert(ids.has(id),"Unknown UI id "+id);return ids.get(id)};
for(const id of ['column-filter','columns']){$(id).tag='select'}
for(const value of ['all','numeric','text','empty','missing']){const option=new Node('option');option.value=value;$('column-filter').append(option)}
const nodes=[...Object.keys({overview:1,evidence:1,relationships:1,records:1})].flatMap(view=>[0,1].map(()=>{const b=new Node('button');b.dataset.view=view;return b}));
const doc={documentElement:new Node('html'),body:new Node('body'),getElementById:$,createElement:t=>new Node(t),createElementNS:(_n,t)=>new Node(t),querySelectorAll:()=>nodes,addEventListener(){}};
const storage=new Map();let mobile=false,downloaded=null,downloadName=null,passes=0,base;const offline=process.env.OFFLINE==="1";
const mk=(name,contents)=>({name,size:Buffer.byteLength(contents),contents,arrayBuffer:async()=>new Uint8Array(Buffer.from(contents)).buffer});
async function waitUntil(test){for(let i=0;i<100;i++){if(test())return;await new Promise(r=>setTimeout(r,20))}throw Error('Timed out waiting for control async result')}
async function main(){const port=await new Promise(r=>{const s=net.createServer();s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>r(p))})});base='http://127.0.0.1:'+port;
 const server=spawn(process.env.PYTHON||'python',['app.py','--port',String(port)],{cwd:__dirname,stdio:['ignore','pipe','pipe']});
 try{
 await new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('Server not ready')),10000);server.stdout.once('data',()=>{clearTimeout(t);resolve()});server.once('error',reject)});
 const win={events:{},location:{protocol:offline?"file:":"http:"},addEventListener(k,v){this.events[k]=v}};
 const context={document:doc,window:win,matchMedia:()=>({matches:mobile}),localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},fetch:(url,o)=>{assert(!offline,"Offline mode must never fetch");return fetch(base+url,{...o,body:o?.body?.contents})},TextEncoder,TextDecoder,Blob,URL:{createObjectURL:b=>{downloaded=b;return 'blob:mock'},revokeObjectURL(){}},setTimeout:()=>{},console};
 vm.createContext(context);if(offline){const standalone=fs.readFileSync("Data-Detective.html","utf8");assert(standalone.includes("<style>")&&!standalone.includes("<script src="));const script=standalone.match(/<script>\n([\s\S]*)<\/script>/)[1];vm.runInContext(script,context)}else vm.runInContext(fs.readFileSync("ui.js","utf8"),context);
 const check=async(n,fn)=>{await fn();console.log('PASS '+n);passes++};
 const load=()=>waitUntil(()=>$('status').textContent.startsWith('Analysis complete'));
 const nav=v=>nodes.find(n=>n.dataset.view===v).events.click();
 const upload=(name,c)=>$('file').events.change({target:{files:[mk(name,c)],value:'x'}});
 await check('sample, metrics, findings and completeness',async()=>{await load();assert.equal($('metrics').children.length,4);assert.equal($('metrics').children[0].children[1].textContent,'14');assert.equal($('metrics').children[1].children[1].textContent,'3');assert.equal($('metrics').children[2].children[1].textContent,'1');assert.equal($('metrics').children[3].children[1].textContent,'2');assert.ok(nodeText($('completeness')).includes('95.714%'));assert.equal($('notes').children.length,3)});
 await check('navigation, column filter, selection and field click',async()=>{nav('evidence');assert.equal($('evidence').hidden,false);assert.equal($('overview').hidden,true);$('column-filter').value='numeric';$('column-filter').events.change();assert.equal($('columns').children.length,3);$('columns').value='3';$('columns').events.change();assert.equal($('distributiontitle').textContent,'Numeric histogram');assert.equal($('distribution').children[0].className,'histogram');$('column-filter').value='empty';$('column-filter').events.change();assert.equal($('columns').disabled,true);assert.ok(nodeText($('distribution')).includes('No columns'));$('column-filter').value='text';$('column-filter').events.change();$('fieldtable').children[0].children[1].children[0].children[0].children[0].events.click();assert.equal($('distributiontitle').textContent,'Top categories');assert.ok(nodeText($('distribution')).includes('Notebook'))});
 await check('relationship view with true correlation and pair count',async()=>{nav('relationships');assert.equal($('relationships').hidden,false);assert.ok(nodeText($('correlations')).includes('units / revenue'));assert.ok(nodeText($('correlations')).includes('14 pairs'))});
 await check('preview search, no match, clear',async()=>{nav('records');assert.equal($('preview').children[0].children[1].children.length,12);$('record-search').value='Marker';$('record-search').events.input();assert.equal($('preview').children[0].children[1].children.length,3);$('record-search').value='NOT-FOUND';$('record-search').events.input();assert.ok(nodeText($('preview')).includes('No matching'));$('clear-search').events.click();assert.equal($('preview').children[0].children[1].children.length,12)});
 await check('report download generated valid JSON without raw rows',async()=>{$('download').events.click();assert(downloaded);const obj=JSON.parse(await downloaded.text());assert.equal(obj.rows,14);assert.equal(obj.missing,3);assert.equal(obj.duplicates,1);assert.equal(obj.profiles.length,5);assert.ok(!('preview' in obj));assert.equal(doc.body.children.at(-1).download,'data-detective-report.json');assert.equal(doc.body.children.at(-1).clicked,true)});
 await check('theme, preference persistence, desktop sidebar',async()=>{$('theme').events.click();assert.equal(doc.documentElement.dataset.theme,'dark');assert.equal(storage.get('dd-theme'),'dark');$('top-theme').events.click();assert.equal(doc.documentElement.dataset.theme,'light');$('toggle-sidebar').events.click();assert.equal($('toggle-sidebar').attrs['aria-expanded'],'false');$('toggle-sidebar').events.click();assert.equal($('toggle-sidebar').attrs['aria-expanded'],'true')});
 await check('CSV file upload and negative correlation',async()=>{upload('custom.csv','a,b,group\n1,9,North\n2,6,South\n3,3,North\n4,,\n');await load();assert.equal($('sidefilename').textContent,'custom.csv');assert.equal($('metrics').children[0].children[1].textContent,'4');assert.ok(nodeText($('correlations')).includes('-1.00'));assert.equal($('correlations').children[0].children[1].children[0].className,'corrfill neg')});
 await check('drag and drop and missing filter',async()=>{$('drop').events.dragover({preventDefault(){}});assert.equal($('drop').classList.contains('drag'),true);$('drop').events.drop({preventDefault(){},dataTransfer:{files:[mk('drop.csv','x,y\n0,\n2,2\n')]}});await load();assert.equal($('drop').classList.contains('drag'),false);assert.equal($('sidefilename').textContent,'drop.csv');$('column-filter').value='missing';$('column-filter').events.change();assert.equal($('columns').children.length,1);assert.equal($('columns').children[0].textContent,'y')});
 await check('header-only CSV without false completeness',async()=>{upload('header.csv','a,b\n');await load();assert.ok(nodeText($('completeness')).includes('—'));assert.ok(nodeText($('preview')).includes('No records'))});
 await check('malformed/non-CSV/empty/oversized files, stale report disabled',async()=>{upload('wrong.csv','a,b\n1\n');await waitUntil(()=>$('status').textContent.includes('expected 2'));assert.equal($('download').disabled,true);assert.equal($('results').hidden,true);upload('wrong.txt','data');assert.ok($('status').textContent.includes('.csv'));upload('empty.csv','');assert.ok($('status').textContent.includes('empty'));$('file').events.change({target:{files:[{name:'big.csv',size:4194305}],value:''}});assert.ok($('status').textContent.includes('exceeds'))});
 await check('sample button restores usable data after error',async()=>{$('sample').events.click();await load();assert.equal($('metrics').children[0].children[1].textContent,'14');assert.equal($('download').disabled,false)});
 await check('mobile sidebar open, close, navigation',async()=>{mobile=true;win.events.resize();assert.equal($('sidebar').inert,true);$('toggle-sidebar').events.click();assert.equal($('sidebar').inert,false);$('close-sidebar').events.click();assert.equal($('sidebar').inert,true);$('toggle-sidebar').events.click();nav('overview');assert.equal($('sidebar').inert,true);assert.equal($('overview').hidden,false);assert.equal($('toggle-sidebar').attrs['aria-expanded'],'false')});
 console.log(passes+' simulated DOM control checks passed in '+(offline?'standalone file mode':'Python API mode')+'.');
 }finally{server.kill()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
