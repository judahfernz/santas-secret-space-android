// Public numbers for the home page strip: Secret Santas started and people who joined since 1 November this year.
// Counts only, nothing about any person or group. Cached for 10 minutes.
import { sql, ensureSchema } from "@/lib/db";

export const revalidate = 600;
export async function GET() {
  try {
    await ensureSchema();
    const now = new Date();
    const from = new Date(Date.UTC(now.getUTCMonth() >= 10 ? now.getUTCFullYear() : now.getUTCFullYear() - 1, 10, 1)).toISOString();
    const [c] = await sql`SELECT count(*)::int AS n FROM contests WHERE created_at >= ${from}`;
    const [e] = await sql`SELECT count(*)::int AS n FROM entries WHERE created_at >= ${from}`;
    const [d] = await sql`SELECT count(*)::int AS n FROM contests WHERE created_at >= ${from} AND status = 'locked'`;
    return Response.json({ santas: c.n, people: e.n, drawn: d.n }, { headers: { "cache-control": "public, s-maxage=600, stale-while-revalidate=3600" } });
  } catch { return Response.json({ santas: 0, people: 0, drawn: 0 }); }
}
