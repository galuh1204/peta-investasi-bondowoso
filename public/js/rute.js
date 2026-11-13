// Jaringan jalan & perutean: rute mengikuti garis jalan pada data Peta Dasar (algoritma Dijkstra).
const JARINGAN = { siap: false, simpul: [], ruas: [], adj: [], utama: new Set(), idxUtama: new Set(), jalanUtama: new Set(), jenis: [], nama: [], ibukota: [] };
const KX = 111320 * Math.cos(7.95 * Math.PI / 180), KY = 110574;   // meter per derajat bujur / lintang di Bondowoso

async function muatJaringan() {
  try {
    const [rj, ri] = await Promise.all([fetch(APP.base + "data/dasar/jaringan_jalan.json"), fetch(APP.base + "data/dasar/ibukota.geojson")]);
    if (!rj.ok) return;
    const d = await rj.json();
    JARINGAN.simpul = d.n; JARINGAN.jenis = d.jenis; JARINGAN.nama = d.nama;
    JARINGAN.ruas = d.e.map(([u, v, len, jenis, nama, flat]) => {
      const c = [], cum = [0];
      for (let i = 0; i < flat.length; i += 2) c.push([flat[i], flat[i + 1]]);   // [lng, lat]
      let x0 = 180, y0 = 90, x1 = -180, y1 = -90;
      c.forEach(([x, y], k) => {
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        if (k) cum.push(cum[k - 1] + Math.hypot((x - c[k - 1][0]) * KX, (y - c[k - 1][1]) * KY));
      });
      const total = cum[cum.length - 1];
      return { u, v, len, jenis, nama, c, cum, skala: total ? len / total : 1, bb: [x0, y0, x1, y1] };
    });
    const adj = JARINGAN.adj = Array.from({ length: d.n.length }, () => []);
    JARINGAN.ruas.forEach((e, i) => { adj[e.u].push([e.v, e.len, i]); adj[e.v].push([e.u, e.len, i]); });
    // komponen jaringan terbesar = jalan yang saling tersambung
    const lihat = new Uint8Array(d.n.length); let terbesar = [];
    for (let s = 0; s < d.n.length; s++) {
      if (lihat[s]) continue;
      const komp = [], tumpuk = [s]; lihat[s] = 1;
      while (tumpuk.length) { const x = tumpuk.pop(); komp.push(x); for (const [y] of adj[x]) if (!lihat[y]) { lihat[y] = 1; tumpuk.push(y); } }
      if (komp.length > terbesar.length) terbesar = komp;
    }
    JARINGAN.utama = new Set(terbesar);
    // simpul yang menyentuh jalan raya utama (KELAS_JALAN_UTAMA di config.js)
    JARINGAN.idxUtama = new Set(KELAS_JALAN_UTAMA.map(n => d.jenis.indexOf(n)).filter(i => i >= 0));
    JARINGAN.jalanUtama = new Set();
    JARINGAN.ruas.forEach(e => { if (JARINGAN.idxUtama.has(e.jenis)) { JARINGAN.jalanUtama.add(e.u); JARINGAN.jalanUtama.add(e.v); } });
    if (ri.ok) JARINGAN.ibukota = (await ri.json()).features;
    JARINGAN.siap = true;
  } catch (e) { /* peta tetap jalan tanpa rute */ }
}

// "JLN. PB. SUDIRMAN (BONDOWOSO) (JKP-2)" -> "Jln. Pb. Sudirman"
function bersihkanNama(s) {
  if (!s || s === "Tidak Ada") return "";
  let t = s.replace(/\s*\([^)]*\)/g, "").trim();
  if (t === t.toUpperCase()) t = t.toLowerCase().replace(/(^|[\s.(-])([a-z])/g, (m, a, b) => a + b.toUpperCase());
  return t;
}

// Titik terdekat pada jaringan jalan: {i: indeks ruas, s: posisi sepanjang ruas (m), jarak (m), titik: [lat, lng]}
function snapKeJaringan(ll, hanyaUtama) {
  let best = null;
  for (let i = 0; i < JARINGAN.ruas.length; i++) {
    const e = JARINGAN.ruas[i];
    if (hanyaUtama && !JARINGAN.utama.has(e.u)) continue;
    if (best) {
      const dx = Math.max(e.bb[0] - ll.lng, 0, ll.lng - e.bb[2]) * KX, dy = Math.max(e.bb[1] - ll.lat, 0, ll.lat - e.bb[3]) * KY;
      if (Math.hypot(dx, dy) > best.jarak) continue;
    }
    for (let k = 1; k < e.c.length; k++) {
      const ax = (e.c[k - 1][0] - ll.lng) * KX, ay = (e.c[k - 1][1] - ll.lat) * KY;
      const dx = (e.c[k][0] - ll.lng) * KX - ax, dy = (e.c[k][1] - ll.lat) * KY - ay, l2 = dx * dx + dy * dy;
      const t = l2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2)) : 0;
      const d = Math.hypot(ax + t * dx, ay + t * dy);
      if (!best || d < best.jarak) best = { i, jarak: d, s: (e.cum[k - 1] + t * (e.cum[k] - e.cum[k - 1])) * e.skala,
        titik: [ll.lat + (ay + t * dy) / KY, ll.lng + (ax + t * dx) / KX] };
    }
  }
  return best;
}

function titikPadaRuas(e, sc) {   // sc dalam skala cum; hasil [lng, lat]
  for (let k = 1; k < e.c.length; k++) if (sc <= e.cum[k] || k === e.c.length - 1) {
    const sel = e.cum[k] - e.cum[k - 1], t = sel ? Math.max(0, Math.min(1, (sc - e.cum[k - 1]) / sel)) : 0;
    return [e.c[k - 1][0] + t * (e.c[k][0] - e.c[k - 1][0]), e.c[k - 1][1] + t * (e.c[k][1] - e.c[k - 1][1])];
  }
  return e.c[0];
}

// Potongan garis sepanjang ruas e dari posisi a ke b (meter); hasil [[lat, lng], ...] searah a -> b
function potongRuas(e, a, b) {
  const A = a / e.skala, B = b / e.skala, lo = Math.min(A, B), hi = Math.max(A, B);
  const pts = [titikPadaRuas(e, lo)];
  for (let k = 0; k < e.c.length; k++) if (e.cum[k] > lo && e.cum[k] < hi) pts.push(e.c[k]);
  pts.push(titikPadaRuas(e, hi));
  const out = pts.map(p => [p[1], p[0]]);
  return A <= B ? out : out.reverse();
}

class Tumpukan {
  constructor() { this.a = []; }
  get panjang() { return this.a.length; }
  dorong(k, v) {
    const a = this.a; a.push([k, v]); let i = a.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; }
  }
  ambil() {
    const a = this.a, atas = a[0], akhir = a.pop();
    if (a.length) {
      a[0] = akhir; let i = 0;
      for (;;) {
        let m = i; const L = 2 * i + 1, R = L + 1;
        if (L < a.length && a[L][0] < a[m][0]) m = L;
        if (R < a.length && a[R][0] < a[m][0]) m = R;
        if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m;
      }
    }
    return atas;
  }
}

// Rute terpendek di sepanjang jalan dari titik S ke titik E (hasil snapKeJaringan).
// Hasil: {m: panjang meter, koordinat: [[lat, lng], ...], ringkas: [{label, m}, ...]} atau null kalau tidak tersambung
function cariRute(S, E) {
  const R = JARINGAN.ruas, n = JARINGAN.simpul.length;
  const dist = new Float64Array(n).fill(Infinity), dari = new Int32Array(n).fill(-1), lewat = new Int32Array(n).fill(-1);
  const eS = R[S.i], eE = R[E.i], h = new Tumpukan();
  const awal = (node, c) => { if (c < dist[node]) { dist[node] = c; h.dorong(c, node); } };
  awal(eS.u, S.s); awal(eS.v, eS.len - S.s);
  let terbaik = Infinity, akhirNode = -1, langsung = false;
  if (S.i === E.i) { terbaik = Math.abs(S.s - E.s); langsung = true; }
  while (h.panjang) {
    const [c, x] = h.ambil();
    if (c > dist[x]) continue;
    if (c >= terbaik) break;
    if (x === eE.u && c + E.s < terbaik) { terbaik = c + E.s; akhirNode = x; langsung = false; }
    if (x === eE.v && c + (eE.len - E.s) < terbaik) { terbaik = c + (eE.len - E.s); akhirNode = x; langsung = false; }
    for (const [y, w, ri] of JARINGAN.adj[x]) if (c + w < dist[y]) { dist[y] = c + w; dari[y] = x; lewat[y] = ri; h.dorong(c + w, y); }
  }
  if (terbaik === Infinity) return null;

  const label = e => bersihkanNama(JARINGAN.nama[e.nama]) || JARINGAN.jenis[e.jenis].replace("Jalan ", "");
  const potongan = [];   // [{label, m, koordinat}]
  if (langsung) {
    potongan.push({ label: label(eS), m: terbaik, koordinat: potongRuas(eS, S.s, E.s) });
  } else {
    const jalur = []; let x = akhirNode;
    while (dari[x] !== -1) { jalur.push({ dari: dari[x], ke: x, ri: lewat[x] }); x = dari[x]; }
    jalur.reverse();
    const mulai = x;   // simpul pertama yang dicapai dari titik awal
    potongan.push({ label: label(eS), m: mulai === eS.u ? S.s : eS.len - S.s, koordinat: potongRuas(eS, S.s, mulai === eS.u ? 0 : eS.len) });
    jalur.forEach(j => {
      const e = R[j.ri], maju = e.u === j.dari;
      potongan.push({ label: label(e), m: e.len, koordinat: potongRuas(e, maju ? 0 : e.len, maju ? e.len : 0) });
    });
    potongan.push({ label: label(eE), m: akhirNode === eE.u ? E.s : eE.len - E.s, koordinat: potongRuas(eE, akhirNode === eE.u ? 0 : eE.len, E.s) });
  }
  const koordinat = []; potongan.forEach(p => p.koordinat.forEach(c => koordinat.push(c)));
  const ringkas = [];
  potongan.forEach(p => { const t = ringkas[ringkas.length - 1]; if (t && t.label === p.label) t.m += p.m; else ringkas.push({ label: p.label, m: p.m }); });
  return { m: terbaik, koordinat, ringkas };
}

// Titik kantor (ibukota) pada jaringan, disimpan agar tidak dihitung ulang
function kantorDiJaringan(f) {
  if (!f._sn) f._sn = snapKeJaringan(L.latLng(f.geometry.coordinates[1], f.geometry.coordinates[0]), true);
  return f._sn;
}

// Balik arah rute: dari titik E menuju S
function balikRute(r) {
  return { m: r.m, koordinat: r.koordinat.slice().reverse(), ringkas: r.ringkas.slice().reverse(), asal: r.koordinat[r.koordinat.length - 1] };
}

// Rute satu arah dari jalan raya utama terdekat (menurut jarak lewat jalan) menuju titik S.
// Hasil: {m, koordinat (urut dari jalan utama ke S), ringkas, asal, namaJalanUtama, langsung} atau null
function cariRuteDariJalanUtama(S) {
  const R = JARINGAN.ruas, n = JARINGAN.simpul.length, eS = R[S.i];
  const label = e => bersihkanNama(JARINGAN.nama[e.nama]) || JARINGAN.jenis[e.jenis].replace("Jalan ", "");
  if (JARINGAN.idxUtama.has(eS.jenis)) return { langsung: true, m: 0, koordinat: [S.titik], ringkas: [], asal: S.titik, namaJalanUtama: label(eS) };
  const dist = new Float64Array(n).fill(Infinity), dari = new Int32Array(n).fill(-1), lewat = new Int32Array(n).fill(-1), h = new Tumpukan();
  const awal = (node, c) => { if (c < dist[node]) { dist[node] = c; h.dorong(c, node); } };
  awal(eS.u, S.s); awal(eS.v, eS.len - S.s);
  let target = -1;
  while (h.panjang) {
    const [c, x] = h.ambil();
    if (c > dist[x]) continue;
    if (JARINGAN.jalanUtama.has(x)) { target = x; break; }
    for (const [y, w, ri] of JARINGAN.adj[x]) if (c + w < dist[y]) { dist[y] = c + w; dari[y] = x; lewat[y] = ri; h.dorong(c + w, y); }
  }
  if (target < 0) return null;
  const jalur = []; let x = target;
  while (dari[x] !== -1) { jalur.push({ dari: dari[x], ke: x, ri: lewat[x] }); x = dari[x]; }
  jalur.reverse();
  const mulai = x;   // simpul pertama dari titik S
  const potongan = [{ label: label(eS), m: mulai === eS.u ? S.s : eS.len - S.s, koordinat: potongRuas(eS, S.s, mulai === eS.u ? 0 : eS.len) }];
  jalur.forEach(j => { const e = R[j.ri], maju = e.u === j.dari; potongan.push({ label: label(e), m: e.len, koordinat: potongRuas(e, maju ? 0 : e.len, maju ? e.len : 0) }); });
  const urut = potongan.slice().reverse().map(p => ({ label: p.label, m: p.m, koordinat: p.koordinat.slice().reverse() }));   // arah: jalan utama -> S
  const koordinat = []; urut.forEach(p => p.koordinat.forEach(c => koordinat.push(c)));
  const ringkas = [];
  urut.forEach(p => { const t = ringkas[ringkas.length - 1]; if (t && t.label === p.label) t.m += p.m; else ringkas.push({ label: p.label, m: p.m }); });
  const eU = JARINGAN.adj[target].map(a => R[a[2]]).find(e => JARINGAN.idxUtama.has(e.jenis));
  return { m: dist[target], koordinat, ringkas, asal: koordinat[0], namaJalanUtama: eU ? label(eU) : "jalan utama" };
}
