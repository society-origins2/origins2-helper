-- =====================================================================
-- Wiederanlauf nach dem Rollback zu 20261205120000_leg01_freunde_zugang.sql
-- ---------------------------------------------------------------------
-- Öffnet den Freunde-Zugang wieder so, wie die Migration ihn eingerichtet hat
-- (Policies „freunde lesen“, öffentliche View ohne Namen, Rechte für Freunde),
-- nachdem der Rollback ihn geschlossen hat. Die Migration selbst darf NICHT
-- erneut eingespielt werden (sie bricht ab, weil das Schema freunde existiert).
--
-- Läuft nur, wenn
--   * die Phase-2-Migration eingespielt war (Markierung am Schema freunde),
--   * alle Funktionen mit genau den erwarteten Signaturen vorhanden sind,
--   * der Zugang wirklich geschlossen ist (keine View, keine Policies).
-- Sonst Abbruch, nichts geändert. Am Ende dieselbe Selbstkontrolle wie die Migration.
-- Danach den Auth-Hook wieder einschalten (README, Schritt „Hook“), BEVOR Discord/Signup
-- wieder geöffnet werden.
-- Nur durch die Projektleitung ausführen, nach Freigabe.
-- =====================================================================
begin;
set local lock_timeout = '5s';

do $$
declare fehlt text;
begin
  if not exists (select 1 from pg_namespace n where n.nspname = 'freunde'
                 and obj_description(n.oid, 'pg_namespace') = 'o2h:leg01-phase2') then
    raise exception 'Wiederanlauf abgebrochen: Phase-2-Migration ist nicht eingespielt (Markierung am Schema freunde fehlt).';
  end if;
  select string_agg(f, ', ') into fehlt
  from unnest(array['freunde.zugang']) f where to_regclass(f) is null;
  if fehlt is not null then raise exception 'Wiederanlauf abgebrochen: fehlt %', fehlt; end if;
  select string_agg(f, ', ') into fehlt
  from unnest(array['freunde.ich()', 'freunde.vor_kontoanlage(jsonb)', 'public.freund_profil()', 'public.ist_freund()',
                    'public.claim_paket(text)', 'public.release_paket(text)', 'public.kommentar_senden(text,text,text,text)']) f
  where to_regprocedure(f) is null;
  if fehlt is not null then raise exception 'Wiederanlauf abgebrochen: Funktionen fehlen: %', fehlt; end if;
  if (select count(*) from pg_proc where pronamespace = 'public'::regnamespace
      and proname in ('claim_paket', 'release_paket', 'kommentar_senden')) <> 3 then
    raise exception 'Wiederanlauf abgebrochen: unerwartete Überladungen von claim_paket/release_paket/kommentar_senden.';
  end if;
  if to_regclass('public.wiki_fortschritt') is not null then
    raise exception 'Wiederanlauf abgebrochen: Zugang ist nicht geschlossen (View wiki_fortschritt existiert).';
  end if;
  select string_agg(format('%s: %s', tablename, policyname), ', ') into fehlt from pg_policies
  where schemaname = 'public' and tablename in ('wiki_pakete', 'wiki_kommentare', 'wiki_seiten');
  if fehlt is not null then
    raise exception 'Wiederanlauf abgebrochen: unerwartete Policies vorhanden (%). Erst klären.', fehlt;
  end if;
end $$;

-- RLS (bleibt nach dem Rollback an; hier zur Sicherheit erneut)
alter table public.wiki_pakete     enable row level security;
alter table public.wiki_kommentare enable row level security;
alter table public.wiki_seiten     enable row level security;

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

create view public.wiki_fortschritt with (security_barrier = true) as
  select p.pfad,
         p.status,
         p.ist_paket,
         exists (select 1 from public.wiki_seiten s where s.pfad = p.pfad and s.geprueft is true) as geprueft
  from public.wiki_pakete p;
comment on view public.wiki_fortschritt is 'LEG-01: öffentlicher Fortschritt ohne Namen/Freitexte.';
revoke all on table public.wiki_fortschritt from public, anon, authenticated;
grant select on table public.wiki_fortschritt to anon, authenticated;


revoke all on function public.freund_profil() from public, anon, authenticated;
revoke all on function public.ist_freund() from public, anon, authenticated;
grant execute on function public.freund_profil() to authenticated;
grant execute on function public.ist_freund() to authenticated;
revoke all on function public.claim_paket(text) from public, anon, authenticated;
revoke all on function public.release_paket(text) from public, anon, authenticated;
revoke all on function public.kommentar_senden(text, text, text, text) from public, anon, authenticated;
grant execute on function public.claim_paket(text) to authenticated;
grant execute on function public.release_paket(text) to authenticated;
grant execute on function public.kommentar_senden(text, text, text, text) to authenticated;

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
  raise notice 'LEG-01 Phase 2: Wiederanlauf ok, Selbstkontrolle ok.';
end $$;

commit;
