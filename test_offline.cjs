const assert=require("node:assert/strict"),fs=require("node:fs"),{spawnSync}=require("node:child_process");
const {profile,sample}=require("./offline");
assert.equal(sample,fs.readFileSync("sample.csv","utf8"));
let n=0;
for(const text of [sample,'a,b\n1,9\n2,6\n3,3\n4,\n','a,b\n','"quoted, name",value\r\n"embedded\r\nline",0\r\n"esc""aped",3\r\n','cat,val\nNA,0\nNA,0\n,1\n','\ufefflabel,num\nA,1.2e-3\nB,-4\nC,1e2\n','a\n1\n1\n1\n1\n100\n']){
 const py=spawnSync(process.env.PYTHON||"python",["-c","from analyze import profile; import json,sys; print(json.dumps(profile(sys.stdin.buffer.read())))"],{input:text,encoding:"utf8"});assert.equal(py.status,0,py.stderr);
 const expected=JSON.parse(py.stdout),actual=profile(text);
 const normalize=r=>({...r,profiles:r.profiles.map(c=>({...c,distribution:c.distribution.map(d=>c.type==="numeric"?{count:d.count}:d)}))});
 function eq(a,b){if(typeof a==="number"&&typeof b==="number")assert.ok(Math.abs(a-b)<=1e-8*Math.max(1,Math.abs(b)),a+" differs from "+b);else if(Array.isArray(a)&&Array.isArray(b)){assert.equal(a.length,b.length);a.forEach((v,i)=>eq(v,b[i]))}else if(a&&b&&typeof a==="object"&&typeof b==="object"){assert.deepEqual(Object.keys(a).sort(),Object.keys(b).sort());Object.keys(a).forEach(k=>eq(a[k],b[k]))}else assert.equal(a,b)}
 eq(normalize(actual),normalize(expected));n++;
}
for(const bad of ['','a,a\n1,2','a,b\n1','a\n"unfinished']){assert.throws(()=>profile(bad));n++}
console.log(n+" offline/Python parity and malformed-input checks passed.");
