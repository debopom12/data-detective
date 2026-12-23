/* Offline file-mode implementation of the Python CSV profiling rules. */
(function(root){
"use strict";
const LIMIT=4194304;
const sample="product,region,units,revenue,customer_rating\nNotebook,North,12,240,4.5\nPen,East,8,80,4.2\nNotebook,West,10,200,4.1\nMarker,North,16,320,4.7\nPen,South,5,50,\nNotebook,East,14,280,4.8\nMarker,West,11,220,4.2\nPen,South,5,50,\nNotebook,North,13,260,4.6\nMarker,East,15,300,4.7\nPen,West,7,70,4.0\nNotebook,South,12,240,4.5\nMarker,North,100,2000,4.9\nPen,,9,90,4.3\n";
function parse(text){
 if(text.startsWith("\ufeff"))text=text.slice(1);
 let row=[],field="",state="start",touched=false,records=[],line=1;
 const endField=()=>{row.push(field);field="";state="start"};
 const endRow=()=>{if(touched||row.length||field!==""){endField();records.push({row,line})}else if(!records.length)records.push({row:[],line});row=[];field="";state="start";touched=false;if(records.length>25001)throw Error("CSV has more than 25,000 data rows.")};
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(state==="quoted"){if(c==='"'){if(text[i+1]==='"'){field+='"';i++}else state="closed"}else{field+=c;if(c==="\n"||(c==="\r"&&text[i+1]!=="\n"))line++}continue}
  if(c==="\r"||c==="\n"){endRow();if(c==="\r"&&text[i+1]==="\n")i++;line++;continue}
  if(c===","){touched=true;endField();continue}
  if(state==="closed")throw Error("Invalid CSV: unexpected character after closing quote.");
  if(c==='"'&&state==="start"){state="quoted";touched=true;continue}
  field+=c;state="plain";touched=true;
 }
 if(state==="quoted")throw Error("Invalid CSV: unexpected end of quoted field.");
 if(touched||row.length||field!=="")endRow();
 const headers=records.shift()?.row||[];
 if(!headers.length||headers.some(h=>!h.trim()))throw Error("The first row must contain non-blank column names.");
 if(new Set(headers).size!==headers.length)throw Error("Column names must be unique.");
 if(headers.length>100)throw Error("CSV has more than 100 columns.");
 for(const rec of records)if(rec.row.length!==headers.length)throw Error("CSV row ending at line "+rec.line+" has "+rec.row.length+" fields; expected "+headers.length+".");
 return {headers,rows:records.map(r=>r.row)}
}
function number(v){const s=v.trim();if(!/^[+-]?(?:\d(?:_?\d)*(?:\.(?:\d(?:_?\d)*)?)?|\.\d(?:_?\d)*)(?:[eE][+-]?\d(?:_?\d)*)?$/.test(s))return null;const n=Number(s.replaceAll("_",""));return Number.isFinite(n)&&Math.abs(n)<=1e100?n:null}
const pct=(a,b)=>b?Math.round(10000*a/b)/100:0;
const quantile=(x,p)=>{const k=(x.length-1)*p,lo=Math.floor(k),hi=Math.min(lo+1,x.length-1);return x[lo]+(x[hi]-x[lo])*(k-lo)};
function pearson(pairs){const a=pairs.map(p=>p[0]),b=pairs.map(p=>p[1]);let sx=Math.max(...a.map(Math.abs)),sy=Math.max(...b.map(Math.abs));if(!sx||!sy)return null;const xs=a.map(x=>x/sx),ys=b.map(y=>y/sy),xm=xs.reduce((s,v)=>s+v,0)/xs.length,ym=ys.reduce((s,v)=>s+v,0)/ys.length;let cov=0,vx=0,vy=0;for(let i=0;i<xs.length;i++){const x=xs[i]-xm,y=ys[i]-ym;cov+=x*y;vx+=x*x;vy+=y*y}return vx&&vy?Math.max(-1,Math.min(1,cov/(Math.sqrt(vx)*Math.sqrt(vy)))):null}
function short(n){return Number(n.toPrecision(3)).toString()}
function profile(text){
 if(new TextEncoder().encode(text).length>LIMIT)throw Error("CSV exceeds the 4 MB limit.");
 const {headers,rows}=parse(text),n=rows.length,profiles=[],numeric=new Map();let missing=0;
 for(let i=0;i<headers.length;i++){
  const values=rows.map(r=>r[i]),nonblank=values.filter(v=>v.trim()),absent=n-nonblank.length,nums=nonblank.map(number);missing+=absent;
  const c={name:headers[i],missing:absent,unique:new Set(nonblank).size,missing_pct:pct(absent,n)};
  if(nums.length&&nums.every(x=>x!==null)){
   nums.sort((a,b)=>a-b);const min=nums[0],max=nums.at(-1),q1=quantile(nums,.25),q3=quantile(nums,.75),iqr=q3-q1,lo=q1-1.5*iqr,hi=q3+1.5*iqr;
   const bins=Array(max===min?1:Math.min(10,Math.max(1,Math.floor(Math.sqrt(nums.length))))).fill(0),width=(max-min)/bins.length;
   for(const value of nums)bins[max===min?0:Math.min(bins.length-1,Math.floor((value-min)/(max-min)*bins.length))]++;
   Object.assign(c,{type:"numeric",min,max,mean:nums.reduce((s,x)=>s+x,0)/nums.length,median:quantile(nums,.5),outliers:nums.length>=4?nums.filter(x=>x<lo||x>hi).length:0,q1,q3,lower_fence:lo,upper_fence:hi,distribution:bins.map((count,j)=>({label:short(min+width*j)+"–"+short(min+width*(j+1)),count}))});
   numeric.set(i,values.map(v=>v.trim()?number(v):null));
  }else{const counts=new Map();for(const v of nonblank)counts.set(v,(counts.get(v)||0)+1);Object.assign(c,{type:nonblank.length?"text":"empty",outliers:0,distribution:[...counts.entries()].sort((a,b)=>b[1]-a[1]).slice(0,10).map(([label,count])=>({label,count}))})}
  profiles.push(c)
 }
 const duplicates=n-new Set(rows.map(r=>JSON.stringify(r))).size,correlations=[],indexes=[...numeric.keys()].slice(0,20);
 for(let pos=0;pos<indexes.length;pos++)for(let j=pos+1;j<indexes.length;j++){const a=indexes[pos],b=indexes[j],av=numeric.get(a),bv=numeric.get(b),pairs=[];for(let i=0;i<n;i++)if(av[i]!==null&&bv[i]!==null)pairs.push([av[i],bv[i]]);if(pairs.length<3)continue;const r=pearson(pairs);if(r!==null&&Number.isFinite(r))correlations.push({a:headers[a],b:headers[b],r:Math.round(r*10000)/10000,pairs:pairs.length})}
 correlations.sort((a,b)=>Math.abs(b.r)-Math.abs(a.r));
 return {rows:n,columns:headers.length,missing,duplicates,missing_pct:pct(missing,n*headers.length),outlier_flags:profiles.reduce((s,c)=>s+c.outliers,0),profiles,correlations:correlations.slice(0,8),correlation_limit:numeric.size>20,preview:{headers,rows:rows.slice(0,12)}}
}
async function analyzeFile(file){if(file.size>LIMIT)throw Error("CSV exceeds the 4 MB limit.");let text;try{text=new TextDecoder("utf-8",{fatal:true}).decode(await file.arrayBuffer())}catch{throw Error("Save your CSV using UTF-8 encoding and try again.")}return profile(text)}
const api={profile,analyzeFile,sample};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.DataDetectiveOffline=api;
})(typeof window!=="undefined"?window:globalThis);
