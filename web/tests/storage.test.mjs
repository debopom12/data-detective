import test from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@libsql/client";
import { databaseFor, run, validCounts } from "../lib/summaries.mjs";

const counts = {rows:14, columns:5, missing:3, duplicates:1, outliers:2};
test("only the five bounded counts are accepted",()=>{
  assert.ok(validCounts(counts));
  for(const patch of [{userId:"b"},{preview:[]},{filename:"private"},{rows:25001},{columns:0},{missing:69},{outliers:-1},{duplicates:14},{missing:"3"}])
    assert.equal(validCounts({...counts,...patch}),false);
});
test("provision only on first save and isolate accounts", async()=>{
  const users = new Map();
  const api = {
    async get(name){if(!users.has(name)) throw {status:404}; return users.get(name)},
    async create(name,{group}){ assert.equal(group,"test"); const client=createClient({url:"file::memory:"});users.set(name,client);return client}
  };
  const connect=(id,create=true)=>databaseFor(api,id,"test",create);
  await assert.rejects(connect(""));
  assert.equal(await connect("a",false),null);
  const a=await connect("a"), b=await connect("b");
  assert.equal(a,await connect("a"));
  const [record]=await run(a,"POST",counts);
  assert.deepEqual(await run(b,"GET"),[]);
  await run(b,"DELETE",{id:record.id});
  assert.deepEqual(await run(a,"GET"),[record]);
  assert.deepEqual(await run(a,"DELETE",{id:record.id}),[]);
  a.close(); b.close();
});
test("platform errors do not create databases", async()=>{
  let created=false;
  await assert.rejects(databaseFor({get:async()=>{throw {status:403}},create:()=>{created=true}},"a","test",true));
  assert.equal(created,false);
});
