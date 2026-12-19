export type DemoVendorKind = "dj" | "photographer";

export interface DemoVendorReview {
  author: string;
  text: { it: string; en: string };
}

export interface DemoVendorProfile {
  id: string;
  kind: DemoVendorKind;
  name: string;
  initials: string;
  rating: number;
  reviewCount: number;
  styles: { it: string; en: string };
  price: number;
  instagram: string;
  phoneMasked: string;
  gradient: string;
  reviews: [DemoVendorReview, DemoVendorReview];
}

/** Invented demo profiles. Names, handles and reviews are not real people. */
export const DEMO_VENDOR_PROFILES: DemoVendorProfile[] = [
  {
    id: "dj-marco-beats",
    kind: "dj",
    name: "Marco Beats",
    initials: "MB",
    rating: 4.8,
    reviewCount: 36,
    styles: { it: "House · Reggaeton", en: "House · Reggaeton" },
    price: 320,
    instagram: "@marco.beats.demo",
    phoneMasked: "+39 ••• ••• 4821",
    gradient: "linear-gradient(145deg, #3ECFCF 0%, #F091B2 100%)",
    reviews: [
      {
        author: "Giulia R.",
        text: {
          it: "Ha tenuto la pista piena fino alla fine.",
          en: "He kept the floor full until the end.",
        },
      },
      {
        author: "Luca M.",
        text: {
          it: "Set pulito, ha letto subito il gruppo.",
          en: "Clean set, he read the group right away.",
        },
      },
    ],
  },
  {
    id: "dj-luna-volt",
    kind: "dj",
    name: "Luna Volt",
    initials: "LV",
    rating: 4.9,
    reviewCount: 52,
    styles: { it: "Commerciale · Techno", en: "Commercial · Techno" },
    price: 450,
    instagram: "@luna.volt.demo",
    phoneMasked: "+39 ••• ••• 1934",
    gradient: "linear-gradient(145deg, #F091B2 0%, #3ECFCF 100%)",
    reviews: [
      {
        author: "Sara P.",
        text: {
          it: "Ha mixato i pezzi che avevamo chiesto.",
          en: "She mixed the tracks we asked for.",
        },
      },
      {
        author: "Marco T.",
        text: {
          it: "Energia alta, senza esagerare col volume.",
          en: "High energy, without blasting the volume.",
        },
      },
    ],
  },
  {
    id: "dj-rio-pulse",
    kind: "dj",
    name: "Rio Pulse",
    initials: "RP",
    rating: 4.7,
    reviewCount: 28,
    styles: { it: "Reggaeton · Pop", en: "Reggaeton · Pop" },
    price: 275,
    instagram: "@rio.pulse.demo",
    phoneMasked: "+39 ••• ••• 7602",
    gradient: "linear-gradient(160deg, #3ECFCF 0%, #1A1C21 55%, #F091B2 100%)",
    reviews: [
      {
        author: "Elena B.",
        text: {
          it: "Perfetto per un 18esimo, tutti a ballare.",
          en: "Perfect for an 18th, everyone dancing.",
        },
      },
      {
        author: "Davide C.",
        text: {
          it: "Puntuale e facile da sentire prima.",
          en: "On time, and easy to talk to beforehand.",
        },
      },
    ],
  },
  {
    id: "photo-nina-frame",
    kind: "photographer",
    name: "Nina Frame",
    initials: "NF",
    rating: 4.9,
    reviewCount: 41,
    styles: { it: "Reportage · Flash", en: "Reportage · Flash" },
    price: 340,
    instagram: "@nina.frame.demo",
    phoneMasked: "+39 ••• ••• 5518",
    gradient: "linear-gradient(145deg, #F091B2 0%, #3ECFCF 100%)",
    reviews: [
      {
        author: "Chiara L.",
        text: {
          it: "Foto naturali, senza mettere in posa tutti.",
          en: "Natural photos, without posing everyone.",
        },
      },
      {
        author: "Andrea V.",
        text: {
          it: "Ha preso i momenti belli della torta.",
          en: "She caught the good cake moments.",
        },
      },
    ],
  },
  {
    id: "photo-elia-soft",
    kind: "photographer",
    name: "Elia Soft",
    initials: "ES",
    rating: 4.8,
    reviewCount: 33,
    styles: { it: "Naturale · Golden hour", en: "Natural · Golden hour" },
    price: 260,
    instagram: "@elia.soft.demo",
    phoneMasked: "+39 ••• ••• 9043",
    gradient: "linear-gradient(145deg, #3ECFCF 0%, #F091B2 100%)",
    reviews: [
      {
        author: "Martina S.",
        text: {
          it: "Luce calda e scatti di gruppo riusciti.",
          en: "Warm light and group shots that worked.",
        },
      },
      {
        author: "Paolo N.",
        text: {
          it: "Discreto, non si è messo in mezzo.",
          en: "Discreet, never in the way.",
        },
      },
    ],
  },
  {
    id: "photo-gio-night",
    kind: "photographer",
    name: "Gio Night",
    initials: "GN",
    rating: 4.6,
    reviewCount: 22,
    styles: { it: "Flash · Party", en: "Flash · Party" },
    price: 420,
    instagram: "@gio.night.demo",
    phoneMasked: "+39 ••• ••• 3176",
    gradient: "linear-gradient(160deg, #F091B2 0%, #1A1C21 55%, #3ECFCF 100%)",
    reviews: [
      {
        author: "Irene F.",
        text: {
          it: "Le foto col flash rendono la festa viva.",
          en: "The flash shots make the party feel alive.",
        },
      },
      {
        author: "Tommaso G.",
        text: {
          it: "Consegna veloce e tante foto usabili.",
          en: "Fast delivery and lots of usable photos.",
        },
      },
    ],
  },
];

export function demoVendorProfilesFor(kind: DemoVendorKind) {
  return DEMO_VENDOR_PROFILES.filter((profile) => profile.kind === kind);
}

export function demoVendorProfileById(id: string) {
  return DEMO_VENDOR_PROFILES.find((profile) => profile.id === id) ?? null;
}
