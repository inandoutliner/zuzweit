// Holt Stellplätze und Dumpingstationen in Neuseeland aus OpenStreetMap (Overpass)
// und schreibt sie kompakt nach camper/daten.json. Läuft in der GitHub Action „Camper-Daten“.
// Freedom = Platz ohne Gebühr (fee=no). Bezahlt = alle anderen Plätze (auch ohne Angabe).
// Dump = amenity=sanitary_dump_station, oder ein Ort mit sanitary_dump_station=yes.
import { writeFileSync } from 'node:fs';

const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const QUERY = `[out:json][timeout:180];
area["ISO3166-1"="NZ"][admin_level=2]->.nz;
(
  nwr["amenity"="sanitary_dump_station"](area.nz);
  nwr["sanitary_dump_station"]["sanitary_dump_station"!="no"](area.nz);
  nwr["tourism"~"^(camp_site|caravan_site)$"](area.nz);
);
out center tags;`;
const KEEP = ['name', 'operator', 'fee', 'charge', 'toilets', 'drinking_water', 'water_point', 'shower', 'power_supply', 'opening_hours',
  'website', 'contact:website', 'phone', 'contact:phone', 'description', 'sanitary_dump_station', 'sanitary_dump_station:fee', 'self_contained',
  'camp_site:self_contained', 'maxstay', 'tourism', 'amenity', 'capacity'];

function classify(t) {
  const out = [];
  if (t.access === 'private' || t.access === 'no') return out;
  if (t.amenity === 'sanitary_dump_station' || (t.sanitary_dump_station && t.sanitary_dump_station !== 'no')) out.push('dump');
  if (t.tourism === 'camp_site' || t.tourism === 'caravan_site') {
    const noCars = t.backcountry === 'yes' || t.motorhome === 'no' || (t.caravans === 'no' && t.tourism === 'camp_site');
    if (!noCars) out.push(t.fee === 'no' ? 'frei' : 'paid');
  }
  return out;
}

let json, last;
// Overpass-Server sind oft überlastet: bis zu 4 Runden über alle Server, mit Pause dazwischen
for (let runde = 0; runde < 4 && !json; runde++) {
if (runde) await new Promise((ok) => setTimeout(ok, 45000));
for (const url of OVERPASS) {
  try {
    const r = await fetch(url, { method: 'POST', body: new URLSearchParams({ data: QUERY }), headers: { 'User-Agent': 'zuzweit-camper/1 (github.com/inandoutliner/zuzweit)' } });
    const text = await r.text();
    if (!r.ok) throw new Error(`${url}: HTTP ${r.status} ${text.slice(0, 200)}`);
    json = JSON.parse(text);
    if (json.remark) throw new Error(`${url}: ${json.remark}`);
    break;
  } catch (e) { last = e; console.error(String(e).slice(0, 300)); json = null; }
}
}
if (!json) throw last;

const items = [];
for (const e of json.elements || []) {
  const t = e.tags || {}; const lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon;
  if (lat == null || lon == null) continue;
  const cats = classify(t); if (!cats.length) continue;
  const k = {}; for (const n of KEEP) if (t[n]) k[n] = t[n];
  items.push({ id: e.type[0] + e.id, lat: +lat.toFixed(5), lon: +lon.toFixed(5), cats, t: k });
}
items.sort((a, b) => a.id.localeCompare(b.id));
const n = { frei: 0, paid: 0, dump: 0 }; for (const it of items) for (const c of it.cats) n[c]++;
if (n.dump < 50 || n.frei + n.paid < 300) throw new Error('Zu wenige Orte, Daten nicht übernommen: ' + JSON.stringify(n));
writeFileSync(new URL('./daten.json', import.meta.url), JSON.stringify({ stand: new Date().toISOString().slice(0, 10), quelle: 'OpenStreetMap-Mitwirkende, ODbL', items }));
console.log('daten.json:', items.length, 'Orte', JSON.stringify(n));
