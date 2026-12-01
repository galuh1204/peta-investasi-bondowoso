// Perusahaan & usaha di tiap wilayah. Sumber: usaha bernama (DLH 2023), fasilitas energi, pengaju izin di lahan sawah
// pada data verifikasi LSD (hanya badan usaha: PT, CV, UD, koperasi), dan zona RTRW industri/perkebunan/tambang.
const PERUSAHAAN = { siap: false, usaha: [], energi: [], pengaju: [] };
const CATATAN_PERUSAHAAN = "Usaha bernama = daftar usaha ber-SPAL (DLH 2023), bukan semua usaha. Pengaju izin = hanya badan usaha (PT, CV, UD, koperasi) pada data verifikasi LSD; nama perorangan tidak ditampilkan. Ini bukan daftar perusahaan yang lengkap.";

async function muatPerusahaan() {
  try {
    const ambil = async n => { const r = await fetch(`${APP.base}data/tematik/${n}.geojson`); return r.ok ? (await r.json()).features.filter(f => dalamCakupanNama(f.properties.Kecamatan)) : []; };   // hanya kecamatan dalam cakupan proyek
    [PERUSAHAAN.usaha, PERUSAHAAN.energi, PERUSAHAAN.pengaju] = await Promise.all(["usaha_bernama", "fasilitas_energi", "lsd_pengaju_izin"].map(ambil));
    PERUSAHAAN.siap = true;
    if (tingkatInfo === "awal") infoAwal();
  } catch (e) { /* peta tetap jalan tanpa data perusahaan */ }
}

const sesuaiWilayah = (f, kn, dn) => f.properties.Kecamatan === kn && (!dn || f.properties.Desa === dn);

// Satu baris per perusahaan (digabung dari beberapa bidang/dokumen)
function kelompokPengaju(daftar) {
  const m = new Map();
  daftar.forEach(f => {
    const p = f.properties;
    const e = m.get(p.Pengaju) || { nama: p.Pengaju, ha: 0, bidang: 0, dokumen: new Set(), hak: new Set(), tahun: new Set(), peruntukan: new Set(), kesimpulan: new Set(), desa: new Set(), kec: new Set() };
    e.ha += p.luas_ha; e.bidang += p.jumlah_bidang;
    [["dokumen", "Dokumen"], ["hak", "Tipe_Hak"], ["tahun", "Tahun"], ["peruntukan", "Peruntukan"], ["kesimpulan", "Kesimpulan"]]
      .forEach(([a, b]) => { if (p[b] && p[b] !== "Tidak dicatat") e[a].add(p[b]); });
    e.desa.add(p.Desa); e.kec.add(p.Kecamatan); m.set(p.Pengaju, e);
  });
  return [...m.values()].sort((a, b) => b.ha - a.ha);
}

const ketPengaju = e => [[...e.dokumen].join(", ") + ([...e.tahun].length ? " " + [...e.tahun].join("/") : ""), [...e.hak].join(", "), [...e.peruntukan].join(", "),
  e.kesimpulan.size ? "Status LSD: " + [...e.kesimpulan].join(", ") : ""].filter(x => x && x.trim()).join(" · ");

// Daftar perusahaan & usaha untuk satu kecamatan (dn kosong) atau satu desa
function bagianPerusahaan(kn, dn, tutup) {
  if (!PERUSAHAAN.siap) return "";
  const wil = dn ? "Desa " + dn : "Kecamatan " + kn;
  const usaha = PERUSAHAAN.usaha.filter(f => sesuaiWilayah(f, kn, dn)), energi = PERUSAHAAN.energi.filter(f => sesuaiWilayah(f, kn, dn));
  const peng = kelompokPengaju(PERUSAHAAN.pengaju.filter(f => sesuaiWilayah(f, kn, dn)));
  const r = dn ? (ringkasanDesa && ringkasanDesa[kn + "|" + dn]) : (ringkasan && ringkasan[kn]);
  const zona = (r && r.zona_usaha) || {};
  const n = usaha.length + energi.length + peng.length;
  if (!n && !Object.keys(zona).length)
    return `<details class="sec"><summary>Perusahaan &amp; usaha</summary><p class="hint">Belum ada perusahaan atau usaha tercatat di ${esc(wil)} pada data yang ada. Data ini parsial, jadi bukan berarti tidak ada usaha.</p></details>`;
  const lokasi = f => (dn ? "" : ` <span class="hint">· ${esc(f.properties.Desa)}</span>`);
  const tabel = isi => `<table class="tbl big">${isi}</table>`;
  const bagian = [];
  if (usaha.length) bagian.push(`<p class="subjudul">Usaha bernama (${usaha.length})</p>` + tabel(usaha.map(f =>
    `<tr><td>${esc(f.properties.Nama)}${lokasi(f)}</td><td>${esc(f.properties.Jenis_Usaha)}</td></tr>`).join("")));
  if (energi.length) bagian.push(`<p class="subjudul">Fasilitas energi (${energi.length})</p>` + tabel(energi.map(f =>
    `<tr><td>${esc(f.properties.Nama)}${lokasi(f)}</td><td>${esc(f.properties.Jenis)}</td></tr>`).join("")));
  if (peng.length) bagian.push(`<p class="subjudul">Pengaju izin di lahan sawah, data LSD (${peng.length} perusahaan)</p>` + tabel(peng.map(e =>
    `<tr><td><b>${esc(e.nama)}</b>${dn ? "" : ` <span class="hint">· ${[...e.desa].map(esc).join(", ")}</span>`}</td><td>${fmt(e.ha)} ha · ${e.bidang.toLocaleString("id-ID")} bidang
    <br><span class="hint">${esc(ketPengaju(e))}</span></td></tr>`).join("")));
  if (Object.keys(zona).length) bagian.push(`<p class="subjudul">Zona RTRW 2024</p>` + tabel(Object.entries(zona).map(([k, v]) => `<tr><td>${esc(k)}</td><td>${fmt(v)} ha</td></tr>`).join("")));
  return `<details class="sec"${tutup ? "" : " open"}><summary>Perusahaan &amp; usaha${n ? " (" + n + ")" : ""}</summary>${bagian.join("")}<p class="catatan">${esc(CATATAN_PERUSAHAAN)}</p></details>`;
}

// Perusahaan pengaju izin yang lahannya mencakup titik ll (untuk detail lahan)
function pengajuDiTitik(ll) {
  if (!PERUSAHAAN.siap) return [];
  return PERUSAHAAN.pengaju.filter(f => { const b = bboxFitur(f); return ll.lng >= b[0] && ll.lng <= b[2] && ll.lat >= b[1] && ll.lat <= b[3] && dalamPoligonGeom(ll, f.geometry); });
}
function bagianPengajuLahan(ll) {
  const kena = pengajuDiTitik(ll);
  if (!kena.length) return "";
  const baris = kena.map(f => {
    const p = f.properties, hal = [["Dokumen", p.Dokumen], ["Tahun", p.Tahun], ["Tipe hak", p.Tipe_Hak], ["Peruntukan", p.Peruntukan], ["Status LSD", p.Kesimpulan]]
      .filter(([, v]) => v && v !== "Tidak dicatat").map(([k, v]) => `<tr><td>${k}</td><td>${esc(v)}</td></tr>`).join("");
    return `<p class="subjudul">${esc(p.Pengaju)}</p><table class="tbl big">${hal}<tr><td>Kelompok bidang</td><td>${p.jumlah_bidang.toLocaleString("id-ID")} bidang · ${fmt(p.luas_ha)} ha di desa ini</td></tr></table>`;
  }).join("");
  return `<details class="sec" open><summary>Perusahaan pengaju izin di lahan ini</summary>${baris}<p class="catatan">Hanya badan usaha yang ditampilkan.</p></details>`;
}

// Ringkasan jumlah perusahaan per kecamatan (untuk seluruh kabupaten atau kecamatan terpilih)
function ringkasPerusahaan(daftarKec, judul, buka) {
  if (!PERUSAHAAN.siap) return "";
  const set = new Set(daftarKec);
  const per = daftarKec.map(kn => ({ kn, usaha: PERUSAHAAN.usaha.filter(f => f.properties.Kecamatan === kn).length, energi: PERUSAHAAN.energi.filter(f => f.properties.Kecamatan === kn).length,
    peng: new Set(PERUSAHAAN.pengaju.filter(f => f.properties.Kecamatan === kn).map(f => f.properties.Pengaju)).size }));
  const u = PERUSAHAAN.usaha.filter(f => set.has(f.properties.Kecamatan)).length, en = PERUSAHAAN.energi.filter(f => set.has(f.properties.Kecamatan)).length;
  const pg = new Set(PERUSAHAAN.pengaju.filter(f => set.has(f.properties.Kecamatan)).map(f => f.properties.Pengaju)).size;
  const baris = per.filter(x => x.usaha + x.energi + x.peng).sort((a, b) => (b.usaha + b.energi + b.peng) - (a.usaha + a.energi + a.peng))
    .map(x => `<tr><td><a href="#" data-nav="kec" data-kec="${esc(x.kn)}">${esc(x.kn)}</a></td><td>${[x.usaha ? x.usaha + " usaha" : "", x.energi ? x.energi + " energi" : "", x.peng ? x.peng + " pengaju izin" : ""].filter(Boolean).join(" · ")}</td></tr>`).join("");
  return `<details class="sec"${buka ? " open" : ""}><summary>${judul}</summary><table class="tbl big">
    <tr><td>Usaha bernama</td><td>${u}</td></tr><tr><td>Fasilitas energi</td><td>${en}</td></tr><tr><td>Perusahaan pengaju izin (LSD)</td><td>${pg}</td></tr></table>
    ${baris ? `<p class="subjudul">Per kecamatan</p><table class="tbl big">${baris}</table>` : ""}<p class="catatan">${esc(CATATAN_PERUSAHAAN)}</p></details>`;
}

// ---- pencarian & panel perusahaan ----
function cariPerusahaan(q) {
  if (!PERUSAHAAN.siap) return [];
  const hasil = [];
  [["usaha", PERUSAHAAN.usaha, "🏭", f => f.properties.Jenis_Usaha], ["energi", PERUSAHAAN.energi, "⚡", f => f.properties.Jenis]].forEach(([tipe, daftar, ikon, jenis]) =>
    daftar.forEach(f => { const p = f.properties, s = skorCari(p.Nama, q); if (s !== null) hasil.push({ jenis: "perusahaan", tipe, skor: s, ikon, judul: p.Nama, sub: `${jenis(f)} · Desa ${p.Desa}, Kec. ${p.Kecamatan}`, f }); }));
  kelompokPengaju(PERUSAHAAN.pengaju).forEach(e => { const s = skorCari(e.nama, q);
    if (s !== null) hasil.push({ jenis: "perusahaan", tipe: "pengaju", skor: s, ikon: "🏢", judul: e.nama, sub: `Pengaju izin (LSD) · ${[...e.kec].join(", ")}`, nama: e.nama }); });
  return hasil;
}

function tampilkanPerusahaan(nama) {
  const f = PERUSAHAAN.pengaju.filter(x => x.properties.Pengaju === nama), e = kelompokPengaju(f)[0];
  if (!e) return;
  tingkatInfo = "awal"; fokusKec = null; fokusDesa = null;
  if (sorot) map.removeLayer(sorot);
  sorot = L.layerGroup().addTo(map);
  f.forEach(x => gambarOutline(sorot, x));
  map.flyToBounds(L.geoJSON(f).getBounds(), { padding: [50, 50], maxZoom: 15, duration: 0.8 });
  const baris = f.slice().sort((a, b) => b.properties.luas_ha - a.properties.luas_ha).map(x => { const p = x.properties;
    return `<tr><td><a href="#" data-nav="desa" data-kec="${esc(p.Kecamatan)}" data-desa="${esc(p.Desa)}">Desa ${esc(p.Desa)}</a><br><span class="hint">Kec. ${esc(p.Kecamatan)}</span></td>
      <td>${fmt(p.luas_ha)} ha · ${p.jumlah_bidang.toLocaleString("id-ID")} bidang<br><span class="hint">${esc([p.Dokumen, p.Tahun, p.Tipe_Hak, p.Peruntukan, p.Kesimpulan ? "Status LSD: " + p.Kesimpulan : ""].filter(v => v && v !== "Tidak dicatat").join(" · "))}</span></td></tr>`; }).join("");
  $("info").innerHTML = `${remah("teks", null, null, e.nama)}<h2>${esc(e.nama)}</h2>
    <p class="hint">Pengaju izin pada lahan sawah (data verifikasi LSD): ${fmt(e.ha)} ha · ${e.bidang.toLocaleString("id-ID")} bidang di ${e.desa.size} desa, ${e.kec.size} kecamatan. Klik desa untuk infonya.</p>
    <table class="tbl big">${baris}</table><p class="catatan">${esc(CATATAN_PERUSAHAAN)}</p>`;
  perbaruiPetunjuk();
}

function tampilkanUsahaCari(f) {
  const p = f.properties, kec = fiturKec(p.Kecamatan), desa = fiturDesa(p.Kecamatan, p.Desa), [lng, lat] = f.geometry.coordinates;
  pastikanDalamFilter(p.Kecamatan);
  if (!DASAR.pilihan) { fokusKec = null; fokusDesa = { kec: p.Kecamatan, nama: p.Desa }; }
  tampilkanDesa(kec, desa);
  L.circleMarker([lat, lng], { pane: "sorot", interactive: false, radius: 8, color: warnaSorot(), weight: 3, fillColor: "#fff", fillOpacity: 1 })
    .bindTooltip(esc(p.Nama), { permanent: true, direction: "top", className: "tip-jarak" }).addTo(sorot);
  map.flyTo([lat, lng], 15, { duration: 0.8 });
}
