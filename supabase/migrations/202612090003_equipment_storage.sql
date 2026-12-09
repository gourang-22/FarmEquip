begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('equipment-images', 'equipment-images', true, 4194304, array['image/webp'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create function farm.is_published_image(object_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from farm.images i
    join farm.equipment e on e.id = i.item
    where e.listed
      and e.demo_scope is null
      and split_part(i.src, '/storage/v1/object/public/equipment-images/', 2) = object_path
  );
$$;

revoke all on function farm.is_published_image(text) from public, anon;
grant execute on function farm.is_published_image(text) to authenticated;

drop policy if exists "Owners upload own equipment images" on storage.objects;
create policy "Owners upload own equipment images"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'equipment-images'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'owner'
  )
);

drop policy if exists "Owners update own equipment images" on storage.objects;
create policy "Owners update own equipment images"
on storage.objects for update to authenticated
using (
  bucket_id = 'equipment-images'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'owner'
  )
)
with check (
  bucket_id = 'equipment-images'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'owner'
  )
);

drop policy if exists "Owners delete own equipment images" on storage.objects;
create policy "Owners delete own equipment images"
on storage.objects for delete to authenticated
using (
  bucket_id = 'equipment-images'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'owner'
  )
);

drop policy if exists "Read own or published equipment images" on storage.objects;
create policy "Read own or published equipment images"
on storage.objects for select to authenticated
using (
  bucket_id = 'equipment-images'
  and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or farm.is_published_image(name)
  )
);

commit;
