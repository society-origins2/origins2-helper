-- =====================================================================
-- LEG-01 Phase 2: Wiki-Sammelstelle nur für eingeladene Freunde
-- ---------------------------------------------------------------------
-- Ausführung NUR durch die Projektleitung, nach Review (ChatGPT) und
-- ausdrücklicher Freigabe. Vorher: Inventar (HQ, LEG-01 E1) ausführen und
-- die Definitionen der alten RPCs (Abschnitt E4) mit Abschnitt 6 unten
-- vergleichen. Läuft in EINER Transaktion; jeder Fehler rollt alles zurück.
--
-- Was diese Migration tut
--   1. Schema "freunde" (nicht über die API erreichbar) mit der
--      Freundesliste freunde.zugang (Discord-ID, Anzeigename, Rolle, aktiv).
--   2. Zugang wird LIVE geprüft: über die von Supabase Auth geschriebene,
--      vom Anbieter bestätigte Identität (auth.identities, provider =
--      'discord', provider_id = Discord-ID) – nie über user_metadata oder
--      einen Anzeigenamen. Entzug (aktiv = false) wirkt sofort.
--   3. Auth-Hook freunde.vor_kontoanlage: legt für Unbekannte gar kein
--      Konto an (nur Discord-Anmeldung, nur Discord-IDs aus der Liste).
--   4. RLS: wiki_pakete, wiki_kommentare, wiki_seiten nur für Freunde
--      lesbar; anon hat KEIN Recht mehr auf die Tabellen.
--   5. Öffentliche View wiki_fortschritt OHNE Namen und Freitexte
--      (nur pfad, status, ist_paket, geprueft).
--   6. RPCs neu: Identität und Name kommen aus dem Konto, Limits je Konto
--      atomar (Advisory Lock), Freigeben nur durch Bearbeiter oder Admin.
--      ALLE alten Signaturen/Overloads werden entfernt.
--   7. Selbstkontrolle der effektiven Rechte am Ende (Abbruch bei Abweichung).
--
-- Rollback: supabase/rollback/20261205120000_leg01_freunde_zugang_rollback.sql
-- (schließt wieder alles, „fail closed“; öffnet NICHT den alten Zustand).
-- =====================================================================
begin;
set local lock_timeout = '5s';

-- ---------------------------------------------------------------------
-- 1. Freundesliste
-- ---------------------------------------------------------------------
create schema freunde;
comment on schema freunde is 'o2h:leg01-phase2';   -- Markierung: Wiederanlauf/Rückweg prüfen darauf
revoke all on schema freunde from public, anon, authenticated;

create table freunde.zugang (
  discord_id   text primary key check (discord_id ~ '^[0-9]{15,21}$'),
  anzeigename  text not null check (char_length(btrim(anzeigename)) between 2 and 40),
  rolle        text not null default 'freund' check (rolle in ('freund', 'admin')),
  aktiv        boolean not null default true,
  erstellt     timestamptz not null default now()
);
comment on table freunde.zugang is 'LEG-01: eingeladene Freunde. Pflege nur durch die Projektleitung (Dashboard/SQL).';
revoke all on table freunde.zugang from public, anon, authenticated;
alter table freunde.zugang enable row level security;   -- keine Policies: nur Eigentümer/service_role

-- ---------------------------------------------------------------------
-- 2. Wer bin ich? (live, aus auth.identities)
-- ---------------------------------------------------------------------
create function public.freund_profil()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object('anzeigename', z.anzeigename, 'rolle', z.rolle)
  from auth.identities i
  join freunde.zugang z on z.discord_id = i.provider_id
  where i.user_id = auth.uid()
    and i.provider = 'discord'
    and z.aktiv
    and auth.role() = 'authenticated'
    and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
  limit 1
$$;
comment on function public.freund_profil() is 'LEG-01: {anzeigename, rolle} des angemeldeten Freundes oder NULL.';

create function public.ist_freund()
returns boolean
language sql stable security definer
set search_path = ''
as $$ select public.freund_profil() is not null $$;

revoke all on function public.freund_profil() from public, anon, authenticated;
revoke all on function public.ist_freund() from public, anon, authenticated;
grant execute on function public.freund_profil() to authenticated;
grant execute on function public.ist_freund() to authenticated;

-- Intern: Konto-ID, Name und Rolle für die RPCs (nicht über die API erreichbar)
create function freunde.ich(out user_id uuid, out anzeigename text, out rolle text)
language sql stable security definer
set search_path = ''
as $$
  select i.user_id, z.anzeigename, z.rolle
  from auth.identities i
  join freunde.zugang z on z.discord_id = i.provider_id
  where i.user_id = auth.uid()
    and i.provider = 'discord'
    and z.aktiv
    and auth.role() = 'authenticated'
    and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
  limit 1
$$;
revoke all on function freunde.ich() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 3. Auth-Hook "before user created": Unbekannte bekommen kein Konto
--    Eingang laut Supabase Auth: {"metadata": {...}, "user": {...}}.
--    app_metadata.provider setzt der Auth-Server selbst; bei OAuth stammen
--    user_metadata.provider_id/sub aus der Antwort von Discord (serverseitig).
--    Andere Anbieter (E-Mail, Telefon, anonym) werden immer abgelehnt –
--    dort wäre user_metadata vom Client frei wählbar.
-- ---------------------------------------------------------------------
create function freunde.vor_kontoanlage(event jsonb)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  anbieter text := event -> 'user' -> 'app_metadata' ->> 'provider';
  did      text := coalesce(event -> 'user' -> 'user_metadata' ->> 'provider_id',
                            event -> 'user' -> 'user_metadata' ->> 'sub');
begin
  if anbieter is distinct from 'discord'
     or did is null
     or not exists (select 1 from freunde.zugang z where z.discord_id = did and z.aktiv) then
    return jsonb_build_object('error', jsonb_build_object(
      'http_code', 403,
      'message', 'Kein Zugang – die Anmeldung ist nur für eingeladene Freunde.'));
  end if;
  return '{}'::jsonb;
end
$$;
revoke all on function freunde.vor_kontoanlage(jsonb) from public, anon, authenticated;
grant usage on schema freunde to supabase_auth_admin;
grant execute on function freunde.vor_kontoanlage(jsonb) to supabase_auth_admin;

-- ---------------------------------------------------------------------
-- 4. Tabellen: Konto-Bezug, RLS, Rechte
-- ---------------------------------------------------------------------
alter table public.wiki_pakete     add column if not exists bearbeiter_id uuid references auth.users (id) on delete set null;
-- "seit" (Zeitpunkt der Übernahme) wie die alten RPCs pflegen; fehlt die Spalte, wird sie ergänzt
alter table public.wiki_pakete     add column if not exists seit timestamptz;
alter table public.wiki_kommentare add column if not exists autor_id      uuid references auth.users (id) on delete set null;
create index if not exists wiki_pakete_bearbeiter_id_idx on public.wiki_pakete (bearbeiter_id) where bearbeiter_id is not null;
create index if not exists wiki_kommentare_autor_zeit_idx on public.wiki_kommentare (autor_id, erstellt) where autor_id is not null;

alter table public.wiki_pakete     enable row level security;
alter table public.wiki_kommentare enable row level security;
alter table public.wiki_seiten     enable row level security;

-- alle bisherigen Policies der drei Tabellen entfernen (Namen sind unbekannt)
do $$
declare p record;
begin
  for p in select schemaname, tablename, policyname from pg_policies
           where schemaname = 'public' and tablename in ('wiki_pakete', 'wiki_kommentare', 'wiki_seiten')
  loop
    execute format('drop policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
  end loop;
end $$;

create policy "freunde lesen" on public.wiki_pakete     for select to authenticated using ((select public.ist_freund()));
create policy "freunde lesen" on public.wiki_kommentare for select to authenticated using ((select public.ist_freund()));
create policy "freunde lesen" on public.wiki_seiten     for select to authenticated using ((select public.ist_freund()));

revoke all on table public.wiki_pakete, public.wiki_kommentare, public.wiki_seiten from public, anon, authenticated;
grant select on table public.wiki_pakete, public.wiki_kommentare, public.wiki_seiten to authenticated;

do $$
declare s regclass;
begin
  for s in
    select d.objid::regclass from pg_depend d join pg_class c on c.oid = d.objid and c.relkind = 'S'
    where d.classid = 'pg_class'::regclass and d.deptype in ('a', 'i')
      and d.refobjid in ('public.wiki_kommentare'::regclass, 'public.wiki_pakete'::regclass, 'public.wiki_seiten'::regclass)
  loop
    execute format('revoke all on sequence %s from public, anon, authenticated', s);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 5. Öffentlicher Fortschritt ohne Namen (Projektleitungsentscheidung E3)
--    Nur Status-Felder, keine Bearbeiter, keine Freitexte, keine Daten.
-- ---------------------------------------------------------------------
create view public.wiki_fortschritt with (security_barrier = true) as
  select p.pfad,
         p.status,
         p.ist_paket,
         exists (select 1 from public.wiki_seiten s where s.pfad = p.pfad and s.geprueft is true) as geprueft
  from public.wiki_pakete p;
comment on view public.wiki_fortschritt is 'LEG-01: öffentlicher Fortschritt ohne Namen/Freitexte.';
revoke all on table public.wiki_fortschritt from public, anon, authenticated;
grant select on table public.wiki_fortschritt to anon, authenticated;

-- ---------------------------------------------------------------------
-- 6. RPCs: alte Signaturen entfernen, neue mit Identität aus dem Konto
-- ---------------------------------------------------------------------
do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p
           where p.pronamespace = 'public'::regnamespace
             and p.proname in ('claim_paket', 'release_paket', 'kommentar_senden')
  loop
    execute format('drop function %s', f);
  end loop;
end $$;

-- Paket übernehmen. Antworten wie bisher: ok | vergeben | limit | fehler
create function public.claim_paket(p_pfad text)
returns text
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  ich record;
  st  text;
  n   int;
begin
  select * into ich from freunde.ich();
  if ich.user_id is null then
    raise exception 'kein Zugang' using errcode = '42501';
  end if;
  if p_pfad is null or char_length(p_pfad) > 300 then return 'fehler'; end if;
  -- je Konto serialisieren: Zählen und Übernehmen sind damit atomar
  perform pg_advisory_xact_lock(hashtextextended('o2h.claim:' || ich.user_id::text, 0));
  select count(*) into n from public.wiki_pakete where bearbeiter_id = ich.user_id and status = 'arbeit';
  if n >= 100 then return 'limit'; end if;               -- Sicherheitsgrenze, keine Bedienungsgrenze
  select status into st from public.wiki_pakete where pfad = p_pfad and ist_paket for update;
  if not found then return 'fehler'; end if;
  if st is distinct from 'offen' then return 'vergeben'; end if;
  update public.wiki_pakete
     set status = 'arbeit', bearbeiter = ich.anzeigename, bearbeiter_id = ich.user_id, seit = now()
   where pfad = p_pfad;
  return 'ok';
end
$$;

-- Paket freigeben: nur eigene Pakete; Admin darf alle (auch alte ohne Konto-Bezug)
create function public.release_paket(p_pfad text)
returns text
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  ich record;
  r   record;
begin
  select * into ich from freunde.ich();
  if ich.user_id is null then
    raise exception 'kein Zugang' using errcode = '42501';
  end if;
  select status, bearbeiter_id into r from public.wiki_pakete where pfad = p_pfad and ist_paket for update;
  if not found then return 'fehler'; end if;
  if r.status is distinct from 'arbeit' then return 'fehler'; end if;
  if r.bearbeiter_id is distinct from ich.user_id and ich.rolle <> 'admin' then return 'nicht_deins'; end if;
  update public.wiki_pakete
     set status = 'offen', bearbeiter = null, bearbeiter_id = null, seit = null
   where pfad = p_pfad;
  return 'ok';
end
$$;

-- Korrektur/Kommentar/Frage/Antwort. Antworten: ok | limit | ungueltig
create function public.kommentar_senden(p_pfad text, p_art text, p_stelle text, p_text text)
returns text
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  ich record;
  n   int;
  t   text := btrim(coalesce(p_text, ''));
  s   text := nullif(btrim(coalesce(p_stelle, '')), '');
begin
  select * into ich from freunde.ich();
  if ich.user_id is null then
    raise exception 'kein Zugang' using errcode = '42501';
  end if;
  if p_art is null or p_art not in ('korrektur', 'kommentar', 'frage') then return 'ungueltig'; end if;
  if char_length(t) < 3 or char_length(t) > 1000 then return 'ungueltig'; end if;
  if s is not null and char_length(s) > 600 then return 'ungueltig'; end if;
  if p_pfad is null or not exists (select 1 from public.wiki_seiten w where w.pfad = p_pfad) then return 'ungueltig'; end if;
  perform pg_advisory_xact_lock(hashtextextended('o2h.kommentar:' || ich.user_id::text, 0));
  select count(*) into n from public.wiki_kommentare
   where autor_id = ich.user_id and erstellt > now() - interval '1 day';
  if n >= 30 then return 'limit'; end if;
  insert into public.wiki_kommentare (pfad, art, stelle, name, text, autor_id)
  values (p_pfad, p_art, s, ich.anzeigename, t, ich.user_id);
  return 'ok';
end
$$;

revoke all on function public.claim_paket(text) from public, anon, authenticated;
revoke all on function public.release_paket(text) from public, anon, authenticated;
revoke all on function public.kommentar_senden(text, text, text, text) from public, anon, authenticated;
grant execute on function public.claim_paket(text) to authenticated;
grant execute on function public.release_paket(text) to authenticated;
grant execute on function public.kommentar_senden(text, text, text, text) to authenticated;

-- ---------------------------------------------------------------------
-- 7. Selbstkontrolle (Abbruch = alles zurück)
-- ---------------------------------------------------------------------
do $$
declare fehler text;
begin
  select string_agg(x, '; ') into fehler from (
    -- anon: keinerlei Tabellenrecht auf die drei Tabellen
    select format('anon %s %s', t, p) as x
    from unnest(array['public.wiki_kommentare', 'public.wiki_pakete', 'public.wiki_seiten']) t
    cross join unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) p
    where has_table_privilege('anon', t, p)
    union all
    -- anon: auch keine Spaltenrechte (has_table_privilege sieht Spalten-Grants nicht)
    select format('anon Spalte %s %s', t, p)
    from unnest(array['public.wiki_kommentare', 'public.wiki_pakete', 'public.wiki_seiten']) t
    cross join unnest(array['SELECT', 'INSERT', 'UPDATE', 'REFERENCES']) p
    where has_any_column_privilege('anon', t, p)
    union all
    select format('authenticated Spalte %s %s', t, p)
    from unnest(array['public.wiki_kommentare', 'public.wiki_pakete', 'public.wiki_seiten']) t
    cross join unnest(array['INSERT', 'UPDATE', 'REFERENCES']) p
    where has_any_column_privilege('authenticated', t, p)
    union all
    -- Positiv: was gehen MUSS
    select format('fehlt: authenticated SELECT %s', t)
    from unnest(array['public.wiki_kommentare', 'public.wiki_pakete', 'public.wiki_seiten']) t
    where not has_table_privilege('authenticated', t, 'SELECT')
    union all
    select format('fehlt: %s SELECT wiki_fortschritt', r) from unnest(array['anon', 'authenticated']) r
    where not has_table_privilege(r, 'public.wiki_fortschritt', 'SELECT')
    union all
    select format('fehlt: authenticated EXECUTE %s', f)
    from unnest(array['public.claim_paket(text)', 'public.release_paket(text)', 'public.kommentar_senden(text,text,text,text)',
                      'public.freund_profil()', 'public.ist_freund()']) f
    where to_regprocedure(f) is null or not has_function_privilege('authenticated', to_regprocedure(f), 'EXECUTE')
    union all
    -- RLS an und genau die eine Lese-Policy je Tabelle
    select format('RLS aus: %s', c.oid::regclass) from pg_class c
    where c.oid in ('public.wiki_kommentare'::regclass, 'public.wiki_pakete'::regclass, 'public.wiki_seiten'::regclass)
      and not c.relrowsecurity
    union all
    select format('Policies %s: %s', t, coalesce(string_agg(format('%s/%s/%s/%s', pol.policyname, pol.cmd, pol.roles, pol.permissive), ', '), 'keine'))
    from unnest(array['wiki_kommentare', 'wiki_pakete', 'wiki_seiten']) t
    left join pg_policies pol on pol.schemaname = 'public' and pol.tablename = t
    group by t
    having count(pol.policyname) <> 1
        or bool_or(pol.policyname <> 'freunde lesen' or pol.cmd <> 'SELECT' or pol.roles <> array['authenticated']::name[] or pol.permissive <> 'PERMISSIVE')
    union all
    select format('seit hat Typ %s', format_type(a.atttypid, a.atttypmod)) from pg_attribute a
    where a.attrelid = 'public.wiki_pakete'::regclass and a.attname = 'seit' and not a.attisdropped
      and a.atttypid not in ('timestamptz'::regtype, 'timestamp'::regtype)
    union all
    -- authenticated: nur SELECT (Zeilen über RLS)
    select format('authenticated %s %s', t, p)
    from unnest(array['public.wiki_kommentare', 'public.wiki_pakete', 'public.wiki_seiten']) t
    cross join unnest(array['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) p
    where has_table_privilege('authenticated', t, p)
    union all
    -- View: nur SELECT
    select format('%s wiki_fortschritt %s', r, p)
    from unnest(array['anon', 'authenticated']) r
    cross join unnest(array['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) p
    where has_table_privilege(r, 'public.wiki_fortschritt', p)
    union all
    -- Freundesliste: niemand außer Eigentümer/service_role
    select format('%s freunde.zugang', r) from unnest(array['anon', 'authenticated', 'supabase_auth_admin']) r
    where has_table_privilege(r, 'freunde.zugang', 'SELECT') or has_table_privilege(r, 'freunde.zugang', 'INSERT')
       or has_table_privilege(r, 'freunde.zugang', 'UPDATE') or has_table_privilege(r, 'freunde.zugang', 'DELETE')
    union all
    select format('%s USAGE freunde', r) from unnest(array['anon', 'authenticated']) r
    where has_schema_privilege(r, 'freunde', 'USAGE')
    union all
    -- RPCs: anon nie; authenticated ja
    select format('anon EXECUTE %s', p.oid::regprocedure)
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname in ('claim_paket', 'release_paket', 'kommentar_senden', 'freund_profil', 'ist_freund')
      and has_function_privilege('anon', p.oid, 'EXECUTE')
    union all
    select format('anon/authenticated EXECUTE %s', p.oid::regprocedure)
    from pg_proc p
    where p.pronamespace = 'freunde'::regnamespace
      and (has_function_privilege('anon', p.oid, 'EXECUTE') or has_function_privilege('authenticated', p.oid, 'EXECUTE'))
    union all
    select 'Hook nicht ausführbar für supabase_auth_admin'
    where not has_function_privilege('supabase_auth_admin', 'freunde.vor_kontoanlage(jsonb)', 'EXECUTE')
    union all
    -- genau eine Signatur je RPC
    select format('Overloads %s: %s', proname, count(*))
    from pg_proc where pronamespace = 'public'::regnamespace
      and proname in ('claim_paket', 'release_paket', 'kommentar_senden')
    group by proname having count(*) <> 1
    union all
    -- SECURITY DEFINER ohne festen search_path
    select format('search_path fehlt: %s', p.oid::regprocedure)
    from pg_proc p
    where p.pronamespace in ('public'::regnamespace, 'freunde'::regnamespace) and p.prosecdef
      and p.proname in ('claim_paket', 'release_paket', 'kommentar_senden', 'freund_profil', 'ist_freund', 'ich', 'vor_kontoanlage')
      and not exists (select 1 from unnest(p.proconfig) c where c = 'search_path=""')
  ) q;
  if fehler is not null then
    raise exception 'Selbstkontrolle fehlgeschlagen: %', fehler;
  end if;
  raise notice 'LEG-01 Phase 2: Selbstkontrolle ok.';
end $$;

commit;
