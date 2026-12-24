alter table public.fare_settings
 add column if not exists discount_percent numeric(5,2) not null default 5
 check (discount_percent >= 0 and discount_percent <= 50);
drop policy if exists fare_settings_admin_manage on public.fare_settings;
create policy fare_settings_admin_manage on public.fare_settings for all to authenticated
 using (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.account_role='admin' and p.account_status='active'))
 with check (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.account_role='admin' and p.account_status='active'));
insert into public.fare_settings(service_area_id,currency,base_fare,price_per_km,price_per_minute,minimum_fare,discount_percent,is_active)
select null,'DZD',100,35,2,150,5,true
where not exists(select 1 from public.fare_settings where service_area_id is null and is_active=true);
create or replace function private.enforce_soula_taxi_request_pricing()
returns trigger language plpgsql security definer set search_path=''
as $function$
declare v_fare public.fare_settings%rowtype; v_distance numeric; v_duration integer; v_multiplier numeric:=1; v_discount numeric:=5; v_raw_fare numeric;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if new.pickup_lat is null or new.pickup_lng is null or new.destination_lat is null or new.destination_lng is null or new.pickup_lat not between -90 and 90 or new.destination_lat not between -90 and 90 or new.pickup_lng not between -180 and 180 or new.destination_lng not between -180 and 180 then raise exception 'Invalid pickup or destination coordinates'; end if;
 if length(trim(coalesce(new.pickup_label,'')))=0 or length(trim(coalesce(new.destination_label,'')))=0 then raise exception 'Pickup and destination labels are required'; end if;
 if coalesce(new.pricing_mode,'fixed') not in ('fixed','negotiable') then raise exception 'Invalid pricing mode'; end if;
 if new.pricing_mode='negotiable' and (new.customer_offer_dzd is null or new.customer_offer_dzd not between 50 and 100000) then raise exception 'A valid customer offer is required'; end if;
 select * into v_fare from public.fare_settings where service_area_id is null and is_active=true order by created_at desc limit 1;
 if not found and new.pricing_mode='fixed' then raise exception 'Taxi fare settings are not configured yet'; end if;
 v_distance:=6371*2*asin(sqrt(power(sin(radians(new.destination_lat-new.pickup_lat)/2),2)+cos(radians(new.pickup_lat))*cos(radians(new.destination_lat))*power(sin(radians(new.destination_lng-new.pickup_lng)/2),2)));
 if v_distance<0.05 or v_distance>300 then raise exception 'Trip distance is outside the supported range'; end if;
 v_duration:=greatest(1,ceil((v_distance/25.0)*60)::integer);
 if new.service_type not in ('standard','comfort','family') then raise exception 'Invalid service type'; end if;
 if new.service_type='comfort' then v_multiplier:=1.25; end if;
 if new.service_type='family' then v_multiplier:=1.35; end if;
 new.customer_id:=auth.uid(); new.estimated_distance_km:=round(v_distance,2); new.estimated_duration_min:=v_duration;
 if new.pricing_mode='negotiable' and v_fare.id is null then new.estimated_fare_dzd:=new.customer_offer_dzd;
 else
  v_discount:=greatest(0,least(50,coalesce(v_fare.discount_percent,5)));
  v_raw_fare:=(v_fare.base_fare+v_distance*v_fare.price_per_km+v_duration*v_fare.price_per_minute)*v_multiplier;
  new.estimated_fare_dzd:=greatest(round(v_fare.minimum_fare*(1-v_discount/100),0),round(v_raw_fare*(1-v_discount/100),0));
 end if;
 new.status:='requested'; new.created_at:=now(); new.notes:=left(nullif(trim(coalesce(new.notes,'')),''),500); return new;
end;
$function$;
