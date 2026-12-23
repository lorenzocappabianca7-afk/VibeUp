import { randomBytes } from "node:crypto";
import { writeFileSync, chmodSync } from "node:fs";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";
import pg from "pg";
import { assertDevDatabase } from "./db-dev-guard.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const env = assertDevDatabase();
if (!(env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim()) {
  throw new Error("Rifiutato: manca SUPABASE_SERVICE_ROLE_KEY nel file di prova.");
}

const MANAGER_EMAIL = "gestore.prova@vibeup.test";
const KID_EMAIL = "ragazzo.prova@vibeup.test";

const LOCATION_IDS = [
  "11111111-1111-4111-8111-111111111101",
  "11111111-1111-4111-8111-111111111102",
  "11111111-1111-4111-8111-111111111103",
];
const SERVICE_IDS = [
  "11111111-1111-4111-8111-111111111201",
  "11111111-1111-4111-8111-111111111202",
  "11111111-1111-4111-8111-111111111301",
  "11111111-1111-4111-8111-111111111302",
];

function password() {
  return `Prova-${randomBytes(9).toString("base64url")}`;
}

function locationData({
  id,
  name,
  city,
  address,
  imageUrl,
  gallery,
  outdoor,
  closing,
  exclusive,
  audio,
  food,
  parking,
}) {
  return {
    id,
    name,
    city,
    comune: city,
    address,
    geoArea: "torino_citta",
    zoneLabel: city,
    imageUrl,
    gallery,
    description: `${name}: locale di prova per i controlli interni. Non è un locale vero.`,
    characteristics: [outdoor, "Prova", "Interno"],
    technicalDetails: {
      surfaceSqm: 120,
      parkingSpots: parking === "Privato" ? 12 : 0,
      minHours: 4,
      maxGuests: 80,
      outdoorArea: true,
      airConditioning: true,
    },
    priceModel: "event",
    eventPrice: 1200,
    hourlyPrice: 1200,
    vatRate: 0.22,
    priceBadge: "IVA 22% inclusa",
    capacity: 80,
    partyTypes: ["compleanno", "festa"],
    deposit: 0,
    includedServices: [
      "Utilizzo delle sale",
      `Chiusura alle ${closing}`,
      exclusive ? "In esclusiva" : "Uso condiviso",
      audio ? "Audio e luci" : "Audio e luci a parte",
      food,
      parking === "Privato" ? "Parcheggio privato" : "Parcheggio",
      "Area esterna",
    ],
    availableServices: audio
      ? []
      : [
          {
            name: "Audio e luci",
            pricing: { type: "fixed", price: 150, vatRate: 0.22 },
          },
        ],
    latitude: 45.0703,
    longitude: 7.6869,
  };
}

const locations = [
  locationData({
    id: LOCATION_IDS[0],
    name: "Location Prova Aurora",
    city: "Torino",
    address: "Via di Prova 1, Torino",
    imageUrl: "/locations/la-vittorina/01-corte.jpg",
    gallery: [
      "/locations/la-vittorina/01-corte.jpg",
      "/locations/la-vittorina/02-facciata.jpg",
    ],
    outdoor: "Giardino",
    closing: "01:30",
    exclusive: true,
    audio: true,
    food: "Cena",
    parking: "Privato",
  }),
  locationData({
    id: LOCATION_IDS[1],
    name: "Location Prova Naviglio",
    city: "Torino",
    address: "Via di Prova 2, Torino",
    imageUrl: "/locations/villa-sassi/01-facciata.jpg",
    gallery: [
      "/locations/villa-sassi/01-facciata.jpg",
      "/locations/villa-sassi/02-giardino.jpg",
    ],
    outdoor: "Terrazza",
    closing: "02:00",
    exclusive: true,
    audio: false,
    food: "Aperitivo",
    parking: "Sì",
  }),
  locationData({
    id: LOCATION_IDS[2],
    name: "Location Prova Collina",
    city: "Moncalieri",
    address: "Via di Prova 3, Moncalieri",
    imageUrl: "/locations/spazio-docks/01-esterno.jpg",
    gallery: [
      "/locations/spazio-docks/01-esterno.jpg",
      "/locations/spazio-docks/02-sala.jpg",
    ],
    outdoor: "Corte",
    closing: "01:00",
    exclusive: false,
    audio: true,
    food: "Cucina",
    parking: "Privato",
  }),
];

const services = [
  {
    id: SERVICE_IDS[0],
    category: "dj",
    name: "DJ Prova Uno",
    description: "DJ di prova per i controlli interni.",
    providerZone: "Torino",
    price: 300,
    imageUrl: "/locations/the-beach/04-consolle.jpg",
  },
  {
    id: SERVICE_IDS[1],
    category: "dj",
    name: "DJ Prova Due",
    description: "Secondo DJ di prova per i controlli interni.",
    providerZone: "Torino",
    price: 350,
    imageUrl: "/locations/the-beach/01-serata.jpg",
  },
  {
    id: SERVICE_IDS[2],
    category: "fotografo",
    name: "Foto Prova Uno",
    description: "Fotografo di prova per i controlli interni.",
    providerZone: "Torino",
    price: 280,
    imageUrl: "/locations/villa-sassi/03-sala-sera.jpg",
  },
  {
    id: SERVICE_IDS[3],
    category: "fotografo",
    name: "Foto Prova Due",
    description: "Secondo fotografo di prova per i controlli interni.",
    providerZone: "Torino",
    price: 320,
    imageUrl: "/locations/villa-sassi/04-sala.jpg",
  },
];

const admin = createClient(
  env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

async function ensureUser(email, displayName, role) {
  const listed = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
  if (listed.error) throw new Error(listed.error.message);
  const existing = listed.data.users.find(
    (user) => (user.email ?? "").toLowerCase() === email,
  );
  const pass = password();
  if (existing) {
    const updated = await admin.auth.admin.updateUserById(existing.id, {
      password: pass,
      email_confirm: true,
      user_metadata: { display_name: displayName, role },
    });
    if (updated.error) throw new Error(updated.error.message);
    return { id: existing.id, password: pass };
  }
  const created = await admin.auth.admin.createUser({
    email,
    password: pass,
    email_confirm: true,
    user_metadata: { display_name: displayName, role },
  });
  if (created.error || !created.data.user) {
    throw new Error(created.error?.message ?? "Utente di prova non creato.");
  }
  return { id: created.data.user.id, password: pass };
}

const manager = await ensureUser(MANAGER_EMAIL, "Gestore Prova", "business");
const kid = await ensureUser(KID_EMAIL, "Ragazzo Prova", "consumer");

const db = new pg.Client({
  connectionString: env.SUPABASE_DB_URL,
  ssl: { rejectUnauthorized: false },
});
await db.connect();

try {
  await db.query(
    `update public.profiles
     set role = 'business', display_name = 'Gestore Prova', email = $2
     where id = $1`,
    [manager.id, MANAGER_EMAIL],
  );
  await db.query(
    `update public.profiles
     set role = 'consumer', display_name = 'Ragazzo Prova', email = $2
     where id = $1`,
    [kid.id, KID_EMAIL],
  );

  for (const location of locations) {
    await db.query(
      `insert into public.listings (
         id, owner_id, kind, category, status, name, description, city, address,
         provider_zone, data, cover_image_url
       ) values ($1,$2,'location','locali','published',$3,$4,$5,$6,$5,$7::jsonb,$8)
       on conflict (id) do update set
         owner_id = excluded.owner_id,
         status = excluded.status,
         name = excluded.name,
         description = excluded.description,
         city = excluded.city,
         address = excluded.address,
         provider_zone = excluded.provider_zone,
         data = excluded.data,
         cover_image_url = excluded.cover_image_url,
         updated_at = now()`,
      [
        location.id,
        manager.id,
        location.name,
        location.description,
        location.city,
        location.address,
        JSON.stringify(location),
        location.imageUrl,
      ],
    );
    await db.query(`delete from public.listing_media where listing_id = $1`, [
      location.id,
    ]);
    for (const [index, url] of location.gallery.entries()) {
      await db.query(
        `insert into public.listing_media (listing_id, storage_path, public_url, sort_order, is_cover)
         values ($1,$2,$3,$4,$5)`,
        [location.id, url, url, index, index === 0],
      );
    }
  }

  for (const service of services) {
    await db.query(
      `insert into public.listings (
         id, owner_id, kind, category, status, name, description, city, address,
         provider_zone, data, cover_image_url
       ) values ($1,$2,'service',$3,'published',$4,$5,'Torino',null,$6,$7::jsonb,$8)
       on conflict (id) do update set
         owner_id = excluded.owner_id,
         status = excluded.status,
         name = excluded.name,
         description = excluded.description,
         category = excluded.category,
         provider_zone = excluded.provider_zone,
         data = excluded.data,
         cover_image_url = excluded.cover_image_url,
         updated_at = now()`,
      [
        service.id,
        manager.id,
        service.category,
        service.name,
        service.description,
        service.providerZone,
        JSON.stringify({
          id: service.id,
          category: service.category,
          name: service.name,
          description: service.description,
          providerZone: service.providerZone,
          price: service.price,
          priceSuffix: "serata",
          imageUrl: service.imageUrl,
          galleryImageUrls: [service.imageUrl],
        }),
        service.imageUrl,
      ],
    );
  }
} finally {
  await db.end();
}

const credsPath = resolve(ROOT, ".env.development.seed.local");
writeFileSync(
  credsPath,
  [
    "# Credenziali di prova. Non committare. Non sono account veri.",
    `VIBEUP_DEV_MANAGER_EMAIL=${MANAGER_EMAIL}`,
    `VIBEUP_DEV_MANAGER_PASSWORD=${manager.password}`,
    `VIBEUP_DEV_KID_EMAIL=${KID_EMAIL}`,
    `VIBEUP_DEV_KID_PASSWORD=${kid.password}`,
    "",
  ].join("\n"),
  { mode: 0o600 },
);
chmodSync(credsPath, 0o600);

process.stdout.write(
  "Dati di prova inseriti. Le password sono in .env.development.seed.local (non le stampo).\n",
);
