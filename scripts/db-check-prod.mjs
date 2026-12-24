import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import pg from "pg";
import {
  loadDevEnv,
  loadProductionEnv,
  projectRefsFrom,
} from "./db-dev-guard.mjs";

const ROOT = resolve(import.meta.dirname, "..");

const PERSONAL_ANON_OK = new Set(["listings", "listing_media"]);

const SERVICE_PRIVS = {
  profiles: ["SELECT", "INSERT", "UPDATE", "DELETE"],
  listings: ["SELECT", "INSERT", "UPDATE", "DELETE"],
  listing_media: ["SELECT", "INSERT", "UPDATE", "DELETE"],
  availability_requests: ["SELECT", "INSERT", "UPDATE", "DELETE"],
  bookings: ["SELECT", "INSERT", "UPDATE", "DELETE"],
  booking_payments: ["SELECT", "INSERT", "UPDATE", "DELETE"],
  slot_holds: ["SELECT", "INSERT", "UPDATE", "DELETE"],
  chat_participants: ["SELECT", "INSERT", "UPDATE", "DELETE"],
  chat_conversations: ["SELECT", "INSERT", "UPDATE", "DELETE"],
  chat_messages: ["SELECT", "INSERT", "UPDATE", "DELETE"],
  email_login_tokens: ["SELECT", "INSERT", "UPDATE", "DELETE"],
  demo_submissions: ["SELECT", "INSERT", "UPDATE", "DELETE"],
  waitlist_signups: ["SELECT", "INSERT", "UPDATE", "DELETE"],
  waitlist_email_codes: ["SELECT", "INSERT", "UPDATE", "DELETE"],
  waitlist_privacy_codes: ["SELECT", "INSERT", "UPDATE", "DELETE"],
  real_interest_requests: ["SELECT", "INSERT", "UPDATE", "DELETE"],
  provider_calendars: ["SELECT", "INSERT", "UPDATE", "DELETE"],
  provider_calendar_reservations: ["SELECT", "INSERT", "UPDATE", "DELETE"],
  listing_blocked_dates: ["SELECT", "INSERT", "UPDATE", "DELETE"],
  listing_calendar_feeds: ["SELECT", "INSERT", "UPDATE", "DELETE"],
  listing_google_busy_dates: ["SELECT", "INSERT", "UPDATE", "DELETE"],
  listing_google_events: ["SELECT", "INSERT", "UPDATE", "DELETE"],
  consent_log: ["SELECT", "INSERT", "DELETE"],
  waitlist_anonymous_referrals: ["SELECT", "INSERT"],
  waitlist_contest_exclusions: ["SELECT", "INSERT"],
};

const SERVICE_FUNCTIONS = [
  "upsert_provider_calendar",
  "get_provider_calendar",
];

function redact(message) {
  return String(message ?? "")
    .replace(/postgres(ql)?:\/\/\S+/gi, "[redacted]")
    .replace(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi, "[email]");
}

function parseDocs() {
  const files = readdirSync(resolve(ROOT, "docs")).filter((name) => name.endsWith(".sql"));
  const tables = new Set();
  const columns = [];
  const indexes = new Set();
  const rls = new Set();
  const policies = [];

  for (const file of files) {
    const sql = readFileSync(resolve(ROOT, "docs", file), "utf8");
    for (const match of sql.matchAll(/create table(?: if not exists)?\s+(?:public\.)?([a-z0-9_]+)/gi)) {
      tables.add(match[1].toLowerCase());
    }
    for (const match of sql.matchAll(
      /alter table\s+(?:public\.)?([a-z0-9_]+)\s+add column(?: if not exists)?\s+([a-z0-9_]+)/gi,
    )) {
      columns.push(`${match[1].toLowerCase()}.${match[2].toLowerCase()}`);
    }
    for (const match of sql.matchAll(/create(?: unique)? index(?: if not exists)?\s+([a-z0-9_]+)/gi)) {
      indexes.add(match[1].toLowerCase());
    }
    for (const match of sql.matchAll(
      /alter table\s+(?:public\.)?([a-z0-9_]+)\s+enable row level security/gi,
    )) {
      rls.add(match[1].toLowerCase());
    }
    for (const match of sql.matchAll(/create policy\s+"([^"]+)"\s+on\s+(?:public\.)?([a-z0-9_]+)/gi)) {
      policies.push(`${match[2].toLowerCase()}.${match[1]}`);
    }
  }

  return {
    files,
    tables: [...tables].sort(),
    columns: [...new Set(columns)].sort(),
    indexes: [...indexes].sort(),
    rls: [...rls].sort(),
    policies: [...new Set(policies)].sort(),
  };
}

async function connect(url) {
  const client = new pg.Client({
    connectionString: url,
    ssl: { rejectUnauthorized: false },
  });
  await client.connect();
  return client;
}

async function accessSecuritySnapshot(client) {
  const rls = await client.query(`
    select c.relname as table_name, c.relrowsecurity as rls, c.relforcerowsecurity as force_rls
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind = 'r'
      and c.relname in ('profiles', 'listings', 'listing_media')
    order by c.relname
  `);
  const grants = await client.query(`
    select table_name, grantee, privilege_type
    from information_schema.role_table_grants
    where table_schema = 'public'
      and table_name in ('profiles', 'listings', 'listing_media')
      and grantee in ('anon', 'authenticated', 'service_role', 'PUBLIC')
      and privilege_type in ('SELECT', 'INSERT', 'UPDATE', 'DELETE')
    order by table_name, grantee, privilege_type
  `);
  const columnGrants = await client.query(`
    select table_name, column_name, grantee, privilege_type
    from information_schema.column_privileges
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'role'
      and grantee in ('anon', 'authenticated', 'PUBLIC')
    order by grantee, privilege_type
  `);
  const policies = await client.query(`
    select tablename as table_name, policyname as policy_name, cmd, roles::text as roles,
           qual, with_check
    from pg_policies
    where schemaname = 'public'
      and tablename in ('profiles', 'listings', 'listing_media')
    order by tablename, policyname
  `);
  const storagePolicies = await client.query(`
    select policyname as policy_name, cmd, roles::text as roles, qual, with_check
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and (
        coalesce(qual, '') ilike '%listing-media%'
        or coalesce(with_check, '') ilike '%listing-media%'
        or policyname ilike '%listing_media%'
      )
    order by policyname
  `);
  const trigger = await client.query(`
    select t.tgname as trigger_name, p.proname as function_name,
           pg_get_functiondef(p.oid) as function_def
    from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    join pg_namespace n on n.oid = c.relnamespace
    join pg_proc p on p.oid = t.tgfoid
    where n.nspname = 'auth'
      and c.relname = 'users'
      and not t.tgisinternal
      and t.tgname = 'on_auth_user_created'
  `);
  const adminRolePolicies = await client.query(`
    select tablename as table_name, policyname as policy_name, cmd, qual, with_check
    from pg_policies
    where schemaname = 'public'
      and (
        coalesce(qual, '') ilike '%role%admin%'
        or coalesce(with_check, '') ilike '%role%admin%'
      )
    order by tablename, policyname
  `);

  return {
    rls: rls.rows,
    grants: grants.rows,
    columnGrants: columnGrants.rows,
    policies: policies.rows,
    storagePolicies: storagePolicies.rows,
    trigger: trigger.rows[0] ?? null,
    adminRolePolicies: adminRolePolicies.rows,
  };
}

function grantKey(row) {
  return `${row.table_name}|${row.grantee}|${row.privilege_type}`;
}

function reportAccessSecurity(label, snap) {
  console.log(`Sicurezza accesso (${label}):`);
  for (const table of ["profiles", "listings", "listing_media"]) {
    const row = snap.rls.find((item) => item.table_name === table);
    if (!row) {
      console.log(`  - ${table}: tabella assente`);
      continue;
    }
    console.log(`  - ${table}: RLS ${row.rls ? "acceso" : "SPENTO"}`);
  }

  const grantSet = new Set(snap.grants.map(grantKey));
  const holes = [];
  if (grantSet.has("profiles|authenticated|UPDATE") || grantSet.has("profiles|anon|UPDATE")) {
    holes.push("profiles UPDATE consentito a anon/authenticated");
  }
  if (grantSet.has("listings|authenticated|INSERT") || grantSet.has("listings|anon|INSERT")) {
    holes.push("listings INSERT consentito a anon/authenticated");
  }
  if (grantSet.has("listings|authenticated|UPDATE") || grantSet.has("listings|anon|UPDATE")) {
    holes.push("listings UPDATE consentito a anon/authenticated");
  }
  const roleUpdate = snap.columnGrants.filter((row) => row.privilege_type === "UPDATE");
  if (roleUpdate.length > 0) {
    holes.push(
      `profiles.role UPDATE: ${roleUpdate.map((row) => row.grantee).join(", ")}`,
    );
  }
  for (const table of ["profiles", "listings", "listing_media"]) {
    const row = snap.rls.find((item) => item.table_name === table);
    if (row && !row.rls) holes.push(`${table}: RLS spento`);
  }
  const storageWrites = snap.storagePolicies.filter((row) =>
    ["INSERT", "UPDATE", "DELETE", "ALL"].includes(String(row.cmd).toUpperCase()),
  );
  if (storageWrites.length > 0) {
    holes.push(
      `storage listing-media scrittura: ${storageWrites.map((row) => row.policy_name).join(", ")}`,
    );
  }
  if (snap.trigger && /raw_user_meta_data->>'role'|meta_role/.test(snap.trigger.function_def ?? "")) {
    holes.push("trigger on_auth_user_created copia role dai metadati");
  }
  if (snap.adminRolePolicies.length > 0) {
    holes.push(
      `policy che fidano profiles.role = admin: ${snap.adminRolePolicies
        .map((row) => `${row.table_name}.${row.policy_name}`)
        .join(", ")}`,
    );
  }

  printList(
    `  Grant profiles/listings/listing_media (${label})`,
    snap.grants.map(
      (row) => `${row.table_name} ${row.grantee} ${row.privilege_type}`,
    ),
  );
  printList(
    `  Policy profiles/listings/listing_media (${label})`,
    snap.policies.map(
      (row) =>
        `${row.table_name}.${row.policy_name} ${row.cmd} roles=${row.roles}`,
    ),
  );
  printList(
    `  Policy storage listing-media (${label})`,
    snap.storagePolicies.map(
      (row) => `${row.policy_name} ${row.cmd} roles=${row.roles}`,
    ),
  );

  if (!snap.trigger) {
    console.log(`  Trigger on_auth_user_created (${label}): assente`);
  } else {
    const copiesRole = /raw_user_meta_data->>'role'|meta_role/.test(
      snap.trigger.function_def ?? "",
    );
    console.log(
      `  Trigger on_auth_user_created (${label}): presente, funzione ${snap.trigger.function_name}, copia role dai metadati: ${copiesRole ? "SI" : "no"}`,
    );
  }

  printList(
    `  Policy che fidano profiles.role = admin (${label})`,
    snap.adminRolePolicies.map(
      (row) => `${row.table_name}.${row.policy_name} ${row.cmd}`,
    ),
  );
  printList(`  Buchi grant/RLS accesso (${label})`, holes);
  return holes;
}

async function snapshot(client) {
  const tables = await client.query(`
    select c.relname as table_name, c.relrowsecurity as rls
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
    order by c.relname
  `);
  const columns = await client.query(`
    select table_name, column_name
    from information_schema.columns
    where table_schema = 'public'
  `);
  const indexes = await client.query(`
    select indexname as index_name
    from pg_indexes
    where schemaname = 'public'
  `);
  const policies = await client.query(`
    select tablename as table_name, policyname as policy_name
    from pg_policies
    where schemaname = 'public'
  `);
  const grants = await client.query(`
    select table_name, grantee, privilege_type
    from information_schema.role_table_grants
    where table_schema = 'public'
      and grantee in ('anon', 'authenticated', 'service_role')
      and privilege_type in ('SELECT', 'INSERT', 'UPDATE', 'DELETE')
  `);
  const functions = await client.query(`
    select p.proname as name,
           has_function_privilege('service_role', p.oid, 'EXECUTE') as service_exec,
           has_function_privilege('anon', p.oid, 'EXECUTE') as anon_exec
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = any($1::text[])
  `, [SERVICE_FUNCTIONS]);

  return {
    tables: tables.rows,
    columns: new Set(columns.rows.map((row) => `${row.table_name}.${row.column_name}`)),
    indexes: new Set(indexes.rows.map((row) => row.index_name)),
    policies: new Set(policies.rows.map((row) => `${row.table_name}.${row.policy_name}`)),
    grants: new Set(grants.rows.map((row) => `${row.table_name}|${row.grantee}|${row.privilege_type}`)),
    functions: functions.rows,
  };
}

function printList(title, items) {
  if (items.length === 0) {
    console.log(`${title}: nessuno`);
    return;
  }
  console.log(`${title}:`);
  for (const item of items) console.log(`  - ${item}`);
}

const production = loadProductionEnv();
const dbUrl = (production.SUPABASE_DB_URL ?? "").trim();
if (!dbUrl) {
  console.error("Manca SUPABASE_DB_URL in .env.local.");
  process.exit(1);
}

const productionIds = projectRefsFrom(production);
const dev = loadDevEnv();
const devUrl = (dev.SUPABASE_DB_URL ?? "").trim();
if (devUrl && [...projectRefsFrom(dev)].some((id) => productionIds.has(id))) {
  console.error("Rifiutato: produzione e prova puntano allo stesso database.");
  process.exit(1);
}

const docs = parseDocs();
let prodClient;
let devClient;
try {
  prodClient = await connect(dbUrl);
  const prod = await snapshot(prodClient);
  const prodAccess = await accessSecuritySnapshot(prodClient);
  const prodTables = new Set(prod.tables.map((row) => row.table_name));

  const missingTablesVsDocs = docs.tables.filter((table) => !prodTables.has(table));
  const missingColsVsDocs = docs.columns.filter((column) => {
    const table = column.split(".")[0];
    return prodTables.has(table) && !prod.columns.has(column);
  });
  const missingIdxVsDocs = docs.indexes.filter((index) => !prod.indexes.has(index));
  const missingPolVsDocs = docs.policies.filter((policy) => {
    const table = policy.split(".")[0];
    return prodTables.has(table) && !prod.policies.has(policy);
  });
  const rlsOff = prod.tables.filter((row) => !row.rls).map((row) => row.table_name);
  const rlsOffVsDocs = docs.rls.filter((table) => {
    const row = prod.tables.find((item) => item.table_name === table);
    return row && !row.rls;
  });

  const missingService = [];
  for (const [table, privs] of Object.entries(SERVICE_PRIVS)) {
    if (!prodTables.has(table)) {
      missingService.push(`${table} (tabella assente)`);
      continue;
    }
    for (const priv of privs) {
      if (!prod.grants.has(`${table}|service_role|${priv}`)) {
        missingService.push(`${table} ${priv}`);
      }
    }
  }

  const missingFunctions = [];
  for (const name of SERVICE_FUNCTIONS) {
    const row = prod.functions.find((item) => item.name === name);
    if (!row) missingFunctions.push(`${name} (funzione assente)`);
    else if (!row.service_exec) missingFunctions.push(`${name} EXECUTE`);
  }

  const anonPersonal = [...prod.grants]
    .filter((grant) => grant.includes("|anon|SELECT"))
    .map((grant) => grant.split("|")[0])
    .filter((table) => !PERSONAL_ANON_OK.has(table));
  const anonFunctions = prod.functions.filter((row) => row.anon_exec).map((row) => row.name);
  const googlePublicGrants = [...prod.grants]
    .filter((grant) => {
      const [table, role] = grant.split("|");
      return (
        (table === "listing_google_busy_dates" || table === "listing_google_events") &&
        (role === "anon" || role === "authenticated")
      );
    })
    .sort();

  let missingTablesVsDev = [];
  let missingColsVsDev = [];
  let missingIdxVsDev = [];
  let missingPolVsDev = [];
  let missingServiceVsDev = [];
  if (devUrl) {
    if (!devClient) devClient = await connect(devUrl);
    const test = await snapshot(devClient);
    const testTables = new Set(test.tables.map((row) => row.table_name));
    missingTablesVsDev = [...testTables].filter((table) => !prodTables.has(table)).sort();
    missingColsVsDev = [...test.columns].filter((column) => !prod.columns.has(column)).sort();
    missingIdxVsDev = [...test.indexes].filter((index) => !prod.indexes.has(index)).sort();
    missingPolVsDev = [...test.policies].filter((policy) => !prod.policies.has(policy)).sort();
    for (const table of prodTables) {
      for (const priv of ["SELECT", "INSERT", "UPDATE", "DELETE"]) {
        const key = `${table}|service_role|${priv}`;
        if (test.grants.has(key) && !prod.grants.has(key)) {
          missingServiceVsDev.push(`${table} ${priv}`);
        }
      }
    }
  }

  console.log("Controllo sola lettura del database di produzione.");
  console.log(`Schemi letti: ${docs.files.length} file in docs/.`);
  console.log(`Tabelle in produzione: ${prodTables.size}. RLS spento: ${rlsOff.length}.`);
  const prodAccessHoles = reportAccessSecurity("produzione", prodAccess);
  let testAccessHoles = [];
  if (devUrl) {
    if (!devClient) devClient = await connect(devUrl);
    const testAccess = await accessSecuritySnapshot(devClient);
    testAccessHoles = reportAccessSecurity("prova", testAccess);
  }
  printList("Tabelle mancanti rispetto a docs/", missingTablesVsDocs);
  printList("Colonne mancanti rispetto a docs/", missingColsVsDocs);
  printList("Indici mancanti rispetto a docs/", missingIdxVsDocs);
  printList("Regole RLS mancanti rispetto a docs/", missingPolVsDocs);
  printList("Tabelle docs/ con RLS spento", rlsOffVsDocs);
  printList("Tabelle con RLS spento", rlsOff);
  printList("Permessi service_role mancanti", missingService);
  printList("Funzioni service_role senza EXECUTE", missingFunctions);
  printList("Accesso anon a tabelle con dati personali", [...new Set(anonPersonal)].sort());
  printList("Funzioni calendario eseguibili da anon", anonFunctions);
  printList("Accesso pubblico alle tabelle Google Calendar", googlePublicGrants);
  if (devUrl) {
    printList("Tabelle mancanti rispetto alla prova", missingTablesVsDev);
    printList("Colonne mancanti rispetto alla prova", missingColsVsDev);
    printList("Indici mancanti rispetto alla prova", missingIdxVsDev);
    printList("Regole RLS mancanti rispetto alla prova", missingPolVsDev);
    printList("Permessi service_role mancanti rispetto alla prova", missingServiceVsDev);
  } else {
    console.log("Database di prova non confrontato: manca SUPABASE_DB_URL in .env.development.local.");
  }

  const problems = [
    ...missingTablesVsDocs,
    ...missingColsVsDocs,
    ...missingIdxVsDocs,
    ...missingPolVsDocs,
    ...rlsOffVsDocs,
    ...rlsOff,
    ...missingService,
    ...missingFunctions,
    ...anonPersonal,
    ...anonFunctions,
    ...googlePublicGrants,
    ...missingTablesVsDev,
    ...missingColsVsDev,
    ...missingIdxVsDev,
    ...missingPolVsDev,
    ...missingServiceVsDev,
    ...prodAccessHoles,
  ];

  if (problems.length > 0) {
    console.error(`Esito: ${problems.length} differenze da sistemare.`);
    process.exitCode = 1;
  } else {
    console.log("Esito: produzione allineata. Nessuna modifica eseguita.");
  }
} catch (error) {
  console.error(redact(error instanceof Error ? error.message : "errore"));
  process.exitCode = 1;
} finally {
  if (prodClient) await prodClient.end();
  if (devClient) await devClient.end();
}
