# Inhaltskarte

Automatisch erzeugt mit `werkstatt/werkzeuge/karte.py`. Stand: bee6897, 2026-12-01: Zu zweit 1017: weitere Tipps von Ruth (Tauranga, Waihi Beach, Paeroa)

Vorgehen: Abschnitt hier finden → `grep -n "<Titel>" index.html` → nur diesen Bereich lesen.

## `index.html` – Zu zweit 1018
1556 Zeilen, 115 KB.

**Bedien-Bereiche (HTML)**

- 305: `<section>` welcome – Willkommen
- 350: `<section>` karte – Karte
- 382: `<nav>` events – Anlässe
- 384: `<section>` hero – Aktueller Anlass
- 422: `<dialog>` dItem – Aufgabe bearbeiten
- 436: `<dialog>` dEv – Anlass
- 449: `<dialog>` dSet – Einstellungen
- 479: `<dialog>` dOrt – Ort
- 495: `<dialog>` dShare – Link teilen
- 751: `<section>` ${label}

**Abschnitte im Code** (Suchbegriff = Titel)

| Zeile | Abschnitt | Funktionen |
|---|---|---|
| 19–52 | Farben und Schriften |  |
| 52–68 | Kopf |  |
| 68–81 | Anlässe |  |
| 81–102 | Bühne: der aktuelle Anlass |  |
| 102–110 | Filter |  |
| 110–150 | Liste |  |
| 150–168 | Eingabe unten |  |
| 168–186 | Knöpfe, Felder |  |
| 186–199 | Blätter (Dialoge von unten) |  |
| 199–216 | Willkommen |  |
| 216–224 | Ansicht wechseln: Liste / Karte |  |
| 224–509 | Karte |  |
| 509–531 | Grundlagen | $, esc, uid, nowIso, makeCode, sha |
| 531–552 | Datum | todayStr, dayDiff, fmtDate, fmtStamp, countText |
| 552–585 | Zustand | other, nameOf, initial, saveLocal, liveEvents, liveTasks, evById, tasksOf, sortedEvents, nextEvent, ensureCur |
| 585–610 | lokale Änderungen | putTask, putEvent, addTasks |
| 610–622 | Server (Supabase-Funktionen) | rpc |
| 622–672 | Abgleich | pendingCount, syncSoon, sync, applyServer, setStatus |
| 672–689 | Live-Signal: „ich habe etwas geändert“ (Supabase Realtime Broadcast) | loadRealtime, ping |
| 689–781 | Zeichnen | avatar, whoLabel, isNew, render, renderEvents, renderHero, renderList, row, renderComposer, cycle |
| 781–850 | Bedienung | stampOn, grow, toast |
| 850–887 | Blatt: Aufgabe | segHtml, bindSeg, segVal, openItem |
| 887–913 | Blatt: Anlass | openEvent |
| 913–950 | Blatt: Einstellungen | shareLink, shareTo, copy |
| 950–1017 | Start: Link lesen, anlegen, beitreten | parseLink, keepHash, openList, start, askWho |
| 1017–1096 | Karte: Orte mit Kommentar | liveOrte, ortById, isNewOrt, gmapsUrl, mapsUrl, coord, putOrt, setView, renderTabs, loadLeaflet, initMap, pinIcon … +2 |
| 1096–1391 | Tipps von Freunden und empfohlene Routen | tipBy, cap, recBy, catOf, groupOf, whoKey, tabFilter, ortVisible, renderOrtTabs, renderTipFilter, migrateRuth, migrateEssen … +8 |
| 1391–1556 | Eingang aus Google Maps | parseGoogle, inNZ, importShared, renderOrte, openOrt, markSeen |
