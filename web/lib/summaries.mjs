import { createHash } from "node:crypto";
import { drizzle } from "drizzle-orm/libsql";
import { desc, eq } from "drizzle-orm";
import { integer, sqliteTable } from "drizzle-orm/sqlite-core";

const summaries = sqliteTable("summaries", {
  id: integer("id").primaryKey({autoIncrement:true}),
  created: integer("created").notNull(),
  rows: integer("rows").notNull(),
  columns: integer("columns").notNull(),
  missing: integer("missing").notNull(),
  duplicates: integer("duplicates").notNull(),
  outliers: integer("outliers").notNull()
});

export function validCounts(value) {
  const fields = ["rows","columns","missing","duplicates","outliers"];
  if (!value || Object.keys(value).length !== fields.length ||
      !fields.every(k => Number.isSafeInteger(value[k]) && value[k] >= 0)) return false;
  const {rows,columns,missing,duplicates,outliers} = value;
  return rows <= 25000 && columns >= 1 && columns <= 100 &&
    missing + outliers <= rows * columns && duplicates <= Math.max(0, rows - 1);
}

export async function databaseFor(databases, userId, group, create) {
  if (!userId) throw Error("Authentication required");
  const name = "dd-" + createHash("sha256").update(userId).digest("hex").slice(0,40);
  try {
    return await databases.get(name);
  } catch (e) {
    if (e.status !== 404) throw e;
    if (!create) return null;
  }
  try {
    return await databases.create(name, {group});
  } catch (e) {
    if (e.status !== 409) throw e;
    return databases.get(name);
  }
}

export async function run(client, method, body) {
  const db = drizzle(client);
  await client.execute(`CREATE TABLE IF NOT EXISTS summaries (
    id INTEGER PRIMARY KEY AUTOINCREMENT, created INTEGER NOT NULL,
    rows INTEGER NOT NULL, columns INTEGER NOT NULL, missing INTEGER NOT NULL,
    duplicates INTEGER NOT NULL, outliers INTEGER NOT NULL)`);
  if (method === "POST") {
    if (!validCounts(body)) throw Error("Invalid summary");
    await db.insert(summaries).values({...body, created:Date.now()});
  } else if (method === "DELETE") {
    await db.delete(summaries).where(eq(summaries.id,body.id));
  }
  return db.select().from(summaries).orderBy(desc(summaries.id)).limit(100);
}
