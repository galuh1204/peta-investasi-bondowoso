const $ = id => document.getElementById(id);
const fmt = n => n.toLocaleString("id-ID", { maximumFractionDigits: 1 });
const WARNA = { "Irigasi": "#0f766e", "Non Irigasi": "#c2650a" };

// Daftar kelengkapan data di panel
$("dataStatus").innerHTML = DAFTAR_DATA.map(d =>
  `<li class="${d.status}"><span>${d.nama}</span><em>${d.status === "tersedia" ? "tersedia" : "belum ada"}</em></li>`
).join("");

const map = L.map("map", { preferCanvas: true }).setView(PETA.pusat, PETA.zoom);
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19, attribution: "© OpenStreetMap"
}).addTo(map);

let lbs;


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
  return KONTAK[p.kecamatan] || KONTAK[p.desa] || KONTAK.default || { nama: "Kontak", nomor: "" };
}

function tombolWA(p, latlng) {
  const k = kontakUntuk(p);
  const nomor = normalisasiNomor(k.nomor);
  if (!nomor) return `<br><i>Kontak ${k.nama}: nomor belum diisi</i>`;
  const pesan = `Halo ${k.nama}, saya tertarik berinvestasi di lahan sawah ID ${p.id} ` +
    `(${fmt(p.luas_ha)} ha, koordinat ${latlng.lat.toFixed(5)}, ${latlng.lng.toFixed(5)}). ` +
    `Mohon informasi lebih lanjut.`;
  const url = `https://wa.me/${nomor}?text=${encodeURIComponent(pesan)}`;
  return `<br><a class="btn-wa" target="_blank" rel="noopener" href="${url}">Hubungi ${k.nama} via WhatsApp</a>`;
}

function popup(p, latlng) {
  const kesesuaian = ATURAN_KESESUAIAN ? "" :
    "<br><i>Kesesuaian investasi: belum dinilai (menunggu kriteria DPMPTSP)</i>";
  return `<b>Sawah ${p.jenis_sawah}</b><br>
    ID objek: ${p.id}<br>
    Luas: ${fmt(p.luas_ha)} ha<br>
    Koordinat: ${latlng.lat.toFixed(5)}, ${latlng.lng.toFixed(5)}<br>
    <a target="_blank" rel="noopener" href="https://www.google.com/maps?q=${latlng.lat},${latlng.lng}">Buka di Google Maps</a>
    ${kesesuaian}
    ${tombolWA(p, latlng)}`;
}

function terapkanFilter() {
  const aktif = { "Irigasi": $("fIrigasi").checked, "Non Irigasi": $("fNonIrigasi").checked };
  const min = parseFloat($("luasMin").value) || 0;
  const max = parseFloat($("luasMax").value) || Infinity;
  let n = 0, ha = 0;
  lbs.eachLayer(l => {
    const p = l.feature.properties;
    const tampil = aktif[p.jenis_sawah] && p.luas_ha >= min && p.luas_ha <= max;
    l._sembunyi = !tampil;
    l.setStyle({ opacity: tampil ? 1 : 0, fillOpacity: tampil ? 0.55 : 0 });
    if (tampil) { n++; ha += p.luas_ha; }
  });
  $("statBidang").textContent = n.toLocaleString("id-ID");
  $("statLuas").textContent = fmt(ha);
}

async function muatLBS() {
  const sumber = DAFTAR_DATA.find(d => d.id === "lbs");
  try {
    await muatKontak();
    const res = await fetch(APP.base + sumber.file);
    if (!res.ok) throw new Error(res.status);
    const geojson = await res.json();
    lbs = L.geoJSON(geojson, {
      style: f => ({ color: WARNA[f.properties.jenis_sawah], weight: 0.6,
                     fillColor: WARNA[f.properties.jenis_sawah], fillOpacity: 0.55 }),
      onEachFeature: (f, l) => l.on("click", e => {
        if (l._sembunyi) return;
        L.popup().setLatLng(e.latlng).setContent(popup(f.properties, e.latlng)).openOn(map);
      })
    }).addTo(map);
    map.fitBounds(lbs.getBounds());
    ["fIrigasi", "fNonIrigasi", "luasMin", "luasMax"].forEach(id => $(id).addEventListener("input", terapkanFilter));
    terapkanFilter();
  } catch (e) {
    $("panel").insertAdjacentHTML("afterbegin",
      `<div class="err"><b>Data tidak bisa dimuat.</b><br>Jalankan lewat server lokal (VS Code → klik kanan index.html → Open with Live Server), jangan klik dua kali file HTML-nya.</div>`);
  }
}
muatLBS();
