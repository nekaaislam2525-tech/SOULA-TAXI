alter policy app_ads_admin_all on public.app_advertisements
using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.account_role = 'admin' and p.account_status = 'active'))
with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.account_role = 'admin' and p.account_status = 'active'));
alter policy driver_profiles_insert_self on public.driver_profiles
with check ((select auth.uid()) = user_id and verification_status = 'pending' and is_online = false and is_available = false);
alter policy marketplace_ads_admin_update on public.marketplace_ads
using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.account_role = 'admin' and p.account_status = 'active'))
with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.account_role = 'admin' and p.account_status = 'active'));
alter policy marketplace_ads_owner_insert on public.marketplace_ads
with check (owner_id = (select auth.uid()) and status = 'pending');
alter policy marketplace_ads_owner_update on public.marketplace_ads
using (owner_id = (select auth.uid()) and status = any (array['pending','rejected']))
with check (owner_id = (select auth.uid()) and status = any (array['pending','rejected']));
alter policy marketplace_ads_public_read on public.marketplace_ads
using (status = 'approved' or owner_id = (select auth.uid()) or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.account_role = 'admin' and p.account_status = 'active'));
alter policy ratings_insert_customer on public.ride_ratings
with check ((select auth.uid()) = customer_id and exists (select 1 from public.rides r where r.id = ride_ratings.ride_id and r.customer_id = (select auth.uid()) and r.driver_id = ride_ratings.driver_id and r.status = 'completed'));
alter policy ride_requests_select_available_drivers on public.ride_requests
using (status = any (array['requested','searching']) and exists (select 1 from public.driver_profiles d join public.profiles p on p.id = d.user_id where d.user_id = (select auth.uid()) and d.verification_status = 'approved' and d.is_online = true and d.is_available = true and p.account_status = 'active'));
alter policy user_presence_write_own on public.user_presence
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));
alter policy vehicles_insert_own on public.vehicles
with check ((select auth.uid()) = driver_id and verification_status = 'pending');
