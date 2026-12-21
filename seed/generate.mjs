#!/usr/bin/env node
// Generátor smyšlených dat. Bez balíčků, deterministický pro stejné datum.
//   node seed/generate.mjs                       (datum = dnes)
//   SEED_TODAY=2026-12-21 node seed/generate.mjs
// Výstup: seed/data/*.json, seed/seed.sql, public/avatars/*.svg
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TODAY = process.env.SEED_TODAY ?? new Date().toISOString().slice(0, 10);

/* ---------- náhoda a pomocné funkce ---------- */
let state = 20261221;
const rand = () => {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const int = (a, b) => a + Math.floor(rand() * (b - a + 1));
const pick = (list) => list[Math.floor(rand() * list.length)];
const chance = (p) => rand() < p;
const weighted = (pairs) => {
  let r = rand() * pairs.reduce((s, [, w]) => s + w, 0);
  return pairs.find(([, w]) => (r -= w) <= 0)?.[0] ?? pairs.at(-1)[0];
};
const shuffle = (list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = int(0, i);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const hex = (n) => Array.from({ length: n }, () => int(0, 15).toString(16)).join("");
const uuid = () => `${hex(8)}-${hex(4)}-4${hex(3)}-a${hex(3)}-${hex(12)}`;
const round = (n, step) => Math.round(n / step) * step;
const czk = (n) => `${n.toLocaleString("cs-CZ")} Kč`;
const ascii = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const slugify = (s) => ascii(s).replace(/m²/g, "m2").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const join = (items) =>
  items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} a ${items.at(-1)}`;

/* ---------- čas (Europe/Prague) ---------- */
const dayString = (offset) => {
  const d = new Date(`${TODAY}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
};
const zone = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Prague", timeZoneName: "longOffset" });
const at = (offset, hour = int(8, 18), minute = pick([0, 15, 30, 45])) => {
  const day = dayString(offset);
  const tz = zone.formatToParts(new Date(`${day}T12:00:00Z`))
    .find((p) => p.type === "timeZoneName").value.replace("GMT", "") || "+00:00";
  return `${day}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00${tz}`;
};
const isWorkday = (offset) => {
  const day = dayString(offset);
  const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
  return weekday !== 0 && !["12-24", "12-25", "12-26", "01-01"].includes(day.slice(5));
};

/* ---------- číselníky ---------- */
const CITIES = [
  { city: "Praha", region: "Hlavní město Praha", w: 40, m2: 135000, rent: 430, land: 14000, d: [["Vinohrady", 50.0755, 14.4478], ["Karlín", 50.0926, 14.453], ["Smíchov", 50.0707, 14.404], ["Holešovice", 50.1046, 14.442], ["Dejvice", 50.1006, 14.3922], ["Žižkov", 50.084, 14.457], ["Letná", 50.099, 14.424], ["Vršovice", 50.069, 14.46]] },
  { city: "Brno", region: "Jihomoravský kraj", w: 18, m2: 112000, rent: 360, land: 9000, d: [["Veveří", 49.206, 16.593], ["Královo Pole", 49.227, 16.596], ["Židenice", 49.195, 16.637], ["Bystrc", 49.225, 16.518]] },
  { city: "Plzeň", region: "Plzeňský kraj", w: 8, m2: 80000, rent: 280, land: 4500, d: [["Bory", 49.727, 13.37], ["Slovany", 49.733, 13.395], ["Lochotín", 49.768, 13.37]] },
  { city: "Ostrava", region: "Moravskoslezský kraj", w: 7, m2: 62000, rent: 240, land: 2800, d: [["Poruba", 49.827, 18.17], ["Zábřeh", 49.796, 18.247], ["Moravská Ostrava", 49.835, 18.29]] },
  { city: "Olomouc", region: "Olomoucký kraj", w: 5, m2: 85000, rent: 270, land: 4000, d: [["Nová Ulice", 49.593, 17.23], ["Hejčín", 49.606, 17.232]] },
  { city: "Liberec", region: "Liberecký kraj", w: 4, m2: 74000, rent: 250, land: 3200, d: [["Staré Město", 50.77, 15.06], ["Vratislavice", 50.744, 15.09]] },
  { city: "Hradec Králové", region: "Královéhradecký kraj", w: 4, m2: 90000, rent: 280, land: 4800, d: [["Nový Hradec Králové", 50.185, 15.845], ["Slezské Předměstí", 50.209, 15.85]] },
  { city: "České Budějovice", region: "Jihočeský kraj", w: 4, m2: 84000, rent: 270, land: 4200, d: [["Suché Vrbné", 48.975, 14.498], ["Čtyři Dvory", 48.98, 14.445]] },
  { city: "Říčany", region: "Středočeský kraj", w: 3, m2: 98000, rent: 300, land: 9500, d: [[null, 49.9916, 14.6543]] },
  { city: "Černošice", region: "Středočeský kraj", w: 3, m2: 96000, rent: 300, land: 9000, d: [[null, 49.96, 14.32]] },
  { city: "Kladno", region: "Středočeský kraj", w: 3, m2: 68000, rent: 260, land: 3800, d: [[null, 50.143, 14.105]] },
  { city: "Beroun", region: "Středočeský kraj", w: 2, m2: 78000, rent: 270, land: 4600, d: [[null, 49.964, 14.072]] },
];
const STREETS = ["Vzorová", "Ukázková", "Smyšlená", "Příkladní", "Zkušební", "U Makety", "Na Modelu"];
const MALE = ["Jan", "Petr", "Tomáš", "Martin", "Jakub", "Ondřej", "Lukáš", "David", "Filip", "Michal", "Vojtěch", "Marek", "Radek", "Aleš", "Daniel"];
const FEMALE = ["Jana", "Petra", "Lucie", "Tereza", "Eva", "Kateřina", "Veronika", "Martina", "Monika", "Barbora", "Alena", "Markéta", "Zuzana", "Hana", "Klára"];
const SURNAMES = [["Novák", "Nováková"], ["Svoboda", "Svobodová"], ["Novotný", "Novotná"], ["Dvořák", "Dvořáková"], ["Černý", "Černá"], ["Procházka", "Procházková"], ["Kučera", "Kučerová"], ["Veselý", "Veselá"], ["Horák", "Horáková"], ["Němec", "Němcová"], ["Pokorný", "Pokorná"], ["Pospíšil", "Pospíšilová"], ["Hájek", "Hájková"], ["Jelínek", "Jelínková"], ["Král", "Králová"], ["Růžička", "Růžičková"], ["Beneš", "Benešová"], ["Fiala", "Fialová"], ["Sedláček", "Sedláčková"], ["Doležal", "Doležalová"]];
const person = () => {
  const female = chance(0.5);
  return { first: pick(female ? FEMALE : MALE), last: pick(SURNAMES)[female ? 1 : 0], female };
};
let phoneNo = 100000;
const phone = () => `+420 000 ${String((phoneNo += 137)).replace(/(\d{3})(\d{3})/, "$1 $2")}`;

const db = {};
const add = (table, row) => ((db[table] ??= []).push(row), row);

/* ---------- pobočky a tým ---------- */
const AGENCY = { name: "Dvorek & Klíč Reality (ukázka)", ico: "00000000" };
const praha = add("branches", { id: uuid(), name: "Praha – Karlín", city: "Praha", address: "Vzorová 12, 186 00 Praha 8", phone: phone(), email: "praha@example.com" });
const brno = add("branches", { id: uuid(), name: "Brno – Veveří", city: "Brno", address: "Ukázková 4, 602 00 Brno", phone: phone(), email: "brno@example.com" });

const TEAM = [
  ["admin", "Alžběta", "Dvorská", "Jednatelka", praha,
    "Vede kancelář a u každé smlouvy hlídá detaily, na kterých záleží."],
  ["broker", "Matěj", "Kliment", "Senior makléř", praha,
    "Vyjednává klidně a cenu vždy opře o skutečné prodeje v okolí."],
  ["broker", "Nikola", "Vrbová", "Makléřka – byty", praha,
    "Pomáhá s prvním bytem i s výměnou za větší, bez zbytečného spěchu."],
  ["broker", "Štěpán", "Hruška", "Makléř – domy a pozemky", praha,
    "U domu projde sklep, střechu i územní plán dřív než kupující."],
  ["broker", "Adéla", "Sýkorová", "Makléřka – pronájmy", brno,
    "Najde spolehlivé nájemníky a pohlídá smlouvu i předání bytu."],
  ["broker", "Robert", "Zeman", "Makléř – komerční prostory", brno,
    "Hledá kanceláře a obchody, které firmě sednou i za pět let."],
  ["assistant", "Denisa", "Malá", "Back office", praha],
  ["assistant", "Kryštof", "Šíma", "Asistent prodeje", brno],
].map(([role, first, last, position, branch, bio = null]) =>
  add("app_users", {
    id: uuid(), branch_id: branch.id, role, first_name: first, last_name: last,
    email: `${ascii(first)}.${ascii(last)}@example.com`, phone: phone(), position,
    bio,
    // Portréty makléřů jsou ilustrační fotky, ostatní mají iniciály.
    avatar_path: bio ? `/photos/makleri/${ascii(first)}-${ascii(last)}.jpg` : `/avatars/${ascii(first)}-${ascii(last)}.svg`, active: true, created_at: at(-700),
  }),
);
const brokers = TEAM.filter((u) => u.role === "broker");
const admin = TEAM[0];
const brokerFor = (category, offer, city) => {
  if (city === "Brno" || city === "Olomouc") return offer === "rent" ? brokers[3] : brokers[4];
  if (offer === "rent") return brokers[3];
  if (category === "commercial") return brokers[4];
  if (category === "house" || category === "land") return brokers[2];
  return pick([brokers[0], brokers[1]]);
};

/* ---------- kontakty ---------- */
let contactNo = 0;
const contact = (ownerUser, source, createdOffset = -int(20, 500)) => {
  const p = person();
  contactNo++;
  const address = `${pick(STREETS)} ${int(1, 98)}`;
  const row = add("contacts", {
    id: uuid(), kind: "person", first_name: p.first, last_name: p.last, company_name: null,
    company_id_no: null, email: `${ascii(p.first)}.${ascii(p.last)}${contactNo}@example.com`,
    phone: phone(), address: null, birth_date: null, city: pick(CITIES).city, source, owner_user_id: ownerUser.id,
    gdpr_basis: "contract", marketing_consent_at: chance(0.3) ? at(createdOffset) : null,
    note: chance(0.2) ? pick(["Volat po 16. hodině.", "Preferuje e-mail.", "Spěchá, má schválenou hypotéku.", "Zvažuje i pronájem.", "Kontakt z doporučení."]) : null,
    anonymized_at: null, created_at: at(createdOffset),
  });
  row.address = `${address}, ${row.city}`;
  return row;
};
const company = (ownerUser, name) =>
  add("contacts", {
    id: uuid(), kind: "company", first_name: null, last_name: null, company_name: name,
    company_id_no: "00000000", email: `info@${slugify(name)}.example.com`, phone: phone(),
    address: "Vzorová 1", birth_date: null, city: pick(["Praha", "Brno"]), source: "referral", owner_user_id: ownerUser.id,
    gdpr_basis: "contract", marketing_consent_at: null, note: "Smyšlená firma.",
    anonymized_at: null, created_at: at(-int(30, 600)),
  });
const companies = ["Modelový fond s.r.o.", "Ukázka Invest a.s.", "Příklad Development s.r.o.", "Testovací kavárna s.r.o.", "Vzorová stavební a.s."]
  .map((n) => company(pick(brokers), n));

/* ---------- nemovitosti ---------- */
const manifest = JSON.parse(await readFile(path.join(root, "scripts/photos.manifest.json"), "utf8"));
// Jsou-li fotky už stažené, použijí se jen ty, které na disku opravdu jsou.
if (existsSync(path.join(root, "public/photos"))) {
  for (const [category, photos] of Object.entries(manifest.categories)) {
    const found = photos.filter((p) => existsSync(path.join(root, `public/photos/${category}/${p.id}.jpg`)));
    if (found.length) manifest.categories[category] = found;
  }
}
const photoPool = {};
const nextPhoto = (category) => {
  if (!photoPool[category]?.length) photoPool[category] = shuffle(manifest.categories[category]);
  return `/photos/${category}/${photoPool[category].pop().id}.jpg`;
};

const PLAN = [
  ...Array(40).fill(["flat", "sale"]), ...Array(20).fill(["flat", "rent"]),
  ...Array(24).fill(["house", "sale"]), ...Array(4).fill(["house", "rent"]),
  ...Array(16).fill(["land", "sale"]),
  ...Array(4).fill(["commercial", "sale"]), ...Array(8).fill(["commercial", "rent"]),
  ...Array(3).fill(["other", "sale"]), ["other", "rent"],
];
const STATUS = shuffle([
  ...Array(70).fill("published"), ...Array(10).fill("reserved"), ...Array(8).fill("preparing"),
  ...Array(6).fill("draft"), ...Array(22).fill("closed"), ...Array(4).fill("archived"),
]);
const FLAT = { "1+kk": [22, 34], "1+1": [32, 42], "2+kk": [42, 62], "2+1": [52, 70], "3+kk": [65, 95], "3+1": [72, 100], "4+kk": [90, 130] };
const AMENITY = { has_balcony: "balkon", has_terrace: "terasa", has_loggia: "lodžie", has_cellar: "sklep", has_garage: "garáž", has_parking: "parkovací stání", has_garden: "zahrada", has_pool: "bazén" };

const describe = (p) => {
  const verb = p.offer_type === "rent" ? "k pronájmu" : "k prodeji";
  const amenities = Object.entries(AMENITY).filter(([k]) => p[k]).map(([, v]) => v);
  const extras = amenities.length ? `K nemovitosti patří ${join(amenities)}.` : "";
  const place = pick([
    "V okolí najdete obchody, školku i zastávku MHD.",
    "Lokalita je klidná a má dobré spojení do centra.",
    "Park a sportoviště jsou pár minut pěšky.",
    "Do služeb i ke škole se dá dojít pěšky.",
  ]);
  const call = pick([
    "Ozvěte se a domluvíme prohlídku.",
    "Termín prohlídky si můžete vybrat přímo na této stránce.",
    "Rádi pošleme půdorys a zodpovíme dotazy.",
  ]);
  const body = {
    flat: [
      `Nabízíme ${verb} byt ${p.subtype} o ploše ${p.usable_area} m² ${p.floor === 0 ? "v přízemí" : `${[2, 3, 4].includes(p.floor) ? "ve" : "v"} ${p.floor}. patře`} domu s celkem ${p.floors_total} nadzemními podlažími.`,
      pick(["Hlavní obytný prostor je orientovaný na jihozápad.", "Okna míří do klidného vnitrobloku.", "Byt je světlý po většinu dne.", "Dispozice nechává dost místa na úložné prostory."]),
      pick(["Koupelna prošla rekonstrukcí.", "Kuchyň je vybavená vestavnými spotřebiči.", "V pokojích jsou dřevěné podlahy.", "Okna jsou nová s izolačním zasklením."]),
    ],
    house: [
      `Nabízíme ${verb} rodinný dům ${p.subtype} s užitnou plochou ${p.usable_area} m² na pozemku ${p.plot_area} m².`,
      pick(["Přízemí tvoří obývací prostor propojený s kuchyní, ložnice jsou v patře.", "Dům má dvě koupelny a samostatnou pracovnu.", "Z obývacího pokoje se vychází přímo na zahradu."]),
      pick(["Vytápění zajišťuje tepelné čerpadlo.", "Vytápění je plynové, v obývacím pokoji jsou krbová kamna.", "Střecha i okna prošly výměnou."]),
    ],
    land: [
      `Nabízíme ${verb} pozemek o výměře ${p.plot_area} m² s přístupem z obecní komunikace.`,
      pick(["Elektřina a voda jsou na hranici pozemku.", "Sítě vedou v přilehlé ulici.", "Pozemek je rovinatý."]),
      "Možnost výstavby si ověřte v územním plánu, rádi s tím pomůžeme.",
    ],
    commercial: [
      `Nabízíme ${verb} komerční prostor o ploše ${p.usable_area} m².`,
      pick(["Hodí se pro kancelář, ateliér nebo ordinaci.", "Výloha směřuje do frekventované ulice.", "Součástí je kuchyňka a sociální zázemí."]),
      pick(["V domě je optický internet.", "Prostor lze upravit podle potřeb nájemce či kupujícího."]),
    ],
    other: [
      `Nabízíme ${verb} garáž o ploše ${p.usable_area} m².`,
      "Vjezd je z uzavřeného dvora, uvnitř je elektřina.",
    ],
  }[p.category];
  return [body.join(" "), [extras, place].filter(Boolean).join(" "), call].join("\n\n");
};

PLAN.forEach(([category, offer], index) => {
  const loc = weighted(CITIES.map((c) => [c, c.w]));
  const [district, lat0, lng0] = pick(loc.d);
  const where = district ? `${loc.city} – ${district}` : loc.city;
  let status = STATUS[index];
  if (status === "closed") status = offer === "rent" ? "rented" : "sold";
  const k = () => 0.85 + rand() * 0.35;
  const p = {
    subtype: null, usable_area: null, plot_area: null, floor: null, floors_total: null,
    ownership: offer === "rent" ? null : "personal", construction: null, condition: null,
    furnished: null, fees_czk: null, deposit_czk: null, pets_allowed: null,
    ...Object.fromEntries(Object.keys(AMENITY).map((key) => [key, false])), has_elevator: false,
  };
  let price;
  let name;
  if (category === "flat") {
    p.subtype = weighted([["1+kk", 14], ["1+1", 6], ["2+kk", 28], ["2+1", 12], ["3+kk", 22], ["3+1", 12], ["4+kk", 6]]);
    p.usable_area = int(...FLAT[p.subtype]);
    p.floors_total = int(3, 8);
    p.floor = int(0, p.floors_total - 1);
    p.ownership = offer === "rent" ? null : weighted([["personal", 8], ["cooperative", 2]]);
    p.construction = weighted([["brick", 6], ["panel", 3], ["mixed", 1]]);
    p.condition = pick(["new", "very_good", "good", "after_reconstruction", "before_reconstruction"]);
    Object.assign(p, { has_balcony: chance(0.45), has_loggia: chance(0.2), has_cellar: chance(0.7), has_parking: chance(0.3), has_elevator: p.floors_total > 4 || chance(0.3) });
    price = offer === "rent" ? round(p.usable_area * loc.rent * k(), 500) : round(p.usable_area * loc.m2 * k(), 10000);
    name = `bytu ${p.subtype}, ${p.usable_area} m²`;
  } else if (category === "house") {
    p.subtype = pick(["3+1", "4+kk", "4+1", "5+kk", "5+1"]);
    p.usable_area = int(95, 240);
    p.plot_area = int(280, 1200);
    p.floors_total = int(1, 3);
    p.construction = weighted([["brick", 7], ["wood", 2], ["mixed", 1]]);
    p.condition = pick(["new", "very_good", "good", "after_reconstruction", "before_reconstruction"]);
    Object.assign(p, { has_garden: true, has_terrace: chance(0.6), has_garage: chance(0.6), has_parking: chance(0.5), has_cellar: chance(0.4), has_pool: chance(0.15) });
    price = offer === "rent" ? round(p.usable_area * loc.rent * 0.85 * k(), 1000) : round((p.usable_area * loc.m2 * 0.75 + p.plot_area * loc.land) * k(), 10000);
    name = `rodinného domu ${p.subtype}, ${p.usable_area} m²`;
  } else if (category === "land") {
    p.plot_area = int(400, 2200);
    p.condition = null;
    price = round(p.plot_area * loc.land * k(), 10000);
    name = `pozemku ${p.plot_area} m²`;
  } else if (category === "commercial") {
    p.subtype = pick(["office", "retail"]);
    p.usable_area = int(45, 320);
    p.floor = int(0, 3);
    p.floors_total = int(p.floor + 1, 6);
    p.construction = "brick";
    p.condition = pick(["very_good", "good", "after_reconstruction"]);
    p.has_parking = chance(0.5);
    price = offer === "rent" ? round(p.usable_area * loc.rent * 0.8 * k(), 500) : round(p.usable_area * loc.m2 * 0.7 * k(), 10000);
    name = `${p.subtype === "office" ? "kanceláře" : "obchodního prostoru"} ${p.usable_area} m²`;
  } else {
    p.subtype = "garage";
    p.usable_area = int(14, 22);
    price = offer === "rent" ? round(int(1800, 4000), 100) : round(int(350000, 900000), 10000);
    name = `garáže ${p.usable_area} m²`;
  }
  if (offer === "rent" && (category === "flat" || category === "house")) {
    p.fees_czk = round(int(2000, 6000), 100);
    p.deposit_czk = price * 2;
    p.furnished = pick(["yes", "partly", "no"]);
    p.pets_allowed = chance(0.45);
  }
  const needsEnergy = !["land", "other"].includes(category);
  const energy = needsEnergy ? weighted([["A", 5], ["B", 16], ["C", 30], ["D", 22], ["E", 12], ["F", 7], ["G", 8]]) : null;

  const publishedOffset = {
    published: -int(1, 110), reserved: -int(30, 140), sold: -int(100, 330),
    rented: -int(60, 300), archived: -int(150, 400),
  }[status] ?? null;
  const createdOffset = (publishedOffset ?? -int(1, 20)) - int(3, 15);
  const broker = brokerFor(category, offer, loc.city);
  const owner = chance(0.08) ? pick(companies) : contact(broker, pick(["web", "referral", "phone"]), createdOffset - int(0, 10));
  const ref = `DK-${1001 + index}`;
  const title = `${offer === "rent" ? "Pronájem" : "Prodej"} ${name}, ${where}`;
  const lat = +(lat0 + (rand() - 0.5) * 0.014).toFixed(6);
  const lng = +(lng0 + (rand() - 0.5) * 0.02).toFixed(6);

  const property = {
    id: uuid(), ref_code: ref, slug: `${slugify(title)}-${ref.toLowerCase()}`, offer_type: offer,
    category, status, title, summary: null, description: null, price_czk: price,
    price_note: offer === "rent" && p.fees_czk ? "měsíčně, bez poplatků" : offer === "rent" ? "měsíčně" : null,
    region: loc.region, city: loc.city, district, street: pick(STREETS), house_no: String(int(1, 98)),
    zip: null, lat, lng, public_lat: +(lat + (rand() - 0.5) * 0.004).toFixed(3),
    public_lng: +(lng + (rand() - 0.5) * 0.006).toFixed(3), ...p, energy_class: energy,
    energy_note: energy === "G" && chance(0.6) ? "PENB zatím nedodán vlastníkem" : null,
    available_from: offer === "rent" ? dayString(int(0, 60)) : null,
    featured: status === "published" && chance(0.12), owner_contact_id: owner.id, broker_id: broker.id,
    published_at: publishedOffset === null ? null : at(publishedOffset, 9),
    created_at: at(createdOffset, 10), updated_at: at(Math.min(-1, publishedOffset ?? -1), 11),
  };
  property.description = describe(property);
  property.summary = property.description.split(/(?<=\.)\s/)[0];
  Object.defineProperty(property, "_", { value: { publishedOffset, createdOffset, broker, owner, buyer: null } });
  add("properties", property);

  const sets = {
    flat: ["obyvak", "kuchyn", "obyvak", "loznice", "koupelna", "obyvak", "bytovy-dum", "loznice"],
    house: ["dum", "obyvak", "kuchyn", "loznice", "koupelna", "obyvak", "dum", "loznice", "koupelna"],
    land: ["pozemek", "pozemek", "pozemek", "pozemek"],
    commercial: ["kancelar", "kancelar", "kancelar", "kancelar"],
    other: ["bytovy-dum", "bytovy-dum", "bytovy-dum"],
  };
  const shots = sets[category].slice(0, int(Math.min(5, sets[category].length), sets[category].length));
  const used = new Set();
  shots.forEach((folder) => {
    let file = nextPhoto(folder);
    for (let i = 0; used.has(file) && i < 30; i++) file = nextPhoto(folder);
    if (used.has(file)) return;
    used.add(file);
    add("property_media", { id: uuid(), property_id: property.id, kind: "photo", path: file, alt: `${title} – foto ${used.size}`, position: used.size - 1, is_cover: used.size === 1, width: null, height: null });
  });

  if (publishedOffset !== null && chance(0.22) && price > 10000) {
    add("property_price_history", { id: uuid(), property_id: property.id, price_czk: round(price * 1.06, offer === "rent" ? 500 : 10000), changed_at: property.published_at, changed_by: broker.id });
    add("property_price_history", { id: uuid(), property_id: property.id, price_czk: price, changed_at: at(Math.round(publishedOffset / 2), 12), changed_by: broker.id });
  }
});

/* ---------- zájemci, požadavky ---------- */
const seekers = Array.from({ length: 150 }, () => contact(pick(brokers), pick(["web", "sreality", "idnes", "phone", "walk_in"])));
for (let i = 0; i < 60; i++) {
  const c = seekers[i];
  const offer = chance(0.65) ? "sale" : "rent";
  const category = weighted([["flat", 7], ["house", 2], ["land", 1]]);
  add("demands", {
    id: uuid(), contact_id: c.id, offer_type: category === "land" ? "sale" : offer, categories: [category],
    subtypes: category === "flat" ? shuffle(["1+kk", "2+kk", "2+1", "3+kk", "3+1"]).slice(0, 2) : [],
    cities: shuffle(["Praha", "Brno", "Plzeň", "Ostrava", "Říčany", "Olomouc"]).slice(0, int(1, 2)),
    price_max_czk: category !== "land" && offer === "rent" ? round(int(14000, 38000), 1000) : round(int(3_500_000, 14_000_000), 100000),
    area_min: chance(0.6) ? int(30, 90) : null, status: weighted([["active", 8], ["paused", 1], ["fulfilled", 1]]),
    broker_id: c.owner_user_id, note: chance(0.3) ? pick(["Chce balkon.", "Jen cihla.", "Nutné parkování.", "Má psa."]) : null,
    created_at: at(-int(1, 150)),
  });
}

/* ---------- poptávky ---------- */
const MESSAGES = [
  "Dobrý den, mám zájem o prohlídku. Kdy by se to hodilo?",
  "Je cena konečná, nebo se dá jednat?",
  "Dobrý den, jaké jsou měsíční poplatky?",
  "Lze nemovitost financovat hypotékou?",
  "Je ještě k dispozici? Mohu přijít tento týden.",
  "Prosím o zaslání půdorysu.",
];
const marketed = db.properties.filter((p) => p._.publishedOffset !== null);
const inquiry = (property, c, offset, status, kind = "property_question") => {
  const source = property ? weighted([["sreality", 45], ["web", 30], ["idnes", 15], ["phone", 8], ["walk_in", 2]]) : "web";
  const hour = offset >= 0 ? 8 : int(7, 20);
  return add("inquiries", {
    id: uuid(), kind, property_id: property?.id ?? null, contact_id: c.id, source,
    external_id: ["sreality", "idnes"].includes(source) ? `DEMO-${(db.inquiries?.length ?? 0) + 1}` : null,
    message: property ? pick(MESSAGES) : pick(["Chtěl bych vědět, za kolik by šel prodat náš byt.", "Zvažujeme prodej domu, ozvěte se prosím.", "Hledáme pronájem pro firmu, můžeme se spojit?"]),
    status, assigned_to: property?.broker_id ?? (status === "new" ? null : c.owner_user_id),
    first_response_at: status === "new" ? null : at(Math.min(0, offset + 1), 9),
    created_at: at(offset, hour),
  });
};
marketed.forEach((p) => {
  const closed = ["sold", "rented", "archived"].includes(p.status);
  const from = p._.publishedOffset;
  const to = closed ? Math.round(from / 2) : -1;
  const count = p.status === "published" ? int(1, 5) : int(1, 3);
  for (let i = 0; i < count; i++) {
    const offset = int(from, to);
    const status = offset >= -2 ? "new" : closed ? "lost" : weighted([["contacted", 4], ["viewing", 3], ["negotiating", 1], ["lost", 3]]);
    inquiry(p, pick(seekers), offset, status, chance(0.4) ? "viewing_request" : "property_question");
  }
  if (["reserved", "sold", "rented"].includes(p.status)) {
    p._.buyer = pick(seekers);
    if (p.status !== "reserved") inquiry(p, p._.buyer, int(from, to), "won", "viewing_request");
  }
});
for (let i = 0; i < 30; i++) {
  const offset = -int(0, 60);
  inquiry(null, pick(seekers), Math.min(offset, -1), offset >= -2 ? "new" : weighted([["contacted", 5], ["lost", 2], ["won", 1]]), pick(["valuation", "sell_request", "contact"]));
}
marketed.filter((p) => p.status === "published").slice(0, 9).forEach((p) => inquiry(p, pick(seekers), -1, "new", "viewing_request"));

/* ---------- obchodní případy ---------- */
db.properties.forEach((p) => {
  const stage = {
    draft: "lead", preparing: pick(["acquisition", "brokerage_signed"]), published: "marketing",
    reserved: p.offer_type === "rent" ? "reservation" : pick(["reservation", "purchase_contract", "escrow"]),
    sold: weighted([["done", 7], ["cadastre", 2], ["handover", 1]]), rented: "done", archived: "lost",
  }[p.status];
  const agreed = ["reserved", "sold", "rented"].includes(p.status)
    ? round(p.price_czk * (0.95 + rand() * 0.05), p.offer_type === "rent" ? 100 : 10000) : null;
  const closedOffset = stage === "done" ? Math.round(p._.publishedOffset / 3) : null;
  const deal = add("deals", {
    id: uuid(), property_id: p.id, seller_contact_id: p.owner_contact_id, buyer_contact_id: p._.buyer?.id ?? null,
    broker_id: p.broker_id, stage, price_agreed_czk: agreed,
    commission_czk: p.offer_type === "rent" ? (agreed ?? p.price_czk) : round((agreed ?? p.price_czk) * (0.03 + rand() * 0.015), 1000),
    expected_close: closedOffset === null && stage !== "lost" ? dayString(int(7, 120)) : null,
    closed_at: closedOffset === null ? null : at(closedOffset, 14), created_at: p.created_at,
  });
  Object.defineProperty(deal, "_", { value: { property: p, closedOffset } });
});

/* ---------- kalendář ---------- */
const busy = new Set();
const slot = (brokerId, from, to) => {
  for (let i = 0; i < 80; i++) {
    const offset = int(from, to);
    const hour = int(9, 17);
    const key = `${brokerId}|${offset}|${hour}`;
    if (!isWorkday(offset) || busy.has(key)) continue;
    busy.add(key);
    return { offset, hour };
  }
  return null;
};
const event = (type, label, deal, from, to, contactId, minutes = 45) => {
  const p = deal._.property;
  const s = slot(deal.broker_id, from, to);
  if (!s) return;
  const past = s.offset < 0;
  const status = past ? weighted([["done", 8], ["cancelled", 1], ["no_show", 1]]) : weighted([["confirmed", 6], ["planned", 4]]);
  const e = add("calendar_events", {
    id: uuid(), type, title: `${label}: ${p.ref_code} ${p.city}`, property_id: p.id, deal_id: deal.id,
    broker_id: deal.broker_id, starts_at: at(s.offset, s.hour, 0), ends_at: at(s.offset, s.hour, minutes),
    location: `${p.street} ${p.house_no}, ${p.city}`, status,
    feedback: type === "viewing" && status === "done" && chance(0.7) ? pick(["Líbí se, řeší financování.", "Menší, než čekali.", "Chtějí druhou prohlídku.", "Vadí jim hluk z ulice.", "Vážný zájem, pošlou nabídku."]) : null,
    created_at: at(Math.min(-1, s.offset - int(1, 6)), 10),
  });
  if (contactId) add("event_attendees", { event_id: e.id, contact_id: contactId, rsvp: status === "planned" ? "pending" : "yes" });
};
db.deals.forEach((deal) => {
  const p = deal._.property;
  if (p.status === "published") {
    for (let i = int(1, 3); i > 0; i--) event("viewing", "Prohlídka", deal, Math.max(-30, p._.publishedOffset + 1), 21, pick(seekers).id);
  }
  if (deal.stage === "reservation") event("signing", "Podpis rezervace", deal, 1, 14, deal.buyer_contact_id, 30);
  if (deal.stage === "handover") event("handover", "Předání", deal, 1, 21, deal.buyer_contact_id);
  if (deal.stage === "acquisition") event("meeting", "Nabíračka", deal, -5, 10, deal.seller_contact_id);
  if (p.status === "preparing") event("photoshoot", "Focení", deal, 0, 12, deal.seller_contact_id);
});

/* ---------- úkoly a aktivity ---------- */
const TASKS = ["Zavolat majiteli", "Vyžádat PENB", "Objednat fotografa", "Aktualizovat inzerát", "Poslat smlouvu k podpisu", "Ověřit list vlastnictví", "Ozvat se zájemci po prohlídce", "Prodloužit inzerci na portálu", "Připravit předávací protokol"];
for (let i = 0; i < 160; i++) {
  const deal = pick(db.deals.filter((d) => d.stage !== "lost" && d.stage !== "done"));
  const due = int(-10, 20);
  add("tasks", {
    id: uuid(), title: pick(TASKS), due_at: at(due, int(9, 17), 0),
    assignee_id: chance(0.8) ? deal.broker_id : pick(TEAM.slice(6)).id, created_by: deal.broker_id, property_id: deal.property_id,
    contact_id: null, deal_id: deal.id, priority: weighted([["low", 2], ["normal", 6], ["high", 2]]),
    done_at: due < -1 && chance(0.8) ? at(due, 18, 0) : null, created_at: at(Math.min(due, 0) - int(1, 10)),
  });
}
for (let i = 0; i < 600; i++) {
  const q = pick(db.inquiries);
  const [type, body] = pick([["call", "Telefonát se zájemcem, domluven další krok."], ["email", "Odeslány podklady a půdorys."], ["note", "Zájemce čeká na vyjádření banky."], ["sms", "Potvrzen termín prohlídky SMS."], ["meeting", "Osobní schůzka na pobočce."], ["status_change", "Změněn stav poptávky."]]);
  add("activities", { id: uuid(), type, body, user_id: q.assigned_to ?? admin.id, contact_id: q.contact_id, property_id: q.property_id, deal_id: null, created_at: at(-int(0, 60), int(8, 19)) });
}

/* ---------- smlouvy a podpisy ---------- */
const TEMPLATES = [
  ["brokerage_exclusive", "Zprostředkovatelská smlouva – výhradní", "zprostredkovani-vyhradni"],
  ["brokerage_open", "Zprostředkovatelská smlouva – nevýhradní", "zprostredkovani-nevyhradni"],
  ["reservation", "Rezervační smlouva", "rezervacni"],
  ["lease", "Nájemní smlouva", "najemni"],
  ["handover", "Předávací protokol", "predavaci-protokol"],
  ["gdpr", "Informace o zpracování osobních údajů", "informace-gdpr"],
];
const template = {};
for (const [code, name, file] of TEMPLATES) {
  const body = await readFile(path.join(root, `templates/smlouvy/${file}.md`), "utf8");
  template[code] = add("contract_templates", { id: uuid(), code, version: 1, name, body, is_active: true, legal_reviewed_at: null });
}
const byId = new Map([...db.contacts, ...db.app_users].map((x) => [x.id, x]));
const fullName = (x) => x?.company_name ?? (x ? `${x.first_name} ${x.last_name}` : "……");
const czDate = (offset) => dayString(offset).split("-").reverse().map(Number).join(". ");

let contractNo = 0;
const contract = (code, deal, status, signedOffset, counterparty) => {
  const p = deal._.property;
  const client = byId.get(deal.seller_contact_id);
  const other = counterparty ?? byId.get(deal.buyer_contact_id);
  const broker = byId.get(deal.broker_id);
  const number = `S-${TODAY.slice(0, 4)}-${String(++contractNo).padStart(4, "0")}`;
  const exclusive = code === "brokerage_exclusive" ? true : code === "brokerage_open" ? false : null;
  const validOffset = signedOffset + (code === "reservation" ? 45 : code === "lease" ? 365 : 180);
  const data = {
    "cislo": number, "datum": czDate(signedOffset), "kancelar.nazev": AGENCY.name, "kancelar.ico": AGENCY.ico,
    "makler.jmeno": fullName(broker), "klient.jmeno": fullName(client), "klient.adresa": client.address,
    "klient.kontakt": `${client.email}, ${client.phone}`, "protistrana.jmeno": fullName(other),
    "nemovitost.popis": p.title, "nemovitost.adresa": `${p.street} ${p.house_no}, ${p.city}`,
    "cena": `${czk(deal.price_agreed_czk ?? p.price_czk)}${p.offer_type === "rent" ? " měsíčně" : ""}`,
    "provize": `${czk(deal.commission_czk)} včetně DPH`, "platnost_do": czDate(validOffset),
  };
  const signed = status === "signed";
  const row = add("contracts", {
    id: uuid(), number, template_id: template[code].id, deal_id: deal.id, property_id: p.id, status, data,
    rendered_body: template[code].body.replace(/\{\{([^}]+)\}\}/g, (_, key) => data[key] ?? "……"),
    file_path: signed ? `demo/smlouvy/${number}.pdf` : null, exclusive, valid_until: dayString(validOffset),
    signed_at: signed ? at(signedOffset, 15, 0) : null, created_by: deal.broker_id, created_at: at(signedOffset - 2, 9),
  });
  const counter = ["reservation", "lease", "handover"].includes(code);
  const parties = [["broker", null, broker.id], ["client", client.id, null], ...(counter && other ? [["counterparty", other.id, null]] : [])];
  parties.forEach(([role, contactId, userId], i) => {
    const hasSigned = signed || (status === "partially_signed" && i === 0);
    add("contract_parties", { id: uuid(), contract_id: row.id, contact_id: contactId, user_id: userId, role, sign_order: i + 1, signed_at: hasSigned ? at(signedOffset, 12 + i, 0) : null });
  });
  if (["sent", "partially_signed", "signed", "declined", "expired"].includes(status)) {
    const request = add("signature_requests", {
      id: uuid(), contract_id: row.id, provider: chance(0.6) ? "digisign" : "signi", external_id: `DEMO-SIG-${contractNo}`,
      status: signed ? "completed" : status, sent_at: at(signedOffset - 1, 10, 0),
      completed_at: signed ? at(signedOffset, 15, 0) : null, last_error: null,
    });
    add("signature_events", { id: uuid(), request_id: request.id, external_event_id: `DEMO-EV-${contractNo}-1`, event: "sent", payload: { demo: true }, received_at: request.sent_at });
  }
  if (signed) add("documents", { id: uuid(), kind: "contract_pdf", name: `${template[code].name} ${number}.pdf`, path: row.file_path, property_id: p.id, contact_id: client.id, contract_id: row.id, valid_until: null, uploaded_by: deal.broker_id, created_at: row.signed_at });
};
db.deals.forEach((deal) => {
  const p = deal._.property;
  const brokerage = chance(0.7) ? "brokerage_exclusive" : "brokerage_open";
  const signedOffset = Math.min(-2, p._.createdOffset + 2);
  if (deal.stage === "lead") return;
  if (deal.stage === "acquisition") return contract(brokerage, deal, pick(["draft", "in_review", "sent", "declined"]), -2);
  contract(brokerage, deal, "signed", signedOffset);
  const later = Math.min(-2, Math.round((p._.publishedOffset ?? -10) / 2));
  if (p.offer_type === "sale" && deal.buyer_contact_id) {
    contract("reservation", deal, deal.stage === "reservation" ? pick(["ready", "sent", "partially_signed"]) : "signed", later);
  }
  if (p.status === "rented") contract("lease", deal, "signed", later);
  if (deal.stage === "handover") contract("handover", deal, "ready", -1);
  if (deal.stage === "done" && p.status === "sold") contract("handover", deal, "signed", Math.min(-1, deal._.closedOffset));
});

// Rozpracované rezervace ve všech stavech, ať je v adminu co ukázat.
db.deals.filter((d) => d._.property.status === "published" && d._.property.offer_type === "sale").slice(0, 18)
  .forEach((deal, i) => contract("reservation", deal, ["draft", "in_review", "sent", "partially_signed", "declined", "expired"][i % 6], -2 - (i % 6), seekers[100 + i]));

/* ---------- dokumenty a AML ---------- */
db.properties.forEach((p) => {
  const doc = (kind, name, validUntil = null) => add("documents", { id: uuid(), kind, name, path: `demo/${p.ref_code}/${kind}.pdf`, property_id: p.id, contact_id: null, contract_id: null, valid_until: validUntil, uploaded_by: p.broker_id, created_at: p.created_at });
  if (p.status === "draft") return;
  doc("ownership_extract", `List vlastnictví ${p.ref_code}.pdf`);
  if (p.energy_class && !p.energy_note) doc("penb", `PENB ${p.ref_code}.pdf`, dayString(int(200, 3000)));
  if (p.category === "flat" || p.category === "house") doc("floorplan", `Půdorys ${p.ref_code}.pdf`);
});
const checked = new Set();
db.deals.filter((d) => !["lead", "acquisition", "lost"].includes(d.stage)).forEach((d) => {
  for (const contactId of [d.seller_contact_id, d.buyer_contact_id]) {
    if (!contactId || checked.has(contactId) || chance(0.15)) continue;
    checked.add(contactId);
    const performed = -int(5, 200);
    add("aml_checks", {
      id: uuid(), contact_id: contactId, deal_id: d.id, id_doc_type: "id_card", id_doc_number: `DEMO-${int(100000, 999999)}`,
      id_doc_valid_until: dayString(int(100, 2500)), is_pep: chance(0.02), sanctions_checked_at: at(performed),
      risk: weighted([["low", 20], ["medium", 2], ["high", 1]]), performed_by: d.broker_id, performed_at: at(performed),
      retain_until: dayString(performed + 3653),
    });
  }
});

/* ---------- portály ---------- */
const PORTALS = [["own_web", "Náš web"], ["sreality", "Sreality.cz"], ["idnes", "Reality.iDNES.cz"], ["realitymix", "RealityMIX"]]
  .map(([code, name]) => add("portals", { id: uuid(), code, name, active: true }));
const ERRORS = ["454 – adresu se nepodařilo ověřit", "455 – neplatný text inzerátu (délka nebo zakázaná slova)", "412 – fotografie je příliš malá"];
marketed.forEach((p) => {
  if (p.status === "archived") return;
  const live = ["published", "reserved"].includes(p.status);
  PORTALS.forEach((portal, i) => {
    if (!chance([1, 0.95, 0.75, 0.35][i])) return;
    const status = !live ? "withdrawn" : portal.code === "own_web" ? "published" : weighted([["published", 90], ["error", 6], ["queued", 4]]);
    const offset = p._.publishedOffset;
    const ok = status === "published";
    const pub = add("portal_publications", {
      id: uuid(), property_id: p.id, portal_id: portal.id, status,
      external_id: ok || status === "withdrawn" ? `DEMO-${portal.code}-${p.ref_code}` : null,
      external_url: ok ? (portal.code === "own_web" ? `/nemovitost/${p.slug}` : `https://example.com/${portal.code}/${p.ref_code}`) : null,
      published_at: ok || status === "withdrawn" ? p.published_at : null,
      expires_at: ok && portal.code !== "own_web" ? at(int(-1, 40), 23, 0) : null,
      last_sync_at: status === "queued" ? null : at(-1, 6, 0), last_error: status === "error" ? pick(ERRORS) : null,
    });
    if (!ok) return;
    const base = { own_web: 14, sreality: 70, idnes: 25, realitymix: 8 }[portal.code];
    for (let day = Math.max(-30, offset); day < 0; day++) {
      const views = int(Math.round(base * 0.4), Math.round(base * 1.7));
      add("portal_stats_daily", { publication_id: pub.id, day: dayString(day), views, detail_views: Math.round(views * (0.12 + rand() * 0.2)), inquiries: chance(0.07) ? 1 : 0 });
    }
  });
});

/* ---------- web: hlídací psi, e-maily, obsah ---------- */
for (let i = 0; i < 35; i++) {
  const c = seekers[i + 60];
  add("saved_searches", { id: uuid(), email: c.email, filters: { offer: pick(["sale", "rent"]), category: "flat", city: pick(["Praha", "Brno", "Plzeň"]), priceMax: pick([25000, 6000000, 9000000]) }, frequency: pick(["instant", "daily", "weekly"]), confirmed_at: chance(0.85) ? at(-int(1, 100)) : null, unsubscribed_at: chance(0.1) ? at(-int(1, 30)) : null, created_at: at(-int(100, 200)) });
}
db.calendar_events.filter((e) => e.type === "viewing" && e.status === "confirmed").slice(0, 60).forEach((e) => {
  const attendee = db.event_attendees.find((a) => a.event_id === e.id);
  const c = byId.get(attendee.contact_id);
  add("email_outbox", { id: uuid(), to_email: c.email, template: "viewing_confirmation", subject: "Potvrzení prohlídky", body: `Dobrý den, potvrzujeme prohlídku: ${e.title}.`, status: "sent", created_at: e.created_at, sent_at: e.created_at });
});
const POSTS = [
  ["Jak připravit byt na focení", "Uklizené plochy, denní světlo a málo osobních věcí udělají víc než drahé vybavení."],
  ["Co si vzít na první prohlídku", "Seznam otázek, metr a klidná hlava. Poznámky si pište hned, po třetím bytě se detaily pletou."],
  ["Proč se vyplatí reálná cena od začátku", "Přestřelená cena prodlužuje prodej a zájemci pak čekají na slevu."],
  ["Pronájem bez starostí: na co myslet", "Předávací protokol, jasně popsané poplatky a domluva na drobných opravách."],
  ["Energetický štítek srozumitelně", "Třída od A do G říká, jak náročná budova je. Patří už do inzerátu."],
  ["Dům, nebo byt?", "Záleží na čase, který chcete věnovat údržbě, a na tom, jak daleko chcete dojíždět."],
  ["Jak probíhá prodej krok za krokem", "Ocenění, smlouva, inzerce, prohlídky, rezervace, kupní smlouva, katastr a předání."],
  ["Stavební pozemek: co prověřit", "Územní plán, přístupovou cestu a sítě. Bez toho se cena porovnávat nedá."],
];
POSTS.forEach(([title, excerpt], i) => add("posts", { id: uuid(), slug: slugify(title), title, excerpt, body: `${excerpt}\n\n## Praktický postup\n\nSepište si, co už máte, a co je potřeba doplnit. S makléřem pak projdete termíny i pořadí kroků.\n\n## Na závěr\n\nToto je ukázkový článek pro demo web. Před ostrým provozem ho nahraďte vlastním obsahem.`, cover_path: nextPhoto(pick(["dum", "obyvak", "kuchyn"])), published_at: at(-12 * (i + 1), 8, 0), author_id: pick(brokers).id }));
["Prodej proběhl v klidu a o každém kroku jsme věděli.", "Makléřka přišla připravená a fotky byly výborné.", "Pronájem jsme měli vyřešený rychle, včetně protokolu.", "Oceňuju, že nám nic nesliboval navíc.", "S pozemkem jsme dostali i srozumitelné vysvětlení územního plánu.", "Telefon vždy někdo zvedl."].forEach((body, i) => {
  const p = person();
  add("testimonials", { id: uuid(), author: `${p.first} ${p.last[0]}. (ukázka)`, body, broker_id: brokers[i % brokers.length].id, is_demo: true, published: true });
});
[
  ["Kolik stojí vaše služby?", "Provizi domlouváme předem a je uvedená ve smlouvě o zprostředkování."],
  ["Jak dlouho trvá prodej?", "Liší se podle ceny, lokality a stavu. Po ocenění dostanete realistický odhad."],
  ["Potřebuju energetický štítek?", "U budov se energetická třída uvádí už v inzerci; bez průkazu se uvádí G. Výjimky s vámi projde makléř."],
  ["Zajistíte úschovu kupní ceny?", "Pomůžeme domluvit úschovu u banky, notáře nebo advokáta."],
  ["Můžu si objednat prohlídku online?", "Ano, na detailu nabídky vyberete volný termín a makléř ho potvrdí."],
  ["Co je hlídací pes?", "Uložíte si filtr a my vám pošleme nové odpovídající nabídky. Odhlásit se můžete kdykoli."],
  ["Nabízíte i správu pronájmu?", "Po domluvě ano."],
  ["Jak naložíte s mými údaji?", "Jen pro vyřízení vaší poptávky a zákonné povinnosti. Podrobnosti jsou v zásadách zpracování."],
].forEach(([question, answer], position) => add("faqs", { id: uuid(), question, answer, position }));
add("settings", { key: "agency", value: { name: AGENCY.name, ico: AGENCY.ico, email: "info@example.com", demo: true } });
add("settings", { key: "aml", value: { retentionYears: 10 } });
add("settings", { key: "booking", value: { slotMinutes: 45, bufferMinutes: 15, fromHour: 9, toHour: 18, days: [1, 2, 3, 4, 5] } });
for (let i = 0; i < 200; i++) {
  const p = pick(db.properties);
  add("audit_log", { id: uuid(), user_id: p.broker_id, action: pick(["update", "publish", "view", "create"]), entity: "property", entity_id: p.id, diff: null, created_at: at(-int(0, 90)) });
}

/* ---------- výstup ---------- */
const ORDER = ["branches", "app_users", "contacts", "properties", "property_media", "property_price_history", "demands", "inquiries", "deals", "calendar_events", "event_attendees", "tasks", "activities", "contract_templates", "contracts", "contract_parties", "signature_requests", "signature_events", "portals", "portal_publications", "portal_stats_daily", "documents", "aml_checks", "saved_searches", "email_outbox", "posts", "testimonials", "faqs", "settings", "audit_log"];
const text = (s) => `'${s.replaceAll("'", "''")}'`;
const literal = (column, v) => {
  if (v === null || v === undefined) return "null";
  if (typeof v === "boolean" || typeof v === "number") {
    return column === "value" ? `'${JSON.stringify(v)}'::jsonb` : String(v);
  }
  if (Array.isArray(v) && column !== "value") return `array[${v.map(text).join(",")}]::text[]`;
  if (typeof v === "object") return `${text(JSON.stringify(v))}::jsonb`;
  return text(v);
};
await mkdir(path.join(root, "seed/data"), { recursive: true });
await mkdir(path.join(root, "public/avatars"), { recursive: true });
let sql = `-- Vygenerováno seed/generate.mjs k datu ${TODAY}. Vše je smyšlené.\nbegin;\n`;
for (const table of ORDER) {
  const rows = db[table] ?? [];
  await writeFile(path.join(root, `seed/data/${table}.json`), JSON.stringify(rows, null, 1));
  const columns = Object.keys(rows[0] ?? {});
  for (let i = 0; i < rows.length; i += 250) {
    const values = rows.slice(i, i + 250).map((r) => `(${columns.map((c) => literal(c, r[c])).join(",")})`);
    sql += `insert into ${table} (${columns.join(",")}) values\n${values.join(",\n")};\n`;
  }
}
await writeFile(path.join(root, "seed/seed.sql"), `${sql}commit;\n`);
for (const [i, u] of TEAM.entries()) {
  if (!u.avatar_path.endsWith(".svg")) continue;
  const color = ["#1F4D3A", "#B8643F", "#3E5C76", "#6B5B3E"][i % 4];
  await writeFile(path.join(root, "public", u.avatar_path), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" rx="48" fill="${color}"/><text x="48" y="59" font-family="Georgia,serif" font-size="32" fill="#FAF7F2" text-anchor="middle">${u.first_name[0]}${u.last_name[0]}</text></svg>\n`);
}
console.log(ORDER.map((t) => `${t}: ${db[t]?.length ?? 0}`).join("\n"));
