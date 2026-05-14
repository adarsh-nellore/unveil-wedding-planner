import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "@shared/schema";

type Drizzle = ReturnType<typeof drizzle<typeof schema>>;

let _db: Drizzle | null = null;

function buildDb(): Drizzle {
  if (!process.env.DATABASE_URL) {
    throw new Error(
      "DATABASE_URL is required to use the Postgres-backed storage. " +
      "The server is currently running with in-memory storage; set DATABASE_URL " +
      "and switch `storage.ts` to use DatabaseStorage to enable persistence.",
    );
  }
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  return drizzle(pool, { schema });
}

export const db: Drizzle = new Proxy({} as Drizzle, {
  get(_target, prop, receiver) {
    if (_db === null) _db = buildDb();
    return Reflect.get(_db, prop, receiver);
  },
});
