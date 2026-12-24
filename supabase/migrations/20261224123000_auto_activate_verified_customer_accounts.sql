create or replace function public.activate_soula_customer_account()
returns boolean language plpgsql security definer set search_path=''
as $function$
declare v_user uuid:=auth.uid(); v_verified boolean:=false; v_meta jsonb;
begin
 if v_user is null then raise exception 'Authentication required'; end if;
 select (u.email_confirmed_at is not null or u.phone_confirmed_at is not null),coalesce(u.raw_user_meta_data,'{}'::jsonb)
 into v_verified,v_meta from auth.users u where u.id=v_user;
 if not found or not coalesce(v_verified,false) then return false; end if;
 if coalesce(v_meta->>'account_type','customer')='driver' then return false; end if;
 if exists(select 1 from public.driver_profiles d where d.user_id=v_user) then return false; end if;
 update public.profiles p set account_status='active',updated_at=now()
 where p.id=v_user and p.account_role='customer' and p.account_status='pending'
 and length(trim(coalesce(p.full_name,'')))>=2
 and length(regexp_replace(coalesce(p.phone,''),'[^0-9]','','g'))>=8;
 return found;
end;
$function$;
revoke all on function public.activate_soula_customer_account() from public,anon;
grant execute on function public.activate_soula_customer_account() to authenticated;
