create or replace function private.protect_soula_taxi_profile_privileges()
returns trigger language plpgsql security definer set search_path to ''
as $function$
declare v_verified boolean:=false; v_meta jsonb:='{}'::jsonb; v_auto_customer_activation boolean:=false;
begin
 if new.account_role is distinct from old.account_role or new.account_status is distinct from old.account_status then
  if auth.uid()=old.id and old.account_role='customer' and new.account_role='customer'
    and old.account_status='pending' and new.account_status='active'
    and length(trim(coalesce(new.full_name,'')))>=2
    and length(regexp_replace(coalesce(new.phone,''),'[^0-9]','','g'))>=8 then
   select (u.email_confirmed_at is not null or u.phone_confirmed_at is not null),coalesce(u.raw_user_meta_data,'{}'::jsonb)
   into v_verified,v_meta from auth.users u where u.id=old.id;
   v_auto_customer_activation:=coalesce(v_verified,false)
    and coalesce(v_meta->>'account_type','customer')<>'driver'
    and not exists(select 1 from public.driver_profiles d where d.user_id=old.id);
  end if;
  if not v_auto_customer_activation
    and coalesce(auth.jwt()->'app_metadata'->>'role','')<>'admin'
    and not private.is_soula_admin() then
   raise exception 'Only an active administrator can change account role or status';
  end if;
 end if;
 return new;
end;
$function$;
