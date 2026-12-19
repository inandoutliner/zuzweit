# Zu zweit

Geteilte To-do-Liste für zwei, als Web-App auf beiden iPhones. Beide tragen ein und haken ab, sortiert nach dem nächsten Anlass (z. B. „Vor dem Abflug“), innerhalb des Anlasses in Erledigen, Besorgen, Einpacken.

Online: https://inandoutliner.github.io/zuzweit/

- `index.html` – die ganze App
- `config.js` – Supabase-Adresse und öffentlicher Schlüssel (dasselbe Projekt wie Weihnachten)
- `supabase.sql` – Tabellen und Funktionen, einmal im Supabase SQL Editor ausführen
- `supabase-orte.sql` – Ergänzung für die Karte (ab 1003), danach einmal ausführen
- `supabase-google.sql` – Ergänzung für Google-Maps-Links (ab 1005), danach einmal ausführen
- `supabase-kurzbefehl.sql` – Speichern direkt aus dem Kurzbefehl (ab 1006), danach einmal ausführen
- `supabase-empfohlen.sql` – Felder „Empfohlen von“ und „Kategorie“ für Orte (ab 1012), danach einmal ausführen
- `supabase-beenhere.sql` – Feld „Was war hier cool?“ für „Been here“ (ab 1020), danach einmal ausführen
- `lib/leaflet/` – Kartenbibliothek Leaflet 1.9.4 (BSD-2-Clause, © Vladimir Agafonkin), liegt im Repo, damit sie offline läuft
- `sw.js` – hält die App offline verfügbar (Flugzeug, Camper)
- `camper/` – eigene Web-App „Camper“ (https://inandoutliner.github.io/zuzweit/camper/): Karte mit Freedom Camping, bezahlten Plätzen und Dumpingstationen aus OpenStreetMap (`camper/daten.json`, wöchentlich von der GitHub Action „Camper-Daten“ geholt), dazu Highlights am Straßenrand (`camper/highlights.json` von `camper/highlights-holen.mjs`: Sehenswertes höchstens 1,5 km von trunk/primary-Straßen, plus kuratierte Kult-Stopps als Sterne; die übrigen Punkte erst ab Zoom 9), offline gespeichert, Standort und Weg zur nächsten Dumpingstation (Route über OSRM, offline Luftlinie)

## So funktioniert's

- Jede Aufgabe gehört zu einem Anlass mit Datum oder zu „Irgendwann“. Oben steht der nächste Anlass mit Countdown.
- Zuständig: Ich, Du oder Beide (Kreis rechts antippen wechselt).
- „Neu von …“ markiert, was die andere Person seit dem letzten Öffnen eingetragen hat.
- Abhaken und Löschen lassen sich 5 Sekunden lang rückgängig machen.
- Ist ein Anlass vorbei, bietet die App an, offene Punkte zum nächsten Anlass zu verschieben.
- Ohne Netz werden Änderungen gesammelt und später abgeglichen (Anzeige oben rechts).

## Karte (ab 1003)

- Reiter „Karte“ oben: Neuseeland-Karte, Orte mit Name und Kommentar merken.
- Ort setzen: auf die Karte tippen, oben suchen (OpenStreetMap-Suche Nominatim, nur Neuseeland) oder „Mein Standort“.
- Pins: Blau = von mir, Pink = von der anderen Person, Gelb mit Haken = dort gewesen.
- Liste unter der Karte von Nord nach Süd, mit Abhaken („dort gewesen“) und „Hinfahren“ (öffnet Apple Karten).
- Kartenhintergrund: OpenStreetMap-Standardkarte (ohne Schlüssel; im Dunkelmodus per Filter abgedunkelt). Einmal angesehene Kacheln speichert die App für offline. CARTO (bis 1003) verlangt inzwischen einen API-Schlüssel.

## Tipps und Routen (ab 1009, Bedienleiste ab 1010 unter der Ortsliste)

- Knopf „Tipps von Helle & Mark übernehmen“ unter der Karte speichert 32 Spots aus den Empfehlungen als Orte. Kommentar beginnt mit „Tipp von Helle:“ bzw. „Tipp von Mark:“. Feste IDs, daher keine Doppelten, wenn beide iPhones übernehmen. Gelöschte Tipps kommen nicht wieder.
- Op Shops (ab 1013): Knopf „Op Shops übernehmen“ speichert 10 ausgesuchte Op Shops entlang Variante A und Napier → Carterton (Kategorie Op Shop, feste IDs, Daten in `OPSHOPS`). Die Pins liegen nur ungefähr im Ort; „Google Maps“ sucht den Laden per Name.
- Tipps von Ruth (ab 1014): 13 Orte im selben Knopf „Tipps … übernehmen“, olivgrüne Pins mit „R“. Bei Orten, die Helle schon empfohlen hat (Forgotten Highway, Waitomo, Wai-O-Tapu, Waikite Valley), ergänzt die App einmalig den Kommentar statt einen zweiten Pin zu setzen.
- Foodie-Spots (ab 1016, ab 1019 plus 5 Flat-White-Cafés in Auckland): Knopf „Foodie-Spots übernehmen“ speichert 20 Lokale entlang der Route (Kategorie Essen, Daten in `FOODIE`, Quellen Cuisine Good Food Guide 2025/26, NZ Herald, The Spinoff). Pins ungefähr, „Google Maps“ sucht per Name.
- Badestellen (ab 1021): Knopf „Badestellen übernehmen“ speichert 29 überwachte Badestellen an Seen, Flüssen und Stränden entlang Matamata → Rotorua → Taupō → Napier/Hastings → Carterton, dazu New Plymouth (Kategorie Baden, blau, eigener Reiter „Baden“, Daten in `BADEN`, Quelle LAWA „Can I swim here?“). Im Pin-Fenster führt „Wasser prüfen“ zur LAWA-Seite der Stelle (aktueller Status, Toxalgen). Kein SQL nötig.
- Reiter (ab 1013) über der Ortsliste: Liste (alle), Tipps (mit „Empfohlen von“), Essen, Shops (Op Shops). Sie filtern Karte und Liste, jedes iPhone merkt sich den Reiter. Ersetzen die frühere Zeile „Verbergen“.
- Tipps je Person ausblenden (ab 1018): Unter den Reitern steht die Zeile „Tipps von“ mit Helle, Mark, Ruth (und „Andere“, falls vorhanden). Antippen blendet die Tipps dieser Person in Karte und Liste aus (durchgestrichen) oder wieder ein, „Alle aus“/„Alle an“ schaltet alle auf einmal. Gilt in jedem Reiter, so zeigt „Liste“ mit „Alle aus“ nur die eigenen Orte. Jedes iPhone merkt sich die Auswahl.
- Kategorie Essen (ab 1013): rot mit „E“. Kategorie geht bei der Farbe vor dem Empfehler. Matakana Farmers Market, Leigh/Omaha Fish & Chips und Rotorua Nachtmarkt bekommen sie einmalig automatisch.
- Empfohlen von und Kategorie (ab 1012): Im Blatt „Ort“ gibt es die Felder „Empfohlen von“ (Vorschläge: Mark, Helle und alle schon benutzten Namen) und „Kategorie“ (Keine, Essen oder Op Shop). `supabase-empfohlen.sql` legt die Spalten an und übernimmt vorhandene Orte einmalig: „Tipp von …“ im Kommentar wird zu „Empfohlen von“, Op Shops werden an „Op Shop“, „Opportunity Shop“, „Second Hand“, „Thrift“, „Hospice Shop“ oder „Salvation Army“/„Salvos“ in Name oder Kommentar erkannt. Bis das Skript gelaufen ist, liest die App diese Angaben wie in 1011 aus Name und Kommentar.
- Farben: Empfohlen von Mark lila („M“), von Helle türkis („H“), Kategorie Op Shop braun („OS“), andere Empfehlungen grau. Dort gewesen bleibt gelb mit Haken. Unter der Karte erklärt die Zeile „Farben“ die Bedeutung, in der Liste steht ein Farbpunkt.
- „Routen“: Variante A (grün), Variante B (orange, gestrichelt), Napier → Fähre (rot) als Linien mit nummerierten Stopps. Gerade Linien zwischen den Stopps, nicht entlang der Straße. Daten fest im Code (`ROUTEN`), keine Datenbank-Änderung.

## New World: Einkaufsliste (ab 1020)

- Dritter Reiter oben „New World“: gemeinsame Einkaufsliste. Beide tragen ein und haken ab („Im Wagen“), Abgleich wie bei den Aufgaben.
- Mehrere Zeilen einfügen gibt mehrere Einträge. Steht etwas schon offen drauf, kommt es nicht doppelt; schon Gekauftes wandert wieder auf die Liste.
- „Gekaufte von der Liste nehmen“ räumt nach dem Einkauf auf (5 Sekunden rückgängig).
- Optional „Nach Bereich“: ordnet automatisch über Stichwörter (Deutsch und Englisch) in Obst & Gemüse, Brot, Fleisch & Fisch, Kühlregal, Vorrat, Snacks, Getränke, Tiefkühl, Drogerie & Haushalt, Sonstiges (Liste `BEREICHE`). Jedes iPhone merkt sich die Sortierung.
- Keine Datenbank-Änderung: Einträge sind Aufgaben mit der Gruppe `einkauf` ohne Anlass und tauchen in den Anlässen nicht auf.

## Been here (ab 1020)

- Reiter „Been here“ unter der Karte: alle Orte, an denen wir waren, neueste zuerst. Gelber Pin mit Haken.
- „Ich bin hier · eintragen“ nimmt den Standort des iPhones und schlägt den Namen über OpenStreetMap nach. Liegt ein gemerkter Ort im Umkreis von 150 m, bietet das Blatt an, stattdessen den abzuhaken.
- Nachtragen: auf die Karte tippen oder suchen, dann „Waren wir schon“ mit Datum. Abhaken in der Ortsliste öffnet dasselbe Blatt.
- „Was war hier cool?“ steht im Popup und in der Liste. Braucht `supabase-beenhere.sql` (Spalte `cool`).

## Google Maps (ab 1006)

Ziel: zwischen Zu zweit und der Google-Maps-App hin- und herspringen.

- **Zu zweit → Google Maps:** „Google Maps“ (Popup) bzw. „In Google Maps ansehen“ öffnen direkt die App (`comgooglemapsurl://` für gespeicherte Google-Links, sonst `comgooglemaps://?q=lat,lng`).
- **Google Maps → Zu zweit (Kurzbefehl, speichert im Hintergrund):** Kurzbefehle-App → + → Name „Zu zweit“ → ⓘ → „Im Share-Sheet anzeigen“. Aktionen:
  1. „Inhalt von URL abrufen“: URL = Wert 1 (Einstellungen → „1 · Adresse“), Methode POST, Header `apikey` = Wert 2, Anfragetext JSON mit Feld `p_text` (Text) = Wert 3 und direkt dahinter die Variable „Kurzbefehleingabe“.
  2. „Mitteilung anzeigen“ mit „Inhalt der URL“.
  Optional davor „Nach Eingabe fragen“ (Kommentar) und im JSON ein zweites Feld `p_notiz` mit „Angegebene Eingabe“.
- **Ohne Kurzbefehl:** Google Maps → Teilen → Kopieren, Link auf der Karte ins Suchfeld einfügen.
- Server: `zz_ort_aus_google` (supabase-kurzbefehl.sql) liest Code + Person aus dem Text, löst Kurzlinks über `zz_link_aufloesen` auf (supabase-google.sql, Erweiterung `http`), fällt sonst auf OpenStreetMap-Suche zurück und speichert nur Orte in Neuseeland.

## Daten und Zugriff

Die Daten liegen in Supabase (Tabellen `zz_listen`, `zz_anlaesse`, `zz_aufgaben`, `zz_orte`), nicht im Repo. Die Tabellen sind direkt nicht lesbar; die App spricht nur über die Funktionen `zz_anlegen`, `zz_laden`, `zz_speichern` und muss dabei den geheimen Listen-Code aus dem Link (`#k=…`) mitschicken. Gespeichert wird nur dessen SHA-256-Wert. Der Code steht im Teil hinter `#` und geht daher nicht an GitHub Pages.

Wer den Link hat, kann die Liste lesen und ändern. Namen stehen nur in der Datenbank, nicht im Repo.

Live-Abgleich: Nach einer Änderung schickt die App ein Signal über Supabase Realtime (Broadcast), das andere iPhone lädt dann neu. Zusätzlich gleicht sie alle 20 Sekunden und beim Öffnen ab.

Inhaltskarte für Änderungen: [KARTE.md](KARTE.md)
- Weitere Tipps von Ruth (ab 1017): Pluto Eatery, McLaren-Falls-Glühwürmchen, Toi Tauranga Art Gallery, Gather Cafe Papamoa, The Secret Garden Waihi Beach, Arkwrights Antiques Paeroa. Über „Tipps übernehmen“, Cafés als Kategorie Essen.
