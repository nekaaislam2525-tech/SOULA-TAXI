-- SOULA TAXI PRO: administrator approvals, vehicle photos and optional marketplace images
-- Applied to the linked Supabase project with migration name soula_taxi_pro_admin_approvals_and_images.

alter table public.vehicles add column if not exists photo_paths text[] not null default '{}';
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('soula-vehicle-photos','soula-vehicle-photos',true,8388608,array['image/jpeg','image/png','image/webp']),
       ('soula-marketplace-images','soula-marketplace-images',true,8388608,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public=true,file_size_limit=8388608,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists soula_vehicle_photos_public_read on storage.objects;
create policy soula_vehicle_photos_public_read on storage.objects for select to anon,authenticated using (bucket_id='soula-vehicle-photos');
drop policy if exists soula_vehicle_photos_owner_insert on storage.objects;
create policy soula_vehicle_photos_owner_insert on storage.objects for insert to authenticated with check (bucket_id='soula-vehicle-photos' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists soula_vehicle_photos_owner_delete on storage.objects;
create policy soula_vehicle_photos_owner_delete on storage.objects for delete to authenticated using (bucket_id='soula-vehicle-photos' and (storage.foldername(name))[1]=(select auth.uid())::text);

drop policy if exists soula_marketplace_images_public_read on storage.objects;
create policy soula_marketplace_images_public_read on storage.objects for select to anon,authenticated using (bucket_id='soula-marketplace-images');
drop policy if exists soula_marketplace_images_owner_insert on storage.objects;
create policy soula_marketplace_images_owner_insert on storage.objects for insert to authenticated with check (bucket_id='soula-marketplace-images' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists soula_marketplace_images_owner_delete on storage.objects;
create policy soula_marketplace_images_owner_delete on storage.objects for delete to authenticated using (bucket_id='soula-marketplace-images' and (storage.foldername(name))[1]=(select auth.uid())::text);

create or replace function private.is_soula_admin()
returns boolean language sql stable security definer set search_path to '' as $function$
 select exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.account_role='admin' and p.account_status='active');
$function$;
revoke all on function private.is_soula_admin() from public;
grant usage on schema private to authenticated;
grant execute on function private.is_soula_admin() to authenticated;

drop policy if exists profiles_select_admin on public.profiles;
create policy profiles_select_admin on public.profiles for select to authenticated using (private.is_soula_admin());
drop policy if exists profiles_update_admin on public.profiles;
create policy profiles_update_admin on public.profiles for update to authenticated using (private.is_soula_admin()) with check (account_role in ('customer','driver') or (id=(select auth.uid()) and account_role='admin'));
drop policy if exists driver_profiles_update_admin on public.driver_profiles;
create policy driver_profiles_update_admin on public.driver_profiles for update to authenticated using (private.is_soula_admin()) with check (private.is_soula_admin());
drop policy if exists vehicles_update_admin on public.vehicles;
create policy vehicles_update_admin on public.vehicles for update to authenticated using (private.is_soula_admin()) with check (private.is_soula_admin());
drop policy if exists vehicles_owner_update_pending on public.vehicles;
create policy vehicles_owner_update_pending on public.vehicles for update to authenticated using (driver_id=(select auth.uid()) and verification_status='pending') with check (driver_id=(select auth.uid()) and verification_status='pending');

create or replace function private.protect_soula_taxi_profile_privileges()
returns trigger language plpgsql set search_path to '' as $function$
begin
 if (new.account_role is distinct from old.account_role or new.account_status is distinct from old.account_status)
    and coalesce(auth.jwt() -> 'app_metadata' ->> 'role','') <> 'admin'
    and not private.is_soula_admin() then
   raise exception 'Only an active administrator can change account role or status';
 end if;
 return new;
end;
$function$;
