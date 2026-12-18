import { neon } from "@neondatabase/serverless";

let client;
export function db() {
  if (!client) {
    if (!process.env.DATABASE_URL) throw new Error("The database isn’t connected yet. Add a Neon database to the Vercel project.");
    client = neon(process.env.DATABASE_URL);
  }
  return client;
}

// Tagged template: await sql`select ...`
export function sql(strings, ...values) {
  return db()(strings, ...values);
}

let schemaReady;
export function ensureSchema() {
  if (!schemaReady) {
    schemaReady = (async () => {
      await sql`CREATE TABLE IF NOT EXISTS users (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        email text UNIQUE NOT NULL,
        name text NOT NULL DEFAULT '',
        age int,
        about text NOT NULL DEFAULT '',
        likes text NOT NULL DEFAULT '',
        dislikes text NOT NULL DEFAULT '',
        interests jsonb NOT NULL DEFAULT '[]',
        created_at timestamptz NOT NULL DEFAULT now()
      )`;
      await sql`CREATE TABLE IF NOT EXISTS contests (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        slug text UNIQUE NOT NULL,
        name text NOT NULL,
        budget text NOT NULL DEFAULT '',
        exchange_date text NOT NULL DEFAULT '',
        rules text NOT NULL DEFAULT '',
        close_at timestamptz,
        status text NOT NULL DEFAULT 'open',
        locked_at timestamptz,
        reveal_requested boolean NOT NULL DEFAULT false,
        lock_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now()
      )`;
      await sql`CREATE TABLE IF NOT EXISTS entries (
        contest_id uuid NOT NULL REFERENCES contests(id) ON DELETE CASCADE,
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        opt_out boolean NOT NULL DEFAULT false,
        in_draw boolean NOT NULL DEFAULT false,
        match_cipher text,
        email_status text,
        email_error text,
        emailed_at timestamptz,
        revealed_receiver uuid,
        created_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (contest_id, user_id)
      )`;
      await sql`CREATE TABLE IF NOT EXISTS wishlist (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        url text NOT NULL DEFAULT '',
        title text NOT NULL,
        description text NOT NULL DEFAULT '',
        image text NOT NULL DEFAULT '',
        price text NOT NULL DEFAULT '',
        priority int NOT NULL DEFAULT 3,
        created_at timestamptz NOT NULL DEFAULT now()
      )`;
      await sql`CREATE TABLE IF NOT EXISTS ai_insights (
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        contest_id uuid NOT NULL REFERENCES contests(id) ON DELETE CASCADE,
        profile_hash text NOT NULL,
        data jsonb NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (user_id, contest_id)
      )`;
      await sql`CREATE TABLE IF NOT EXISTS login_tokens (
        token_hash text PRIMARY KEY,
        email text NOT NULL,
        next text NOT NULL DEFAULT '/',
        expires_at timestamptz NOT NULL,
        used boolean NOT NULL DEFAULT false,
        created_at timestamptz NOT NULL DEFAULT now()
      )`;
      // v3: organizers, email codes, chat, gift status, notifications
      await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS notify boolean NOT NULL DEFAULT true`;
      await sql`ALTER TABLE contests ADD COLUMN IF NOT EXISTS owner_id uuid REFERENCES users(id) ON DELETE SET NULL`;
      await sql`ALTER TABLE entries ADD COLUMN IF NOT EXISTS santa_gift_status text`;
      await sql`ALTER TABLE entries ADD COLUMN IF NOT EXISTS santa_gift_at timestamptz`;
      await sql`ALTER TABLE login_tokens ADD COLUMN IF NOT EXISTS code_hash text`;
      await sql`ALTER TABLE login_tokens ADD COLUMN IF NOT EXISTS attempts int NOT NULL DEFAULT 0`;
      await sql`CREATE TABLE IF NOT EXISTS chat_messages (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        contest_id uuid NOT NULL REFERENCES contests(id) ON DELETE CASCADE,
        receiver_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        from_santa boolean NOT NULL,
        body text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      )`;
      await sql`CREATE INDEX IF NOT EXISTS chat_thread_idx ON chat_messages (contest_id, receiver_id, created_at)`;
      await sql`CREATE TABLE IF NOT EXISTS notify_log (key text PRIMARY KEY, at timestamptz NOT NULL DEFAULT now())`;
      // v4: co-organizers, promoted by a contest's organizer from the people who joined it
      await sql`CREATE TABLE IF NOT EXISTS contest_organizers (
        contest_id uuid NOT NULL REFERENCES contests(id) ON DELETE CASCADE,
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        added_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (contest_id, user_id)
      )`;
      await sql`ALTER TABLE contests ADD COLUMN IF NOT EXISTS ended_at timestamptz`;
      // v5: exclusions, unread chat, "opened" tracking, a real exchange date and place
      await sql`CREATE TABLE IF NOT EXISTS contest_exclusions (
        contest_id uuid NOT NULL REFERENCES contests(id) ON DELETE CASCADE,
        a uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        b uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        PRIMARY KEY (contest_id, a, b)
      )`;
      await sql`CREATE TABLE IF NOT EXISTS chat_reads (
        contest_id uuid NOT NULL REFERENCES contests(id) ON DELETE CASCADE,
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        side text NOT NULL,
        read_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (contest_id, user_id, side)
      )`;
      await sql`ALTER TABLE entries ADD COLUMN IF NOT EXISTS seen_at timestamptz`;
      await sql`ALTER TABLE contests ADD COLUMN IF NOT EXISTS exchange_on text NOT NULL DEFAULT ''`;
      await sql`ALTER TABLE contests ADD COLUMN IF NOT EXISTS exchange_place text NOT NULL DEFAULT ''`;
      // v6: keep history. Nothing is thrown away: deleted Secret Santas are hidden, earlier draws and chats are kept by round,
      // and people who leave or are removed are recorded.
      await sql`ALTER TABLE contests ADD COLUMN IF NOT EXISTS deleted_at timestamptz`;
      await sql`ALTER TABLE contests ADD COLUMN IF NOT EXISTS round int NOT NULL DEFAULT 1`;
      await sql`ALTER TABLE chat_messages ADD COLUMN IF NOT EXISTS round int NOT NULL DEFAULT 1`;
      // A "Surprise me" wish: the person is happy to be surprised; its notes hold hints and its price a budget.
      await sql`ALTER TABLE wishlist ADD COLUMN IF NOT EXISTS surprise boolean NOT NULL DEFAULT false`;
      await sql`CREATE TABLE IF NOT EXISTS match_history (
        contest_id uuid NOT NULL REFERENCES contests(id) ON DELETE CASCADE,
        round int NOT NULL,
        giver_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        match_cipher text NOT NULL,
        gift_status text,
        archived_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (contest_id, round, giver_id)
      )`;
      await sql`CREATE TABLE IF NOT EXISTS entry_history (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        contest_id uuid NOT NULL REFERENCES contests(id) ON DELETE CASCADE,
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        joined_at timestamptz,
        left_at timestamptz NOT NULL DEFAULT now(),
        reason text NOT NULL
      )`;
      // Contests made before organizers existed belong to the super organizer.
      const admin = String(process.env.ADMIN_EMAIL || "").split(",")[0].trim().toLowerCase();
      if (admin) {
        const orphans = await sql`SELECT 1 FROM contests WHERE owner_id IS NULL LIMIT 1`;
        if (orphans.length) {
          const u = (await sql`INSERT INTO users (email) VALUES (${admin}) ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email RETURNING id`)[0];
          await sql`UPDATE contests SET owner_id = ${u.id} WHERE owner_id IS NULL`;
        }
      }
    })().catch(e => { schemaReady = null; throw e; });
  }
  return schemaReady;
}

export async function userByEmail(email) {
  if (!email) return null;
  const rows = await sql`SELECT * FROM users WHERE email = ${email}`;
  return rows[0] || null;
}

export async function ensureUser(email) {
  const rows = await sql`INSERT INTO users (email) VALUES (${email}) ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email RETURNING *`;
  return rows[0];
}

export async function contestBySlug(slug) {
  const rows = await sql`SELECT * FROM contests WHERE slug = ${String(slug || "")} AND deleted_at IS NULL`;
  return rows[0] || null;
}

export async function wishlistFor(userId) {
  return sql`SELECT id, url, title, description, image, price, priority, surprise FROM wishlist WHERE user_id = ${userId} ORDER BY priority DESC, created_at ASC`;
}

// A contest the signed-in person may manage, with their role in it:
// "owner" (created it), "super" (the super organizer) or "co" (promoted to co-organizer by the owner).
export async function manageableContest(id, email, isSuper) {
  const rows = await sql`SELECT c.*, u.email AS owner_email, u.name AS owner_name,
      EXISTS (SELECT 1 FROM contest_organizers co JOIN users cu ON cu.id = co.user_id WHERE co.contest_id = c.id AND cu.email = ${email || ""}) AS is_co
    FROM contests c LEFT JOIN users u ON u.id = c.owner_id WHERE c.id::text = ${String(id)} AND c.deleted_at IS NULL`;
  const c = rows[0];
  if (!c || !email) return null;
  c.role = c.owner_email === email ? "owner" : isSuper ? "super" : c.is_co ? "co" : null;
  return c.role ? c : null;
}

// True if this email may manage the contest (used on the public contest page).
export async function canManageContest(contest, email, isSuper) {
  if (!email) return false;
  if (isSuper) return true;
  const rows = await sql`SELECT 1 FROM users u WHERE u.email = ${email} AND (u.id = ${contest.owner_id}
    OR EXISTS (SELECT 1 FROM contest_organizers co WHERE co.contest_id = ${contest.id} AND co.user_id = u.id))`;
  return rows.length > 0;
}

// New chat messages in one thread since this person last opened it.
// side "giftee": I'm the Santa, the thread is my giftee's; side "santa": the thread is mine, with my Santa.
export async function unreadCount(contestId, meId, receiverId, side) {
  const fromSanta = side === "santa"; // the messages I haven't written
  const r = await sql`SELECT count(*)::int AS n FROM chat_messages m
    WHERE m.contest_id = ${contestId} AND m.round = (SELECT round FROM contests WHERE id = ${contestId}) AND m.receiver_id = ${receiverId} AND m.from_santa = ${fromSanta}
      AND m.created_at > COALESCE((SELECT read_at FROM chat_reads WHERE contest_id = ${contestId} AND user_id = ${meId} AND side = ${side}), '-infinity'::timestamptz)`;
  return r[0].n;
}

export async function markRead(contestId, meId, side) {
  await sql`INSERT INTO chat_reads (contest_id, user_id, side, read_at) VALUES (${contestId}, ${meId}, ${side}, now())
            ON CONFLICT (contest_id, user_id, side) DO UPDATE SET read_at = now()`;
}

// Before a redraw or reopening: keep this round's matches, then start a new round.
// Chats stay in the database under their round; only the current round's chat is shown.
export function archiveRound(q, contestId) {
  return [
    q`INSERT INTO match_history (contest_id, round, giver_id, match_cipher, gift_status)
      SELECT e.contest_id, c.round, e.user_id, e.match_cipher,
             NULL
      FROM entries e JOIN contests c ON c.id = e.contest_id
      WHERE e.contest_id = ${contestId} AND e.match_cipher IS NOT NULL
      ON CONFLICT DO NOTHING`,
    q`UPDATE contests SET round = round + 1 WHERE id = ${contestId} AND EXISTS (SELECT 1 FROM entries WHERE contest_id = ${contestId} AND match_cipher IS NOT NULL)`
  ];
}

// Someone left or was removed: keep a record before the entry goes.
export async function recordLeaving(contestId, userId, reason) {
  await sql`INSERT INTO entry_history (contest_id, user_id, joined_at, reason)
            SELECT contest_id, user_id, created_at, ${reason} FROM entries WHERE contest_id = ${contestId} AND user_id::text = ${String(userId)}`;
}

export const firstName = n => String(n || "").trim().split(/\s+/)[0] || "";

export const publicProfile = u => ({
  name: u.name, age: u.age, about: u.about, likes: u.likes, dislikes: u.dislikes, interests: u.interests || []
});
