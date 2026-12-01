// Peta dasar lokal khusus Bondowoso: batas kecamatan/desa, jalan, dan nama kecamatan/desa.
// Tidak memakai OpenStreetMap, jadi kabupaten lain tidak ikut tampil.
const TAMPILKAN_PETA_DASAR = true;
const DASAR = { kecamatan: null, desa: null, jalan: null, pilihan: null };   // diisi setelah data dimuat
// DASAR.pilihan = null (tanpa filter) atau Set nama kecamatan yang dipilih di Filter kecamatan (bisa beberapa sekaligus)
const dalamPilihan = nama => !DASAR.pilihan || DASAR.pilihan.has(nama);
const namaPilihanTunggal = () => (DASAR.pilihan && DASAR.pilihan.size === 1) ? [...DASAR.pilihan][0] : null;

// Tema gelap/terang diatur lewat atribut data-tema pada <html> (lihat tema.js)
const temaGelap = () => document.documentElement.dataset.tema === "gelap";
const PALET_PETA = {
  terang: { isi: "#f6fbf7", topeng: "#e5e7eb", kabupaten: "#15803d", kecamatan: "#4ade80", desa: "#86efac", jalan: "#9ca3af" },
  gelap:  { isi: "#18212b", topeng: "#0b1016", kabupaten: "#4ade80", kecamatan: "#2fa863", desa: "#34845a", jalan: "#6b7788" }
};
const paletPeta = () => PALET_PETA[temaGelap() ? "gelap" : "terang"];

const escLabel = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
async function muatDasar(nama) {
  try { const r = await fetch(APP.base + "data/dasar/" + nama + ".geojson"); return r.ok ? await r.json() : null; }
  catch (e) { return null; }
}
const LEBAR_JALAN = { "Jalan Kolektor Primer": 2.6, "Jalan Kolektor Sekunder": 2.2, "Jalan Lokal Primer": 1.6,
                      "Jalan Lingkungan Primer": 1, "Jalan Lingkungan Sekunder": 0.7 };

// Mengembalikan Promise berisi batas (LatLngBounds) kabupaten, atau null kalau datanya tidak ada
function pasangPetaDasar(map) {
  map.createPane("dasar").style.zIndex = 300;     // di bawah semua data
  map.createPane("batas").style.zIndex = 440;     // garis tepi kabupaten, di atas data
  map.createPane("topeng").style.zIndex = 430;    // penutup area di luar cakupan / kecamatan terpilih
  const opsi = { pane: "dasar", renderer: L.canvas({ pane: "dasar" }), interactive: false };
  const grup = L.layerGroup(), label = L.layerGroup();
  const teks = { kec: [], desa: [] };
  const topengAktif = [];   // penutup yang sedang terpasang (untuk ganti warna saat tema berubah)
  const lapis = {};          // lapisan peta dasar (untuk ganti warna saat tema berubah)

  // Poligon abu-abu seukuran dunia dengan lubang di kecamatan yang dipilih (menutup yang lain)
  function buatTopeng(fiturKec) {
    const lubang = [];
    fiturKec.forEach(f => {
      const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
      polys.forEach(p => lubang.push(p[0].map(([x, y]) => [y, x])));
    });
    return L.polygon([[[-85, -180], [-85, 180], [85, 180], [85, -180]], ...lubang],
      { pane: "topeng", stroke: false, fillColor: paletPeta().topeng, fillOpacity: 1, interactive: false });
  }

  function segarkanLabel() {
    label.clearLayers();
    if (!map.hasLayer(grup)) return;
    const z = map.getZoom(), b = map.getBounds();
    const tambah = (arr, kelas, maks, lolos) => {
      let n = 0;
      for (const it of arr) {
        if (!b.contains(it.ll) || (lolos && !lolos(it))) continue;
        L.marker(it.ll, { interactive: false, keyboard: false,
          icon: L.divIcon({ className: "lbl " + kelas, html: "<span>" + escLabel(it.t) + "</span>", iconSize: [0, 0] }) }).addTo(label);
        if (++n >= maks) break;
      }
    };
    const p = DASAR.pilihan;   // kalau ada kecamatan terpilih, label kecamatan lain disembunyikan
    if (z < 12) tambah(teks.kec, "lbl-kec", 30, p ? it => p.has(it.t) : null);
    else tambah(teks.desa, "lbl-desa", 230, p ? it => p.has(it.k) : null);
  }
  map.on("zoomend moveend", segarkanLabel);

  const kontrol = L.control({ position: "topleft" });
  kontrol.onAdd = () => {
    const el = L.DomUtil.create("label", "kontrol-dasar");
    el.innerHTML = '<input type="checkbox"> Peta dasar';
    const cb = el.querySelector("input");
    cb.checked = TAMPILKAN_PETA_DASAR;
    cb.addEventListener("change", () => {
      if (cb.checked) { grup.addTo(map); label.addTo(map); segarkanLabel(); }
      else { map.removeLayer(grup); map.removeLayer(label); }
    });
    L.DomEvent.disableClickPropagation(el);
    return el;
  };
  kontrol.addTo(map);

  return (async () => {
    let [kab, kec, desa, jalan] = await Promise.all(["kabupaten", "kecamatan", "desa", "jalan"].map(muatDasar));

    const kecPenuh = kec, desaPenuh = desa;   // data lengkap (sebelum disaring ke cakupan proyek), untuk tampilan peta saja
    // Cakupan proyek (KECAMATAN_PROYEK di config.js): hanya kecamatan proyek yang berfungsi; sisanya hanya gambar peta
    const cakupan = (typeof KECAMATAN_PROYEK !== "undefined" && KECAMATAN_PROYEK.length) ? KECAMATAN_PROYEK : null;
    if (cakupan && kec) {
      kec = { ...kec, features: kec.features.filter(f => cakupan.includes(f.properties.nama)) };
      if (desa) desa = { ...desa, features: desa.features.filter(f => cakupan.includes(f.properties.kecamatan)) };
    }
    const wilayah = kab || kec;   // seluruh kabupaten tetap tampil (diisi warna dasar & digaris tepi)

    let bounds = null;
    if (wilayah) {
      lapis.isi = L.geoJSON(wilayah, { ...opsi, style: { stroke: false, fillColor: paletPeta().isi, fillOpacity: 1 } }).addTo(grup);
      lapis.kab = L.geoJSON(wilayah, { pane: "batas", interactive: false, style: { color: paletPeta().kabupaten, weight: 3, fill: false } }).addTo(map);
      bounds = lapis.kab.getBounds();
    }
    let opsiLuar = null;   // opsi lapisan gambar peta di luar cakupan (dipakai bersama)
    if (cakupan && kec) {
      topengAktif.push(buatTopeng(kec.features).addTo(map));   // tutup data di luar kecamatan proyek
      // Di luar cakupan: hanya gambar peta (garis batas kecamatan & desa + nama kecamatan), tanpa fungsi apa pun
      map.createPane("luar").style.zIndex = 435;                // di atas penutup, di bawah label
      opsiLuar = { pane: "luar", renderer: L.canvas({ pane: "luar" }), interactive: false };
      const luar = (gj, kunci) => ({ ...gj, features: gj.features.filter(f => !cakupan.includes(f.properties[kunci])) });
      const P0 = paletPeta();
      if (desaPenuh) lapis.luarDesa = L.geoJSON(luar(desaPenuh, "kecamatan"), { ...opsiLuar, style: { color: P0.desa, weight: 0.7, fill: false, opacity: 0.6 } }).addTo(map);
      if (kecPenuh)  lapis.luarKec = L.geoJSON(luar(kecPenuh, "nama"), { ...opsiLuar, style: { color: P0.kecamatan, weight: 1.5, fill: false, opacity: 0.85 } }).addTo(map);
    }
    if (desa)  lapis.desa = L.geoJSON(desa, { ...opsi, style: { color: paletPeta().desa, weight: 0.9, fill: false } }).addTo(grup);
    if (kec)   lapis.kec = L.geoJSON(kec, { ...opsi, style: { color: paletPeta().kecamatan, weight: 1.6, fill: false } }).addTo(grup);
    const gayaJalan = f => ({ color: paletPeta().jalan, weight: LEBAR_JALAN[f.properties.Jenis] || 0.8 });
    if (jalan) lapis.jalan = L.geoJSON(jalan, { ...opsi, style: gayaJalan }).addTo(grup);
    // Jalan di luar cakupan tetap digambar (agak pudar, di bawah garis batas) supaya peta kabupaten tidak terlihat kosong.
    // Di dalam cakupan tampil sama saja dengan jalan di atas (warna sama), jadi tidak terlihat dobel.
    const gayaJalanLuar = f => ({ ...gayaJalan(f), opacity: 0.6 });
    if (opsiLuar && jalan) { lapis.luarJalan = L.geoJSON(jalan, { ...opsiLuar, style: gayaJalanLuar }).addTo(map); lapis.luarJalan.bringToBack(); }

    const pusat = f => L.geoJSON(f).getBounds().getCenter();
    if (kecPenuh) teks.kec = kecPenuh.features.map(f => ({ ll: pusat(f), t: f.properties.nama }));   // nama semua kecamatan tetap tampil
    if (desa) teks.desa = desa.features.map(f => ({ ll: pusat(f), t: f.properties.nama, k: f.properties.kecamatan }));
    DASAR.kecamatan = kec; DASAR.desa = desa; DASAR.jalan = jalan;
    let topengPilihan = null;
    DASAR.setTopeng = fitur => {   // tutup semua selain kecamatan terpilih; fitur = daftar fitur kecamatan (null = buka kembali)
      if (topengPilihan) { map.removeLayer(topengPilihan); topengPilihan = null; }
      if (fitur && fitur.length) topengPilihan = buatTopeng(fitur).addTo(map);
      // Saat filter kecamatan dipakai (satu atau kedua kecamatan): yang lain tertutup polos. Garis, jalan & nama di luar cakupan hanya tampil tanpa filter.
      [lapis.luarJalan, lapis.luarDesa, lapis.luarKec].forEach(l => {
        if (!l) return;
        if (fitur && fitur.length) { if (map.hasLayer(l)) map.removeLayer(l); } else if (!map.hasLayer(l)) l.addTo(map);
      });
    };
    DASAR.segarkanLabel = segarkanLabel;
    DASAR.terapkanTema = () => {   // ganti warna peta dasar saat tema terang/gelap berubah
      const P = paletPeta();
      if (lapis.isi) lapis.isi.setStyle({ fillColor: P.isi });
      if (lapis.kab) lapis.kab.setStyle({ color: P.kabupaten });
      if (lapis.kec) lapis.kec.setStyle({ color: P.kecamatan });
      if (lapis.desa) lapis.desa.setStyle({ color: P.desa });
      if (lapis.jalan) lapis.jalan.setStyle(gayaJalan);
      if (lapis.luarJalan) lapis.luarJalan.setStyle(gayaJalanLuar);
      if (lapis.luarDesa) lapis.luarDesa.setStyle({ color: P.desa });
      if (lapis.luarKec) lapis.luarKec.setStyle({ color: P.kecamatan });
      [...topengAktif, topengPilihan].forEach(t => { if (t) t.setStyle({ fillColor: P.topeng }); });
    };

    if (TAMPILKAN_PETA_DASAR) { grup.addTo(map); label.addTo(map); segarkanLabel(); }
    return bounds;
  })();
}

// Kunci peta supaya tidak bisa digeser/di-zoom-out jauh dari wilayah Bondowoso
function batasiKeBondowoso(map, bounds) {
  const b = bounds.pad(0.15);
  map.options.maxBoundsViscosity = 1.0;
  map.setMaxBounds(b);
  map.setMinZoom(map.getBoundsZoom(b));
}
