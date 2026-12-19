// Holt „Highlights am Straßenrand“ (Roadside Attractions) in Neuseeland aus OpenStreetMap (Overpass)
// und schreibt sie nach camper/highlights.json. Läuft in der GitHub Action „Camper-Daten“.
// Auswahl: benannte Museen, Sehenswürdigkeiten, Aussichtspunkte, Wasserfälle und bekannte Kunstwerke/Denkmäler
// höchstens 1,5 km von einer Fernstraße (trunk/primary, in NZ meist State Highways). Dazu eine kuratierte
// Liste bekannter Kult-Stopps („top“), die auf der Karte größer erscheinen und einen deutschen Text haben.
import { writeFileSync } from 'node:fs';

const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const NAEHE = 1500; // Meter zur Straße: ein Abstecher, kein Tagesausflug

// Kult-Stopps: Name in OSM (Regex), ungefähre Lage als Rückfall, kurzer Text. Wird beim Holen auf den OSM-Punkt gezogen.
const TOP = [
  { q: 'Timber Museum', lat: -38.066, lon: 175.787, name: 'NZ Timber Museum', ort: 'Putaruru', txt: 'Alte Sägewerksmaschinen, Dampfloks und Pionierhäuser im Freigelände, direkt am SH1.' },
  { q: 'Carrot', lat: -39.42004, lon: 175.40372, name: 'Big Carrot', ort: 'Ohakune', txt: 'Die 7,5 m hohe Riesenkarotte am Ortseingang, Ohakune ist das Karottenzentrum Neuseelands.' },
  { q: 'Shearer', lat: -38.335, lon: 175.162, name: 'Big Shearer', ort: 'Te Kuiti', txt: 'Der 7,5 m große Schafscherer, Te Kuiti nennt sich „Shearing Capital of the World“.' },
  { q: 'Big Sheep|Big Dog', lat: -37.97705, lon: 175.75664, name: 'Wellblech-Schaf und -Hund', ort: 'Tīrau', txt: 'Riesiges Schaf und Hütehund aus Wellblech, darin die Touristeninfo. Ganz Tīrau ist voller Wellblech-Figuren.' },
  { q: 'Gumboot', lat: -39.677, lon: 175.797, name: 'Golden Gumboot', ort: 'Taihape', txt: 'Der riesige Wellblech-Gummistiefel der „Gumboot Capital“ am SH1.' },
  { q: 'L ?& ?P|Bottle', lat: -37.373, lon: 175.673, name: 'L&P-Flasche', ort: 'Paeroa', txt: 'Die 7 m hohe Flasche der Kultlimonade „Lemon & Paeroa“, die hier erfunden wurde.' },
  { q: 'Hundertwasser', lat: -35.381, lon: 174.066, name: 'Hundertwasser-Toiletten', ort: 'Kawakawa', txt: 'Die bunten öffentlichen Toiletten von Friedensreich Hundertwasser, mitten an der Hauptstraße.' },
  { q: 'Kiwifruit|Kiwi360', lat: -37.78238, lon: 176.32234, name: 'Big Kiwifruit', ort: 'Te Puke', txt: 'Die riesige Kiwi-Scheibe am SH2, mitten im Anbaugebiet der Kiwifrucht.' },
  { q: 'Kauri Museum', lat: -36.129, lon: 174.184, name: 'Kauri Museum', ort: 'Matakohe', txt: 'Riesige Kauri-Stämme, Sägewerk und Kauriharz, eines der besten Museen im Norden.' },
  { q: 'Pumphouse', lat: -37.38941, lon: 175.84336, name: 'Cornish Pumphouse', ort: 'Waihi', txt: 'Ruine des Pumpenhauses über der riesigen Martha-Goldmine, mit Blick in die Grube.' },
  { q: 'Huka', lat: -38.649, lon: 176.090, name: 'Huka Falls', ort: 'Taupō', txt: 'Der Waikato zwängt sich türkisblau durch eine enge Schlucht, 5 Minuten vom Parkplatz.' },
  { q: 'Trout', lat: -46.098, lon: 168.945, name: 'Big Trout', ort: 'Gore', txt: 'Die riesige Forelle der „Brown Trout Capital of the World“.' },
  { q: 'Salmon', lat: -43.752, lon: 172.024, name: 'Big Salmon', ort: 'Rakaia', txt: 'Der 12 m lange Lachs am SH1, Rakaia nennt sich Lachshauptstadt.' },
  { q: 'Fruit', lat: -45.046, lon: 169.198, name: 'Giant Fruit', ort: 'Cromwell', txt: 'Die riesige Obstskulptur am Ortseingang, Zeichen des Obstanbaus in Central Otago.' },
  { q: 'Steampunk', lat: -45.100, lon: 170.971, name: 'Steampunk HQ', ort: 'Ōamaru', txt: 'Schräges Steampunk-Museum mit Lokomotive vor der Tür, gleich am Hafenviertel.' },
  { q: 'Moeraki Boulders|Koutu', lat: -45.345, lon: 170.827, name: 'Moeraki Boulders', ort: 'Moeraki', txt: 'Riesige runde Steinkugeln am Strand, wenige Minuten vom SH1.' },
  { q: 'Pancake|Punakaiki', lat: -42.114, lon: 171.327, name: 'Pancake Rocks', ort: 'Punakaiki', txt: 'Geschichtete Kalkfelsen mit Blowholes, ein kurzer Rundweg direkt am SH6.' },
  { q: 'Good Shepherd', lat: -44.005, lon: 170.482, name: 'Church of the Good Shepherd', ort: 'Tekapo', txt: 'Die kleine Steinkirche am türkisen Lake Tekapo.' },
  { q: 'Huntaway|Dog', lat: -39.937, lon: 175.568, name: 'Huntaway-Statue', ort: 'Hunterville', txt: 'Denkmal für den Hütehund Huntaway am SH1.' },
  { q: 'Viking', lat: -40.20201, lon: 176.10171, name: 'Wikinger', ort: 'Dannevirke', txt: 'Der Wikinger erinnert an die dänischen Siedler, die den Ort gegründet haben.' },
  { q: 'Kiwi', lat: -40.646, lon: 175.708, name: 'Big Kiwi', ort: 'Eketāhuna', txt: 'Der riesige Kiwi am SH2 im verschlafenen Eketāhuna.' },
  { q: 'Doughnut', lat: -43.338, lon: 171.928, name: 'Springfield Doughnut', ort: 'Springfield', txt: 'Der riesige rosa Simpsons-Donut am SH73, auf dem Weg zum Arthur’s Pass.' },
  { q: 'Pukaha|Mount Bruce', lat: -40.72111, lon: 175.63987, name: 'Pūkaha National Wildlife Centre', ort: 'Mount Bruce', txt: 'Kiwis und Kākā sehen, direkt am SH2 zwischen Masterton und Eketāhuna.' },
];

// Overpass schafft „around“ über alle Fernstraßen nicht in der Zeit. Deshalb zwei schnelle Abfragen:
// Kandidaten (plus Kult-Stopps, erst Umkreis, dann Name: sonst durchsucht Overpass alle Namen weltweit) und die Straßengeometrie; den Abstand rechnet das Skript selbst.
const Q_ORTE = `[out:json][timeout:240];
area["ISO3166-1"="NZ"][admin_level=2]->.nz;
(
  nwr["tourism"~"^(museum|attraction|viewpoint)$"]["name"](area.nz);
  nwr["natural"="waterfall"]["name"](area.nz);
  nwr["tourism"="artwork"]["name"](area.nz);
  nwr["historic"]["name"]["wikidata"](area.nz);
${TOP.map((t, i) => `  nwr(around:4000,${t.lat},${t.lon})->.t${i}; nwr.t${i}["name"~"${t.q}",i];`).join('\n')}
);
out center tags;`;
const Q_STRASSEN = `[out:json][timeout:240];
area["ISO3166-1"="NZ"][admin_level=2]->.nz;
way["highway"~"^(trunk|primary)$"](area.nz);
out skel geom;`;

const KEEP = ['name', 'website', 'contact:website', 'phone', 'contact:phone', 'opening_hours', 'fee', 'charge', 'description', 'wikipedia', 'operator'];

function art(t) {
  if (t.tourism === 'museum') return 'museum';
  if (t.natural === 'waterfall' || t.waterway === 'waterfall') return 'wasser';
  if (t.tourism === 'viewpoint') return 'aussicht';
  if (t.tourism === 'artwork') return 'kunst';
  if (t.historic) return 'geschichte';
  return 'attraktion';
}
// Nur echte Sehenswürdigkeiten, nicht alles Benannte aus dem Umkreis der Kult-Stopps (Straßen, Läden, Motels)
const sehenswert = (t) => /^(museum|attraction|viewpoint|artwork)$/.test(t.tourism || '') || t.natural === 'waterfall' || !!(t.historic && t.wikidata);
// Was bleibt: alles Benannte außer Kunstwerken, Denkmälern und Allerwelts-Attraktionen ohne Wikipedia
function behalten(t) {
  if (t.access === 'private' || t.access === 'no') return false;
  const wiki = t.wikipedia || t.wikidata;
  if (t.tourism === 'artwork') return !!wiki || /\b(big|giant)\b/i.test(t.name);
  if (t.historic && !t.tourism) return !!wiki && !/^(memorial|grave|tomb|boundary_stone|milestone|wayside_cross)$/.test(t.historic);
  if (/^(playground|zoo)$/.test(t.leisure || '')) return false;
  return true;
}

async function overpass(query) {
  let last;
  // Overpass-Server sind oft überlastet: bis zu 3 Runden über alle Server, mit Pause dazwischen
  for (let runde = 0; runde < 3; runde++) {
    if (runde) await new Promise((ok) => setTimeout(ok, 45000));
    for (const url of OVERPASS) {
      try {
        const r = await fetch(url, { method: 'POST', body: new URLSearchParams({ data: query }), headers: { 'User-Agent': 'zuzweit-camper/1 (github.com/inandoutliner/zuzweit)' } });
        const text = await r.text();
        if (!r.ok) throw new Error(`${url}: HTTP ${r.status} ${text.slice(0, 200)}`);
        if (!text.startsWith('{')) throw new Error(`${url}: keine JSON-Antwort ${text.slice(0, 200)}`);
        const j = JSON.parse(text);
        if (j.remark && /error|timed out/i.test(j.remark)) throw new Error(`${url}: ${j.remark}`);
        return j;
      } catch (e) { last = e; console.error(String(e).slice(0, 300)); }
    }
  }
  throw last;
}
const json = await overpass(Q_ORTE);
const strassen = await overpass(Q_STRASSEN);

// Straßenabschnitte in ein Gitter (ca. 2 km) sortieren, damit der Abstand schnell geht
const ZELLE = 0.02, gitter = new Map();
const zk = (la, lo) => Math.floor(la / ZELLE) + ':' + Math.floor(lo / ZELLE);
let abschnitte = 0;
for (const w of strassen.elements || []) {
  const g = w.geometry || [];
  for (let i = 1; i < g.length; i++) {
    const a = g[i - 1], b = g[i]; abschnitte++;
    for (let la = Math.floor(Math.min(a.lat, b.lat) / ZELLE); la <= Math.floor(Math.max(a.lat, b.lat) / ZELLE); la++)
      for (let lo = Math.floor(Math.min(a.lon, b.lon) / ZELLE); lo <= Math.floor(Math.max(a.lon, b.lon) / ZELLE); lo++) {
        const k = la + ':' + lo; if (!gitter.has(k)) gitter.set(k, []); gitter.get(k).push([a.lat, a.lon, b.lat, b.lon]);
      }
  }
}
if (abschnitte < 50000) throw new Error('Zu wenige Straßenabschnitte: ' + abschnitte);
function zurStrasse(lat, lon) { // Meter zum nächsten Abschnitt, Infinity wenn keiner in der Nähe
  const kx = 111320 * Math.cos(lat * Math.PI / 180), ky = 110540; let best = Infinity;
  const la0 = Math.floor(lat / ZELLE), lo0 = Math.floor(lon / ZELLE);
  for (let la = la0 - 1; la <= la0 + 1; la++) for (let lo = lo0 - 1; lo <= lo0 + 1; lo++) {
    for (const [a1, o1, a2, o2] of gitter.get(la + ':' + lo) || []) {
      const ax = (o1 - lon) * kx, ay = (a1 - lat) * ky, bx = (o2 - lon) * kx, by = (a2 - lat) * ky;
      const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
      const t = l2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2)) : 0;
      best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
    }
  }
  return best;
}

const pos = (e) => ({ lat: e.lat ?? e.center?.lat, lon: e.lon ?? e.center?.lon });
const dist = (a, b) => { const r = Math.PI / 180, x = (b.lon - a.lon) * r * Math.cos((a.lat + b.lat) / 2 * r), y = (b.lat - a.lat) * r; return 6371000 * Math.hypot(x, y); };
const all = new Map();
for (const e of json.elements || []) { const p = pos(e); if (p.lat != null && p.lon != null) all.set(e.type[0] + e.id, { e, ...p }); }

const items = new Map();
for (const [id, { e, lat, lon }] of all) {
  const t = e.tags || {}; if (!t.name || !sehenswert(t) || !behalten(t) || zurStrasse(lat, lon) > NAEHE) continue;
  const k = {}; for (const n of KEEP) if (t[n]) k[n] = t[n];
  items.set(id, { id, lat: +lat.toFixed(5), lon: +lon.toFixed(5), art: art(t), t: k });
}

// Kult-Stopps auf den nächsten passenden OSM-Punkt ziehen, sonst die hinterlegte Lage nehmen
const ohne = [];
for (const top of TOP) {
  const re = new RegExp(top.q, 'i');
  let best = null, bd = 2500; // weiter weg ist es meist etwas anderes mit ähnlichem Namen
  for (const [id, x] of all) { const n = x.e.tags?.name; if (!n || !re.test(n) || !sehenswert(x.e.tags)) continue; const d = dist(top, x); if (d < bd) { bd = d; best = [id, x]; } }
  const extra = { top: true, name: top.name, ort: top.ort, txt: top.txt };
  if (best) {
    const [id, x] = best; const t = x.e.tags; const k = {}; for (const n of KEEP) if (t[n]) k[n] = t[n];
    items.set(id, { id, lat: +x.lat.toFixed(5), lon: +x.lon.toFixed(5), art: items.get(id)?.art || art(t), t: k, ...extra });
    console.log('Top:', top.name, '→', t.name, Math.round(bd) + ' m');
  } else {
    ohne.push(top.name);
    const id = 'top-' + top.name.toLowerCase().replace(/[^a-z]+/g, '-');
    items.set(id, { id, lat: top.lat, lon: top.lon, art: 'attraktion', t: {}, ...extra });
  }
}
if (ohne.length) console.log('Ohne OSM-Treffer (hinterlegte Lage):', ohne.join(', '));

const list = [...items.values()].sort((a, b) => a.id.localeCompare(b.id));
const n = {}; for (const it of list) n[it.art] = (n[it.art] || 0) + 1;
if (list.length < 200) throw new Error('Zu wenige Highlights, Daten nicht übernommen: ' + JSON.stringify(n));
writeFileSync(new URL('./highlights.json', import.meta.url), JSON.stringify({ stand: new Date().toISOString().slice(0, 10), quelle: 'OpenStreetMap-Mitwirkende, ODbL', items: list }));
console.log('highlights.json:', list.length, 'Orte', JSON.stringify(n));
