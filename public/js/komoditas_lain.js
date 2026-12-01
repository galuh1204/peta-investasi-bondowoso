// Komoditas lain dari Data_PPT.xlsx: hanya muncul di info daerah (tanpa titik di peta).
// Angka produksi = total Kabupaten Bondowoso. Penempatan kecamatan: "peta" (sesuai gambar), "sawah" (punya lahan sawah), atau "acak" (sementara).
const KOMODITAS_LAIN = { siap: false, kelompok: [], catatan: [] };

async function muatKomoditasLain() {
  try {
    const r = await fetch(APP.base + "data/komoditas_tambahan.json");
    if (!r.ok) return;
    const d = await r.json();
    if (KECAMATAN_PROYEK.length) {   // hanya kecamatan dalam cakupan proyek
      d.kelompok = d.kelompok.map(k => ({ ...k, item: k.item.map(i => ({ ...i, kecamatan: i.kecamatan.filter(dalamCakupanNama) })).filter(i => i.kecamatan.length) })).filter(k => k.item.length);
    }
    KOMODITAS_LAIN.kelompok = d.kelompok; KOMODITAS_LAIN.catatan = d.catatan; KOMODITAS_LAIN.siap = true;
    if (tingkatInfo === "awal") infoAwal();
  } catch (e) { /* peta tetap jalan */ }
}

const ukuranItem = i => [i.produksi, i.luas, i.jumlah, i.nilai].filter(Boolean).join(" · ");
const ikonKelompok = k => k.nama.startsWith("Populasi Hewan") ? "🐄" : k.nama === "Populasi Telur" ? "🥚" : k.nama.startsWith("Produksi &") ? "🐟" : "🌿";
const CATATAN_ACAK = "* penempatan di kecamatan ini sementara (acak), karena Excel tidak mencantumkan lokasi.";

// Komoditas lain di satu kecamatan, dikelompokkan menurut jenisnya
function bagianKomoditasLain(kn, buka = true) {
  if (!KOMODITAS_LAIN.siap) return "";
  const per = KOMODITAS_LAIN.kelompok.map(k => ({ k, item: k.item.filter(i => i.kecamatan.includes(kn)) })).filter(x => x.item.length);
  const n = per.reduce((s, x) => s + x.item.length, 0);
  if (!n) return "";
  const adaAcak = per.some(x => x.item.some(i => i.penempatan === "acak"));
  const isi = per.map(x => `<p class="subjudul">${ikonKelompok(x.k)} ${esc(x.k.nama)}</p><table class="tbl big">${x.item.map(i =>
    `<tr><td>${esc(i.nama)}${i.penempatan === "acak" ? "*" : ""}</td><td>${esc(ukuranItem(i))}</td></tr>`).join("")}</table>`).join("");
  return `<details class="sec"${buka ? " open" : ""}><summary>Komoditas lainnya (${n})</summary>
    <p class="catatan">Angka = total Kabupaten Bondowoso (bukan per kecamatan). ${adaAcak ? esc(CATATAN_ACAK) : ""} Sumber: Data_PPT.xlsx.</p>${isi}</details>`;
}

// Data lengkap tingkat kabupaten, apa adanya dari Excel
function ringkasKomoditasLainKabupaten() {
  if (!KOMODITAS_LAIN.siap) return "";
  const isi = KOMODITAS_LAIN.kelompok.map(k => `<p class="subjudul">${ikonKelompok(k)} ${esc(k.nama)}</p><table class="tbl big">${k.item.map(i =>
    `<tr><td>${esc(i.nama)}</td><td>${esc(ukuranItem(i))}</td></tr>`).join("")}</table>`).join("");
  return `<details class="sec"><summary>Produksi pertanian, peternakan &amp; perikanan</summary>
    <p class="catatan">Total Kabupaten Bondowoso. ${esc(KOMODITAS_LAIN.catatan[3] || "")} ${esc(KOMODITAS_LAIN.catatan[4] || "")} Sumber: Data_PPT.xlsx.</p>${isi}</details>`;
}

// Pencarian: satu hasil per nama komoditas (nama yang dobel di Excel digabung)
function cariKomoditasLain(q) {
  if (!KOMODITAS_LAIN.siap) return [];
  const per = new Map();
  KOMODITAS_LAIN.kelompok.forEach(k => k.item.forEach(i => {
    const e = per.get(i.nama) || { nama: i.nama, kelompok: new Set(), kec: new Set() };
    e.kelompok.add(k.nama); i.kecamatan.forEach(c => e.kec.add(c)); per.set(i.nama, e);
  }));
  const hasil = [];
  per.forEach(e => { const s = skorCari(e.nama, q); if (s !== null) hasil.push({ jenis: "komoditas_lain", skor: s, ikon: "🧺", judul: e.nama, sub: `${[...e.kelompok].join(", ")} · data kabupaten`, nama: e.nama }); });
  return hasil;
}

// Panel info sebuah komoditas lain: data kabupaten + kecamatan penghasil (tanpa titik di peta)
function tampilkanKomoditasLain(nama) {
  const baris = []; const kec = new Set(); let acak = false;
  KOMODITAS_LAIN.kelompok.forEach(k => k.item.filter(i => i.nama === nama).forEach(i => {
    baris.push(`<tr><td>${esc(k.nama)}</td><td>${esc(ukuranItem(i))}</td></tr>`);
    i.kecamatan.forEach(c => kec.add(c)); if (i.penempatan === "acak") acak = true;
  }));
  if (!baris.length) return;
  tingkatInfo = "awal"; fokusKec = null; fokusDesa = null;
  if (sorot) { map.removeLayer(sorot); sorot = null; }
  $("info").innerHTML = `${remah("teks", null, null, "Komoditas: " + nama)}<h2>🧺 ${esc(nama)}</h2>
    <p class="hint">Data tingkat Kabupaten Bondowoso (Data_PPT.xlsx). Tidak ditampilkan sebagai titik di peta.</p>
    <table class="tbl big">${baris.join("")}</table>
    <p class="subjudul">Kecamatan (${kec.size})${acak ? "*" : ""}</p>
    <div>${[...kec].sort().map(c => `<a class="kom-chip" href="#" data-nav="kec" data-kec="${esc(c)}">${esc(c)}</a>`).join("")}</div>
    ${acak ? `<p class="catatan">${esc(CATATAN_ACAK.replace("di kecamatan ini ", "kecamatan "))}</p>` : ""}`;
  perbaruiPetunjuk();
}
