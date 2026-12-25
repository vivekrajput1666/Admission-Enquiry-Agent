// Removes only the rows the browser tests create, and resets rate limit counters.
import { neon } from "@neondatabase/serverless";

const sql = neon(process.env.DATABASE_URL);
const rows = await sql`DELETE FROM leads WHERE name LIKE 'E2E Test %' RETURNING id`;
await sql`DELETE FROM rate_limits`;
console.log(`Removed ${rows.length} test lead(s).`);
