import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import pg from "pg";
import { assertDevDatabase } from "./db-dev-guard.mjs";

const ROOT = resolve(import.meta.dirname, "..");

const SQL_FILES = [
  "docs/CATALOG_SCHEMA.sql",
  "docs/AUTH_PROFILES_TRIGGER.sql",
  "docs/AUTH_RLS.sql",
  "docs/STORAGE_LISTING_MEDIA.sql",
  "docs/BOOKINGS_SCHEMA.sql",
  "docs/BOOKINGS_SCHEMA_V2.sql",
  "docs/BOOKINGS_SCHEMA_V3_CONFIRMATION_DEADLINE.sql",
  "docs/BOOKINGS_SCHEMA_V4_SLOT_HOLDS.sql",
  "docs/BOOKINGS_SCHEMA_V5_STRIPE_DEPOSIT.sql",
  "docs/BOOKINGS_SCHEMA_V6_SIAE.sql",
  "docs/CHAT_WHATSAPP_SCHEMA.sql",
  "docs/CHAT_INAPP_SCHEMA.sql",
  "docs/GOOGLE_CALENDAR_SCHEMA.sql",
  "docs/PROFILES_NOTIFICATION_PREFS.sql",
  "docs/DEMO_SCHEMA.sql",
  "docs/WAITLIST_SCHEMA.sql",
  "docs/WAITLIST_TESTER_SCHEMA.sql",
  "docs/WAITLIST_EMAIL_CONFIRM_SCHEMA.sql",
  "docs/WAITLIST_VERIFY_MAIL_SCHEMA.sql",
  "docs/WAITLIST_DREAM_VENUE.sql",
  "docs/WAITLIST_LOCALE_SCHEMA.sql",
  "docs/WELCOME_EMAIL_SCHEMA.sql",
  "docs/DEMO_ACCESS_SCHEMA.sql",
  "docs/CONSENT_SCHEMA.sql",
  "docs/CONTEST_SCHEMA.sql",
  "docs/COMMUNITY_ADMIN_INDEXES.sql",
  "docs/REAL_INTEREST_SCHEMA.sql",
  "docs/EMAIL_LOGIN_SCHEMA.sql",
  "docs/VENUE_CALENDAR_FEED_SCHEMA.sql",
  "docs/VENUE_GOOGLE_CALENDAR_SYNC.sql",
  "docs/FIX_TABLE_GRANTS.sql",
  "docs/PHASE1_ACCESS_SECURITY.sql",
  "docs/PHASE2_PASSWORDLESS_ACCESS.sql",
  "docs/CONSENT_CONTACT_SHARE.sql",
];

function splitSql(sql) {
  const statements = [];
  let current = "";
  let i = 0;
  let dollar = null;
  let quote = null;

  while (i < sql.length) {
    const ch = sql[i];
    const next = sql[i + 1];

    if (dollar) {
      if (sql.startsWith(dollar, i)) {
        current += dollar;
        i += dollar.length;
        dollar = null;
        continue;
      }
      current += ch;
      i += 1;
      continue;
    }

    if (quote) {
      current += ch;
      if (ch === quote) {
        if (quote === "'" && next === "'") {
          current += next;
          i += 2;
          continue;
        }
        quote = null;
      }
      i += 1;
      continue;
    }

    if (ch === "-" && next === "-") {
      while (i < sql.length && sql[i] !== "\n") {
        current += sql[i];
        i += 1;
      }
      continue;
    }

    if (ch === "/" && next === "*") {
      i += 2;
      while (i < sql.length && !(sql[i] === "*" && sql[i + 1] === "/")) i += 1;
      i += 2;
      continue;
    }

    if (ch === "'" || ch === '"') {
      quote = ch;
      current += ch;
      i += 1;
      continue;
    }

    if (ch === "$") {
      const match = sql.slice(i).match(/^\$[A-Za-z0-9_]*\$/);
      if (match) {
        dollar = match[0];
        current += dollar;
        i += dollar.length;
        continue;
      }
    }

    if (ch === ";") {
      const trimmed = current.trim();
      if (trimmed) statements.push(trimmed);
      current = "";
      i += 1;
      continue;
    }

    current += ch;
    i += 1;
  }

  const trimmed = current.trim();
  if (trimmed) statements.push(trimmed);
  return statements;
}

const env = assertDevDatabase();
const client = new pg.Client({
  connectionString: env.SUPABASE_DB_URL,
  ssl: { rejectUnauthorized: false },
});

await client.connect();
try {
  for (const file of SQL_FILES) {
    const sql = readFileSync(resolve(ROOT, file), "utf8");
    process.stdout.write(`Eseguo ${file}\n`);
    // Ogni istruzione va da sola: i nuovi valori enum non si possono usare
    // nella stessa transazione in cui vengono aggiunti.
    for (const statement of splitSql(sql)) {
      await client.query(statement);
    }
  }
  process.stdout.write("Database di prova pronto.\n");
} finally {
  await client.end();
}
