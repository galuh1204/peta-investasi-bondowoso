// Komoditas unggulan per kecamatan (sumber: peta "Komoditas Unggulan Kabupaten Bondowoso").
// Posisi titik hanya menandai kecamatan penghasil, bukan koordinat kebun.
const KOMODITAS = { daftar: [], titik: [], aktif: new Set(), grup: null };
let komoditasTerpilih = null;   // titik yang baru diklik (untuk ditebalkan di panel info)

async function muatKomoditas() {
  try {
    const r = await fetch(APP.base + "data/komoditas_unggulan.json");
    if (!r.ok) return;
    const d = await r.json();
    KOMODITAS.daftar = d.komoditas; KOMODITAS.titik = d.titik;
    d.komoditas.forEach(k => KOMODITAS.aktif.add(k.id));
    KOMODITAS.grup = L.layerGroup().addTo(map);
    d.titik.forEach(t => {
      const k = d.komoditas.find(x => x.id === t.k);
      t._m = L.marker([t.lat, t.lng], { keyboard: false, zIndexOffset: 500,
        icon: L.divIcon({ className: "kom-ikon", html: `<span style="background:${k.warna}">${k.emoji}</span>`, iconSize: [30, 30] }) })
        .bindTooltip(`${esc(k.nama)} · Kec. ${esc(t.kec)}`);
      t._m.on("click", () => klikKomoditas(t));
    });
    bangunPanelKomoditas();
    segarkanKomoditas();
    if (tingkatInfo === "awal") infoAwal();
  } catch (e) { /* peta tetap jalan tanpa komoditas */ }
}

function bangunPanelKomoditas() {
  $("komoditas").innerHTML = KOMODITAS.daftar.map(k => `<label><input type="checkbox" data-kom="${k.id}" checked>
    <span class="kom-sw" style="background:${k.warna}">${k.emoji}</span>${esc(k.nama)} <small id="cnt-${k.id}"></small></label>`).join("") +
    '<p class="catatan">Sumber: peta Komoditas Unggulan Kab. Bondowoso. Titik menandai kecamatan penghasil, bukan koordinat kebun.</p>';
  document.querySelectorAll("#komoditas input").forEach(cb => cb.addEventListener("change", () => {
    if (cb.checked) KOMODITAS.aktif.add(cb.dataset.kom); else KOMODITAS.aktif.delete(cb.dataset.kom);
    segarkanKomoditas();
  }));
}

// Tampilkan titik yang komoditasnya dicentang, di kecamatan terpilih (kalau ada) dan dalam cakupan proyek
function segarkanKomoditas() {
  if (!KOMODITAS.grup) return;
  KOMODITAS.grup.clearLayers();
  const hitung = {};
  KOMODITAS.titik.forEach(t => {
    if (DASAR.pilihan && t.kec !== DASAR.pilihan) return;
    if (!dalamCakupanNama(t.kec)) return;
    hitung[t.k] = (hitung[t.k] || 0) + 1;
    if (KOMODITAS.aktif.has(t.k)) KOMODITAS.grup.addLayer(t._m);
  });
  KOMODITAS.daftar.forEach(k => { const el = $("cnt-" + k.id); if (el) el.textContent = `(${hitung[k.id] || 0})`; });
}

// Bagian panel info: komoditas unggulan sebuah kecamatan
function bagianKomoditas(kecamatan, terpilih) {
  const t = KOMODITAS.titik.filter(x => x.kec === kecamatan);
  const isi = t.length
    ? t.map(x => { const k = KOMODITAS.daftar.find(y => y.id === x.k);
        return `<span class="kom-chip${x === terpilih ? " pilih" : ""}" style="border-color:${k.warna}">${k.emoji} ${esc(k.nama)}</span>`; }).join("")
    : '<p class="hint">Belum ada komoditas unggulan tercatat untuk kecamatan ini.</p>';
  return `<details class="sec" open><summary>Komoditas unggulan kecamatan</summary>${isi}</details>`;
}

// Bagian panel info kabupaten: tiap komoditas unggulan dan kecamatan penghasilnya
function ringkasKomoditasKabupaten() {
  if (!KOMODITAS.daftar.length) return "";
  const baris = KOMODITAS.daftar.map(k => {
    const kec = KOMODITAS.titik.filter(t => t.k === k.id).map(t => t.kec);
    return `<tr><td>${k.emoji} ${esc(k.nama)}</td><td>${kec.map(esc).join(", ")}</td></tr>`;
  }).join("");
  return `<details class="sec"><summary>Komoditas unggulan</summary><table class="tbl big">${baris}</table></details>`;
}
