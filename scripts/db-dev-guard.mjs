import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");

export function loadEnvFile(path) {
  const env = {};
  if (!existsSync(path)) return env;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
    const idx = trimmed.indexOf("=");
    env[trimmed.slice(0, idx)] = trimmed.slice(idx + 1).replace(/^['"]|['"]$/g, "");
  }
  return env;
}

function parseUrl(value) {
  const raw = (value ?? "").trim();
  if (!raw) return null;
  try {
    if (raw.startsWith("postgres")) {
      return new URL(raw.replace(/^postgresql:/, "http:").replace(/^postgres:/, "http:"));
    }
    return new URL(raw);
  } catch {
    return null;
  }
}

export function projectRefsFrom(env) {
  const refs = new Set();
  for (const value of [env.SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_DB_URL]) {
    const url = parseUrl(value);
    if (!url) continue;
    const host = url.hostname.toLowerCase();
    const api = host.match(/^([a-z0-9-]+)\.supabase\.co$/);
    if (api) refs.add(api[1]);
    const db = host.match(/^db\.([a-z0-9-]+)\.supabase\.co$/);
    if (db) refs.add(db[1]);
    const user = decodeURIComponent(url.username || "");
    const poolerUser = user.match(/^postgres\.([a-z0-9-]+)$/i);
    if (poolerUser) refs.add(poolerUser[1].toLowerCase());
    if (host) refs.add(host);
  }
  return refs;
}

export function loadDevEnv() {
  return loadEnvFile(resolve(ROOT, ".env.development.local"));
}

export function loadProductionEnv() {
  return loadEnvFile(resolve(ROOT, ".env.local"));
}

export function assertDevDatabase(env = loadDevEnv()) {
  if ((env.VIBEUP_DB_TARGET ?? "").trim() !== "dev") {
    throw new Error("Rifiutato: .env.development.local deve avere VIBEUP_DB_TARGET=dev.");
  }

  const dbUrl = (env.SUPABASE_DB_URL ?? "").trim();
  const apiUrl = (env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  if (!dbUrl || !apiUrl) {
    throw new Error("Rifiutato: mancano SUPABASE_DB_URL o SUPABASE_URL nel file di prova.");
  }

  const production = loadEnvFile(resolve(ROOT, ".env.local"));
  const productionIds = projectRefsFrom(production);
  const devIds = projectRefsFrom(env);
  if ([...devIds].some((id) => productionIds.has(id))) {
    throw new Error("Rifiutato: questo indirizzo è quello del database di produzione.");
  }

  return env;
}
