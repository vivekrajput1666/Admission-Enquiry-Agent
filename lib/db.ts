import "server-only";
import { neon } from "@neondatabase/serverless";

export type Row = Record<string, unknown>;
export type Query = (text: string, params?: unknown[]) => Promise<Row[]>;

let override: Query | null = null;
let client: Query | null = null;

/** Used by tests to run against an in-process Postgres. */
export function setQueryForTests(q: Query | null) {
  override = q;
}

export const hasDatabase = () => Boolean(override || process.env.DATABASE_URL);

/** Always pass values through `params`; never build them into `text`. */
export const query: Query = (text, params = []) => {
  if (override) return override(text, params);
  if (!client) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    const sql = neon(url);
    client = (t, p = []) => sql.query(t, p) as Promise<Row[]>;
  }
  return client(text, params);
};
