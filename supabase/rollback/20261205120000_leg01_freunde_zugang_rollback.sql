-- =====================================================================
-- Rollback zu 20261205120000_leg01_freunde_zugang.sql  („fail closed“)
-- ---------------------------------------------------------------------
-- Schließt den Freunde-Zugang wieder vollständig, OHNE den alten,
-- öffentlichen Zustand herzustellen:
--   * keine Rechte für anon/authenticated auf Tabellen, View und RPCs
--   * öffentliche View wiki_fortschritt entfernt
--   * alle Policies der drei Tabellen entfernt
-- Daten, neue Spalten, die Freundesliste und die Funktionen bleiben erhalten
-- (keine Datenverluste). Den Auth-Hook vorher im Dashboard abschalten
-- (Authentication → Hooks), sonst lehnt er weiter neue Konten ab – das ist
-- unkritisch, weil fail closed.
-- Nur durch die Projektleitung ausführen.
-- =====================================================================
-- Zurück zum offenen Zustand danach NUR mit
-- 20261205120000_leg01_freunde_zugang_wiederanlauf.sql (nicht die Migration erneut).
begin;
set local lock_timeout = '5s';

do $$ begin
  if not exists (select 1 from pg_namespace n where n.nspname = 'freunde'
                 and obj_description(n.oid, 'pg_namespace') = 'o2h:leg01-phase2') then
    raise exception 'Rollback abgebrochen: Phase-2-Migration ist nicht eingespielt (Markierung am Schema freunde fehlt).';
  end if;
end $$;

drop view if exists public.wiki_fortschritt;

-- alle Policies der drei Tabellen (wie die Migration): ohne Rechte wirken sie ohnehin nicht,
-- und der Wiederanlauf startet so von einem eindeutigen Stand
do $$
declare p record;
begin
  for p in select schemaname, tablename, policyname from pg_policies
           where schemaname = 'public' and tablename in ('wiki_pakete', 'wiki_kommentare', 'wiki_seiten')
  loop
    execute format('drop policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
  end loop;
end $$;

revoke all on table public.wiki_pakete, public.wiki_kommentare, public.wiki_seiten from public, anon, authenticated;

do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p
           where p.pronamespace = 'public'::regnamespace
             and p.proname in ('claim_paket', 'release_paket', 'kommentar_senden', 'freund_profil', 'ist_freund')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
end $$;

do $$
declare rest text;
begin
  select string_agg(x, '; ') into rest from (
    select format('%s %s %s', r, t, p) as x
    from unnest(array['public.wiki_kommentare', 'public.wiki_pakete', 'public.wiki_seiten']) t
    cross join unnest(array['anon', 'authenticated']) r
    cross join unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) p
    where has_table_privilege(r, t, p)
    union all
    select format('%s Spalte %s %s', r, t, p)
    from unnest(array['public.wiki_kommentare', 'public.wiki_pakete', 'public.wiki_seiten']) t
    cross join unnest(array['anon', 'authenticated']) r
    cross join unnest(array['SELECT', 'INSERT', 'UPDATE', 'REFERENCES']) p
    where has_any_column_privilege(r, t, p)
    union all
    select 'View wiki_fortschritt existiert noch' where to_regclass('public.wiki_fortschritt') is not null
    union all
    select format('Policy %s: %s', tablename, policyname) from pg_policies
    where schemaname = 'public' and tablename in ('wiki_pakete', 'wiki_kommentare', 'wiki_seiten')
    union all
    select format('%s EXECUTE %s', r, p.oid::regprocedure)
    from pg_proc p cross join unnest(array['anon', 'authenticated']) r
    where p.pronamespace = 'public'::regnamespace
      and p.proname in ('claim_paket', 'release_paket', 'kommentar_senden', 'freund_profil', 'ist_freund')
      and has_function_privilege(r, p.oid, 'EXECUTE')
  ) q;
  if rest is not null then raise exception 'Rollback-Kontrolle fehlgeschlagen: %', rest; end if;
  raise notice 'Rollback ok: Freunde-Zugang geschlossen.';
end $$;

commit;
