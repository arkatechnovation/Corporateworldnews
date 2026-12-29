import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const databaseUrl =
  process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:5432/corporateworldnews_db";

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
};

function createPool() {
  const pool = new Pool({
    connectionString: databaseUrl,
    max: 5,
    min: 0,
    connectionTimeoutMillis: 10000,
    idleTimeoutMillis: 10000,
    statement_timeout: 30000,
  });

  pool.on("error", (error) => console.error("Idle PostgreSQL client error", error.message));
  if (process.env.DB_POOL_MONITOR === "true") {
    setInterval(() => {
      const { totalCount, idleCount, waitingCount } = pool;
      console.info("PostgreSQL pool", { totalCount, idleCount, waitingCount });
    }, 30000).unref();
  }
  return pool;
}

export const pool = (globalForDb.__arenaNextJsPostgresqlPool ??= createPool());

export function isConnectionLimit(error: unknown): boolean {
  while (error instanceof Error) {
    if ("code" in error && error.code === "53300") return true;
    error = error.cause;
  }
  return false;
}

export const db = drizzle(pool, { schema });
export * from "./schema";
