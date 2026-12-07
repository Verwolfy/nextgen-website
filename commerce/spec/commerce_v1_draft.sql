-- NEXTGEN COMMERCE V1 — SPECIFICATION SQL (NON APPLIQUEE)
-- IMPORTANT: schéma destiné à un NOUVEAU projet Supabase Commerce, JAMAIS à l'ERP.
-- Ne pas exposer le schéma commerce dans "Exposed schemas" PostgREST.
-- La lecture publique et la création des commandes passent par une API serveur
-- qui vérifie le vendeur, la publication, la consentement et le jeton anti-abus.
begin;

create schema if not exists commerce;
revoke all on schema commerce from public, anon, authenticated;
grant usage on schema commerce to authenticated, service_role;

create table commerce.distributors (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  business_name text not null check (length(trim(business_name)) between 2 and 160),
  legal_name text not null,
  rc text, nif text, nis text,
  wilaya text not null,
  commune text,
  public_phone text,
  public_email text,
  description_i18n jsonb not null default '{}'::jsonb,
  status text not null default 'pending'
    check (status in ('pending','approved','suspended','rejected')),
  visible boolean not null default false,
  terms_version text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, slug)
);
comment on table commerce.distributors is 'Verified independent sellers; NextGen is not the seller of record.';

create table commerce.distributor_memberships (
  distributor_id uuid not null references commerce.distributors(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','manager','catalog_editor','sales','viewer')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (distributor_id, user_id)
);
create index memberships_user_idx on commerce.distributor_memberships(user_id, active);

create table commerce.fenek_products (
  source_pf_id text primary key check (length(source_pf_id) between 3 and 80),
  slug text not null unique,
  name text not null,
  range_code text not null check (range_code in ('bond','proof','flow','paint')),
  content_i18n jsonb not null default '{}'::jsonb,
  source_confirmed boolean not null default false,
  technical_approved boolean not null default false,
  commercial_approved boolean not null default false,
  catalogue_visible boolean not null default false,
  sale_authorized boolean not null default false,
  source_revision text,
  synced_at timestamptz,
  check (
    not sale_authorized or
    (source_confirmed and technical_approved and commercial_approved and catalogue_visible)
  )
);
comment on table commerce.fenek_products is 'Read-only mirror of approved ERP/site catalogue. Never editable by a distributor.';

create table commerce.fenek_skus (
  source_sku_id text primary key,
  source_pf_id text not null references commerce.fenek_products(source_pf_id),
  packaging_label text not null,
  unit_code text not null,
  active boolean not null default false,
  sale_authorized boolean not null default false,
  synced_at timestamptz,
  check (not sale_authorized or active)
);
create index fenek_skus_product_idx on commerce.fenek_skus(source_pf_id);

create table commerce.custom_products (
  id uuid primary key default gen_random_uuid(),
  distributor_id uuid not null references commerce.distributors(id),
  name text not null check (length(trim(name)) between 2 and 200),
  brand_name text,
  content_i18n jsonb not null default '{}'::jsonb,
  packaging_label text,
  moderation_status text not null default 'draft'
    check (moderation_status in ('draft','pending_review','approved','rejected','withdrawn')),
  created_at timestamptz not null default now(),
  unique (id, distributor_id)
);
create index custom_products_seller_idx on commerce.custom_products(distributor_id, moderation_status);

create table commerce.seller_offers (
  id uuid primary key default gen_random_uuid(),
  distributor_id uuid not null references commerce.distributors(id),
  fenek_sku_id text references commerce.fenek_skus(source_sku_id),
  custom_product_id uuid,
  unit_price_dzd numeric(14,2) check (unit_price_dzd is null or unit_price_dzd >= 0),
  price_on_request boolean not null default true,
  stock_quantity numeric(14,3) check (stock_quantity is null or stock_quantity >= 0),
  minimum_quantity numeric(14,3) not null default 1 check (minimum_quantity > 0),
  stock_status text not null default 'on_request'
    check (stock_status in ('in_stock','on_request','out_of_stock')),
  publication_status text not null default 'draft'
    check (publication_status in ('draft','published','paused','archived')),
  stock_updated_at timestamptz,
  updated_at timestamptz not null default now(),
  check ((fenek_sku_id is null) <> (custom_product_id is null)),
  check (price_on_request or unit_price_dzd is not null),
  unique (id, distributor_id),
  foreign key (custom_product_id, distributor_id)
    references commerce.custom_products(id, distributor_id)
);
create unique index seller_fenek_offer_unique on commerce.seller_offers(distributor_id, fenek_sku_id) where fenek_sku_id is not null;
create unique index seller_custom_offer_unique on commerce.seller_offers(distributor_id, custom_product_id) where custom_product_id is not null;
create index seller_offers_public_idx on commerce.seller_offers(distributor_id, publication_status);

create table commerce.seller_delivery_zones (
  id uuid primary key default gen_random_uuid(),
  distributor_id uuid not null references commerce.distributors(id),
  wilaya text not null,
  commune text,
  delivery_method text not null check (delivery_method in ('delivery','pickup','both')),
  visible boolean not null default true,
  unique (distributor_id, wilaya, commune, delivery_method)
);

create table commerce.orders (
  id uuid primary key default gen_random_uuid(),
  distributor_id uuid not null references commerce.distributors(id),
  order_number text not null unique,
  buyer_user_id uuid references auth.users(id),
  tracking_token_hash text not null unique check (tracking_token_hash ~ '^[0-9a-f]{64}$'),
  status text not null default 'submitted'
    check (status in ('submitted','confirmed','awaiting_customer','rejected','preparing','dispatched','delivered','cancelled')),
  currency text not null default 'DZD' check (currency = 'DZD'),
  submitted_total_dzd numeric(14,2) not null check (submitted_total_dzd >= 0),
  seller_confirmed_total_dzd numeric(14,2) check (seller_confirmed_total_dzd is null or seller_confirmed_total_dzd >= 0),
  customer_terms_version text not null,
  customer_terms_accepted_at timestamptz not null,
  placed_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, distributor_id)
);
create index orders_seller_date_idx on commerce.orders(distributor_id, placed_at desc);
create index orders_buyer_idx on commerce.orders(buyer_user_id) where buyer_user_id is not null;

create table commerce.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null,
  distributor_id uuid not null,
  offer_id uuid not null,
  item_reference_snapshot text not null,
  item_name_snapshot text not null,
  packaging_snapshot text not null,
  quantity numeric(14,3) not null check (quantity > 0),
  unit_price_dzd_snapshot numeric(14,2),
  price_on_request_snapshot boolean not null,
  line_total_dzd_snapshot numeric(14,2),
  check (price_on_request_snapshot or unit_price_dzd_snapshot is not null),
  foreign key (order_id, distributor_id) references commerce.orders(id, distributor_id),
  foreign key (offer_id, distributor_id) references commerce.seller_offers(id, distributor_id)
);
create index order_items_order_idx on commerce.order_items(order_id);

create table commerce.order_contacts (
  order_id uuid primary key,
  distributor_id uuid not null,
  contact_name text not null,
  business_name text,
  phone text not null,
  email text,
  wilaya text not null,
  commune text,
  delivery_address text,
  customer_message text,
  foreign key (order_id, distributor_id) references commerce.orders(id, distributor_id)
);

create table commerce.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null,
  distributor_id uuid not null,
  actor_user_id uuid references auth.users(id),
  event_type text not null,
  detail jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now(),
  foreign key (order_id, distributor_id) references commerce.orders(id, distributor_id)
);
create index order_events_order_date_idx on commerce.order_events(order_id, occurred_at);

-- Modifications de devis: le vendeur propose; le client accepte une NOUVELLE
-- proposition; aucune réécriture silencieuse de l'instantané de commande.
create table commerce.order_proposals (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null,
  distributor_id uuid not null,
  proposal_snapshot jsonb not null,
  proposed_total_dzd numeric(14,2) not null check (proposed_total_dzd >= 0),
  status text not null default 'pending'
    check (status in ('pending','accepted','rejected','expired')),
  proposed_at timestamptz not null default now(),
  responded_at timestamptz,
  foreign key (order_id, distributor_id) references commerce.orders(id, distributor_id)
);
create index order_proposals_order_idx on commerce.order_proposals(order_id);

create table commerce.seller_documents (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null,
  distributor_id uuid not null,
  kind text not null check (kind in ('quote','invoice','delivery_note','other')),
  private_storage_key text not null,
  created_at timestamptz not null default now(),
  foreign key (order_id, distributor_id) references commerce.orders(id, distributor_id)
);

create table commerce.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  order_id uuid,
  distributor_id uuid,
  channel text not null check (channel in ('email','sms')),
  event_type text not null,
  recipient_encrypted text not null,
  status text not null default 'pending'
    check (status in ('pending','sent','failed','cancelled')),
  attempts integer not null default 0 check (attempts between 0 and 20),
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  foreign key (order_id, distributor_id) references commerce.orders(id, distributor_id)
);
create index notification_pending_idx on commerce.notification_outbox(status, created_at);

create table commerce.catalogue_sync_runs (
  id uuid primary key default gen_random_uuid(),
  source_name text not null,
  source_revision text,
  imported_products integer not null default 0,
  rejected_products integer not null default 0,
  status text not null check (status in ('started','verified','rejected','applied')),
  notes text,
  created_at timestamptz not null default now()
);

-- Impose les validations même si une API privilégiée oublie le filtre métier.
create function commerce.guard_offer_publication() returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  if new.publication_status = 'published' then
    if not exists (
      select 1 from commerce.distributors d
      where d.id = new.distributor_id and d.status = 'approved' and d.visible
    ) then raise exception 'Distributor not approved for publication'; end if;
    if new.fenek_sku_id is not null then
      if not exists (
        select 1 from commerce.fenek_skus s
        join commerce.fenek_products p on p.source_pf_id = s.source_pf_id
        where s.source_sku_id = new.fenek_sku_id
          and s.active and s.sale_authorized
          and p.source_confirmed and p.technical_approved
          and p.commercial_approved and p.catalogue_visible and p.sale_authorized
      ) then raise exception 'FENEK SKU not authorised for sale'; end if;
    else
      if not exists (
        select 1 from commerce.custom_products p
        where p.id = new.custom_product_id
          and p.distributor_id = new.distributor_id
          and p.moderation_status = 'approved'
      ) then raise exception 'Seller product not approved'; end if;
    end if;
  end if;
  return new;
end $$;
revoke all on function commerce.guard_offer_publication() from public, anon, authenticated;
create trigger seller_offers_publication_guard
before insert or update of publication_status, fenek_sku_id, custom_product_id, distributor_id
on commerce.seller_offers
for each row execute function commerce.guard_offer_publication();

-- Interdiction de changer les lignes initiales ou les événements d'audit.
create function commerce.reject_immutable_change() returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  raise exception 'Immutable commercial record: append an event or proposal';
end $$;
revoke all on function commerce.reject_immutable_change() from public, anon, authenticated;
create trigger order_items_immutable before update or delete on commerce.order_items
for each row execute function commerce.reject_immutable_change();
create trigger order_events_immutable before update or delete on commerce.order_events
for each row execute function commerce.reject_immutable_change();

-- RLS explicite sur toutes les tables, même dans un schéma privé non exposé.
do $$
declare tbl text;
begin
  foreach tbl in array array[
    'distributors','distributor_memberships','fenek_products','fenek_skus',
    'custom_products','seller_offers','seller_delivery_zones',
    'orders','order_items','order_contacts','order_events','order_proposals',
    'seller_documents','notification_outbox','catalogue_sync_runs'
  ] loop
    execute format('alter table commerce.%I enable row level security', tbl);
  end loop;
end $$;

-- Politique par défaut : AUCUN accès direct public.
revoke all on all tables in schema commerce from public, anon, authenticated;
grant all on all tables in schema commerce to service_role;
grant select on commerce.distributor_memberships,
  commerce.distributors, commerce.custom_products, commerce.seller_offers,
  commerce.orders, commerce.order_items, commerce.order_contacts,
  commerce.order_events, commerce.order_proposals, commerce.seller_documents
to authenticated;
grant update (unit_price_dzd, price_on_request, stock_quantity,
  minimum_quantity, stock_status, stock_updated_at, updated_at)
on commerce.seller_offers to authenticated;

create policy membership_self_read on commerce.distributor_memberships
for select to authenticated
using (user_id = (select auth.uid()));

create policy distributor_member_read on commerce.distributors
for select to authenticated
using (exists (
  select 1 from commerce.distributor_memberships m
  where m.distributor_id = id and m.user_id = (select auth.uid()) and m.active
));

create policy custom_product_member_read on commerce.custom_products
for select to authenticated
using (exists (
  select 1 from commerce.distributor_memberships m
  where m.distributor_id = custom_products.distributor_id
    and m.user_id = (select auth.uid()) and m.active
));

create policy seller_offers_member_read on commerce.seller_offers
for select to authenticated
using (exists (
  select 1 from commerce.distributor_memberships m
  where m.distributor_id = seller_offers.distributor_id
    and m.user_id = (select auth.uid()) and m.active
));
create policy seller_offers_member_update on commerce.seller_offers
for update to authenticated
using (exists (
  select 1 from commerce.distributor_memberships m
  where m.distributor_id = seller_offers.distributor_id
    and m.user_id = (select auth.uid()) and m.active
    and m.role in ('owner','manager','catalog_editor')
))
with check (exists (
  select 1 from commerce.distributor_memberships m
  where m.distributor_id = seller_offers.distributor_id
    and m.user_id = (select auth.uid()) and m.active
    and m.role in ('owner','manager','catalog_editor')
));

create policy orders_member_read on commerce.orders
for select to authenticated
using (exists (
  select 1 from commerce.distributor_memberships m
  where m.distributor_id = orders.distributor_id
    and m.user_id = (select auth.uid()) and m.active
    and m.role in ('owner','manager','sales','viewer')
));

create policy order_items_member_read on commerce.order_items
for select to authenticated
using (exists (
  select 1 from commerce.distributor_memberships m
  where m.distributor_id = order_items.distributor_id
    and m.user_id = (select auth.uid()) and m.active
    and m.role in ('owner','manager','sales','viewer')
));

create policy order_contacts_sales_read on commerce.order_contacts
for select to authenticated
using (exists (
  select 1 from commerce.distributor_memberships m
  where m.distributor_id = order_contacts.distributor_id
    and m.user_id = (select auth.uid()) and m.active
    and m.role in ('owner','manager','sales')
));
create policy order_events_sales_read on commerce.order_events
for select to authenticated
using (exists (
  select 1 from commerce.distributor_memberships m
  where m.distributor_id = order_events.distributor_id
    and m.user_id = (select auth.uid()) and m.active
    and m.role in ('owner','manager','sales')
));
create policy order_proposals_sales_read on commerce.order_proposals
for select to authenticated
using (exists (
  select 1 from commerce.distributor_memberships m
  where m.distributor_id = order_proposals.distributor_id
    and m.user_id = (select auth.uid()) and m.active
    and m.role in ('owner','manager','sales')
));
create policy seller_documents_sales_read on commerce.seller_documents
for select to authenticated
using (exists (
  select 1 from commerce.distributor_memberships m
  where m.distributor_id = seller_documents.distributor_id
    and m.user_id = (select auth.uid()) and m.active
    and m.role in ('owner','manager','sales')
));

-- La publication d'une offre est exclusivement traitée côté serveur (service_role).
-- Le Worker doit reverifier la validite d'une offre au moment de chaque affichage/commande.
-- Ni INSERT de commande par un utilisateur connecté, ni accès direct anon.
-- L'API serveur: Turnstile, limites de débit, transaction, validation et audit.
-- Tous les achats sans compte restent strictement derrière cette API.
commit;
