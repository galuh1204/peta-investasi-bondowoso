// Komoditas unggulan per kecamatan (sumber: peta "Komoditas Unggulan Kabupaten Bondowoso").
// Posisi titik hanya menandai kecamatan penghasil, bukan koordinat kebun.
const KOMODITAS = { daftar: [], titik: [], aktif: new Set(), grup: null };
let komoditasTerpilih = null;

// Gambar komoditas: public/img/komoditas/<id>.svg. Ingin pakai foto sendiri? Taruh file di folder itu lalu isi
// field "gambar" (mis. "kopi.jpg") pada komoditas di data JSON (tabel data_json, komoditas_unggulan). Kalau gambar gagal dimuat, dipakai emoji.
const gambarKom = k => k.gambar ? (/^(https?:)?\//.test(k.gambar) ? k.gambar : APP.img + k.gambar) : APP.img + k.id + ".svg";
const imgKom = (k, kelas = "") => `<img class="${kelas}" src="${gambarKom(k)}" alt="${esc(k.nama)}" loading="lazy" onerror="this.outerHTML='${k.emoji}'">`;   // titik yang baru diklik (untuk ditebalkan di panel info)

async function muatKomoditas() {
  try {
    const r = await fetch(APP.base + "data/komoditas_unggulan.json");
    if (!r.ok) return;
    const d = await r.json();
    d.titik = d.titik.filter(t => dalamCakupanNama(t.kec));   // hanya kecamatan dalam cakupan proyek
    if (KECAMATAN_PROYEK.length) d.komoditas = d.komoditas.filter(k => d.titik.some(t => t.k === k.id));
    KOMODITAS.daftar = d.komoditas; KOMODITAS.titik = d.titik;
    d.komoditas.forEach(k => KOMODITAS.aktif.add(k.id));
    KOMODITAS.grup = L.layerGroup().addTo(map);
    d.titik.forEach(t => {
      const k = d.komoditas.find(x => x.id === t.k);
      t._m = L.marker([t.lat, t.lng], { keyboard: false, zIndexOffset: 500,
        icon: L.divIcon({ className: "kom-ikon", html: `<span style="border-color:${k.warna}">${imgKom(k)}</span>`, iconSize: [36, 36] }) })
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
    <span class="kom-sw kom-sw-img" style="border-color:${k.warna}">${imgKom(k)}</span>${esc(k.nama)} <small id="cnt-${k.id}"></small></label>`).join("") +
    '<p class="catatan">Sumber: peta Komoditas Unggulan Kab. Bondowoso. Titik menandai kecamatan penghasil, bukan koordinat kebun. Komoditas lain (Data_PPT.xlsx) hanya ada di info daerah, tanpa titik di peta.</p>';
  document.querySelectorAll("#komoditas input").forEach(cb => cb.addEventListener("change", () => {
    if (cb.checked) KOMODITAS.aktif.add(cb.dataset.kom); else KOMODITAS.aktif.delete(cb.dataset.kom);
    segarkanKomoditas();
    if (cb.checked) zoomKomoditas(cb.dataset.kom);   // baru dicentang -> otomatis zoom ke titik-titiknya
  }));
}

// Tampilkan titik yang komoditasnya dicentang, di kecamatan terpilih (kalau ada) dan dalam cakupan proyek
function segarkanKomoditas() {
  if (!KOMODITAS.grup) return;
  KOMODITAS.grup.clearLayers();
  const hitung = {};
  KOMODITAS.titik.forEach(t => {
    if (!dalamPilihan(t.kec)) return;
    if (!dalamCakupanNama(t.kec)) return;
    hitung[t.k] = (hitung[t.k] || 0) + 1;
    if (KOMODITAS.aktif.has(t.k)) KOMODITAS.grup.addLayer(t._m);
  });
  KOMODITAS.daftar.forEach(k => { const el = $("cnt-" + k.id); if (el) el.textContent = `(${hitung[k.id] || 0})`; });
}

// Zoom ke semua titik satu komoditas (hanya yang terlihat: sesuai filter kecamatan & cakupan proyek)
function zoomKomoditas(id) {
  const ll = KOMODITAS.titik.filter(t => t.k === id && dalamPilihan(t.kec) && dalamCakupanNama(t.kec)).map(t => [t.lat, t.lng]);
  if (!ll.length) { if (typeof toast === "function") toast("Tidak ada titik komoditas ini di area yang dipilih.", 3000); return; }
  zoomKeBatas(L.latLngBounds(ll));
}

// Bagian panel info: komoditas unggulan sebuah kecamatan
function bagianKomoditas(kecamatan, terpilih, bukaLain = true) {
  const t = KOMODITAS.titik.filter(x => x.kec === kecamatan);
  const isi = t.length
    ? t.map(x => { const k = KOMODITAS.daftar.find(y => y.id === x.k);
        return `<span class="kom-chip${x === terpilih ? " pilih" : ""}" style="border-color:${k.warna}">${imgKom(k, "kom-thumb")} ${esc(k.nama)}</span>`; }).join("")
    : '<p class="hint">Belum ada komoditas unggulan tercatat untuk kecamatan ini.</p>';
  const kt = terpilih ? KOMODITAS.daftar.find(y => y.id === terpilih.k) : null;
  const kartu = kt ? `<div class="kom-kartu" style="border-color:${kt.warna}">${imgKom(kt, "kom-foto")}<div><b>${esc(kt.nama)}</b><br>
    <span class="hint">Penghasil: ${KOMODITAS.titik.filter(x => x.k === kt.id).map(x => "Kec. " + esc(x.kec)).join(", ")}</span></div></div>` : "";
  return `<details class="sec" open><summary>Komoditas unggulan kecamatan</summary>${kartu}${isi}</details>` +
    (typeof bagianKomoditasLain === "function" ? bagianKomoditasLain(kecamatan, bukaLain) : "");
}

// Bagian panel info kabupaten: tiap komoditas unggulan dan kecamatan penghasilnya
function ringkasKomoditasKabupaten() {
  if (!KOMODITAS.daftar.length) return "";
  const baris = KOMODITAS.daftar.map(k => {
    const kec = KOMODITAS.titik.filter(t => t.k === k.id).map(t => t.kec);
    return `<tr><td>${imgKom(k, "kom-thumb")} ${esc(k.nama)}</td><td>${kec.map(esc).join(", ")}</td></tr>`;
  }).join("");
  return `<details class="sec"><summary>Komoditas unggulan</summary><table class="tbl big">${baris}</table></details>`;
}
