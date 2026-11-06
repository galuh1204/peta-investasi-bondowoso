const $ = id => document.getElementById(id);
const fmt = n => n.toLocaleString("id-ID", { maximumFractionDigits: 1 });
const WARNA = { "Irigasi": "#0f766e", "Non Irigasi": "#c2650a" };

const map = L.map("map", { preferCanvas: true }).setView(PETA.pusat, PETA.zoom);
const dasarSiap = pasangPetaDasar(map);

let lbs;

// ===== Panel info kanan: klik area -> zoom + info =====
map.createPane("sorot");
map.getPane("sorot").style.zIndex = 450;
let sorot = null, batasAwalPeta = null;

function infoAwal() {
  $("info").innerHTML = `<h2>Informasi wilayah</h2>
    <p class="hint">Klik area di peta untuk memperbesar dan melihat informasinya di sini.</p>`;
}

const kecamatanTerpilih = () => (DASAR.pilihan && DASAR.kecamatan) ? DASAR.kecamatan.features.find(f => f.properties.nama === DASAR.pilihan) : null;

function tutupInfo() {
  if (sorot) { map.removeLayer(sorot); sorot = null; }
  const kec = kecamatanTerpilih();
  if (kec) { tampilkanKecamatan(kec); return; }
  infoAwal();
  if (batasAwalPeta) map.flyToBounds(batasAwalPeta, { padding: [20, 20], duration: 0.8 });
}

const luasBatas = b => (b.getNorth() - b.getSouth()) * (b.getEast() - b.getWest());

document.addEventListener("keydown", e => { if (e.key === "Escape" && sorot) tutupInfo(); });
infoAwal();

// ===== Layer tematik =====
const tematikAktif = {};
let tersediaTematik = new Set();

const ABAIKAN = /^(fid|shape.*|objectid)$/i;
const LABEL = { luas_ha: "Luas (ha)", panjang_km: "Panjang (km)", Ket_Tmbhan: "Fungsi kawasan hutan",
  Fungsi_Kawasan_Hutan: "Kode fungsi", Nomor_Surat_Keputusan: "Nomor SK", Keterngan: "Keterangan",
  NAMOBJ: "Nama objek", STSJRN: "Status jaringan", Pola_Ruang: "Pola ruang", Jenis_Pola_Ruang: "Jenis pola ruang",
  Kode_KP2B: "Kode KP2B", Status_LSD: "Status LSD", Pola_Ruang_RTRW: "Pola ruang RTRW", Zona_RDTR: "Zona RDTR",
  Penetapan_LP2B: "Penetapan LP2B", Kesesuaian_RTRW: "Kesesuaian dgn kawasan pangan RTRW", jumlah_bidang: "Jumlah bidang" };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmtAngka = v => typeof v === "number" ? v.toLocaleString("id-ID", { maximumFractionDigits: 2 }) : v;

const KATEGORI = ["#2563eb", "#9333ea", "#0891b2", "#db2777", "#ea580c", "#4f46e5", "#0d9488", "#a16207",
                  "#7c3aed", "#0369a1", "#be185d", "#15803d", "#c2410c", "#6d28d9", "#0e7490", "#9f1239"];
const RAMP = { Rendah: "#c4b5fd", Sedang: "#8b5cf6", Tinggi: "#4c1d95" };   // kelas rawan: terang -> gelap

// Peta {nilai kelas -> warna} untuk satu layer, atau null kalau layer tidak punya kolom kelas
function buatWarnaKelas(l, features) {
  if (!l.kelas) return null;
  const nilai = [...new Set(features.map(f => f.properties[l.kelas]).filter(v => v !== null && v !== undefined))]
    .sort((a, b) => String(a).localeCompare(String(b), "id", { numeric: true }));
  if (!nilai.length) return null;
  const ordinal = nilai.every(v => v in RAMP);
  if (ordinal) nilai.sort((a, b) => Object.keys(RAMP).indexOf(a) - Object.keys(RAMP).indexOf(b));
  const peta = {};
  nilai.forEach((v, i) => { peta[v] = ordinal ? RAMP[v] : KATEGORI[i % KATEGORI.length]; });
  return peta;
}

function barisAtribut(p) {
  return Object.entries(p)
    .filter(([k, v]) => v !== null && v !== "" && !ABAIKAN.test(k))
    .map(([k, v]) => `<tr><td>${esc(LABEL[k] || k.replace(/_/g, " "))}</td><td>${esc(fmtAngka(v))}</td></tr>`).join("");
}

function bagianTematik(h) {
  const { l, f } = h, p = f.properties;
  const judul = (l.kelas && p[l.kelas]) || l.nama;
  return `<details class="sec" open><summary><i class="badge" style="background:${l._warna(f)}"></i>${esc(judul)}
    <span class="hint">· ${esc(l.nama)}</span></summary>
    ${l.catatan ? `<p class="catatan">${esc(l.catatan)}</p>` : ""}
    <table class="tbl big">${barisAtribut(p) || "<tr><td>Tidak ada atribut</td></tr>"}</table></details>`;
}

async function buatLayerTematik(l) {
  const res = await fetch(`${APP.base}data/tematik/${l.id}.geojson`);
  if (!res.ok) throw new Error(res.status);
  const gj = await res.json();
  l._fitur = gj.features.filter(f => f.geometry && f.geometry.coordinates);   // abaikan objek tanpa geometri
  l.legenda = buatWarnaKelas(l, l._fitur);
  const warna = f => (l.legenda && l.legenda[f.properties[l.kelas]]) || l.warna;
  l._warna = warna;
  l._gaya = f => ({ color: warna(f), weight: l.tipe === "garis" ? 2.5 : 1, fillColor: warna(f), fillOpacity: 0.45 });
  return L.geoJSON(gj, {
    interactive: false,   // klik ditangani satu pintu di klikPeta() supaya semua layer yang menumpuk ikut terbaca
    style: l._gaya,
    pointToLayer: (f, ll) => L.circleMarker(ll, { interactive: false, radius: 5, color: "#fff", weight: 1, fillColor: warna(f), fillOpacity: 0.95 })
  });
}

function tampilLegenda(l) {
  const lg = $("lg-" + l.id);
  let h = "";
  if (l.opsi) h += `<select class="pilih-kelas" id="sel-${l.id}">` +
    l.opsi.map(([k, n]) => `<option value="${k}" ${k === l.kelas ? "selected" : ""}>Warnai: ${esc(n)}</option>`).join("") + "</select>";
  if (l.legenda) h += Object.entries(l.legenda).map(([v, c]) => `<div><i class="sw" style="background:${c}"></i>${esc(v)}</div>`).join("");
  if (l.catatan) h += `<p class="catatan">${esc(l.catatan)}</p>`;
  lg.innerHTML = h;
  lg.hidden = !h;
  const sel = $("sel-" + l.id);
  if (sel) sel.addEventListener("change", () => {
    l.kelas = sel.value;
    l.legenda = buatWarnaKelas(l, l._fitur);
    tematikAktif[l.id].setStyle(l._gaya);
    tampilLegenda(l);
  });
}

async function bangunPanelTematik() {
  try {
    const r = await fetch(APP.layersUrl);
    if (r.ok) tersediaTematik = new Set(await r.json());
  } catch (e) { /* semua layer dianggap belum ada */ }

  const kelompok = [...new Set(LAYER_TEMATIK.map(l => l.kelompok))];
  $("layerTematik").innerHTML = kelompok.map(k => {
    const items = LAYER_TEMATIK.filter(l => l.kelompok === k);
    const ada = items.filter(l => tersediaTematik.has(l.id)).length;
    return `<details><summary>${k} <small>${ada}/${items.length} tersedia</small></summary>` +
      items.map(l => {
        const ok = tersediaTematik.has(l.id);
        return `<div class="lyr"><label class="${ok ? "" : "off"}"><input type="checkbox" data-id="${l.id}" ${ok ? "" : "disabled"}>
          <i class="sw" style="background:${l.warna}"></i>${l.nama}${l.prioritas ? ` <span class="prio prio-${l.prioritas.toLowerCase()}">${l.prioritas}</span>` : ""}${ok ? "" : " <em>belum ada data</em>"}</label>
          <div class="legenda" id="lg-${l.id}" hidden></div></div>`;
      }).join("") + `</details>`;
  }).join("");

  document.querySelectorAll("#layerTematik input").forEach(cb => cb.addEventListener("change", async () => {
    const l = LAYER_TEMATIK.find(x => x.id === cb.dataset.id);
    const lg = $("lg-" + l.id);
    if (!cb.checked) {
      if (tematikAktif[l.id]) map.removeLayer(tematikAktif[l.id]);
      lg.hidden = true;
      return;
    }
    try {
      cb.disabled = true;
      if (!tematikAktif[l.id]) tematikAktif[l.id] = await buatLayerTematik(l);
      tematikAktif[l.id].addTo(map);
      if (l.tipe === "area") tematikAktif[l.id].bringToBack(); else tematikAktif[l.id].bringToFront();
      tampilLegenda(l);
    } catch (e) {
      cb.checked = false;
      alert("Layer " + l.nama + " gagal dimuat.");
    } finally { cb.disabled = false; }
  }));
}
bangunPanelTematik();


// ===== WhatsApp =====
// Ubah 0812... / +62812... / 62812... menjadi 62812... (format wa.me). Kembalikan "" kalau tidak valid.
function normalisasiNomor(n) {
  let d = String(n || "").replace(/\D/g, "");
  if (d.startsWith("0")) d = "62" + d.slice(1);
  else if (d.startsWith("8")) d = "62" + d;
  return d.length >= 10 && d.startsWith("62") ? d : "";
}

let KONTAK = {};

async function muatKontak() {
  try {
    const res = await fetch(APP.kontakUrl);
    if (res.ok) KONTAK = await res.json();
  } catch (e) { /* peta tetap jalan tanpa kontak */ }
}

function kontakUntuk(p) {
  const kandidat = [KONTAK[p.kecamatan], KONTAK[p.desa], KONTAK.default];
  return kandidat.find(k => k && normalisasiNomor(k.nomor)) || KONTAK.default || { nama: "Kontak", nomor: "" };
}

function tombolKontak(k, pesan) {
  const nomor = normalisasiNomor(k.nomor);
  if (!nomor) return `<i>Kontak ${esc(k.nama)}: nomor belum diisi</i>`;
  return `<a class="btn-wa" target="_blank" rel="noopener" href="https://wa.me/${nomor}?text=${encodeURIComponent(pesan)}">Hubungi ${esc(k.nama)} via WhatsApp</a>`;
}

function terapkanFilter() {
  const aktif = { "Irigasi": $("fIrigasi").checked, "Non Irigasi": $("fNonIrigasi").checked };
  const min = parseFloat($("luasMin").value) || 0;
  const max = parseFloat($("luasMax").value) || Infinity;
  let n = 0, ha = 0;
  lbs.eachLayer(l => {
    const p = l.feature.properties;
    const tampil = aktif[p.jenis_sawah] && p.luas_ha >= min && p.luas_ha <= max && (!DASAR.pilihan || p.kecamatan === DASAR.pilihan);
    l._sembunyi = !tampil;
    l.setStyle({ opacity: tampil ? 1 : 0, fillOpacity: tampil ? 0.55 : 0 });
    if (tampil) { n++; ha += p.luas_ha; }
  });
  $("statBidang").textContent = n.toLocaleString("id-ID");
  $("statLuas").textContent = fmt(ha);
}

// ===== Klik wilayah (kecamatan/desa) di area kosong peta =====
const statKec = {};   // {kecamatan: {n bidang sawah, ha}}

// Cakupan proyek (KECAMATAN_PROYEK di config.js); kosong = seluruh kabupaten
const dalamCakupanNama = nama => !KECAMATAN_PROYEK.length || KECAMATAN_PROYEK.includes(nama);
const dalamCakupan = ll => {
  if (!KECAMATAN_PROYEK.length && !DASAR.pilihan) return true;
  const k = cariWilayah(ll, DASAR.kecamatan);
  return !!k && (!DASAR.pilihan || k.properties.nama === DASAR.pilihan);
};

function dalamRing(x, y, ring) {
  let d = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) d = !d;
  }
  return d;
}
function cariWilayah(ll, gj) {
  if (!gj) return null;
  return gj.features.find(f => {
    const g = f.geometry, polys = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
    return polys.some(p => dalamRing(ll.lng, ll.lat, p[0]) && !p.slice(1).some(r => dalamRing(ll.lng, ll.lat, r)));
  }) || null;
}

// ===== Klik di titik mana pun: tampilkan SEMUA yang ada di titik itu =====
function hitungBBox(g) {
  let x0 = 180, y0 = 90, x1 = -180, y1 = -90;
  (function telusur(c) {
    if (typeof c[0] === "number") { if (c[0] < x0) x0 = c[0]; if (c[0] > x1) x1 = c[0]; if (c[1] < y0) y0 = c[1]; if (c[1] > y1) y1 = c[1]; }
    else c.forEach(telusur);
  })(g.coordinates);
  return [x0, y0, x1, y1];
}
const bboxFitur = f => f._bb || (f._bb = hitungBBox(f.geometry));
const luasBBox = f => { const b = bboxFitur(f); return (b[2] - b[0]) * (b[3] - b[1]); };

function dalamPoligonGeom(ll, g) {
  const polys = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
  return polys.some(p => dalamRing(ll.lng, ll.lat, p[0]) && !p.slice(1).some(r => dalamRing(ll.lng, ll.lat, r)));
}

// Jarak (piksel layar) dari titik klik ke garis/titik. kPx = piksel per derajat bujur pada zoom saat ini.
function jarakGaris(ll, g, kPx) {
  const ky = kPx / Math.cos(ll.lat * Math.PI / 180);
  const garis = g.type === "LineString" ? [g.coordinates] : g.coordinates;
  let min = Infinity;
  for (const ln of garis) for (let i = 1; i < ln.length; i++) {
    const ax = (ln[i - 1][0] - ll.lng) * kPx, ay = (ln[i - 1][1] - ll.lat) * ky;
    const dx = (ln[i][0] - ll.lng) * kPx - ax, dy = (ln[i][1] - ll.lat) * ky - ay, len2 = dx * dx + dy * dy;
    const t = len2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2)) : 0;
    const d = Math.hypot(ax + t * dx, ay + t * dy);
    if (d < min) min = d;
  }
  return min;
}

// null = tidak kena; 0 = di dalam poligon; angka = jarak piksel (garis/titik)
function jarakFitur(ll, f, tipe, kPx, tolPx) {
  const bb = bboxFitur(f), tol = tolPx / kPx;
  if (ll.lng < bb[0] - tol || ll.lng > bb[2] + tol || ll.lat < bb[1] - tol || ll.lat > bb[3] + tol) return null;
  const g = f.geometry;
  if (tipe === "area") return dalamPoligonGeom(ll, g) ? 0 : null;
  if (tipe === "titik") {
    const d = Math.hypot((g.coordinates[0] - ll.lng) * kPx, (g.coordinates[1] - ll.lat) * kPx / Math.cos(ll.lat * Math.PI / 180));
    return d <= tolPx ? d : null;
  }
  const d = jarakGaris(ll, g, kPx);
  return d <= tolPx ? d : null;
}

function kumpulkanHasil(ll) {
  const kPx = 256 * Math.pow(2, map.getZoom()) / 360, tolPx = 12;
  const hasil = [];
  if (lbs && map.hasLayer(lbs)) lbs.eachLayer(l => {
    if (l._sembunyi) return;
    const b = bboxFitur(l.feature);
    if (ll.lng < b[0] || ll.lng > b[2] || ll.lat < b[1] || ll.lat > b[3]) return;
    if (dalamPoligonGeom(ll, l.feature.geometry)) hasil.push({ jenis: "lbs", f: l.feature });
  });
  LAYER_TEMATIK.forEach(l => {
    const lyr = tematikAktif[l.id];
    if (!lyr || !map.hasLayer(lyr) || !l._fitur) return;
    const kena = [];
    l._fitur.forEach(f => { const d = jarakFitur(ll, f, l.tipe, kPx, tolPx); if (d !== null) kena.push({ jenis: "tematik", l, f, d }); });
    kena.sort((x, y) => x.d - y.d);
    hasil.push(...kena.slice(0, 3));
  });
  return hasil;
}

function bagianLBS(h) {
  const p = h.f.properties;
  return `<details class="sec" open><summary><i class="badge" style="background:${WARNA[p.jenis_sawah]}"></i>Lahan Baku Sawah ${esc(p.jenis_sawah)}</summary>
    <table class="tbl big">
      <tr><td>ID objek</td><td>${p.id}</td></tr>
      <tr><td>Luas</td><td>${fmt(p.luas_ha)} ha</td></tr>
      <tr><td>Desa</td><td>${p.desa ? esc(p.desa) : "-"}</td></tr>
      <tr><td>Kecamatan</td><td>${p.kecamatan ? esc(p.kecamatan) : "-"}</td></tr>
      ${ATURAN_KESESUAIAN ? "" : '<tr><td>Kesesuaian investasi</td><td><i>belum dinilai</i></td></tr>'}
    </table></details>`;
}

function bagianWilayah(kec, desa) {
  const kp = kec.properties, jumlahDesa = DASAR.desa ? DASAR.desa.features.filter(f => f.properties.kecamatan === kp.nama).length : "-";
  const s = statKec[kp.nama];
  return `<details class="sec" open><summary>Wilayah administrasi</summary>
    <table class="tbl big">
      ${desa ? `<tr><td>Desa</td><td>${esc(desa.properties.nama)} (${fmt(desa.properties.luas_ha)} ha)</td></tr>` : ""}
      <tr><td>Kecamatan</td><td>${esc(kp.nama)} (${fmt(kp.luas_ha)} ha, ${jumlahDesa} desa)</td></tr>
      <tr><td>Sawah (LBS) kecamatan</td><td>${s ? s.n.toLocaleString("id-ID") + " bidang · " + fmt(s.ha) + " ha" : "tidak ada data"}</td></tr>
    </table>${DASAR.pilihan ? "" : `<button class="btn kecil" data-fokus="${esc(kp.nama)}">Filter ke kecamatan ini</button>`}</details>`;
}

// ===== Filter kecamatan + info kecamatan =====
let ringkasan = null;
async function muatRingkasan() {
  try { const r = await fetch(APP.base + "data/ringkasan_kecamatan.json"); if (r.ok) ringkasan = await r.json(); } catch (e) { /* info singkat saja */ }
}

function tampilkanKecamatan(kec) {
  const nama = kec.properties.nama, r = ringkasan && ringkasan[nama];
  if (sorot) map.removeLayer(sorot);
  sorot = L.layerGroup().addTo(map);
  L.geoJSON(kec, { pane: "sorot", interactive: false, style: { color: "#111827", weight: 3, fill: false } }).addTo(sorot);
  map.flyToBounds(L.geoJSON(kec).getBounds(), { padding: [30, 30], duration: 0.8 });

  const ha = v => fmt(v) + " ha", baris = (k, v) => `<tr><td>${k}</td><td>${v}</td></tr>`;
  const lsd = r && r.lsd, lbsR = r && r.lbs;
  const kontak = kontakUntuk({ kecamatan: nama });
  const pesan = `Halo ${kontak.nama}, saya tertarik berinvestasi di Kecamatan ${nama}. Mohon informasi lebih lanjut.`;
  $("info").innerHTML = `<h2>Kecamatan ${esc(nama)}</h2>
    <p class="hint">Peta difilter ke kecamatan ini. Klik di dalam peta untuk detail per titik.</p>
    <details class="sec" open><summary>Wilayah</summary><table class="tbl big">
      ${baris("Luas wilayah", ha(kec.properties.luas_ha))}${baris("Jumlah desa", r ? r.desa.length : "-")}
      ${baris("Desa", r ? r.desa.map(esc).join(", ") : "-")}</table></details>
    <details class="sec" open><summary>Lahan Baku Sawah (LBS)</summary>${lbsR && lbsR.bidang ? `<table class="tbl big">
      ${baris("Jumlah bidang", lbsR.bidang.toLocaleString("id-ID"))}${baris("Sawah irigasi", ha(lbsR.irigasi_ha))}
      ${baris("Sawah non irigasi", ha(lbsR.non_irigasi_ha))}</table>` : '<p class="hint">Tidak ada data LBS di kecamatan ini.</p>'}</details>
    <details class="sec" open><summary>Lahan Sawah Dilindungi (LSD)</summary>${lsd && lsd.total_ha ? `<table class="tbl big">
      ${baris("Total LSD", ha(lsd.total_ha) + " · " + lsd.bidang.toLocaleString("id-ID") + " bidang")}
      ${baris("Ditetapkan LP2B", ha(lsd.lp2b_ha))}${baris("Ditetapkan LCP2B", ha(lsd.lcp2b_ha))}
      ${Object.entries(lsd.kesimpulan).map(([k, v]) => baris(esc(k), ha(v))).join("")}</table>` : '<p class="hint">Tidak ada data LSD di kecamatan ini.</p>'}</details>
    <details class="sec" open><summary>Pola ruang RTRW (6 terbesar)</summary>${r && r.pola_ruang.length ? `<table class="tbl big">
      ${r.pola_ruang.map(([k, v]) => baris(esc(k), ha(v))).join("")}</table>` : '<p class="hint">Tidak ada data.</p>'}</details>
    ${bagianKomoditas(nama)}
    <div class="aksi">${tombolKontak(kontak, pesan)}</div>
    <button class="btn" id="btnSemua">Lihat semua kecamatan</button>`;
  $("btnSemua").addEventListener("click", () => { $("fKecamatan").value = ""; pilihKecamatan(""); });
}

function pilihKecamatan(nama) {
  DASAR.pilihan = nama || null;
  const kec = kecamatanTerpilih();
  DASAR.setTopeng(kec || null);
  DASAR.segarkanLabel();
  terapkanFilter();
  segarkanKomoditas();
  if (kec) tampilkanKecamatan(kec);
  else {
    if (sorot) { map.removeLayer(sorot); sorot = null; }
    infoAwal();
    if (batasAwalPeta) map.flyToBounds(batasAwalPeta, { padding: [20, 20], duration: 0.8 });
  }
}

function isiPilihanKecamatan() {
  const sel = $("fKecamatan");
  if (!DASAR.kecamatan) return;
  DASAR.kecamatan.features.map(f => f.properties.nama).sort((x, y) => x.localeCompare(y, "id"))
    .forEach(n => sel.insertAdjacentHTML("beforeend", `<option value="${esc(n)}">${esc(n)}</option>`));
  sel.addEventListener("change", () => pilihKecamatan(sel.value));
}

// ===== Akses jalan: ruas jalan terdekat dari titik yang diklik =====
const KELAS_KOLEKTOR = ["Jalan Kolektor Primer", "Jalan Kolektor Sekunder"];

function jalanTerdekat(ll, saring, batas = Infinity) {
  const kx = 111320 * Math.cos(ll.lat * Math.PI / 180), ky = 110574;   // meter per derajat bujur / lintang
  let terbaik = null;
  for (const f of DASAR.jalan.features) {
    if (saring && !saring(f.properties)) continue;
    const b = bboxFitur(f);
    const lim = terbaik ? Math.min(terbaik.jarak, batas) : batas;
    if (lim < Infinity) {   // lewati ruas yang kotak batasnya sudah lebih jauh dari hasil terbaik
      const dx = Math.max(b[0] - ll.lng, 0, ll.lng - b[2]) * kx, dy = Math.max(b[1] - ll.lat, 0, ll.lat - b[3]) * ky;
      if (Math.hypot(dx, dy) > lim) continue;
    }
    const g = f.geometry, garis = g.type === "LineString" ? [g.coordinates] : g.coordinates;
    for (const ln of garis) for (let i = 1; i < ln.length; i++) {
      const ax = (ln[i - 1][0] - ll.lng) * kx, ay = (ln[i - 1][1] - ll.lat) * ky;
      const dx = (ln[i][0] - ll.lng) * kx - ax, dy = (ln[i][1] - ll.lat) * ky - ay, len2 = dx * dx + dy * dy;
      const t = len2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2)) : 0;
      const d = Math.hypot(ax + t * dx, ay + t * dy);
      if (d < (terbaik ? terbaik.jarak : batas)) terbaik = { jarak: d, f, titik: [ll.lat + (ay + t * dy) / ky, ll.lng + (ax + t * dx) / kx] };
    }
  }
  return terbaik;
}

// Titik-titik tepi poligon (maksimal ±150 sampel) untuk mengukur jarak dari tepi lahan
function titikTepi(f) {
  const g = f.geometry, polys = g.type === "Polygon" ? [g.coordinates] : g.coordinates, pts = [];
  polys.forEach(p => p[0].forEach(c => pts.push(c)));
  const langkah = Math.max(1, Math.ceil(pts.length / 150));
  return pts.filter((_, i) => i % langkah === 0).map(c => L.latLng(c[1], c[0]));
}
function jalanTerdekatDariLahan(f, saring) {
  let terbaik = null;
  for (const v of titikTepi(f)) {
    const h = jalanTerdekat(v, saring, terbaik ? terbaik.jarak : Infinity);
    if (h) { h.dari = [v.lat, v.lng]; terbaik = h; }
  }
  return terbaik;
}

const fmtJarak = m => m < 1000 ? Math.round(m) + " m" : (m / 1000).toFixed(1).replace(".", ",") + " km";

function bagianAkses(ll, lahan, kec) {
  const kosong = { html: "", gambar() {}, titikJalan: null, jarakJalan: Infinity, batasRute: null };
  if (!DASAR.jalan) return kosong;
  const dekat = lahan ? jalanTerdekatDariLahan(lahan) : jalanTerdekat(ll);
  if (!dekat) return kosong;
  const asal = dekat.dari || [ll.lat, ll.lng];
  const nama = p => (p.Nama_Tmpt && p.Nama_Tmpt !== "Tidak Ada") ? esc(p.Nama_Tmpt) + " · " : "";
  const chip = w => `<i class="sw" style="background:${w};display:inline-block;vertical-align:middle;margin-right:4px"></i>`;
  const baris = [`<tr><td>Jalan terdekat</td><td>${nama(dekat.f.properties)}${esc(dekat.f.properties.Jenis.replace("Jalan ", ""))} ·
    <b>${fmtJarak(dekat.jarak)}</b> garis lurus dari ${lahan ? "tepi lahan" : "titik klik"}</td></tr>`];

  // Rute sepanjang jalan dari kantor kecamatan & kantor kabupaten menuju jalan terdekat dari lahan
  const rute = []; let catatanPutus = "";
  if (JARINGAN.siap) {
    const titik = L.latLng(dekat.titik[0], dekat.titik[1]);
    let S = snapKeJaringan(titik);
    if (S && !JARINGAN.utama.has(JARINGAN.ruas[S.i].u)) {   // jalan terdekat terputus dari jaringan utama
      S = snapKeJaringan(titik, true);
      catatanPutus = `Jalan terdekat tidak tersambung ke jaringan utama pada data; rute dihitung dari jalan tersambung terdekat (${fmtJarak(S.jarak)} dari titik tersebut).`;
    }
    const kantorKec = kec && JARINGAN.ibukota.find(f => f.properties.Ket === "Ibukota Kecamatan" && f.properties.kecamatan === kec.properties.nama);
    const kantorKab = JARINGAN.ibukota.find(f => f.properties.Ket === "Ibukota Kabupaten");
    [[kantorKab, "#7c3aed", 8], [kantorKec, "#2563eb", 5]].forEach(([f, warna, tebal]) => {
      if (!f || !S) return;
      const E = kantorDiJaringan(f), r = E && cariRute(S, E);
      const judul = f.properties.Nama_Tmpt;
      if (!r) { baris.push(`<tr><td>${chip(warna)}Dari ${esc(judul)}</td><td><i>tidak ada jalur tersambung pada data jalan</i></td></tr>`); return; }
      const via = r.ringkas.filter(x => x.m >= 100).sort((p, q) => q.m - p.m).slice(0, 3).map(x => `${esc(x.label)} (${fmtJarak(x.m)})`).join(", ");
      baris.push(`<tr><td>${chip(warna)}Dari ${esc(judul)}</td><td><b>${fmtJarak(r.m)}</b> lewat jalan${via ? `<br><span class="hint">via ${via}</span>` : ""}</td></tr>`);
      rute.push({ f, warna, tebal, r, judul });
    });
  }
  const batasRute = rute.length ? L.latLngBounds(rute.flatMap(x => x.r.koordinat)) : null;
  return {
    titikJalan: dekat.titik, jarakJalan: dekat.jarak, batasRute,
    gambar(sorot) {
      rute.forEach(x => {   // rute menyusuri garis jalan; kantor kabupaten digambar dulu (lebar) agar rute kecamatan terlihat di atasnya
        L.polyline(x.r.koordinat, { pane: "sorot", interactive: false, color: x.warna, weight: x.tebal, opacity: x.tebal > 6 ? 0.45 : 0.9, lineJoin: "round" }).addTo(sorot);
        const k = x.f.geometry.coordinates;
        L.circleMarker([k[1], k[0]], { pane: "sorot", interactive: false, radius: 6, color: "#fff", weight: 2, fillColor: x.warna, fillOpacity: 1 })
          .bindTooltip(esc(x.judul), { permanent: true, direction: "top", className: "tip-jarak" }).addTo(sorot);
      });
      if (dekat.jarak >= 3) L.polyline([asal, dekat.titik], { pane: "sorot", interactive: false, color: "#6b7280", weight: 3, dashArray: "2 6" })
        .bindTooltip(fmtJarak(dekat.jarak), { permanent: true, direction: "center", className: "tip-jarak" }).addTo(sorot);
    },
    html: `<details class="sec" open><summary>${lahan ? "Akses jalan menuju lahan" : "Akses jalan"}</summary><table class="tbl big">${baris.join("")}</table>
      ${batasRute ? '<button class="btn kecil" id="btnRute">Lihat seluruh rute</button>' : ""}
      <p class="catatan">Rute dihitung mengikuti garis jalan pada data Peta Dasar (jarak terpendek), tanpa memperhitungkan jalan satu arah, kondisi jalan, atau kemacetan.
      Garis titik-titik abu-abu dari ${lahan ? "tepi lahan" : "titik klik"} ke jalan adalah garis lurus karena tidak ada data jalan masuk. ${catatanPutus}</p></details>`
  };
}

function tampilkanHasil(ll, kec, desa, hasil) {
  if (sorot) map.removeLayer(sorot);
  sorot = L.layerGroup().addTo(map);

  // Sorot objek berwilayah (poligon) yang paling kecil di titik itu
  const poligon = hasil.filter(h => h.jenis === "lbs" || h.l.tipe === "area").sort((x, y) => luasBBox(x.f) - luasBBox(y.f));
  const kecil = poligon[0];
  if (kecil) L.geoJSON(kecil.f, { pane: "sorot", interactive: false, style: { color: "#111827", weight: 3, fill: false } }).addTo(sorot);
  const terpilihKom = komoditasTerpilih; komoditasTerpilih = null;
  const lahanHit = hasil.find(h => h.jenis === "lbs");
  const akses = bagianAkses(ll, lahanHit ? lahanHit.f : null, kec);
  akses.gambar(sorot);
  L.circleMarker(ll, { pane: "sorot", interactive: false, radius: 6, color: "#111827", weight: 2, fillColor: "#fff", fillOpacity: 1 }).addTo(sorot);

  // Zoom: ke objek kecil yang diklik; kalau objeknya besar, ke titik klik; kalau tidak ada objek, ke kecamatan
  if (!hasil.length) map.flyToBounds(L.geoJSON(kec).getBounds(), { padding: [30, 30], duration: 0.8 });
  else if (kecil && luasBBox(kecil.f) < 0.2 * luasBatas(batasAwalPeta)) {
    const b = bboxFitur(kecil.f);
    const bb = L.latLngBounds([[b[1], b[0]], [b[3], b[2]]]);
    if (akses.titikJalan && akses.jarakJalan < 3000) bb.extend(akses.titikJalan);   // pastikan jalan masuk ikut terlihat
    map.flyToBounds(bb, { padding: [40, 40], maxZoom: 17, duration: 0.8 });
  } else map.flyTo(ll, Math.min(Math.max(map.getZoom() + 1.5, 11), 14), { duration: 0.8 });

  const lbsHit = hasil.find(h => h.jenis === "lbs");
  const polaRuang = hasil.find(h => h.l && h.l.id === "rtrw_pola_ruang");
  const kontak = kontakUntuk({ kecamatan: kec.properties.nama, desa: desa && desa.properties.nama });
  const lokasi = [desa ? "Desa " + desa.properties.nama : "", "Kecamatan " + kec.properties.nama].filter(Boolean).join(", ");
  const pesan = `Halo ${kontak.nama}, saya tertarik berinvestasi di lokasi koordinat ${ll.lat.toFixed(5)}, ${ll.lng.toFixed(5)} (${lokasi})` +
    (lbsHit ? `, lahan sawah ID ${lbsHit.f.properties.id} (${fmt(lbsHit.f.properties.luas_ha)} ha)` : "") +
    (polaRuang ? `, pola ruang ${polaRuang.f.properties.Pola_Ruang}` : "") + ". Mohon informasi lebih lanjut.";

  $("info").innerHTML = `<h2>${esc(desa ? "Desa " + desa.properties.nama : "Kecamatan " + kec.properties.nama)}</h2>
    <p class="hint">${desa ? "Kecamatan " + esc(kec.properties.nama) + " · " : ""}${ll.lat.toFixed(5)}, ${ll.lng.toFixed(5)}</p>
    <p class="hint">${hasil.length ? hasil.length + " objek pada titik ini dari layer yang aktif" : "Tidak ada layer aktif di titik ini. Centang layer di panel kiri untuk melihat datanya."}</p>
    ${bagianWilayah(kec, desa)}${bagianKomoditas(kec.properties.nama, terpilihKom)}${akses.html}${hasil.map(h => h.jenis === "lbs" ? bagianLBS(h) : bagianTematik(h)).join("")}
    <div class="aksi"><a target="_blank" rel="noopener" href="https://www.google.com/maps?q=${ll.lat},${ll.lng}">Buka di Google Maps</a> ·
      <a target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${ll.lat},${ll.lng}">Rute ke lokasi</a><br>${tombolKontak(kontak, pesan)}</div>
    <button class="btn" id="btnTutup">Tutup &amp; lihat semua</button>`;
  $("btnTutup").addEventListener("click", tutupInfo);
  const btnRute = $("btnRute");
  if (btnRute) btnRute.addEventListener("click", () => map.flyToBounds(akses.batasRute, { padding: [50, 50], duration: 0.8 }));
  document.querySelectorAll("[data-fokus]").forEach(b => b.addEventListener("click", () => { $("fKecamatan").value = b.dataset.fokus; pilihKecamatan(b.dataset.fokus); }));
}

function klikPeta(ll) {
  if (!dalamCakupan(ll)) return;
  const kec = cariWilayah(ll, DASAR.kecamatan);
  if (!kec) return;
  tampilkanHasil(ll, kec, cariWilayah(ll, DASAR.desa), kumpulkanHasil(ll));
}
map.on("click", e => klikPeta(e.latlng));

async function muatLBS() {
  const sumber = DAFTAR_DATA.find(d => d.id === "lbs");
  try {
    await Promise.all([muatKontak(), muatRingkasan()]);
    const res = await fetch(APP.base + sumber.file);
    if (!res.ok) throw new Error(res.status);
    const geojson = await res.json();
    geojson.features = geojson.features.filter(f => dalamCakupanNama(f.properties.kecamatan));
    geojson.features.forEach(f => { const p = f.properties, s = statKec[p.kecamatan] || (statKec[p.kecamatan] = { n: 0, ha: 0 }); s.n++; s.ha += p.luas_ha; });
    lbs = L.geoJSON(geojson, {
      interactive: false,
      style: f => ({ color: WARNA[f.properties.jenis_sawah], weight: 0.6,
                     fillColor: WARNA[f.properties.jenis_sawah], fillOpacity: 0.55 })
    }).addTo(map);
    batasAwalPeta = (await dasarSiap) || lbs.getBounds();
    map.fitBounds(batasAwalPeta);
    batasiKeBondowoso(map, batasAwalPeta);
    isiPilihanKecamatan();
    ["fIrigasi", "fNonIrigasi", "luasMin", "luasMax"].forEach(id => $(id).addEventListener("input", terapkanFilter));
    terapkanFilter();
  } catch (e) {
    $("panel").insertAdjacentHTML("afterbegin",
      `<div class="err"><b>Data tidak bisa dimuat.</b><br>Jalankan lewat server lokal (VS Code → klik kanan index.html → Open with Live Server), jangan klik dua kali file HTML-nya.</div>`);
  }
}
muatJaringan();
muatKomoditas();
muatLBS();
