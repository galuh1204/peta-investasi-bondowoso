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

let ringkasanKab = null;
function infoAwal() {
  const r = ringkasanKab;
  if (!r) {
    $("info").innerHTML = `<h2>Kabupaten Bondowoso</h2>${kotakPetunjuk()}`;
    perbaruiPetunjuk();
    return;
  }
  const ha = v => fmt(v) + " ha", baris = (k, v) => `<tr><td>${k}</td><td>${v}</td></tr>`;
  const sec = (judul, isi, buka = true) => `<details class="sec"${buka ? " open" : ""}><summary>${judul}</summary>${isi}</details>`;
  const tabel = isi => `<table class="tbl big">${isi}</table>`;
  const persen = v => (v / r.luas_ha * 100).toFixed(1).replace(".", ",") + "%";
  const totalJalan = r.jalan_km ? Object.values(r.jalan_km).reduce((x, y) => x + y, 0) : 0;
  const kontak = kontakUntuk({});
  const pesan = `Halo ${kontak.nama}, saya tertarik berinvestasi di Kabupaten Bondowoso. Mohon informasi lebih lanjut.`;
  $("info").innerHTML = `<h2>Kabupaten Bondowoso</h2>
    <p class="hint">Jawa Timur · ${KECAMATAN_PROYEK.length ? "ringkasan Kecamatan " + KECAMATAN_PROYEK.join(" dan ") : "ringkasan seluruh kabupaten"}</p>
    ${kotakPetunjuk()}
    ${sec("Wilayah", tabel(baris("Luas wilayah", ha(r.luas_ha)) + baris("Kecamatan", r.kecamatan) + baris("Desa / kelurahan", r.desa) +
      (r.jalan_km ? baris("Panjang jalan (data peta)", fmt(totalJalan) + " km") + baris("Jalan raya utama", fmt(r.jalan_km["Jalan Kolektor Primer"] || 0) + " km (kolektor primer)") : "")))}
    ${sec("Lahan Baku Sawah (LBS)", tabel(baris("Jumlah bidang", r.lbs.bidang.toLocaleString("id-ID")) + baris("Sawah irigasi", ha(r.lbs.irigasi_ha)) +
      baris("Sawah non irigasi", ha(r.lbs.non_irigasi_ha)) + baris("Terluas per kecamatan", r.sawah_terluas.map(([k, v]) => esc(k) + " " + fmt(v)).join(", ") + " ha")))}
    ${sec("Lahan Sawah Dilindungi (LSD)", tabel(baris("Total LSD", ha(r.lsd.total_ha) + " · " + r.lsd.bidang.toLocaleString("id-ID") + " bidang") +
      baris("Ditetapkan LP2B", ha(r.lsd.lp2b_ha)) + baris("Ditetapkan LCP2B", ha(r.lsd.lcp2b_ha)) +
      Object.entries(r.lsd.kesimpulan).map(([k, v]) => baris(esc(k), ha(v))).join("")))}
    ${sec("Pola ruang RTRW 2024", tabel(r.pola_ruang.slice(0, 8).map(([k, v]) => baris(esc(k), ha(v) + " · " + persen(v))).join("")), false)}
    ${r.hutan ? sec("Kawasan hutan", tabel(r.hutan.map(([k, v]) => baris(esc(k), ha(v))).join("")), false) : ""}
    ${typeof ringkasKomoditasKabupaten === "function" ? ringkasKomoditasKabupaten() : ""}
    ${typeof ringkasPerusahaan === "function" && DASAR.kecamatan ? ringkasPerusahaan(DASAR.kecamatan.features.map(f => f.properties.nama), "Perusahaan &amp; usaha", false) : ""}
    ${typeof ringkasLKPM === "function" && DASAR.kecamatan ? ringkasLKPM(DASAR.kecamatan.features.map(f => f.properties.nama), "Perusahaan (LKPM): UMK &amp; Non UMK", true) : ""}
    ${typeof ringkasKomoditasLainKabupaten === "function" ? ringkasKomoditasLainKabupaten() : ""}
    <div class="aksi">${tombolKontak(kontak, pesan)}</div>`;
  perbaruiPetunjuk();
}

let fokusKec = null;   // kecamatan yang sedang "dimasuki" lewat klik di peta (hanya zoom + info, TIDAK memfilter)
let fokusDesa = null;   // desa yang sedang "dimasuki" lewat klik: {kec, nama} (juga TANPA filter)
let tingkatInfo = "awal";   // "awal" | "desa" | "kecamatan" | "detail"
// kecamatan yang sedang aktif: hasil filter (dropdown) atau hasil klik di peta
const kecamatanTerpilih = () => {
  const n = namaPilihanTunggal() || fokusKec;   // filter 1 kecamatan, atau kecamatan yang dimasuki lewat klik
  return (n && DASAR.kecamatan) ? DASAR.kecamatan.features.find(f => f.properties.nama === n) : null;
};

// Keluar dari kecamatan yang dimasuki lewat klik: kembali melihat seluruh kabupaten (filter tidak tersentuh)
function keluarKecamatan() {
  fokusKec = null; fokusDesa = null; tingkatInfo = "awal";
  if (sorot) { map.removeLayer(sorot); sorot = null; }
  infoAwal();
  if (batasAwalPeta) map.flyToBounds(batasAwalPeta, { padding: [20, 20], duration: 0.8 });
}

const warnaSorot = () => (temaGelap() ? "#4ade80" : "#16a34a");   // hijau: garis tepi objek yang dipilih (tidak menyerupai warna jalan/rute)
const warnaBingkai = () => (temaGelap() ? "#0b1016" : "#fff");     // bingkai di sekeliling garis sorot & rute
function gambarOutline(grup, fitur) {
  L.geoJSON(fitur, { pane: "sorot", interactive: false, style: { color: warnaBingkai(), weight: 7, fill: false, opacity: 0.9 } }).addTo(grup);
  L.geoJSON(fitur, { pane: "sorot", interactive: false, style: { color: warnaSorot(), weight: 3.5, fill: false } }).addTo(grup);
}

const fiturKec = n => DASAR.kecamatan && DASAR.kecamatan.features.find(f => f.properties.nama === n);
const fiturDesa = (k, n) => DASAR.desa && DASAR.desa.features.find(f => f.properties.kecamatan === k && f.properties.nama === n);

function tutupInfo() {
  if (sorot) { map.removeLayer(sorot); sorot = null; }
  if (fokusDesa && !DASAR.pilihan) { tampilkanDesa(fiturKec(fokusDesa.kec), fiturDesa(fokusDesa.kec, fokusDesa.nama)); return; }
  if (DASAR.pilihan && DASAR.pilihan.size > 1) { tampilkanPilihan(); return; }
  const kec = kecamatanTerpilih();
  if (kec) { tampilkanKecamatan(kec); return; }
  tingkatInfo = "awal";
  infoAwal();
  if (batasAwalPeta) map.flyToBounds(batasAwalPeta, { padding: [20, 20], duration: 0.8 });
}

const luasBatas = b => (b.getNorth() - b.getSouth()) * (b.getEast() - b.getWest());

document.addEventListener("keydown", e => {
  if (e.key !== "Escape") return;
  if (bantuanTerbuka()) { tutupBantuan(); return; }
  if (tingkatInfo === "detail") tutupInfo();
  else if ((tingkatInfo === "kecamatan" || tingkatInfo === "desa") && !DASAR.pilihan) keluarKecamatan();
});
infoAwal();

// ===== Layer tematik =====
const tematikAktif = {};
let tersediaTematik = new Set();

const ABAIKAN = /^(fid|shape.*|objectid)$/i;
const LABEL = { luas_ha: "Luas (ha)", panjang_km: "Panjang (km)", Ket_Tmbhan: "Fungsi kawasan hutan",
  Fungsi_Kawasan_Hutan: "Kode fungsi", Nomor_Surat_Keputusan: "Nomor SK", Keterngan: "Keterangan",
  NAMOBJ: "Nama objek", STSJRN: "Status jaringan", Pola_Ruang: "Pola ruang", Jenis_Pola_Ruang: "Jenis pola ruang",
  Kode_KP2B: "Kode KP2B", Status_LSD: "Status LSD", Pola_Ruang_RTRW: "Pola ruang RTRW", Zona_RDTR: "Zona RDTR",
  Penetapan_LP2B: "Penetapan LP2B", Kesesuaian_RTRW: "Kesesuaian dgn kawasan pangan RTRW", jumlah_bidang: "Jumlah bidang",
  Jenis_Usaha: "Jenis usaha", Pengaju: "Pengaju izin", Dokumen: "Dokumen", Tipe_Hak: "Tipe hak", Kecamatan: "Kecamatan", Desa: "Desa" };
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
  const judul = (l.judulKolom && p[l.judulKolom]) || (l.kelas && p[l.kelas]) || l.nama;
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
    return `<details><summary>${k} <small>${ada}/${items.length} tersedia</small></summary>${pintasHtml()}` +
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
      if (typeof zoomKeBatas === "function") zoomKeBatas(tematikAktif[l.id].getBounds());   // baru dicentang -> otomatis zoom ke layernya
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
    const tampil = aktif[p.jenis_sawah] && p.luas_ha >= min && p.luas_ha <= max && dalamPilihan(p.kecamatan);
    l._sembunyi = !tampil;
    l.setStyle({ opacity: tampil ? 1 : 0, fillOpacity: tampil ? 0.55 : 0 });
    if (tampil) { n++; ha += p.luas_ha; }
  });
  $("statBidang").textContent = n.toLocaleString("id-ID");
  $("statLuas").textContent = fmt(ha);
}

// ===== Klik wilayah (kecamatan/desa) di area kosong peta =====
const statKec = {};   // {kecamatan: {n bidang sawah, ha}}
const statDesa = {};  // {"kecamatan|desa": {n, ha}}

// Cakupan proyek (KECAMATAN_PROYEK di config.js); kosong = seluruh kabupaten
const dalamCakupanNama = nama => !KECAMATAN_PROYEK.length || KECAMATAN_PROYEK.includes(nama);
const dalamCakupan = ll => {
  if (!KECAMATAN_PROYEK.length && !DASAR.pilihan) return true;
  const k = cariWilayah(ll, DASAR.kecamatan);
  return !!k && dalamPilihan(k.properties.nama);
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

// Lahan sawah (LBS) yang terlihat dan mengandung titik ll
function lahanSemua(ll) {
  const hasil = [];
  if (lbs && map.hasLayer(lbs)) lbs.eachLayer(l => {
    if (l._sembunyi) return;
    const b = bboxFitur(l.feature);
    if (ll.lng < b[0] || ll.lng > b[2] || ll.lat < b[1] || ll.lat > b[3]) return;
    if (dalamPoligonGeom(ll, l.feature.geometry)) hasil.push(l.feature);
  });
  return hasil;
}
const lahanDi = ll => lahanSemua(ll)[0] || null;

function kumpulkanHasil(ll) {
  const kPx = 256 * Math.pow(2, map.getZoom()) / 360, tolPx = 12;
  const hasil = lahanSemua(ll).map(f => ({ jenis: "lbs", f }));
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
  const s = statKec[kp.nama], sd = desa && statDesa[kp.nama + "|" + desa.properties.nama];
  return `<details class="sec" open><summary>Wilayah administrasi</summary>
    <table class="tbl big">
      ${desa ? `<tr><td>Desa</td><td>${esc(desa.properties.nama)} (${fmt(desa.properties.luas_ha)} ha)</td></tr>
      <tr><td>Sawah (LBS) desa</td><td>${sd ? sd.n.toLocaleString("id-ID") + " bidang · " + fmt(sd.ha) + " ha" : "tidak ada lahan sawah"}</td></tr>` : ""}
      <tr><td>Kecamatan</td><td>${esc(kp.nama)} (${fmt(kp.luas_ha)} ha, ${jumlahDesa} desa)</td></tr>
      <tr><td>Sawah (LBS) kecamatan</td><td>${s ? s.n.toLocaleString("id-ID") + " bidang · " + fmt(s.ha) + " ha" : "tidak ada data"}</td></tr>
    </table></details>`;
}

// ===== Filter kecamatan + info kecamatan =====
let ringkasan = null;
let ringkasanDesa = null;

// Gabungan ringkasan beberapa kecamatan (dipakai sebagai ringkasan awal saat ada cakupan proyek)
function ringkasanCakupan(daftar) {
  const t = { luas_ha: 0, kecamatan: 0, desa: 0, lbs: { bidang: 0, irigasi_ha: 0, non_irigasi_ha: 0 }, sawah_terluas: [],
    lsd: { total_ha: 0, bidang: 0, lp2b_ha: 0, lcp2b_ha: 0, kesimpulan: {} }, pola_ruang: [] }, pola = {};
  daftar.forEach(n => {
    const r = ringkasan[n]; if (!r) return;
    t.kecamatan++; t.luas_ha += r.luas_ha; t.desa += r.desa.length;
    ["bidang", "irigasi_ha", "non_irigasi_ha"].forEach(k => { t.lbs[k] += r.lbs[k]; });
    ["total_ha", "bidang", "lp2b_ha", "lcp2b_ha"].forEach(k => { t.lsd[k] += r.lsd[k]; });
    Object.entries(r.lsd.kesimpulan).forEach(([k, v]) => { t.lsd.kesimpulan[k] = (t.lsd.kesimpulan[k] || 0) + v; });
    r.pola_ruang.forEach(([k, v]) => { pola[k] = (pola[k] || 0) + v; });
    t.sawah_terluas.push([n, r.lbs.irigasi_ha + r.lbs.non_irigasi_ha]);
  });
  t.sawah_terluas.sort((a, b) => b[1] - a[1]);
  t.pola_ruang = Object.entries(pola).sort((a, b) => b[1] - a[1]);
  return t;   // tanpa jalan_km & hutan (tidak ada datanya per kecamatan)
}
async function muatRingkasan() {
  try {
    const [r1, r2, r3] = await Promise.all([fetch(APP.base + "data/ringkasan_kecamatan.json"), fetch(APP.base + "data/ringkasan_desa.json"), fetch(APP.base + "data/ringkasan_kabupaten.json")]);
    if (r1.ok) ringkasan = await r1.json();
    if (r2.ok) ringkasanDesa = await r2.json();
    if (r3.ok) ringkasanKab = await r3.json();
    if (KECAMATAN_PROYEK.length && ringkasan) ringkasanKab = ringkasanCakupan(KECAMATAN_PROYEK);   // ringkasan awal = gabungan kecamatan proyek
    if (ringkasanKab && tingkatInfo === "awal") infoAwal();
  } catch (e) { /* info singkat saja */ }
}

function masukKecamatan(kec) {   // zoom + info kecamatan, tanpa filter
  fokusKec = kec.properties.nama; fokusDesa = null;
  tampilkanKecamatan(kec);
}

// Info sebuah desa: zoom ke desa + ringkasan sawah, LSD, pola ruang, hutan, dan komoditas unggulan kecamatannya. Peta tidak difilter.
function tampilkanDesa(kec, desa) {
  tingkatInfo = "desa";
  const kn = kec.properties.nama, dn = desa.properties.nama, r = ringkasanDesa && ringkasanDesa[kn + "|" + dn];
  if (sorot) map.removeLayer(sorot);
  sorot = L.layerGroup().addTo(map);
  gambarOutline(sorot, desa);
  map.flyToBounds(L.geoJSON(desa).getBounds(), { padding: [30, 30], maxZoom: 15, duration: 0.8 });
  const terpilihKom = komoditasTerpilih; komoditasTerpilih = null;

  const ha = v => fmt(v) + " ha", baris = (k, v) => `<tr><td>${k}</td><td>${v}</td></tr>`;
  const sawah = r && r.lbs && r.lbs.bidang
    ? baris("Lahan sawah (LBS)", r.lbs.bidang.toLocaleString("id-ID") + " bidang") + baris("Sawah irigasi", ha(r.lbs.irigasi_ha)) + baris("Sawah non irigasi", ha(r.lbs.non_irigasi_ha))
    : baris("Lahan sawah (LBS)", "tidak ada");
  const lsd = r && r.lsd;
  const daftar = (judul, isi, kosong) => `<details class="sec" open><summary>${judul}</summary>${isi ? `<table class="tbl big">${isi}</table>` : `<p class="hint">${kosong}</p>`}</details>`;
  const kontak = kontakUntuk({ kecamatan: kn, desa: dn });
  const pesan = `Halo ${kontak.nama}, saya tertarik berinvestasi di Desa ${dn}, Kecamatan ${kn}. Mohon informasi lebih lanjut.`;

  $("info").innerHTML = `${remah("desa", kn, dn)}<h2>Desa ${esc(dn)}</h2>
    <p class="hint">Kecamatan ${esc(kn)} · klik lahan atau titik di dalam desa untuk detailnya. Kecamatan lain tetap terlihat.</p>
    ${daftar("Desa", baris("Luas wilayah", ha(desa.properties.luas_ha)) + baris("Kecamatan", esc(kn)) + sawah)}
    ${daftar("Lahan Sawah Dilindungi (LSD)", lsd && lsd.total_ha ? baris("Total LSD", ha(lsd.total_ha)) + baris("Ditetapkan LP2B", ha(lsd.lp2b_ha)) + baris("Ditetapkan LCP2B", ha(lsd.lcp2b_ha)) +
      Object.entries(lsd.kesimpulan).map(([k, v]) => baris(esc(k), ha(v))).join("") : "", "Tidak ada lahan LSD di desa ini.")}
    ${daftar("Pola ruang RTRW", r && r.pola_ruang.length ? r.pola_ruang.map(([k, v]) => baris(esc(k), ha(v))).join("") : "", "Tidak ada data.")}
    ${r && r.hutan.length ? daftar("Kawasan hutan", r.hutan.map(([k, v]) => baris(esc(k), ha(v))).join(""), "") : ""}
    ${bagianKomoditas(kn, terpilihKom)}${bagianPerusahaan(kn, dn)}${typeof bagianLKPM === "function" ? bagianLKPM(kn, dn) : ""}
    <div class="aksi">${tombolKontak(kontak, pesan)}</div>
    <button class="btn" id="btnInfoKec">Info kecamatan ${esc(kn)}</button>
    ${DASAR.pilihan ? "" : '<button class="btn" id="btnFilterKec">Filter peta ke kecamatan ini</button>'}
    <button class="btn" id="btnSemua">${DASAR.pilihan ? "Lihat semua kecamatan" : "Kembali ke seluruh kabupaten"}</button>`;
  $("btnInfoKec").addEventListener("click", () => (DASAR.pilihan ? tampilkanKecamatan(kec) : masukKecamatan(kec)));
  const bf = $("btnFilterKec");
  if (bf) bf.addEventListener("click", () => terapkanPilihan(new Set([kn])));
  $("btnSemua").addEventListener("click", () => navigasiRemah("kab"));
  perbaruiPetunjuk();
}

// Klik titik komoditas: tampilkan komoditas kecamatannya (tanpa filter); kalau sedang difilter, tampilkan detail titiknya
function klikKomoditas(t) {
  komoditasTerpilih = t;
  const kec = fiturKec(t.kec);
  if (!kec) return;
  if (DASAR.pilihan) klikPeta(L.latLng(t.lat, t.lng)); else masukKecamatan(kec);
  zoomKePosisi(L.latLng(t.lat, t.lng), 15);   // langsung zoom ke titik komoditas yang diklik
}

function tampilkanKecamatan(kec) {
  tingkatInfo = "kecamatan";
  const nama = kec.properties.nama, r = ringkasan && ringkasan[nama];
  if (sorot) map.removeLayer(sorot);
  sorot = L.layerGroup().addTo(map);
  gambarOutline(sorot, kec);
  map.flyToBounds(L.geoJSON(kec).getBounds(), { padding: [30, 30], duration: 0.8 });

  const terpilihKom = komoditasTerpilih; komoditasTerpilih = null;
  const ha = v => fmt(v) + " ha", baris = (k, v) => `<tr><td>${k}</td><td>${v}</td></tr>`;
  const lsd = r && r.lsd, lbsR = r && r.lbs;
  const kontak = kontakUntuk({ kecamatan: nama });
  const pesan = `Halo ${kontak.nama}, saya tertarik berinvestasi di Kecamatan ${nama}. Mohon informasi lebih lanjut.`;
  $("info").innerHTML = `${remah("kecamatan", nama)}<h2>Kecamatan ${esc(nama)}</h2>
    <p class="hint">${DASAR.pilihan ? `Peta difilter ke ${DASAR.pilihan.size} kecamatan. ` : "Kecamatan lain tetap terlihat. "}Klik desa atau lahan di dalam kecamatan untuk detailnya.</p>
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
      ${r.pola_ruang.slice(0, 6).map(([k, v]) => baris(esc(k), ha(v))).join("")}</table>` : '<p class="hint">Tidak ada data.</p>'}</details>
    ${bagianKomoditas(nama, terpilihKom)}${bagianPerusahaan(nama)}${typeof bagianLKPM === "function" ? bagianLKPM(nama) : ""}
    <div class="aksi">${tombolKontak(kontak, pesan)}</div>
    ${DASAR.pilihan ? "" : '<button class="btn" id="btnFilterKec">Filter peta ke kecamatan ini</button> '}
    <button class="btn" id="btnSemua">${DASAR.pilihan ? "Lihat semua kecamatan" : "Kembali ke seluruh kabupaten"}</button>`;
  $("btnSemua").addEventListener("click", () => { if (DASAR.pilihan) terapkanPilihan(null); else keluarKecamatan(); });
  const bf = $("btnFilterKec");
  if (bf) bf.addEventListener("click", () => terapkanPilihan(new Set([nama])));
  perbaruiPetunjuk();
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

function bagianAkses(ll, lahan) {
  const kosong = { html: "", gambar() {}, titikJalan: null, jarakJalan: Infinity, batasRute: null };
  if (!DASAR.jalan) return kosong;
  const dekat = jalanTerdekatDariLahan(lahan);
  if (!dekat) return kosong;
  const nm = p => bersihkanNama(p.Nama_Tmpt);
  const baris = [`<tr><td>Jalan terdekat</td><td>${nm(dekat.f.properties) ? esc(nm(dekat.f.properties)) + " · " : ""}${esc(dekat.f.properties.Jenis.replace("Jalan ", ""))}
    · <b>${fmtJarak(dekat.jarak)}</b> garis lurus dari tepi lahan</td></tr>`];

  // Satu rute saja, searah: dari jalan raya utama (atau kantor kabupaten) menuju jalan di depan lahan
  let r = null, asalNama = "Jalan utama", catatanPutus = "";
  if (JARINGAN.siap) {
    const titik = L.latLng(dekat.titik[0], dekat.titik[1]);
    let S = snapKeJaringan(titik);
    if (S && !JARINGAN.utama.has(JARINGAN.ruas[S.i].u)) {   // jalan terdekat terputus dari jaringan utama
      S = snapKeJaringan(titik, true);
      catatanPutus = `Jalan terdekat tidak tersambung ke jaringan utama pada data; rute dihitung dari jalan tersambung terdekat (${fmtJarak(S.jarak)} dari titik tersebut).`;
    }
    if (S && ASAL_RUTE === "kantor_kabupaten") {
      const f = JARINGAN.ibukota.find(x => x.properties.Ket === "Ibukota Kabupaten"), E = f && kantorDiJaringan(f), rr = E && cariRute(S, E);
      if (rr) { r = balikRute(rr); r.namaJalanUtama = f.properties.Nama_Tmpt; asalNama = "Kantor Pemerintah Kabupaten"; }
    } else if (S) r = cariRuteDariJalanUtama(S);
  }
  if (!JARINGAN.siap) { /* tanpa rute */ }
  else if (!r) baris.push(`<tr><td>${asalNama === "Jalan utama" ? "Dari jalan utama" : "Dari " + asalNama}</td><td><i>tidak ada jalur tersambung pada data jalan</i></td></tr>`);
  else if (r.langsung) baris.push(`<tr><td>Dari jalan utama</td><td>Lahan berada <b>tepat di jalan utama</b> (${esc(r.namaJalanUtama)}).</td></tr>`);
  else {
    const total = {}; r.ringkas.forEach(x => { total[x.label] = (total[x.label] || 0) + x.m; });   // gabungkan ruas yang namanya sama
    const via = Object.entries(total).filter(([, m]) => m >= 100).sort((p, q) => q[1] - p[1]).slice(0, 3).map(([k, m]) => `${esc(k)} (${fmtJarak(m)})`).join(", ");
    baris.push(`<tr><td>${asalNama === "Jalan utama" ? "Dari jalan utama" : "Dari " + esc(asalNama)}</td><td>${asalNama === "Jalan utama" ? esc(r.namaJalanUtama) + "<br>" : ""}<b>${fmtJarak(r.m)}</b> lewat jalan${via ? `<br><span class="hint">via ${via}</span>` : ""}</td></tr>`);
  }
  const adaRute = r && !r.langsung;
  const batasRute = adaRute ? L.latLngBounds(r.koordinat.concat([dekat.dari])) : null;
  return {
    titikJalan: dekat.titik, jarakJalan: dekat.jarak, batasRute,
    gambar(sorot) {
      if (adaRute) {
        L.polyline(r.koordinat, { pane: "sorot", interactive: false, color: warnaBingkai(), weight: 9, opacity: 0.9, lineJoin: "round" }).addTo(sorot);   // bingkai pemisah dari latar
        L.polyline(r.koordinat, { pane: "sorot", interactive: false, color: "#2563eb", weight: 5, opacity: 0.95, lineJoin: "round" }).addTo(sorot);
        L.circleMarker(r.asal, { pane: "sorot", interactive: false, radius: 7, color: "#fff", weight: 2, fillColor: "#2563eb", fillOpacity: 1 })
          .bindTooltip(esc("Mulai: " + (asalNama === "Jalan utama" ? "jalan utama " : "") + r.namaJalanUtama), { permanent: true, direction: "top", className: "tip-jarak" }).addTo(sorot);
      }
      if (dekat.jarak >= 3) L.polyline([dekat.dari, dekat.titik], { pane: "sorot", interactive: false, color: "#6b7280", weight: 3, dashArray: "2 6" })
        .bindTooltip(fmtJarak(dekat.jarak), { permanent: true, direction: "center", className: "tip-jarak" }).addTo(sorot);
    },
    html: `<details class="sec" open><summary>Akses jalan menuju lahan</summary><table class="tbl big">${baris.join("")}</table>
      ${batasRute ? '<button class="btn kecil" id="btnRute">Lihat seluruh rute</button>' : ""}
      <p class="catatan">Rute satu arah mengikuti garis jalan pada data Peta Dasar (jarak terpendek), tanpa memperhitungkan jalan satu arah, kondisi jalan, atau kemacetan.
      Garis titik-titik abu-abu dari tepi lahan ke jalan adalah garis lurus karena tidak ada data jalan masuk. ${catatanPutus}</p></details>`
  };
}

function tampilkanHasil(ll, kec, desa, hasil) {
  tingkatInfo = "detail";
  if (sorot) map.removeLayer(sorot);
  sorot = L.layerGroup().addTo(map);
  const terpilihKom = komoditasTerpilih; komoditasTerpilih = null;
  const lahanHit = hasil.find(h => h.jenis === "lbs");
  const kosong = { html: "", gambar() {}, titikJalan: null, jarakJalan: Infinity, batasRute: null };
  const akses = lahanHit ? bagianAkses(ll, lahanHit.f) : kosong;

  // Klik lahan -> zoom ke lahan (dan jalan masuknya). Klik tempat lain -> masuk ke desanya.
  gambarOutline(sorot, lahanHit ? lahanHit.f : (desa || kec));
  akses.gambar(sorot);
  if (lahanHit) {
    L.circleMarker(ll, { pane: "sorot", interactive: false, radius: 6, color: warnaSorot(), weight: 2, fillColor: "#fff", fillOpacity: 1 }).addTo(sorot);
    const b = bboxFitur(lahanHit.f), bb = L.latLngBounds([[b[1], b[0]], [b[3], b[2]]]);
    if (akses.titikJalan && akses.jarakJalan < 3000) bb.extend(akses.titikJalan);   // pastikan jalan masuk ikut terlihat
    map.flyToBounds(bb, { padding: [40, 40], maxZoom: 17, duration: 0.8 });
  } else if (hasil.some(h => h.l)) zoomKeObjek(ll);   // kena objek layer -> langsung zoom ke posisi yang diklik
  else map.flyToBounds(L.geoJSON(desa || kec).getBounds(), { padding: [30, 30], maxZoom: 15, duration: 0.8 });

  const polaRuang = hasil.find(h => h.l && h.l.id === "rtrw_pola_ruang");
  const kontak = kontakUntuk({ kecamatan: kec.properties.nama, desa: desa && desa.properties.nama });
  const lokasi = [desa ? "Desa " + desa.properties.nama : "", "Kecamatan " + kec.properties.nama].filter(Boolean).join(", ");
  const pesan = `Halo ${kontak.nama}, saya tertarik berinvestasi di ${lahanHit ? "lahan sawah ID " + lahanHit.f.properties.id + " (" + fmt(lahanHit.f.properties.luas_ha) + " ha) di " : ""}${lokasi}` +
    (lahanHit ? ` (koordinat ${ll.lat.toFixed(5)}, ${ll.lng.toFixed(5)})` : "") + (polaRuang ? `, pola ruang ${polaRuang.f.properties.Pola_Ruang}` : "") + ". Mohon informasi lebih lanjut.";
  const petunjuk = hasil.length ? hasil.length + " objek pada titik ini dari layer yang aktif"
    : "Klik bidang sawah untuk detail lahan, atau centang layer di panel kiri untuk melihat datanya.";

  $("info").innerHTML = `${remah("detail", kec.properties.nama, desa && desa.properties.nama, lahanHit ? "Lahan #" + lahanHit.f.properties.id : "Detail titik")}<h2>${esc(desa ? "Desa " + desa.properties.nama : "Kecamatan " + kec.properties.nama)}</h2>
    <p class="hint">${desa ? "Kecamatan " + esc(kec.properties.nama) + " · " : ""}${ll.lat.toFixed(5)}, ${ll.lng.toFixed(5)}</p>
    <p class="hint">${petunjuk}</p>
    ${bagianWilayah(kec, desa)}${bagianPengajuLahan(ll)}${bagianKomoditas(kec.properties.nama, terpilihKom, false)}${desa ? bagianPerusahaan(kec.properties.nama, desa.properties.nama, true) : ""}${typeof bagianLKPM === "function" ? bagianLKPM(kec.properties.nama, desa ? desa.properties.nama : null, true) : ""}${akses.html}${hasil.map(h => h.jenis === "lbs" ? bagianLBS(h) : bagianTematik(h)).join("")}
    <div class="aksi"><a target="_blank" rel="noopener" href="https://www.google.com/maps?q=${ll.lat},${ll.lng}">Buka di Google Maps</a>${lahanHit ? ` ·
      <a target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${ll.lat},${ll.lng}">Rute ke lokasi</a>` : ""}<br>${tombolKontak(kontak, pesan)}</div>
    <button class="btn" id="btnTutup">${fokusDesa && !DASAR.pilihan ? "Kembali ke info desa" : (DASAR.pilihan && DASAR.pilihan.size > 1 ? "Kembali ke ringkasan kecamatan terpilih" : "Kembali ke info kecamatan")}</button>`;
  $("btnTutup").addEventListener("click", tutupInfo);
  const btnRute = $("btnRute");
  if (btnRute) btnRute.addEventListener("click", () => map.flyToBounds(akses.batasRute, { padding: [50, 50], duration: 0.8 }));
  perbaruiPetunjuk();
}

// Klik di peta, bertingkat (tidak pernah memfilter peta kecuali kamu memilih filter kecamatan sendiri):
//  1. Klik di mana pun (ada lahan atau tidak) -> zoom ke DESA yang diklik + info desa tersebut.
//  2. Klik lagi di dalam desa itu -> detail titik: lahan (zoom ke lahan + rute jalan) dan layer yang aktif.
//  3. Klik di desa lain -> pindah ke desa tersebut. (Info kecamatan lewat tombol di panel info desa.)
// Apa yang akan terjadi kalau titik ll diklik? (dipakai klik dan petunjuk saat kursor melintas)
function keputusanKlik(ll) {
  const kec = cariWilayah(ll, DASAR.kecamatan);
  if (!kec) return { aksi: DASAR.pilihan || KECAMATAN_PROYEK.length ? "luar-cakupan" : "luar-kabupaten" };
  if (!dalamCakupan(ll)) return { aksi: "luar-cakupan" };
  const desa = cariWilayah(ll, DASAR.desa);
  const kn = kec.properties.nama, dn = desa && desa.properties.nama;
  const sudahDiDesa = fokusDesa && fokusDesa.kec === kn && fokusDesa.nama === dn;
  if (!DASAR.pilihan && !sudahDiDesa) {
    if (desa) return { aksi: "desa", kec, desa };
    if (fokusKec !== kn) return { aksi: "kecamatan", kec, desa };
  }
  return { aksi: "detail", kec, desa };
}

function klikPeta(ll) {
  const k = keputusanKlik(ll);
  if (k.aksi === "luar-kabupaten") { toast("Titik ini di luar wilayah Kabupaten Bondowoso."); return; }
  if (k.aksi === "luar-cakupan") {
    toast(DASAR.pilihan ? `Area ini di luar kecamatan yang dipilih (${[...DASAR.pilihan].join(", ")}). Ubah centang di Filter kecamatan untuk melihatnya.` : KECAMATAN_PROYEK.length ? `Area ini hanya tampilan peta. Fitur hanya tersedia di Kecamatan ${KECAMATAN_PROYEK.join(" dan ")}.` : "Area ini di luar cakupan proyek.");
    return;
  }
  const kenaLayer = (k.aksi === "desa" || k.aksi === "kecamatan") && kumpulkanHasil(ll).some(h => h.l);   // klik tepat pada objek layer aktif
  if (k.aksi === "desa") { fokusKec = null; fokusDesa = { kec: k.kec.properties.nama, nama: k.desa.properties.nama }; tampilkanDesa(k.kec, k.desa); if (kenaLayer) zoomKeObjek(ll); return; }
  if (k.aksi === "kecamatan") { masukKecamatan(k.kec); if (kenaLayer) zoomKeObjek(ll); return; }   // titik tanpa data desa: masuk ke kecamatannya
  tampilkanHasil(ll, k.kec, k.desa, kumpulkanHasil(ll));
}

// Navigasi lewat tulisan di atas panel (Bondowoso > Kec. X > Desa Y) dan tombol beranda di peta
function navigasiRemah(nav, kn, dn) {
  if (nav === "kab") { if (DASAR.pilihan) terapkanPilihan(null); else keluarKecamatan(); return; }
  const kec = fiturKec(kn);
  if (!kec) return;
  if (nav === "kec") { if (DASAR.pilihan) tampilkanKecamatan(kec); else masukKecamatan(kec); return; }
  const desa = fiturDesa(kn, dn);
  if (nav === "desa" && desa) { if (!DASAR.pilihan) { fokusKec = null; fokusDesa = { kec: kn, nama: dn }; } tampilkanDesa(kec, desa); }
}
map.on("click", e => klikPeta(e.latlng));

async function muatLBS() {
  const sumber = DAFTAR_DATA.find(d => d.id === "lbs");
  tampilkanMemuat(true);
  try {
    await Promise.all([muatKontak(), muatRingkasan()]);
    const res = await fetch(APP.base + sumber.file);
    if (!res.ok) throw new Error(res.status);
    const geojson = await res.json();
    geojson.features = geojson.features.filter(f => dalamCakupanNama(f.properties.kecamatan));
    geojson.features.forEach(f => { const p = f.properties, s = statKec[p.kecamatan] || (statKec[p.kecamatan] = { n: 0, ha: 0 }); s.n++; s.ha += p.luas_ha; const kd = p.kecamatan + "|" + p.desa, sd = statDesa[kd] || (statDesa[kd] = { n: 0, ha: 0 }); sd.n++; sd.ha += p.luas_ha; });
    lbs = L.geoJSON(geojson, {
      interactive: false,
      style: f => ({ color: WARNA[f.properties.jenis_sawah], weight: 0.6,
                     fillColor: WARNA[f.properties.jenis_sawah], fillOpacity: 0.55 })
    }).addTo(map);
    batasAwalPeta = (await dasarSiap) || lbs.getBounds();
    map.fitBounds(batasAwalPeta);
    batasiKeBondowoso(map, batasAwalPeta);
    pasangFilterKecamatan();
    pasangCari();
    ["fIrigasi", "fNonIrigasi", "luasMin", "luasMax"].forEach(id => $(id).addEventListener("input", terapkanFilter));
    terapkanFilter();
    tampilkanMemuat(false);
  } catch (e) {
    tampilkanMemuat(false);
    toast("Data peta gagal dimuat. Muat ulang halaman, dan pastikan dijalankan lewat server (bukan klik dua kali file HTML).", 8000);
    $("panel").insertAdjacentHTML("afterbegin",
      `<div class="err"><b>Data tidak bisa dimuat.</b><br>Jalankan lewat server lokal (VS Code → klik kanan index.html → Open with Live Server), jangan klik dua kali file HTML-nya.</div>`);
  }
}
pasangUX();
pasangPintas();
pasangTema();
muatJaringan();
muatKomoditas();
muatPerusahaan();
muatLKPM();
muatKomoditasLain();
muatLBS();
