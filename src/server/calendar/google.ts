import { createHmac, timingSafeEqual } from "node:crypto";
import type {
  CalendarAvailabilityResult,
  CalendarConnection,
  CalendarOAuthState,
  CreateProviderCalendarEventInput,
  GoogleCalendarConnection,
} from "@/server/calendar/types";

const GOOGLE_OAUTH_SCOPE =
  "openid email https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.freebusy";

interface SignedOAuthState {
  payload: CalendarOAuthState;
  signature: string;
}

function googleConfig() {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim() || "";
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() || "";
  const redirectUri = process.env.GOOGLE_CALENDAR_REDIRECT_URI?.trim() || "";
  if (!clientId || !clientSecret || !redirectUri) {
    throw new Error(
      "Google Calendar non configurato: imposta GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET e GOOGLE_CALENDAR_REDIRECT_URI.",
    );
  }
  return { clientId, clientSecret, redirectUri };
}

function signOAuthState(payload: string) {
  const secret =
    process.env.GOOGLE_OAUTH_STATE_SECRET?.trim() ||
    process.env.GOOGLE_CLIENT_SECRET?.trim() ||
    "";
  if (!secret) {
    throw new Error(
      "Google OAuth state secret mancante: imposta GOOGLE_OAUTH_STATE_SECRET.",
    );
  }
  return createHmac("sha256", secret).update(payload).digest("hex");
}

export function buildGoogleCalendarOAuthUrl(state: CalendarOAuthState) {
  const { clientId, redirectUri } = googleConfig();
  const payload = JSON.stringify(state);
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  url.searchParams.set("include_granted_scopes", "true");
  url.searchParams.set("scope", GOOGLE_OAUTH_SCOPE);
  url.searchParams.set(
    "state",
    Buffer.from(
      JSON.stringify({
        payload: state,
        signature: signOAuthState(payload),
      } satisfies SignedOAuthState),
      "utf8",
    ).toString("base64url"),
  );
  return url.toString();
}

export function parseGoogleOAuthState(value: string | null): CalendarOAuthState {
  if (!value) throw new Error("State OAuth mancante.");
  const decoded = JSON.parse(
    Buffer.from(value, "base64url").toString("utf8"),
  ) as SignedOAuthState;
  const payload = JSON.stringify(decoded.payload);
  const expected = signOAuthState(payload);
  const receivedBuffer = Buffer.from(decoded.signature ?? "", "hex");
  const expectedBuffer = Buffer.from(expected, "hex");

  if (
    receivedBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(receivedBuffer, expectedBuffer)
  ) {
    throw new Error("State OAuth non valido.");
  }

  return decoded.payload;
}

async function googleForm(
  url: string,
  body: Record<string, string>,
): Promise<Record<string, unknown>> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(body),
  });
  const json = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    const error = new Error(
      typeof json.error === "string" ? json.error : "google_request_failed",
    ) as Error & { status?: number };
    error.status = response.status;
    throw error;
  }
  return json;
}

export async function exchangeGoogleCodeForTokens(code: string) {
  const { clientId, clientSecret, redirectUri } = googleConfig();
  const json = await googleForm("https://oauth2.googleapis.com/token", {
    code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: redirectUri,
    grant_type: "authorization_code",
  });
  const expiresIn = typeof json.expires_in === "number" ? json.expires_in : 0;
  return {
    access_token: typeof json.access_token === "string" ? json.access_token : undefined,
    refresh_token:
      typeof json.refresh_token === "string" ? json.refresh_token : undefined,
    scope: typeof json.scope === "string" ? json.scope : undefined,
    token_type: typeof json.token_type === "string" ? json.token_type : undefined,
    expiry_date: expiresIn ? Date.now() + expiresIn * 1000 : undefined,
  };
}

export async function getGoogleAccountEmail(accessToken: string) {
  const response = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
    headers: { authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) {
    const error = new Error("unauthorized") as Error & { status?: number };
    error.status = response.status;
    throw error;
  }
  const json = (await response.json().catch(() => null)) as { email?: string } | null;
  return json?.email ?? null;
}

async function refreshAccessToken(refreshToken: string) {
  const { clientId, clientSecret } = googleConfig();
  const json = await googleForm("https://oauth2.googleapis.com/token", {
    refresh_token: refreshToken,
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: "refresh_token",
  });
  if (typeof json.access_token !== "string") {
    throw new Error("invalid_grant");
  }
  return json.access_token;
}

function asGoogleConnection(
  connection: CalendarConnection,
): GoogleCalendarConnection {
  if (connection.calendar_type !== "google") {
    throw new Error("Connessione calendario non Google.");
  }
  return connection;
}

async function googleAccessToken(connection: GoogleCalendarConnection) {
  if (connection.access_token) {
    const expiresAt = connection.expires_at
      ? new Date(connection.expires_at).getTime()
      : 0;
    if (!expiresAt || expiresAt - Date.now() > 60_000) {
      return connection.access_token;
    }
  }
  return refreshAccessToken(connection.refresh_token);
}

async function googleCalendarFetch(
  connection: CalendarConnection,
  path: string,
  init: RequestInit = {},
) {
  const google = asGoogleConnection(connection);
  const token = await googleAccessToken(google);
  const response = await fetch(`https://www.googleapis.com/calendar/v3${path}`, {
    ...init,
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  if (response.status === 401) {
    const refreshed = await refreshAccessToken(google.refresh_token);
    const retry = await fetch(`https://www.googleapis.com/calendar/v3${path}`, {
      ...init,
      headers: {
        authorization: `Bearer ${refreshed}`,
        "content-type": "application/json",
        ...(init.headers ?? {}),
      },
    });
    return retry;
  }
  return response;
}

export function isGoogleAuthError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error ?? "");
  const status =
    error && typeof error === "object" && "status" in error
      ? Number((error as { status?: unknown }).status)
      : error && typeof error === "object" && "code" in error
        ? Number((error as { code?: unknown }).code)
        : 0;
  return (
    status === 401 ||
    /invalid_grant|invalid_token|unauthorized|login required/i.test(message)
  );
}

export async function checkGoogleCalendarAvailability(input: {
  connection: CalendarConnection;
  dataInizio: string;
  dataFine: string;
}): Promise<CalendarAvailabilityResult> {
  if (input.connection.calendar_type !== "google") {
    throw new Error("Connessione calendario non Google.");
  }

  const rangeStart = new Date(input.dataInizio);
  const rangeEnd = new Date(input.dataFine);
  const busy: Array<{ start: string; end: string }> = [];
  const chunkMs = 30 * 24 * 60 * 60 * 1000;
  for (
    let cursor = rangeStart.getTime();
    cursor < rangeEnd.getTime();
    cursor += chunkMs
  ) {
    const chunkEnd = Math.min(cursor + chunkMs, rangeEnd.getTime());
    const response = await googleCalendarFetch(input.connection, "/freeBusy", {
      method: "POST",
      body: JSON.stringify({
        timeMin: new Date(cursor).toISOString(),
        timeMax: new Date(chunkEnd).toISOString(),
        items: [{ id: "primary" }],
      }),
    });
    if (!response.ok) {
      const error = new Error(
        response.status === 401 ? "unauthorized" : "freebusy_failed",
      ) as Error & { status?: number };
      error.status = response.status;
      throw error;
    }
    const data = (await response.json()) as {
      calendars?: {
        primary?: {
          errors?: Array<{ reason?: string }>;
          busy?: Array<{ start?: string; end?: string }>;
        };
      };
    };
    if (data.calendars?.primary?.errors?.length) {
      throw new Error("freebusy_failed");
    }
    for (const item of data.calendars?.primary?.busy ?? []) {
      if (item.start && item.end) busy.push({ start: item.start, end: item.end });
    }
  }

  return {
    provider_id: input.connection.provider_id,
    calendar_type: "google",
    available: busy.length === 0,
    busy,
  };
}

export async function updateGoogleCalendarEvent(input: {
  connection: CalendarConnection;
  eventId: string;
  request: CreateProviderCalendarEventInput;
}) {
  if (input.connection.calendar_type !== "google") {
    throw new Error("Connessione calendario non Google.");
  }

  const response = await googleCalendarFetch(
    input.connection,
    `/calendars/primary/events/${encodeURIComponent(input.eventId)}`,
    {
      method: "PATCH",
      body: JSON.stringify({
        summary: input.request.title,
        description: input.request.description,
        start: { dateTime: input.request.data_inizio, timeZone: "Europe/Rome" },
        end: { dateTime: input.request.data_fine, timeZone: "Europe/Rome" },
      }),
    },
  );
  if (!response.ok) {
    const error = new Error(
      response.status === 401 ? "unauthorized" : "event_update_failed",
    ) as Error & { status?: number };
    error.status = response.status;
    throw error;
  }
}

export async function deleteGoogleCalendarEvent(input: {
  connection: CalendarConnection;
  eventId: string;
}) {
  if (input.connection.calendar_type !== "google") return;

  const response = await googleCalendarFetch(
    input.connection,
    `/calendars/primary/events/${encodeURIComponent(input.eventId)}`,
    { method: "DELETE" },
  );
  if (response.status === 404 || response.status === 410 || response.ok) return;
  const error = new Error(
    response.status === 401 ? "unauthorized" : "event_delete_failed",
  ) as Error & { status?: number };
  error.status = response.status;
  throw error;
}

export async function createGoogleCalendarEvent(input: {
  connection: CalendarConnection;
  request: CreateProviderCalendarEventInput;
}) {
  if (input.connection.calendar_type !== "google") {
    throw new Error("Connessione calendario non Google.");
  }

  const response = await googleCalendarFetch(
    input.connection,
    "/calendars/primary/events",
    {
      method: "POST",
      body: JSON.stringify({
        summary: input.request.title,
        description: input.request.description,
        start: { dateTime: input.request.data_inizio, timeZone: "Europe/Rome" },
        end: { dateTime: input.request.data_fine, timeZone: "Europe/Rome" },
        extendedProperties: {
          private: {
            vibeup: "1",
            vibeupRequestId: input.request.event_id ?? "",
          },
        },
      }),
    },
  );
  if (!response.ok) {
    const error = new Error(
      response.status === 401 ? "unauthorized" : "event_create_failed",
    ) as Error & { status?: number };
    error.status = response.status;
    throw error;
  }
  const data = (await response.json()) as { id?: string };
  if (!data.id) {
    throw new Error("Google non ha restituito l'id dell'evento.");
  }
  return { id: data.id };
}

export async function revokeGoogleToken(connection: CalendarConnection) {
  if (connection.calendar_type !== "google") return;
  const google = asGoogleConnection(connection);
  await fetch("https://oauth2.googleapis.com/revoke", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ token: google.refresh_token }),
  });
}
