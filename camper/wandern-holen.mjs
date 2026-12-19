// Holt die Wanderwege des Department of Conservation (DOC) und schreibt sie kompakt nach camper/wandern.json.
// Läuft in der GitHub Action „Camper-Daten“.
//
// Quelle 1, immer: DOC-Wegekarte als offene Daten (ArcGIS, ohne Schlüssel): Linie, Name, Wegart, Dauer, Hunde.
// Quelle 2, wenn das Secret DOC_API_KEY gesetzt ist: DOC-API (api.doc.govt.nz) mit Kurzbeschreibung, Foto,
//   Dauer als Text, Länge, Link zur DOC-Seite und aktuellen Warnungen. Dann ersetzt sie Quelle 1.
// Höhenmeter: entlang jeder Linie aus dem freien Höhenmodell (AWS Terrain Tiles, Terrarium) berechnet.
import { writeFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

const KEY = process.env.DOC_API_KEY || '';
const UA = { 'User-Agent': 'zuzweit-camper/1 (github.com/inandoutliner/zuzweit)' };

async function getJson(url, headers = {}, tries = 4) {
  let last;
  for (let i = 0; i < tries; i++) {
    if (i) await new Promise((ok) => setTimeout(ok, 3000 * i));
    try {
      const r = await fetch(url, { headers: { ...UA, ...headers } });
      if (r.status === 404) return null;
      if (!r.ok) throw new Error(`HTTP ${r.status} ${(await r.text()).slice(0, 200)}`);
      return await r.json();
    } catch (e) { last = e; }
  }
  throw new Error(`${url.replace(/\?.*/, '')}: ${last}`);
}
async function pool(list, n, fn) { // höchstens n Anfragen gleichzeitig
  const out = new Array(list.length); let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < list.length) { const k = i++; out[k] = await fn(list[k], k); } }));
  return out;
}

/* ===== Schwierigkeit und Dauer vereinheitlichen ===== */
// Die fünf DOC-Stufen: 1 Easiest, 2 Moderate (früher Easy), 3 Intermediate, 4 Advanced, 5 Expert.
// Die Wegekarte nennt Wegarten, die DOC so zuordnet: Easy access → 1, Short walk/Walking track → 2,
// Great walk/easy tramping track → 3, Tramping track → 4, Route → 5
function stufe(s) {
  s = String(s || '').toLowerCase();
  if (/route|expert/.test(s)) return 5;
  if (/great walk|easy tramping|intermediate/.test(s)) return 3;
  if (/tramping|advanced/.test(s)) return 4;
  if (/easiest|easy access|wheelchair/.test(s)) return 1;
  if (/short walk|walking track|moderate|easy/.test(s)) return 2;
  return 0;
}
const stufen = (list) => [...new Set([].concat(list || []).flatMap((x) => String(x).split(',')).map(stufe).filter(Boolean))].sort();
// Dauer-Gruppen: k = unter 1 Std, m = 1–4 Std, l = über 4 Std, n = mit Übernachtung
function dauer(list) {
  const out = new Set();
  for (const s of [].concat(list || []).join(',').toLowerCase().split(',')) {
    if (/under 1/.test(s)) out.add('k'); else if (/1-4|1–4/.test(s)) out.add('m'); else if (/over 4/.test(s)) out.add('l'); else if (/night/.test(s)) out.add('n');
  }
  return [...out].sort((a, b) => 'kmln'.indexOf(a) - 'kmln'.indexOf(b));
}
// Text wie „1 hr 30 min“, „2–3 days“ zusätzlich in Gruppen einsortieren, wenn DOC keine Kategorie liefert
function dauerAusText(t) {
  t = String(t || '').toLowerCase(); if (!t) return [];
  if (/day|night/.test(t)) return ['n'];
  const h = [...t.matchAll(/(\d+(?:\.\d+)?)\s*(?:-|–|to)?\s*(\d+(?:\.\d+)?)?\s*(hr|hour|min)/g)]
    .map((m) => (+(m[2] || m[1])) / (m[3] === 'min' ? 60 : 1));
  if (!h.length) return [];
  const max = Math.max(...h); return [max < 1 ? 'k' : max <= 4 ? 'm' : 'l'];
}
const text = (h) => String(h || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  .replace(/&#39;|&rsquo;/g, '’').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();

/* ===== Linien ===== */
function simplify(pts, tol) { // Douglas-Peucker in Grad, reicht für die Anzeige
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) {
    const [a, b] = st.pop(); let md = 0, mi = -1;
    const [ax, ay] = pts[a], [bx, by] = pts[b], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = pts[i]; let t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0; t = Math.max(0, Math.min(1, t));
      const d = (px - ax - t * dx) ** 2 + (py - ay - t * dy) ** 2; if (d > md) { md = d; mi = i; }
    }
    if (md > tol * tol) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
function meter(a, b) { // [lon, lat]
  const r = Math.PI / 180, dLat = (b[1] - a[1]) * r, dLon = (b[0] - a[0]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}
// DOC liefert [lon, lat]; zur Sicherheit erkennen, falls die Reihenfolge andersherum ist
const lonLat = (p) => (Math.abs(p[0]) <= 90 && Math.abs(p[1]) > 90 ? [p[1], p[0]] : [p[0], p[1]]);

/* ===== Höhenmodell: Terrarium-Kacheln, Zoom 12 (ca. 28 m pro Pixel in NZ) ===== */
const Z = 12, TILE = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';
const tiles = new Map();
function pngRgb(buf) { // kleiner PNG-Leser für 8-Bit RGB/RGBA ohne Interlace, mehr liefern die Kacheln nicht
  let p = 8, w = 0, h = 0, ct = 0; const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), type = buf.toString('latin1', p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ct = d[9]; if (d[8] !== 8 || d[12]) throw new Error('PNG-Format'); }
    else if (type === 'IDAT') idat.push(d); else if (type === 'IEND') break;
    p += 12 + len;
  }
  const bpp = ct === 6 ? 4 : 3, row = w * bpp, raw = inflateSync(Buffer.concat(idat)), out = Buffer.alloc(row * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (row + 1)], src = raw.subarray(y * (row + 1) + 1, (y + 1) * (row + 1)), cur = out.subarray(y * row, (y + 1) * row), prev = y ? out.subarray((y - 1) * row, y * row) : null;
    for (let x = 0; x < row; x++) {
      const a = x >= bpp ? cur[x - bpp] : 0, b = prev ? prev[x] : 0, c = prev && x >= bpp ? prev[x - bpp] : 0;
      let v = src[x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      cur[x] = v & 255;
    }
  }
  const hm = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) hm[i] = out[i * bpp] * 256 + out[i * bpp + 1] + out[i * bpp + 2] / 256 - 32768;
  return hm;
}
async function tile(x, y) {
  const k = x + '/' + y; if (tiles.has(k)) return tiles.get(k);
  const pr = (async () => {
    for (let i = 0; i < 3; i++) {
      try { const r = await fetch(`${TILE}/${Z}/${x}/${y}.png`); if (r.ok) return pngRgb(Buffer.from(await r.arrayBuffer())); if (r.status === 404) return null; }
      catch { /* nochmal */ }
      await new Promise((ok) => setTimeout(ok, 1500));
    }
    return null;
  })();
  tiles.set(k, pr); return pr;
}
async function hoehe([lon, lat]) {
  const n = 2 ** Z, fx = (lon + 180) / 360 * n, s = Math.sin(lat * Math.PI / 180), fy = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n;
  const tx = Math.floor(fx), ty = Math.floor(fy), hm = await tile(tx, ty); if (!hm) return null;
  const px = Math.min(255, Math.floor((fx - tx) * 256)), py = Math.min(255, Math.floor((fy - ty) * 256));
  const v = hm[py * 256 + px]; return v < -100 ? null : v;
}
// Auf- und Abstieg entlang der Linie: alle 40 m ein Punkt, geglättet, Schwelle gegen Rauschen
async function profil(segs) {
  let auf = 0, ab = 0, max = -1e9, min = 1e9, ok = 0;
  for (const seg of segs) {
    const pts = [seg[0]];
    for (let i = 1; i < seg.length; i++) {
      const d = meter(seg[i - 1], seg[i]), n = Math.floor(d / 40);
      for (let j = 1; j <= n; j++) { const t = j * 40 / d; pts.push([seg[i - 1][0] + (seg[i][0] - seg[i - 1][0]) * t, seg[i - 1][1] + (seg[i][1] - seg[i - 1][1]) * t]); }
      pts.push(seg[i]);
    }
    const hs = (await Promise.all(pts.map(hoehe))).filter((v) => v != null);
    if (hs.length < 2) continue; ok++;
    const g = hs.map((_, i) => (hs[Math.max(0, i - 1)] + hs[i] + hs[Math.min(hs.length - 1, i + 1)]) / 3);
    let ref = g[0];
    for (const v of g) {
      max = Math.max(max, v); min = Math.min(min, v);
      if (v - ref >= 8) { auf += v - ref; ref = v; } else if (ref - v >= 8) { ab += ref - v; ref = v; }
    }
  }
  return ok ? { auf: Math.round(auf), ab: Math.round(ab), max: Math.round(max), min: Math.round(min) } : null;
}

/* ===== Quelle 1: DOC-Wegekarte (offen) ===== */
async function ausKarte() {
  const base = 'https://services1.arcgis.com/3JjYDyG3oajxU6HO/arcgis/rest/services/DOC_Tracks_Open_Data/FeatureServer/0/query';
  const feats = [];
  for (let off = 0; ; off += 1000) {
    const q = new URLSearchParams({ where: "CharValue2='OPEN' AND (CharValue14 IS NULL OR CharValue14<>'No')", outFields: 'OBJECTID,FlocID,TechObjectName,SubObjectType,CharValue3,CharValue4,CharValue6,CharValue7',
      outSR: '4326', geometryPrecision: '5', resultOffset: String(off), resultRecordCount: '1000', orderByFields: 'OBJECTID', f: 'json' });
    const j = await getJson(`${base}?${q}`);
    if (j?.error) throw new Error('DOC-Karte: ' + JSON.stringify(j.error));
    feats.push(...(j?.features || []));
    if (!j?.features?.length || !j.exceededTransferLimit && j.features.length < 1000) break;
  }
  return feats.map((f) => {
    const a = f.attributes;
    const cat = a.CharValue3 || a.SubObjectType || '';
    return {
      id: 'k' + a.OBJECTID, name: (a.TechObjectName || '').replace(/^T\d+:\s*/, '').replace(/\bTk\b/, 'Track'),
      art: cat, st: stufen(cat), dauer: dauer(a.CharValue4), hunde: a.CharValue6 || '', form: a.CharValue7 || '',
      segs: (f.geometry?.paths || []).map((p) => p.map(lonLat)),
    };
  });
}

/* ===== Quelle 2: DOC-API mit Beschreibung, Foto, Link, Warnungen ===== */
async function ausApi() {
  const H = { 'x-api-key': KEY };
  const liste = await getJson('https://api.doc.govt.nz/v1/tracks?coordinates=wgs84', H);
  if (!Array.isArray(liste) || !liste.length) throw new Error('DOC-API: leere Liste');
  let alerts = [];
  try { alerts = (await getJson('https://api.doc.govt.nz/v1/tracks/alerts', H)) || []; } catch (e) { console.error('Warnungen:', String(e).slice(0, 200)); }
  const warn = new Map(alerts.map((a) => [String(a.assetId), (a.alerts || []).map((x) => ({ titel: text(x.heading), text: text(x.detail).slice(0, 400), datum: x.displayDate || '' }))]));
  let fehler = 0;
  const details = await pool(liste, 6, async (t) => {
    try { return await getJson(`https://api.doc.govt.nz/v1/tracks/${encodeURIComponent(t.assetId)}/detail?coordinates=wgs84`, H); }
    catch (e) { if (++fehler < 5) console.error(String(e).slice(0, 200)); return null; }
  });
  if (fehler > liste.length / 4) throw new Error(`DOC-API: ${fehler} von ${liste.length} Details fehlgeschlagen`);
  return liste.map((t, i) => {
    const d = details[i] || {}, all = { ...t, ...d };
    const kat = [].concat(all.walkTrackCategory || []);
    const dz = dauer(all.walkDurationCategory); const du = dz.length ? dz : dauerAusText(all.walkDuration);
    return {
      id: 'd' + all.assetId, name: all.name || '', art: kat.join(', '), st: stufen(kat), dauer: du, zeit: all.walkDuration || '', laenge: all.distance || '',
      hunde: all.dogsAllowed ? text(all.dogsAllowed) : '', txt: text(all.introduction).slice(0, 500), foto: all.introductionThumbnail || '', link: all.staticLink || '',
      ort: all.locationString || '', warn: warn.get(String(all.assetId)) || [],
      rollstuhl: !!all.wheelchairsAndBuggies, segs: (all.line || []).map((s) => s.map(lonLat)),
      walk: !all.permittedActivities || [].concat(all.permittedActivities).some((a) => /walk|tramp/i.test(a)) || !!kat.length,
    };
  }).filter((t) => t.walk).map(({ walk, ...t }) => t);
}

/* ===== Zusammenbauen ===== */
let wege, quelle;
if (KEY) {
  try { wege = await ausApi(); quelle = 'DOC-API'; } catch (e) { console.error(String(e).slice(0, 400)); }
}
if (!wege) { wege = await ausKarte(); quelle = 'DOC-Wegekarte'; }

const items = [];
let i = 0;
for (const w of wege) {
  const segs = w.segs.filter((s) => s.length > 1 && s.every((p) => p[1] < -30 && p[1] > -53 && Math.abs(p[0]) > 160));
  if (!segs.length || !w.name) continue;
  const lang = segs.reduce((s, seg) => s + seg.slice(1).reduce((m, p, k) => m + meter(seg[k], p), 0), 0);
  const h = await profil(segs);
  if (++i % 200 === 0) console.log(i, 'Wege, Kacheln:', tiles.size);
  // Linie kompakt: pro Abschnitt [lat, lon, dlat, dlon, …] in 1/10000 Grad (ca. 10 m), die App rechnet zurück
  const ln = segs.map((s) => { let py = 0, px = 0; return simplify(s, 0.0002).flatMap(([x, y]) => { const iy = Math.round(y * 1e4), ix = Math.round(x * 1e4), o = [iy - py, ix - px]; py = iy; px = ix; return o; }); });
  const start = [ln[0][0] / 1e4, ln[0][1] / 1e4];
  const { segs: _, ...rest } = w;
  items.push({ ...rest, lat: start[0], lon: start[1], km: +(lang / 1000).toFixed(1), ...(h ? { auf: h.auf, ab: h.ab, hmax: h.max } : {}), ln });
}
items.sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));
if (items.length < 500) throw new Error('Zu wenige Wege, Daten nicht übernommen: ' + items.length);
writeFileSync(new URL('./wandern.json', import.meta.url), JSON.stringify({ stand: new Date().toISOString().slice(0, 10), quelle, items }));
const mitH = items.filter((x) => x.auf != null).length;
console.log('wandern.json:', items.length, 'Wege aus', quelle, '| mit Höhenmetern:', mitH, '| Kacheln:', tiles.size);
