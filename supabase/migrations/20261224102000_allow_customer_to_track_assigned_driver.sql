-- Let a customer read only the location of the driver assigned to their own active ride.
create policy "driver_locations_select_active_ride_customer"
on public.driver_locations
for select
to authenticated
using (
  exists (
    select 1
    from public.rides r
    where r.driver_id = driver_locations.driver_id
      and r.customer_id = (select auth.uid())
      and r.status in ('accepted','driver_arriving','in_progress')
  )
);
