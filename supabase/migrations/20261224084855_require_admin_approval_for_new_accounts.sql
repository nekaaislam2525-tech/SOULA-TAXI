-- New registrations remain restricted until an administrator approves the account and identity document.
alter table public.profiles alter column account_status set default 'pending';
