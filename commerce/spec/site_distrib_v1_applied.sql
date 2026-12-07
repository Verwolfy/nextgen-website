-- NEXTGEN SITE / RESEAU DISTRIBUTEURS — projet ERP existant, tables prefixees site_distrib_
-- A appliquer UNE FOIS dans le projet Supabase ERP existant (pas de nouveau projet).
-- Donnees ERP existantes INCHANGEES ; aucun compte ni commande crees.
-- Toutes les tables du module sont dans public avec RLS, grants limites et prefixe explicite.
-- Aucun usage public/anon ; l'API publique devra filtrer les donnees et valider les identites.
begin;


create table public.site_distrib_distributeurs (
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
comment on table public.site_distrib_distributeurs is 'Verified independent sellers; NextGen is not the seller of record.';

create table public.site_distrib_membres (
  distributor_id uuid not null references public.site_distrib_distributeurs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','manager','catalog_editor','sales','viewer')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (distributor_id, user_id)
);
create index site_distrib_membres_user_idx on public.site_distrib_membres(user_id, active);


-- Autorisations uniquement: la fiche et les conditionnements restent dans l'ERP.
create table public.site_distrib_autorisations_fenek (
  source_pf_id text primary key references public.site_produits(pf_id) on delete restrict,
  sale_authorized boolean not null default false,
  reviewed_at timestamptz,
  updated_at timestamptz not null default now()
);
comment on table public.site_distrib_autorisations_fenek is
  'Autorisation commerciale explicite : source unique public.site_produits, aucun doublon de fiche.';

create table public.site_distrib_autorisations_sku (
  source_sku_id text primary key references public.sku_conditionnement(sku_id) on delete restrict,
  source_pf_id text not null references public.site_distrib_autorisations_fenek(source_pf_id) on delete restrict,
  sale_authorized boolean not null default false,
  reviewed_at timestamptz,
  updated_at timestamptz not null default now()
);
create index site_distrib_autorisations_sku_produit_idx
  on public.site_distrib_autorisations_sku(source_pf_id);

-- Un SKU ne peut pas etre associe au mauvais produit FENEK.
create function public.site_distrib_verifier_rattachement_sku()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.sku_conditionnement x
    where x.sku_id = new.source_sku_id and x.pf_id = new.source_pf_id
  ) then
    raise exception 'SKU does not belong to the referenced FENEK product';
  end if;
  return new;
end $$;
revoke all on function public.site_distrib_verifier_rattachement_sku()
  from public, anon, authenticated;
create trigger site_distrib_sku_verifier_produit
before insert or update of source_sku_id, source_pf_id on public.site_distrib_autorisations_sku
for each row execute function public.site_distrib_verifier_rattachement_sku();

create table public.site_distrib_produits_tiers (
  id uuid primary key default gen_random_uuid(),
  distributor_id uuid not null references public.site_distrib_distributeurs(id),
  name text not null check (length(trim(name)) between 2 and 200),
  brand_name text,
  content_i18n jsonb not null default '{}'::jsonb,
  packaging_label text,
  moderation_status text not null default 'draft'
    check (moderation_status in ('draft','pending_review','approved','rejected','withdrawn')),
  created_at timestamptz not null default now(),
  unique (id, distributor_id)
);
create index site_distrib_produits_tiers_seller_idx on public.site_distrib_produits_tiers(distributor_id, moderation_status);

create table public.site_distrib_offres (
  id uuid primary key default gen_random_uuid(),
  distributor_id uuid not null references public.site_distrib_distributeurs(id),
  fenek_sku_id text references public.site_distrib_autorisations_sku(source_sku_id),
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
    references public.site_distrib_produits_tiers(id, distributor_id)
);
create unique index site_distrib_offre_fenek_unique on public.site_distrib_offres(distributor_id, fenek_sku_id) where fenek_sku_id is not null;
create unique index site_distrib_offre_tiers_unique on public.site_distrib_offres(distributor_id, custom_product_id) where custom_product_id is not null;
create index site_distrib_offres_publiques_idx on public.site_distrib_offres(distributor_id, publication_status);

create table public.site_distrib_zones_livraison (
  id uuid primary key default gen_random_uuid(),
  distributor_id uuid not null references public.site_distrib_distributeurs(id),
  wilaya text not null,
  commune text,
  delivery_method text not null check (delivery_method in ('delivery','pickup','both')),
  visible boolean not null default true,
  unique (distributor_id, wilaya, commune, delivery_method)
);

create table public.site_distrib_commandes (
  id uuid primary key default gen_random_uuid(),
  distributor_id uuid not null references public.site_distrib_distributeurs(id),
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
create index site_distrib_commandes_vendeur_date_idx on public.site_distrib_commandes(distributor_id, placed_at desc);
create index site_distrib_commandes_acheteur_idx on public.site_distrib_commandes(buyer_user_id) where buyer_user_id is not null;

create table public.site_distrib_lignes_commande (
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
  foreign key (order_id, distributor_id) references public.site_distrib_commandes(id, distributor_id),
  foreign key (offer_id, distributor_id) references public.site_distrib_offres(id, distributor_id)
);
create index site_distrib_lignes_commande_idx on public.site_distrib_lignes_commande(order_id);

create table public.site_distrib_contacts_commande (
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
  foreign key (order_id, distributor_id) references public.site_distrib_commandes(id, distributor_id)
);

create table public.site_distrib_evenements_commande (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null,
  distributor_id uuid not null,
  actor_user_id uuid references auth.users(id),
  event_type text not null,
  detail jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now(),
  foreign key (order_id, distributor_id) references public.site_distrib_commandes(id, distributor_id)
);
create index site_distrib_evenements_date_idx on public.site_distrib_evenements_commande(order_id, occurred_at);

-- Modifications de devis: le vendeur propose; le client accepte une NOUVELLE
-- proposition; aucune réécriture silencieuse de l'instantané de commande.
create table public.site_distrib_propositions (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null,
  distributor_id uuid not null,
  proposal_snapshot jsonb not null,
  proposed_total_dzd numeric(14,2) not null check (proposed_total_dzd >= 0),
  status text not null default 'pending'
    check (status in ('pending','accepted','rejected','expired')),
  proposed_at timestamptz not null default now(),
  responded_at timestamptz,
  foreign key (order_id, distributor_id) references public.site_distrib_commandes(id, distributor_id)
);
create index site_distrib_propositions_commande_idx on public.site_distrib_propositions(order_id);

create table public.site_distrib_documents (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null,
  distributor_id uuid not null,
  kind text not null check (kind in ('quote','invoice','delivery_note','other')),
  private_storage_key text not null,
  created_at timestamptz not null default now(),
  foreign key (order_id, distributor_id) references public.site_distrib_commandes(id, distributor_id)
);

create table public.site_distrib_notifications (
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
  foreign key (order_id, distributor_id) references public.site_distrib_commandes(id, distributor_id)
);
create index site_distrib_notifications_attente_idx on public.site_distrib_notifications(status, created_at);

create table public.site_distrib_synchros_catalogue (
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
create function public.site_distrib_guard_offer_publication() returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  if new.publication_status = 'published' then
    if not exists (
      select 1 from public.site_distrib_distributeurs d
      where d.id = new.distributor_id and d.status = 'approved' and d.visible
    ) then raise exception 'Distributor not approved for publication'; end if;
    if new.fenek_sku_id is not null then
      if not exists (
        select 1
        from public.site_distrib_autorisations_sku a_sku
        join public.site_distrib_autorisations_fenek a_fenek
          on a_fenek.source_pf_id = a_sku.source_pf_id
        join public.site_produits p on p.pf_id = a_fenek.source_pf_id
        join public.sku_conditionnement sku
          on sku.sku_id = a_sku.source_sku_id and sku.pf_id = a_fenek.source_pf_id
        where a_sku.source_sku_id = new.fenek_sku_id
          and a_sku.sale_authorized and a_fenek.sale_authorized
          and upper(coalesce(sku.actif, '')) = 'OUI'
          and p.produit_reel_confirme and p.publie
          and p.statut_technique = 'valide'
          and p.statut_commercial = 'valide'
          and p.fiche_technique_validee and p.fds_validee
      ) then raise exception 'FENEK SKU not authorized for public sale'; end if;
    else
      if not exists (
        select 1 from public.site_distrib_produits_tiers p
        where p.id = new.custom_product_id
          and p.distributor_id = new.distributor_id
          and p.moderation_status = 'approved'
      ) then raise exception 'Seller product not approved'; end if;
    end if;
  end if;
  return new;
end $$;
revoke all on function public.site_distrib_guard_offer_publication() from public, anon, authenticated;
create trigger site_distrib_offre_publication_guard
before insert or update of publication_status, fenek_sku_id, custom_product_id, distributor_id
on public.site_distrib_offres
for each row execute function public.site_distrib_guard_offer_publication();

-- Interdiction de changer les lignes initiales ou les événements d'audit.
create function public.site_distrib_reject_immutable_change() returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  raise exception 'Immutable commercial record: append an event or proposal';
end $$;
revoke all on function public.site_distrib_reject_immutable_change() from public, anon, authenticated;
create trigger site_distrib_lignes_immuables before update or delete on public.site_distrib_lignes_commande
for each row execute function public.site_distrib_reject_immutable_change();
create trigger site_distrib_evenements_immuables before update or delete on public.site_distrib_evenements_commande
for each row execute function public.site_distrib_reject_immutable_change();

-- Revoke / RLS uniquement sur les 15 NOUVELLES tables ; ne jamais toucher
-- aux droits et policies des tables existantes de l'ERP.
do $$
declare tbl text;
begin
  foreach tbl in array array[
    'site_distrib_distributeurs',
    'site_distrib_membres',
    'site_distrib_autorisations_fenek',
    'site_distrib_autorisations_sku',
    'site_distrib_produits_tiers',
    'site_distrib_offres',
    'site_distrib_zones_livraison',
    'site_distrib_commandes',
    'site_distrib_lignes_commande',
    'site_distrib_contacts_commande',
    'site_distrib_evenements_commande',
    'site_distrib_propositions',
    'site_distrib_documents',
    'site_distrib_notifications',
    'site_distrib_synchros_catalogue'
  ] loop
    execute format('alter table public.%I enable row level security', tbl);
    execute format('revoke all on table public.%I from public, anon, authenticated', tbl);
    execute format('grant all on table public.%I to service_role', tbl);
  end loop;
end $$;

grant select on public.site_distrib_membres,
  public.site_distrib_distributeurs, public.site_distrib_produits_tiers, public.site_distrib_offres,
  public.site_distrib_commandes, public.site_distrib_lignes_commande, public.site_distrib_contacts_commande,
  public.site_distrib_evenements_commande, public.site_distrib_propositions, public.site_distrib_documents
to authenticated;
grant update (unit_price_dzd, price_on_request, stock_quantity,
  minimum_quantity, stock_status, stock_updated_at, updated_at)
on public.site_distrib_offres to authenticated;

create policy membership_self_read on public.site_distrib_membres
for select to authenticated
using (user_id = (select auth.uid()));

create policy distributor_member_read on public.site_distrib_distributeurs
for select to authenticated
using (exists (
  select 1 from public.site_distrib_membres m
  where m.distributor_id = id and m.user_id = (select auth.uid()) and m.active
));

create policy custom_product_member_read on public.site_distrib_produits_tiers
for select to authenticated
using (exists (
  select 1 from public.site_distrib_membres m
  where m.distributor_id = site_distrib_produits_tiers.distributor_id
    and m.user_id = (select auth.uid()) and m.active
));

create policy seller_offers_member_read on public.site_distrib_offres
for select to authenticated
using (exists (
  select 1 from public.site_distrib_membres m
  where m.distributor_id = site_distrib_offres.distributor_id
    and m.user_id = (select auth.uid()) and m.active
));
create policy seller_offers_member_update on public.site_distrib_offres
for update to authenticated
using (exists (
  select 1 from public.site_distrib_membres m
  where m.distributor_id = site_distrib_offres.distributor_id
    and m.user_id = (select auth.uid()) and m.active
    and m.role in ('owner','manager','catalog_editor')
))
with check (exists (
  select 1 from public.site_distrib_membres m
  where m.distributor_id = site_distrib_offres.distributor_id
    and m.user_id = (select auth.uid()) and m.active
    and m.role in ('owner','manager','catalog_editor')
));

create policy orders_member_read on public.site_distrib_commandes
for select to authenticated
using (exists (
  select 1 from public.site_distrib_membres m
  where m.distributor_id = site_distrib_commandes.distributor_id
    and m.user_id = (select auth.uid()) and m.active
    and m.role in ('owner','manager','sales','viewer')
));

create policy order_items_member_read on public.site_distrib_lignes_commande
for select to authenticated
using (exists (
  select 1 from public.site_distrib_membres m
  where m.distributor_id = site_distrib_lignes_commande.distributor_id
    and m.user_id = (select auth.uid()) and m.active
    and m.role in ('owner','manager','sales','viewer')
));

create policy order_contacts_sales_read on public.site_distrib_contacts_commande
for select to authenticated
using (exists (
  select 1 from public.site_distrib_membres m
  where m.distributor_id = site_distrib_contacts_commande.distributor_id
    and m.user_id = (select auth.uid()) and m.active
    and m.role in ('owner','manager','sales')
));
create policy order_events_sales_read on public.site_distrib_evenements_commande
for select to authenticated
using (exists (
  select 1 from public.site_distrib_membres m
  where m.distributor_id = site_distrib_evenements_commande.distributor_id
    and m.user_id = (select auth.uid()) and m.active
    and m.role in ('owner','manager','sales')
));
create policy order_proposals_sales_read on public.site_distrib_propositions
for select to authenticated
using (exists (
  select 1 from public.site_distrib_membres m
  where m.distributor_id = site_distrib_propositions.distributor_id
    and m.user_id = (select auth.uid()) and m.active
    and m.role in ('owner','manager','sales')
));
create policy seller_documents_sales_read on public.site_distrib_documents
for select to authenticated
using (exists (
  select 1 from public.site_distrib_membres m
  where m.distributor_id = site_distrib_documents.distributor_id
    and m.user_id = (select auth.uid()) and m.active
    and m.role in ('owner','manager','sales')
));

-- La publication d'une offre est exclusivement traitée côté serveur (service_role).
-- Le Worker doit reverifier la validite d'une offre au moment de chaque affichage/commande.
-- Ni INSERT de commande par un utilisateur connecté, ni accès direct anon.
-- L'API serveur: Turnstile, limites de débit, transaction, validation et audit.
-- Tous les achats sans compte restent strictement derrière cette API.
commit;
