import { isDemoKillSwitchOn, isDemoModeServer } from "@/lib/demo/mode.server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { DemoSubmission, DemoSubmissionPayload } from "@/types/demo";

const TABLE = "demo_submissions";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

interface DemoSubmissionRow {
  id: string;
  payload: DemoSubmissionPayload | null;
  created_at: string;
  updated_at: string;
}

function mapRow(row: DemoSubmissionRow): DemoSubmission {
  return {
    id: row.id,
    payload: row.payload ?? {},
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function requireDemoWrite(options?: { alreadyAuthorized?: boolean }) {
  if (options?.alreadyAuthorized) {
    if (isDemoKillSwitchOn()) return null;
  } else if (!(await isDemoModeServer())) {
    return null;
  }
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase non configurato.");
  }
  return getSupabaseAdmin();
}

async function withSignupIdentity(
  admin: NonNullable<Awaited<ReturnType<typeof requireDemoWrite>>>,
  payload: DemoSubmissionPayload,
): Promise<DemoSubmissionPayload> {
  const signupId = typeof payload.signup_id === "string" ? payload.signup_id : "";
  if (!UUID_RE.test(signupId)) return payload;
  const { data, error } = await admin
    .from("waitlist_signups")
    .select("first_name, last_name, email")
    .eq("id", signupId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  const row = data as {
    first_name?: string | null;
    last_name?: string | null;
    email?: string | null;
  } | null;
  if (!row) return payload;
  return {
    ...payload,
    firstName: typeof row.first_name === "string" ? row.first_name.trim() : "",
    lastName: typeof row.last_name === "string" ? row.last_name.trim() : "",
    email: typeof row.email === "string" ? row.email.trim().toLowerCase() : "",
  };
}

/** Inserts only into `demo_submissions`. No-op when demo mode is off. */
export async function createDemoSubmission(
  payload: DemoSubmissionPayload = {},
): Promise<DemoSubmission | null> {
  const admin = await requireDemoWrite();
  if (!admin) return null;

  const stored = await withSignupIdentity(admin, payload);
  const { data, error } = await admin
    .from(TABLE)
    .insert({ payload: stored })
    .select("id, payload, created_at, updated_at")
    .single();

  if (error) throw new Error(error.message);
  if (!data) return null;
  return mapRow(data as DemoSubmissionRow);
}

/** Merges `patch` into the existing jsonb payload. No-op when demo mode is off. */
export async function patchDemoSubmission(
  id: string,
  patch: DemoSubmissionPayload = {},
  options?: { alreadyAuthorized?: boolean },
): Promise<DemoSubmission | null> {
  if (!UUID_RE.test(id)) {
    throw new Error("ID demo non valido.");
  }

  const admin = await requireDemoWrite(options);
  if (!admin) return null;

  const { data: current, error: readError } = await admin
    .from(TABLE)
    .select("id, payload, created_at, updated_at")
    .eq("id", id)
    .maybeSingle();

  if (readError) throw new Error(readError.message);
  if (!current) return null;

  const row = current as DemoSubmissionRow;
  const currentPayload = row.payload ?? {};
  const payload = { ...currentPayload, ...patch };
  for (const key of ["firstName", "lastName", "email"] as const) {
    const incoming = typeof patch[key] === "string" ? patch[key].trim() : "";
    const existing =
      typeof currentPayload[key] === "string" ? currentPayload[key].trim() : "";
    if (!incoming && existing) payload[key] = existing;
  }
  if (
    !(typeof payload.email === "string" && payload.email.trim()) ||
    !(typeof payload.firstName === "string" && payload.firstName.trim())
  ) {
    Object.assign(payload, await withSignupIdentity(admin, payload));
  }

  const { data, error } = await admin
    .from(TABLE)
    .update({ payload })
    .eq("id", id)
    .select("id, payload, created_at, updated_at")
    .single();

  if (error) throw new Error(error.message);
  if (!data) return null;
  return mapRow(data as DemoSubmissionRow);
}

/** True when this signup already got the one demo thank-you email. */
export async function signupAlreadyThanked(signupId: string): Promise<boolean> {
  if (!UUID_RE.test(signupId) || !isSupabaseConfigured()) return false;
  const { data, error } = await getSupabaseAdmin()
    .from(TABLE)
    .select("payload")
    .filter("payload->>signup_id", "eq", signupId)
    .limit(40);
  if (error) throw new Error(error.message);
  return ((data ?? []) as { payload: DemoSubmissionPayload | null }[]).some((row) => {
    const sent = row.payload?.thanksEmailSentAt;
    return typeof sent === "string" && sent.length > 0;
  });
}

/** Admin read of isolated demo rows. Does not touch profiles/bookings. */
export async function listDemoSubmissions(): Promise<DemoSubmission[]> {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase non configurato.");
  }

  const { data, error } = await getSupabaseAdmin()
    .from(TABLE)
    .select("id, payload, created_at, updated_at")
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  const rows = (data ?? []) as DemoSubmissionRow[];
  const signupIds = [
    ...new Set(
      rows
        .map((row) => {
          const id = row.payload?.signup_id;
          return typeof id === "string" && UUID_RE.test(id) ? id : "";
        })
        .filter(Boolean),
    ),
  ];
  const people = new Map<string, { firstName: string; lastName: string; email: string }>();
  if (signupIds.length > 0) {
    const lookup = await getSupabaseAdmin()
      .from("waitlist_signups")
      .select("id, first_name, last_name, email")
      .in("id", signupIds);
    if (lookup.error) throw new Error(lookup.error.message);
    for (const person of (lookup.data ?? []) as {
      id: string;
      first_name: string;
      last_name: string;
      email: string;
    }[]) {
      people.set(person.id, {
        firstName: person.first_name,
        lastName: person.last_name,
        email: person.email,
      });
    }
  }
  return rows.map((row) => {
    const mapped = mapRow(row);
    const signupId = typeof row.payload?.signup_id === "string" ? row.payload.signup_id : "";
    const person = people.get(signupId);
    if (!person) return mapped;
    return {
      ...mapped,
      payload: {
        ...mapped.payload,
        firstName: person.firstName,
        lastName: person.lastName,
        email: person.email,
      },
    };
  });
}
