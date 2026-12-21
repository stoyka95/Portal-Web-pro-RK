-- Jádro databáze. Čistý PostgreSQL 15+ (běží na Supabase i kdekoli jinde).
-- Supabase specifika (RLS, role, storage) jsou zvlášť v ../supabase/.
begin;

create table branches (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  city text not null,
  address text,
  phone text,
  email text
);

create table app_users (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique,                -- Supabase auth.users.id, doplní se při napojení
  branch_id uuid references branches(id),
  role text not null check (role in ('admin','broker','assistant')),
  first_name text not null,
  last_name text not null,
  email text not null unique,
  phone text,
  position text,
  bio text,
  avatar_path text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Tajný odkaz na iCal kalendář makléře. Vlastní tabulka, aby token neviděli kolegové.
create table calendar_feeds (
  user_id uuid primary key references app_users(id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now()
);

-- Jedna evidence lidí a firem: majitelé, pronajímatelé, kupující i nájemci.
create table contacts (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'person' check (kind in ('person','company')),
  first_name text,
  last_name text,
  company_name text,
  company_id_no text,
  email text,
  phone text,
  address text,                              -- pro smlouvy
  birth_date date,                           -- jen když ho vyžaduje smlouva nebo AML
  city text,
  source text not null default 'web'
    check (source in ('web','sreality','idnes','phone','referral','walk_in','import')),
  owner_user_id uuid references app_users(id),
  gdpr_basis text not null default 'contract'
    check (gdpr_basis in ('contract','legal_obligation','consent','legitimate_interest')),
  marketing_consent_at timestamptz,
  note text,
  anonymized_at timestamptz,
  created_at timestamptz not null default now(),
  check (coalesce(last_name, company_name) is not null)
);

create table properties (
  id uuid primary key default gen_random_uuid(),
  ref_code text not null unique,
  slug text not null unique,
  offer_type text not null check (offer_type in ('sale','rent','auction')),
  category text not null check (category in ('flat','house','land','commercial','other')),
  subtype text,
  status text not null default 'draft'
    check (status in ('draft','preparing','published','reserved','sold','rented','archived')),
  title text not null,
  summary text,
  description text,
  price_czk bigint check (price_czk >= 0),  -- u nájmu měsíčně
  price_note text,
  fees_czk integer,
  deposit_czk integer,
  region text,
  city text not null,
  district text,
  street text,                              -- neveřejné
  house_no text,                            -- neveřejné
  zip text,
  lat double precision,                     -- přesná poloha, neveřejná
  lng double precision,
  public_lat double precision,              -- posunutá poloha pro web
  public_lng double precision,
  usable_area integer,
  plot_area integer,
  floor integer,
  floors_total integer,
  ownership text check (ownership in ('personal','cooperative','municipal')),
  construction text check (construction in ('brick','panel','wood','stone','mixed','other')),
  condition text check (condition in
    ('new','very_good','good','after_reconstruction','before_reconstruction','project')),
  energy_class char(1) check (energy_class in ('A','B','C','D','E','F','G')),
  energy_note text,
  furnished text check (furnished in ('yes','partly','no')),
  has_balcony boolean not null default false,
  has_terrace boolean not null default false,
  has_loggia boolean not null default false,
  has_cellar boolean not null default false,
  has_garage boolean not null default false,
  has_parking boolean not null default false,
  has_elevator boolean not null default false,
  has_garden boolean not null default false,
  has_pool boolean not null default false,
  pets_allowed boolean,
  available_from date,
  featured boolean not null default false,
  owner_contact_id uuid references contacts(id),
  broker_id uuid references app_users(id),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Budovu nelze zveřejnit bez energetické třídy (bez průkazu se uvádí G).
  constraint published_needs_energy check (
    status not in ('published','reserved') or category in ('land','other') or energy_class is not null),
  constraint published_needs_price check (
    status not in ('published','reserved') or price_czk is not null or price_note is not null)
);

create table property_media (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references properties(id) on delete cascade,
  kind text not null default 'photo' check (kind in ('photo','floorplan','video','tour_3d')),
  path text not null,
  alt text,
  position integer not null default 0,
  is_cover boolean not null default false,
  width integer,
  height integer
);
create unique index property_media_one_cover on property_media(property_id) where is_cover;

create table property_price_history (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references properties(id) on delete cascade,
  price_czk bigint not null,
  changed_at timestamptz not null default now(),
  changed_by uuid references app_users(id)
);

-- Dlouhodobé požadavky zájemců (co hledají) – podklad pro párování.
create table demands (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid not null references contacts(id) on delete cascade,
  offer_type text not null check (offer_type in ('sale','rent')),
  categories text[] not null default '{}',
  subtypes text[] not null default '{}',
  cities text[] not null default '{}',
  price_max_czk bigint,
  area_min integer,
  status text not null default 'active' check (status in ('active','paused','fulfilled','cancelled')),
  broker_id uuid references app_users(id),
  note text,
  created_at timestamptz not null default now()
);

-- Poptávky z webu, portálů a telefonu (leady).
create table inquiries (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'property_question'
    check (kind in ('property_question','viewing_request','valuation','sell_request','contact')),
  property_id uuid references properties(id) on delete set null,
  contact_id uuid not null references contacts(id) on delete cascade,
  source text not null check (source in ('web','sreality','idnes','phone','walk_in')),
  external_id text,
  message text,
  status text not null default 'new'
    check (status in ('new','contacted','viewing','negotiating','won','lost')),
  assigned_to uuid references app_users(id),
  first_response_at timestamptz,
  created_at timestamptz not null default now(),
  unique (source, external_id)
);

create table deals (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references properties(id),
  seller_contact_id uuid references contacts(id),
  buyer_contact_id uuid references contacts(id),
  broker_id uuid not null references app_users(id),
  stage text not null check (stage in
    ('lead','acquisition','brokerage_signed','marketing','reservation','purchase_contract',
     'escrow','cadastre','handover','done','lost')),
  price_agreed_czk bigint,
  commission_czk integer,
  expected_close date,
  closed_at timestamptz,
  created_at timestamptz not null default now()
);

create table calendar_events (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('viewing','handover','signing','meeting','photoshoot')),
  title text not null,
  property_id uuid references properties(id) on delete set null,
  deal_id uuid references deals(id) on delete set null,
  broker_id uuid not null references app_users(id),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  location text,
  status text not null default 'planned'
    check (status in ('planned','confirmed','done','cancelled','no_show')),
  feedback text,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create table event_attendees (
  event_id uuid not null references calendar_events(id) on delete cascade,
  contact_id uuid not null references contacts(id) on delete cascade,
  rsvp text not null default 'pending' check (rsvp in ('pending','yes','no')),
  primary key (event_id, contact_id)
);

create table tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  due_at timestamptz,
  assignee_id uuid not null references app_users(id),
  created_by uuid references app_users(id),
  property_id uuid references properties(id) on delete cascade,
  contact_id uuid references contacts(id) on delete cascade,
  deal_id uuid references deals(id) on delete cascade,
  priority text not null default 'normal' check (priority in ('low','normal','high')),
  done_at timestamptz,
  created_at timestamptz not null default now()
);

create table activities (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('call','email','note','sms','meeting','status_change')),
  body text not null,
  user_id uuid references app_users(id),
  contact_id uuid references contacts(id) on delete cascade,
  property_id uuid references properties(id) on delete cascade,
  deal_id uuid references deals(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table contract_templates (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  version integer not null default 1,
  name text not null,
  body text not null,                        -- Markdown se zástupnými {{klíči}}
  is_active boolean not null default true,
  legal_reviewed_at date,                    -- prázdné = neschváleno právníkem
  unique (code, version)
);

create table contracts (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  template_id uuid not null references contract_templates(id),
  deal_id uuid references deals(id),
  property_id uuid references properties(id),
  status text not null default 'draft' check (status in
    ('draft','in_review','ready','sent','partially_signed','signed','declined','expired','cancelled')),
  data jsonb not null default '{}',
  rendered_body text,
  file_path text,
  exclusive boolean,
  valid_until date,
  signed_at timestamptz,
  created_by uuid not null references app_users(id),
  created_at timestamptz not null default now()
);

create table contract_parties (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null references contracts(id) on delete cascade,
  contact_id uuid references contacts(id),
  user_id uuid references app_users(id),
  role text not null check (role in ('client','broker','counterparty')),
  sign_order integer not null default 1,
  signed_at timestamptz,
  check ((contact_id is null) <> (user_id is null))
);

create table signature_requests (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null references contracts(id) on delete cascade,
  provider text not null check (provider in ('mock','digisign','signi')),
  external_id text,
  status text not null default 'created' check (status in
    ('created','sent','partially_signed','completed','declined','expired','cancelled','error')),
  sent_at timestamptz,
  completed_at timestamptz,
  last_error text,
  unique (provider, external_id)
);

-- Surové události z webhooků; unikátní klíč brání dvojímu zpracování.
create table signature_events (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references signature_requests(id) on delete cascade,
  external_event_id text not null,
  event text not null,
  payload jsonb not null default '{}',
  received_at timestamptz not null default now(),
  unique (request_id, external_event_id)
);

create table portals (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  active boolean not null default true
);

create table portal_publications (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references properties(id) on delete cascade,
  portal_id uuid not null references portals(id),
  status text not null default 'queued' check (status in
    ('queued','published','error','withdrawn','expired')),
  external_id text,
  external_url text,
  published_at timestamptz,
  expires_at timestamptz,
  last_sync_at timestamptz,
  last_error text,
  unique (property_id, portal_id)
);

create table portal_stats_daily (
  publication_id uuid not null references portal_publications(id) on delete cascade,
  day date not null,
  views integer not null default 0,
  detail_views integer not null default 0,
  inquiries integer not null default 0,
  primary key (publication_id, day)
);

create table documents (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in
    ('penb','ownership_extract','floorplan','contract_pdf','handover_protocol','id_copy','other')),
  name text not null,
  path text not null,
  property_id uuid references properties(id) on delete cascade,
  contact_id uuid references contacts(id) on delete cascade,
  contract_id uuid references contracts(id) on delete cascade,
  valid_until date,
  uploaded_by uuid references app_users(id),
  created_at timestamptz not null default now()
);

-- Identifikace a kontrola klienta (AML). Citlivé, přístup jen admin a vlastník kontaktu.
create table aml_checks (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid not null references contacts(id),
  deal_id uuid references deals(id),
  id_doc_type text not null check (id_doc_type in ('id_card','passport','other')),
  id_doc_number text not null,
  id_doc_valid_until date,
  is_pep boolean not null default false,
  sanctions_checked_at timestamptz,
  risk text not null default 'low' check (risk in ('low','medium','high')),
  performed_by uuid not null references app_users(id),
  performed_at timestamptz not null default now(),
  retain_until date not null
);

create table saved_searches (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  filters jsonb not null,
  frequency text not null default 'daily' check (frequency in ('instant','daily','weekly')),
  confirmed_at timestamptz,                  -- double opt-in
  unsubscribed_at timestamptz,
  created_at timestamptz not null default now()
);

create table email_outbox (
  id uuid primary key default gen_random_uuid(),
  to_email text not null,
  template text not null,
  subject text not null,
  body text not null,
  status text not null default 'queued' check (status in ('queued','sent','failed')),
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

create table posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  excerpt text,
  body text not null,
  cover_path text,
  published_at timestamptz,
  author_id uuid references app_users(id)
);

create table testimonials (
  id uuid primary key default gen_random_uuid(),
  author text not null,
  body text not null,
  broker_id uuid references app_users(id),
  is_demo boolean not null default false,    -- ukázkové se musí na webu označit
  published boolean not null default false
);

create table faqs (
  id uuid primary key default gen_random_uuid(),
  question text not null,
  answer text not null,
  position integer not null default 0
);

create table settings (
  key text primary key,
  value jsonb not null
);

create table audit_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references app_users(id),
  action text not null,
  entity text not null,
  entity_id uuid,
  diff jsonb,
  created_at timestamptz not null default now()
);

create index on properties (status, offer_type, category);
create index on properties (lower(city));
create index on properties (price_czk);
create index on properties (published_at desc);
create index on properties (broker_id);
create index on property_media (property_id, position);
create index on contacts (owner_user_id);
create index on contacts (lower(email));
create index on inquiries (status, created_at desc);
create index on inquiries (assigned_to);
create index on inquiries (property_id);
create index on deals (stage);
create index on calendar_events (broker_id, starts_at);
create index on tasks (assignee_id, due_at) where done_at is null;
create index on contracts (status);
create index on portal_publications (status);

create function set_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;
create trigger properties_updated_at before update on properties
  for each row execute function set_updated_at();

-- Veřejný pohled: nikdy neobsahuje ulici, číslo, přesnou polohu ani majitele.
create view public_listings with (security_invoker = true) as
select id, ref_code, slug, offer_type, category, subtype, status, title, summary, description,
       price_czk, price_note, fees_czk, deposit_czk, region, city, district,
       public_lat as lat, public_lng as lng, usable_area, plot_area, floor, floors_total,
       ownership, construction, condition, energy_class, energy_note, furnished,
       has_balcony, has_terrace, has_loggia, has_cellar, has_garage, has_parking,
       has_elevator, has_garden, has_pool, pets_allowed, available_from, featured,
       broker_id, published_at
from properties
where status in ('published','reserved');

commit;
