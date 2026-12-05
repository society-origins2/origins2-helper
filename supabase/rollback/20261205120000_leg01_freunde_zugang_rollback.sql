-- =====================================================================
-- Rollback zu 20261205120000_leg01_freunde_zugang.sql  („fail closed“)
-- ---------------------------------------------------------------------
-- Schließt den Freunde-Zugang wieder vollständig, OHNE den alten,
-- öffentlichen Zustand herzustellen:
--   * keine Rechte für anon/authenticated auf Tabellen, View und RPCs
--   * öffentliche View wiki_fortschritt entfernt
--   * Policies "freunde lesen" entfernt
-- Daten, neue Spalten, die Freundesliste und die Funktionen bleiben erhalten
-- (keine Datenverluste). Den Auth-Hook vorher im Dashboard abschalten
-- (Authentication → Hooks), sonst lehnt er weiter neue Konten ab – das ist
-- unkritisch, weil fail closed.
-- Nur durch die Projektleitung ausführen.
-- =====================================================================
begin;
set local lock_timeout = '5s';

drop view if exists public.wiki_fortschritt;

drop policy if exists "freunde lesen" on public.wiki_pakete;
drop policy if exists "freunde lesen" on public.wiki_kommentare;
drop policy if exists "freunde lesen" on public.wiki_seiten;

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
