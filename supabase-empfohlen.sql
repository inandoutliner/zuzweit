-- Zu zweit 1012: Orte bekommen die Felder „empfohlen von“ und „Kategorie“ (z. B. Op Shop).
-- Einmal im Supabase SQL Editor ausführen (nach supabase-orte.sql und supabase-google.sql). Kann mehrfach laufen.

-- 1) Neue Spalten
alter table public.zz_orte add column if not exists empfohlen_von text;
alter table public.zz_orte add column if not exists kategorie text;

-- 2) Vorhandene Orte einmalig übernehmen: „Tipp von Mark: …“ im Kommentar → empfohlen von Mark,
--    „Op Shop“, „Second Hand“ usw. in Name oder Kommentar → Kategorie Op Shop. Schon gesetzte Werte bleiben.
update public.zz_orte
set empfohlen_von = initcap(substring(notiz from '(?i)tipp von ([[:alpha:]]+)'))
where empfohlen_von is null and notiz ~* 'tipp von [[:alpha:]]';

update public.zz_orte
set kategorie = 'opshop'
where kategorie is null
  and (coalesce(name, '') || ' ' || coalesce(notiz, '')) ~* '\mop[ -]?shops?\M|opportunity shop|second[ -]?hand|thrift|hospice shop|salvation army|\msalvos\M';

-- 3) zz_speichern speichert die beiden Felder mit (zz_laden liefert sie automatisch, es gibt alle Spalten zurück)
create or replace function public.zz_speichern(p_code text, p_anlaesse jsonb, p_aufgaben jsonb, p_namen jsonb default null, p_orte jsonb default null)
returns jsonb language plpgsql volatile security definer set search_path = public, extensions as $$
declare l uuid := public.zz_liste_id(p_code);
begin
  if l is null then
    raise exception 'Liste unbekannt' using errcode = 'P0002';
  end if;

  if p_namen is not null then
    update public.zz_listen set namen = p_namen where id = l;
  end if;

  insert into public.zz_anlaesse as z (id, liste, titel, datum, geloescht, geaendert)
  select x.id, l, left(x.titel, 120), x.datum, coalesce(x.geloescht, false), coalesce(x.geaendert, now())
  from jsonb_to_recordset(coalesce(p_anlaesse, '[]'::jsonb))
       as x(id uuid, titel text, datum date, geloescht boolean, geaendert timestamptz)
  where x.id is not null and x.titel is not null
  on conflict (id) do update set
    titel = excluded.titel, datum = excluded.datum, geloescht = excluded.geloescht, geaendert = excluded.geaendert
  where z.liste = l and excluded.geaendert >= z.geaendert;

  insert into public.zz_aufgaben as z (id, liste, anlass, text, gruppe, wer, von, erstellt, erledigt_von, erledigt_am, geloescht, geaendert, sort)
  select x.id, l, x.anlass, left(x.text, 500), coalesce(x.gruppe, 'erledigen'), coalesce(x.wer, 'wir'), x.von,
         coalesce(x.erstellt, now()), x.erledigt_von, x.erledigt_am, coalesce(x.geloescht, false),
         coalesce(x.geaendert, now()), coalesce(x.sort, 0)
  from jsonb_to_recordset(coalesce(p_aufgaben, '[]'::jsonb))
       as x(id uuid, anlass uuid, text text, gruppe text, wer text, von text, erstellt timestamptz,
            erledigt_von text, erledigt_am timestamptz, geloescht boolean, geaendert timestamptz, sort double precision)
  where x.id is not null and x.text is not null
  on conflict (id) do update set
    anlass = excluded.anlass, text = excluded.text, gruppe = excluded.gruppe, wer = excluded.wer,
    erledigt_von = excluded.erledigt_von, erledigt_am = excluded.erledigt_am,
    geloescht = excluded.geloescht, geaendert = excluded.geaendert, sort = excluded.sort
  where z.liste = l and excluded.geaendert >= z.geaendert;

  -- Orte. Ältere App-Versionen kennen empfohlen_von/kategorie nicht und schicken sie nicht mit:
  -- dann bleibt der gespeicherte Wert stehen ('' heißt „bewusst geleert“, null heißt „nicht mitgeschickt“).
  insert into public.zz_orte as z (id, liste, name, notiz, lat, lng, link, empfohlen_von, kategorie, von, erstellt, besucht_von, besucht_am, geloescht, geaendert)
  select x.id, l, left(x.name, 120), left(x.notiz, 1000), x.lat, x.lng,
         case when x.link ~* '^https://' then left(x.link, 2000) end,
         case when e.j ? 'empfohlen_von' then left(btrim(coalesce(x.empfohlen_von, '')), 40) end,
         case when e.j ? 'kategorie' then left(btrim(coalesce(x.kategorie, '')), 40) end,
         x.von, coalesce(x.erstellt, now()), x.besucht_von, x.besucht_am, coalesce(x.geloescht, false), coalesce(x.geaendert, now())
  from jsonb_array_elements(coalesce(p_orte, '[]'::jsonb)) as e(j)
  cross join lateral jsonb_to_record(e.j)
       as x(id uuid, name text, notiz text, lat double precision, lng double precision, link text,
            empfohlen_von text, kategorie text, von text, erstellt timestamptz,
            besucht_von text, besucht_am timestamptz, geloescht boolean, geaendert timestamptz)
  where x.id is not null and x.name is not null and x.lat between -90 and 90 and x.lng between -180 and 180
  on conflict (id) do update set
    name = excluded.name, notiz = excluded.notiz, lat = excluded.lat, lng = excluded.lng, link = excluded.link,
    empfohlen_von = coalesce(excluded.empfohlen_von, z.empfohlen_von),
    kategorie = coalesce(excluded.kategorie, z.kategorie),
    besucht_von = excluded.besucht_von, besucht_am = excluded.besucht_am,
    geloescht = excluded.geloescht, geaendert = excluded.geaendert
  where z.liste = l and excluded.geaendert >= z.geaendert;

  update public.zz_orte set empfohlen_von = nullif(empfohlen_von, ''), kategorie = nullif(kategorie, '')
  where liste = l and (empfohlen_von = '' or kategorie = '');

  return public.zz_laden(p_code);
end $$;

revoke execute on function public.zz_speichern(text, jsonb, jsonb, jsonb, jsonb) from public;
grant execute on function public.zz_speichern(text, jsonb, jsonb, jsonb, jsonb) to anon, authenticated;
notify pgrst, 'reload schema';
