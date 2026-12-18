import { sql } from "@/lib/db";
import { aiReady } from "@/lib/ai";
import { route, json } from "@/lib/util";

export const dynamic = "force-dynamic";

// Organizer panel → Technical settings (super organizer only). Shows whether each setting is present, never its value.
export const GET = route(async () => {
  const has = k => !!process.env[k];
  const env = [
    ["DATABASE_URL", "Database (Neon)", true],
    ["APP_SECRET", "Site secret (sign-in, matches, phone notifications)", true],
    ["ADMIN_EMAIL", "Super organizer email", true],
    ["RESEND_API_KEY", "Email sending (Resend)", true],
    ["EMAIL_FROM", "Email sender address", true],
    ["ANTHROPIC_API_KEY", "Claude (gift elf and wishlist ideas only)", false],
    ["APP_URL", "Site address", false],
    ["CRON_SECRET", "Protects the scheduled jobs from outside calls", false],
    ["GOOGLE_SITE_VERIFICATION", "Google Search Console verification", false]
  ].map(([key, what, required]) => ({ key, what, required, set: has(key) }));
  const recent = async q => { try { return await q; } catch { return []; } };
  const blog = await recent(sql`SELECT action, detail, at FROM blog_log ORDER BY at DESC LIMIT 5`);
  const push = await recent(sql`SELECT kind, sent, failed, at FROM push_log ORDER BY at DESC LIMIT 5`);
  return json({
    env, ai: await aiReady().catch(() => false), model: process.env.AI_MODEL || "claude-sonnet-5-5",
    jobs: [
      { name: "Daily job", when: "Every day at 06:00 India time", does: "Scheduled draws, birthday, anniversary and gift-idea reminders" },
      { name: "Hourly job", when: "Every hour at :30", does: "Evening game and question reminders, the Sunday digest, the daily blog guide (from 9 am India time)" },
      { name: "Code clean-up", when: "Mondays at 00:20 India time", does: "Removes dead code only; deploys only if the build passes" }
    ],
    blog, push, region: process.env.VERCEL_REGION || "", deployment: (process.env.VERCEL_DEPLOYMENT_ID || "").slice(0, 32)
  });
}, { superOnly: true });
