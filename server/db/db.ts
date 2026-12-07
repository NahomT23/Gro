import "server-only";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "@/lib/env";
import * as schema from "./schema";

// Reuse one pool across hot reloads in dev.
const globalForDb = globalThis as unknown as { groPool?: Pool };

let instance: NodePgDatabase<typeof schema> | null = null;

function getDb(): NodePgDatabase<typeof schema> {
  if (instance) return instance;
  const pool = globalForDb.groPool ?? new Pool({ connectionString: env.DATABASE_URL, max: 5 });
  if (process.env.NODE_ENV !== "production") globalForDb.groPool = pool;
  instance = drizzle(pool, { schema });
  return instance;
}

/** Lazily connected so importing this module during `next build` is harmless. */
export const db = new Proxy({} as NodePgDatabase<typeof schema>, {
  get: (_, key) => {
    const real = getDb();
    const value = real[key as keyof typeof real];
    return typeof value === "function" ? value.bind(real) : value;
  },
});
