-- NextGen distributor media lifecycle - READ ONLY (run in Supabase SQL Editor).
-- No deletion occurs. Never delete from storage.objects with SQL: actual
-- object bytes are removed only through the official Supabase Storage API.
-- This report checks active drafts AND last approved public snapshots; media in historic moderation
-- snapshots, pending edits or off-site backups may still need preservation.
-- For current assets, this inventory is designed to remain read-only.
--
-- Rule: never automatically remove an active asset. An exact content duplicate
-- (same MIME category + Storage eTag) is only a review candidate after 30 days.
-- Unique historical assets always require manual review/backup before deletion.
--
-- CAUTION: raw paths are returned to the authorized SQL administrator only;
-- do not paste paths, customer details or storage keys into the public repo.

with referenced_paths as (
  select logo_path as path from public.site_distrib_profils_boutique
  where logo_path is not null
  union all
  select cover_path from public.site_distrib_profils_boutique
  where cover_path is not null
  union all
  -- Public snapshots may still reference a previous approved image while
  -- the seller is editing their profile. Treat these as ACTIVE references.
  union all
  select profile->>'logo_path' from public.site_distrib_boutiques_versions_publiques
  where profile->>'logo_path' is not null
  union all
  select profile->>'cover_path' from public.site_distrib_boutiques_versions_publiques
  where profile->>'cover_path' is not null
  union all
  select image_path from public.site_distrib_produits_tiers
  where image_path is not null
  union all
  select private_storage_key from public.site_distrib_documents
  where private_storage_key is not null
), refcounts as (
  select path, count(*)::integer as refs from referenced_paths group by path
), inventory as (
  select
    o.name as path, split_part(o.name, '/', 1) as category,
    o.created_at, o.updated_at,
    (o.metadata->>'size')::bigint as bytes,
    o.metadata->>'eTag' as etag,
    coalesce(r.refs, 0) as current_refs
  from storage.objects o
  left join refcounts r on r.path=o.name
  where o.bucket_id='site-distrib-media'
), classified as (
  select i.*,
    case
      when i.current_refs>0 then 'ACTIVE'
      when i.etag is not null and exists (
        select 1 from inventory live
        where live.current_refs>0
          and live.category=i.category and live.etag=i.etag
          and live.path<>i.path
      ) then 'UNREFERENCED_SAME_BYTES_AS_ACTIVE'
      else 'UNREFERENCED_REVIEW_HISTORY'
    end as lifecycle
  from inventory i
)
select category, lifecycle, count(*) as files, sum(bytes) as bytes,
  min(created_at) as oldest_created,
  max(created_at + interval '30 days') as review_after,
  bool_and(current_refs=0 and now() >= created_at + interval '30 days')
    as passed_30_day_hold
from classified
group by category, lifecycle
order by category, lifecycle;

-- Current-only references are *not* sufficient evidence for erasing older
-- unique versions. Audit historical media, get a backup and recheck active
-- references immediately before using the official Storage API for deletion.
