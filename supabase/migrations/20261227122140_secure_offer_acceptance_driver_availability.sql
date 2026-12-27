create or replace function public.customer_accept_truck_offer(p_offer_id uuid)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_request_id uuid;
  v_driver_id uuid;
  v_customer_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required';
  end if;
  select o.request_id, o.driver_id, r.customer_id
    into v_request_id, v_driver_id, v_customer_id
  from public.truck_offers o
  join public.truck_requests r on r.id = o.request_id
  where o.id = p_offer_id and o.status = 'pending'
    and r.status in ('requested','searching')
  for update of o, r;
  if v_request_id is null or v_customer_id is distinct from (select auth.uid()) then
    raise exception 'Truck offer is not available for this account';
  end if;
  perform 1
  from public.driver_profiles d
  join public.profiles p on p.id = d.user_id
  join public.vehicles v on v.driver_id = d.user_id
  where d.user_id = v_driver_id and d.verification_status = 'approved'
    and d.is_online = true and d.is_available = true
    and p.account_status = 'active' and v.verification_status = 'approved'
    and v.service_category = 'truck'
  for update of d;
  if not found then
    raise exception 'Truck driver and vehicle must be approved and available';
  end if;
  update public.truck_offers
    set status = case when id = p_offer_id then 'accepted' else 'rejected' end
    where request_id = v_request_id and status = 'pending';
  update public.truck_requests
    set status = 'accepted', accepted_driver_id = v_driver_id
    where id = v_request_id and status in ('requested','searching');
  if not found then raise exception 'Truck request is no longer available'; end if;
  update public.driver_profiles
    set is_available = false, updated_at = now()
    where user_id = v_driver_id;
  return v_request_id;
end;
$function$;

create or replace function public.customer_accept_ride_offer(p_offer_id uuid)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_offer public.ride_offers%rowtype;
  v_request public.ride_requests%rowtype;
  v_ride_id uuid;
begin
  if (select auth.uid()) is null then raise exception 'Authentication required'; end if;
  select o.* into v_offer from public.ride_offers o where o.id = p_offer_id for update;
  if not found or v_offer.status <> 'pending' then raise exception 'Offer is no longer available'; end if;
  select rr.* into v_request from public.ride_requests rr where rr.id = v_offer.request_id for update;
  if not found or v_request.customer_id <> (select auth.uid())
     or v_request.status not in ('requested','searching')
     or v_request.pricing_mode <> 'negotiable' then
    raise exception 'This offer cannot be accepted';
  end if;
  perform 1
  from public.driver_profiles d
  join public.profiles p on p.id = d.user_id
  join public.vehicles v on v.driver_id = d.user_id
  where d.user_id = v_offer.driver_id and d.verification_status = 'approved'
    and d.is_online = true and d.is_available = true
    and p.account_status = 'active' and v.verification_status = 'approved'
    and v.service_category = 'car'
  for update of d;
  if not found then raise exception 'Driver and vehicle must be approved and available'; end if;
  insert into public.rides(request_id, customer_id, driver_id, status, final_fare_dzd)
  values (v_request.id, v_request.customer_id, v_offer.driver_id, 'accepted', v_offer.offered_fare_dzd)
  returning id into v_ride_id;
  update public.ride_requests set status = 'matched' where id = v_request.id;
  update public.ride_offers
    set status = case when id = p_offer_id then 'accepted' else 'rejected' end
    where request_id = v_request.id and status = 'pending';
  update public.driver_profiles set is_available = false, updated_at = now()
    where user_id = v_offer.driver_id;
  return v_ride_id;
end;
$function$;
