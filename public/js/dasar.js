// Peta dasar lokal khusus Bondowoso: batas kecamatan/desa, jalan, dan nama kecamatan/desa.
// Tidak memakai OpenStreetMap, jadi kabupaten lain tidak ikut tampil.
const TAMPILKAN_PETA_DASAR = true;
const DASAR = { kecamatan: null, desa: null, jalan: null, pilihan: null };   // diisi setelah data dimuat
// DASAR.pilihan = null (tanpa filter) atau Set nama kecamatan yang dipilih di Filter kecamatan (bisa beberapa sekaligus)
const dalamPilihan = nama => !DASAR.pilihan || DASAR.pilihan.has(nama);
const namaPilihanTunggal = () => (DASAR.pilihan && DASAR.pilihan.size === 1) ? [...DASAR.pilihan][0] : null;

(function () {
  const css = document.createElement("style");
  css.textContent = `
    .kontrol-dasar{display:flex;align-items:center;gap:6px;background:#fff;color:#1b2631;padding:6px 10px;border-radius:8px;
      box-shadow:0 1px 4px rgba(0,0,0,.3);cursor:pointer;font:13px system-ui,sans-serif}
    #map{background:#e5e7eb}
    .lbl{pointer-events:none;background:none;border:none}
    .lbl span{position:absolute;transform:translate(-50%,-50%);white-space:nowrap;text-shadow:0 0 3px #fff,0 0 3px #fff,0 0 3px #fff}
    .lbl-kec span{font:600 12px system-ui,sans-serif;text-transform:uppercase;letter-spacing:.05em;color:#1f2937}
    .lbl-desa span{font:11px system-ui,sans-serif;color:#475569}
`;
  document.head.appendChild(css);
})();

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

  // Poligon abu-abu seukuran dunia dengan lubang di kecamatan yang dipilih (menutup yang lain)
  function buatTopeng(fiturKec) {
    const lubang = [];
    fiturKec.forEach(f => {
      const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
      polys.forEach(p => lubang.push(p[0].map(([x, y]) => [y, x])));
    });
    return L.polygon([[[-85, -180], [-85, 180], [85, 180], [85, -180]], ...lubang],
      { pane: "topeng", stroke: false, fillColor: "#e5e7eb", fillOpacity: 1, interactive: false });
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

    // Cakupan proyek (KECAMATAN_PROYEK di config.js): hanya kecamatan terpilih yang ditampilkan
    const cakupan = (typeof KECAMATAN_PROYEK !== "undefined" && KECAMATAN_PROYEK.length) ? KECAMATAN_PROYEK : null;
    if (cakupan && kec) {
      kec = { ...kec, features: kec.features.filter(f => cakupan.includes(f.properties.nama)) };
      if (desa) desa = { ...desa, features: desa.features.filter(f => cakupan.includes(f.properties.kecamatan)) };
    }
    const wilayah = cakupan ? kec : kab;   // bentuk wilayah yang diisi warna dasar & digaris tepi

    let bounds = null;
    if (wilayah) {
      L.geoJSON(wilayah, { ...opsi, style: { stroke: false, fillColor: "#f6fbf7", fillOpacity: 1 } }).addTo(grup);
      bounds = L.geoJSON(wilayah, { pane: "batas", interactive: false, style: { color: "#15803d", weight: 3, fill: false } }).addTo(map).getBounds();
    }
    if (cakupan && kec) buatTopeng(kec.features).addTo(map);   // tutup semua yang di luar kecamatan proyek
    if (desa)  L.geoJSON(desa, { ...opsi, style: { color: "#86efac", weight: 0.9, fill: false } }).addTo(grup);
    if (kec)   L.geoJSON(kec, { ...opsi, style: { color: "#4ade80", weight: 1.6, fill: false } }).addTo(grup);
    if (jalan) L.geoJSON(jalan, { ...opsi, style: f => ({ color: "#9ca3af", weight: LEBAR_JALAN[f.properties.Jenis] || 0.8 }) }).addTo(grup);

    const pusat = f => L.geoJSON(f).getBounds().getCenter();
    if (kec)  teks.kec = kec.features.map(f => ({ ll: pusat(f), t: f.properties.nama }));
    if (desa) teks.desa = desa.features.map(f => ({ ll: pusat(f), t: f.properties.nama, k: f.properties.kecamatan }));
    DASAR.kecamatan = kec; DASAR.desa = desa; DASAR.jalan = jalan;
    let topengPilihan = null;
    DASAR.setTopeng = fitur => {   // tutup semua selain kecamatan terpilih; fitur = daftar fitur kecamatan (null = buka kembali)
      if (topengPilihan) { map.removeLayer(topengPilihan); topengPilihan = null; }
      if (fitur && fitur.length) topengPilihan = buatTopeng(fitur).addTo(map);
    };
    DASAR.segarkanLabel = segarkanLabel;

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
