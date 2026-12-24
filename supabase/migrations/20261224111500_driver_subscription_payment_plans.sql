-- SOULA TAXI driver subscription payment plans and manual verification
alter table public.driver_subscriptions drop constraint if exists driver_subscriptions_plan_code_check;
alter table public.driver_subscriptions add constraint driver_subscriptions_plan_code_check
 check (plan_code = any (array['free','monthly','quarterly','half_yearly','yearly','lifetime']));

create table if not exists public.driver_subscription_plans (
  code text primary key check (code in ('monthly','quarterly','half_yearly','yearly','lifetime')),
  label text not null,
  duration_months integer,
  price_dzd numeric(12,2) not null default 0 check (price_dzd >= 0),
  is_active boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);
insert into public.driver_subscription_plans(code,label,duration_months,price_dzd,is_active) values
 ('monthly','شهري',1,0,true),
 ('quarterly','كل 3 أشهر',3,0,true),
 ('half_yearly','كل 6 أشهر',6,0,true),
 ('yearly','سنوي',12,0,true),
 ('lifetime','مدى الحياة',null,0,false)
on conflict(code) do nothing;

create table if not exists public.driver_subscription_payment_requests (
 id uuid primary key default gen_random_uuid(),
 driver_id uuid not null references public.driver_profiles(user_id) on delete cascade,
 plan_code text not null references public.driver_subscription_plans(code),
 amount_dzd numeric(12,2) not null check(amount_dzd >= 0),
 payment_method text not null check(payment_method in ('baridimob','ccp','cash')),
 transaction_reference text not null,
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 submitted_at timestamptz not null default now(),
 reviewed_at timestamptz,
 reviewed_by uuid references auth.users(id),
 admin_note text
);
alter table public.driver_subscription_plans enable row level security;
alter table public.driver_subscription_payment_requests enable row level security;
drop policy if exists driver_subscription_plans_read on public.driver_subscription_plans;
create policy driver_subscription_plans_read on public.driver_subscription_plans for select to authenticated using (is_active or exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.account_role='admin' and p.account_status='active'));
drop policy if exists driver_subscription_plans_admin_write on public.driver_subscription_plans;
create policy driver_subscription_plans_admin_write on public.driver_subscription_plans for all to authenticated using (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.account_role='admin' and p.account_status='active')) with check (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.account_role='admin' and p.account_status='active'));
drop policy if exists driver_subscription_payment_own_select on public.driver_subscription_payment_requests;
create policy driver_subscription_payment_own_select on public.driver_subscription_payment_requests for select to authenticated using (driver_id=(select auth.uid()));
drop policy if exists driver_subscription_payment_own_insert on public.driver_subscription_payment_requests;
create policy driver_subscription_payment_own_insert on public.driver_subscription_payment_requests for insert to authenticated with check (driver_id=(select auth.uid()) and status='pending' and reviewed_at is null and reviewed_by is null);
drop policy if exists driver_subscription_payment_admin_select on public.driver_subscription_payment_requests;
create policy driver_subscription_payment_admin_select on public.driver_subscription_payment_requests for select to authenticated using (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.account_role='admin' and p.account_status='active'));
drop policy if exists driver_subscription_payment_admin_update on public.driver_subscription_payment_requests;
create policy driver_subscription_payment_admin_update on public.driver_subscription_payment_requests for update to authenticated using (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.account_role='admin' and p.account_status='active')) with check (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.account_role='admin' and p.account_status='active'));
grant select on public.driver_subscription_plans to authenticated;
grant insert,select on public.driver_subscription_payment_requests to authenticated;
grant update on public.driver_subscription_plans,public.driver_subscription_payment_requests to authenticated;
