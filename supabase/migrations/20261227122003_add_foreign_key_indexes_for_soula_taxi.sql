-- Performance indexes for existing foreign-key columns.
-- These indexes do not change row-level security or application data.
create index if not exists idx_app_advertisements_created_by on public.app_advertisements(created_by);
create index if not exists idx_customer_identity_verifications_reviewed_by on public.customer_identity_verifications(reviewed_by);
create index if not exists idx_driver_subscription_payment_requests_driver_id on public.driver_subscription_payment_requests(driver_id);
create index if not exists idx_driver_subscription_payment_requests_plan_code on public.driver_subscription_payment_requests(plan_code);
create index if not exists idx_driver_subscription_payment_requests_reviewed_by on public.driver_subscription_payment_requests(reviewed_by);
create index if not exists idx_driver_subscription_plans_updated_by on public.driver_subscription_plans(updated_by);
create index if not exists idx_driver_subscription_settings_updated_by on public.driver_subscription_settings(updated_by);
create index if not exists idx_fare_settings_service_area_id on public.fare_settings(service_area_id);
create index if not exists idx_payments_customer_id on public.payments(customer_id);
create index if not exists idx_payments_ride_id on public.payments(ride_id);
create index if not exists idx_ride_events_actor_id on public.ride_events(actor_id);
create index if not exists idx_ride_offers_driver_id on public.ride_offers(driver_id);
create index if not exists idx_ride_ratings_customer_id on public.ride_ratings(customer_id);
create index if not exists idx_ride_ratings_driver_id on public.ride_ratings(driver_id);
create index if not exists idx_truck_offers_driver_id on public.truck_offers(driver_id);
create index if not exists idx_truck_requests_accepted_driver_id on public.truck_requests(accepted_driver_id);
create index if not exists idx_truck_requests_customer_id on public.truck_requests(customer_id);
create index if not exists idx_vehicles_driver_id on public.vehicles(driver_id);
