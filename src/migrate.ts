import { closeDb, sql } from "./db.ts";

const schemaFile = Bun.file(new URL("./db/schema.sql", import.meta.url));
const schemaSql = await schemaFile.text();

await sql.unsafe(schemaSql);
console.log("Applied schema from src/db/schema.sql");

await closeDb();

