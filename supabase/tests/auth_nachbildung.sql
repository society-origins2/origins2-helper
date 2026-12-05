-- Minimale Nachbildung der Supabase-Umgebung für SQL-Tests auf einer WEGWERF-Postgres-Instanz
-- (supabase/tests/leg01-sql.test.mjs). NUR lokal. Bildet nur nach, was die Migration braucht:
-- Rollen, auth.users/auth.identities und auth.uid()/auth.role()/auth.jwt() aus request.jwt.claims
-- (wie PostgREST sie setzt).
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin noinherit; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin noinherit; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin noinherit bypassrls; end if;
  if not exists (select 1 from pg_roles where rolname = 'supabase_auth_admin') then create role supabase_auth_admin nologin noinherit; end if;
end $$;
create schema if not exists auth;
grant usage on schema public to anon, authenticated, service_role;
create table if not exists auth.users (id uuid primary key, email text);
create table if not exists auth.identities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null,
  provider_id text not null,
  unique (provider, provider_id)
);
create or replace function auth.jwt() returns jsonb language sql stable as
  $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create or replace function auth.uid() returns uuid language sql stable as
  $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
create or replace function auth.role() returns text language sql stable as
  $$ select auth.jwt() ->> 'role' $$;
grant usage on schema auth to anon, authenticated, supabase_auth_admin;
grant execute on all functions in schema auth to anon, authenticated, supabase_auth_admin;
