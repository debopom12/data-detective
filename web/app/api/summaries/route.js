import { auth } from "@clerk/nextjs/server";
import { createClient as createTursoClient } from "@tursodatabase/api";
import { createClient } from "@libsql/client";
import { accountsEnabled, storageEnabled } from "../../../lib/config.mjs";
import { databaseFor, validCounts, run } from "../../../lib/summaries.mjs";

const reply = (data,status=200) => Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});

async function handle(request) {
  const {method} = request;
  const userId = accountsEnabled() && (await auth()).userId;
  if (!userId) return reply({error:"Sign in to access summaries."},401);
  if (!storageEnabled()) return reply({error:"Storage is not configured."},503);
  let body;
  if (method !== "GET") {
    if (request.headers.get("origin") !== request.nextUrl.origin ||
        request.headers.get("content-type") !== "application/json") return reply({},403);
    if (Number(request.headers.get("content-length")) > 1024) return reply({},413);
    body = await request.json().catch(()=>null);
    const ok = method === "POST" ? validCounts(body) :
      Number.isSafeInteger(body?.id) && body.id > 0 && Object.keys(body).length === 1;
    if (!ok) return reply({error:"Invalid summary."},400);
  }
  const {TURSO_API_TOKEN:token,TURSO_ORG:org,TURSO_GROUP_AUTH_TOKEN:authToken,TURSO_GROUP:group} = process.env;
  let client;
  try {
    const turso = createTursoClient({org,token});
    const db = await databaseFor(turso.databases,userId,group || "default",method==="POST");
    if (!db) return reply([]);
    client = createClient({url:"libsql://"+db.hostname,authToken});
    return reply(await run(client,method,body));
  } catch {
    return reply({error:"Could not access saved summaries. Please refresh history before retrying."},503);
  } finally {
    client?.close();
  }
}
export {handle as GET, handle as POST, handle as DELETE};
