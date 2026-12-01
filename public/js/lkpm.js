// Perusahaan (LKPM) per jenis: Non UMK dan UMK. Sumber: tabel perusahaan_lkpm di database (GET /api/perusahaan).
// Satu titik di peta = satu perusahaan di satu desa; kegiatan usahanya (KBLI) dikumpulkan di panel info.
// Posisi titik adalah perkiraan (akurasi desa/kecamatan), bukan koordinat bangunan yang persis.
const LKPM = {
  jenis: [
    { id: "nonumk", nilai: "Non UMK", nama: "Perusahaan Non UMK", warna: "#1d4ed8", emoji: "🏭" },
    { id: "umk", nilai: "UMK", nama: "UMK", warna: "#ea580c", emoji: "🏪" },
  ],
  lokasi: [], aktif: new Set(), grup: null, siap: false,
};
const CATATAN_LKPM = "Sumber: laporan LKPM (tabel perusahaan_lkpm). Satu titik = satu perusahaan di satu desa. Posisi titik perkiraan (tingkat desa/kecamatan), bukan koordinat bangunan.";
const jenisLKPM = id => LKPM.jenis.find(j => j.id === id);
const rapiNama = s => String(s || "").replace(/\s+/g, " ").trim();

// "( 10710 ) Industri Roti" / "56109 - Restoran" -> { kode, uraian }
function rapiKbli(teks) {
  const t = rapiNama(teks);
  const m = t.match(/^\(\s*([^)]*?)\s*\)\s*(.*)$/) || t.match(/^(\S+)\s+-\s+(.*)$/);
  let kode = m ? m[1] : "", uraian = m ? m[2] : t;
  if (/^null$/i.test(kode)) kode = "";
  if (!uraian || /^null$/i.test(uraian)) uraian = "";
  if (uraian && uraian === uraian.toUpperCase()) uraian = uraian.toLowerCase().replace(/(^|[\s/(])(\S)/g, (_, a, b) => a + b.toUpperCase());
  return { kode, uraian: uraian || "Tidak dicatat" };
}

async function muatLKPM() {
  try {
    const r = await fetch(APP.base + "perusahaan");
    if (!r.ok) throw new Error("HTTP " + r.status);
    const baris = await r.json();
    // gabungkan baris (satu per KBLI) menjadi satu lokasi per perusahaan + desa + jenis
    const peta = new Map();
    baris.forEach(b => {
      const j = LKPM.jenis.find(x => x.nilai === b.jenis);
      if (!j || b.lat == null || b.lng == null || !dalamCakupanNama(b.kec)) return;   // hanya kecamatan dalam cakupan proyek
      const nama = rapiNama(b.nama), kunci = [j.id, nama.toUpperCase(), b.kec, b.desa].join("|");
      const l = peta.get(kunci) || { jenis: j.id, nama, alamat: rapiNama(b.alamat), desa: b.desa || "", kec: b.kec || "", periode: new Set(), pm: new Set(), risiko: new Set(),
        akurasi: b.akurasi, titik: [], kegiatan: new Map() };
      l.titik.push([b.lat, b.lng]);
      if (b.periode) l.periode.add(b.periode);
      if (b.pm) l.pm.add(b.pm);
      if (b.risiko) l.risiko.add(b.risiko);
      if (b.akurasi === "kecamatan") l.akurasi = "kecamatan";
      const k = rapiKbli(b.kbli), kk = (k.kode + "|" + k.uraian).toLowerCase();
      const e = l.kegiatan.get(kk) || { ...k, n: 0 }; e.n++; l.kegiatan.set(kk, e);
      peta.set(kunci, l);
    });
    LKPM.lokasi = [...peta.values()].map(l => ({ ...l, kegiatan: [...l.kegiatan.values()],
      lat: l.titik.reduce((s, p) => s + p[0], 0) / l.titik.length, lng: l.titik.reduce((s, p) => s + p[1], 0) / l.titik.length }));
    LKPM.jenis.forEach(j => LKPM.aktif.add(j.id));
    LKPM.grup = L.layerGroup().addTo(map);
    LKPM.lokasi.forEach(l => {
      const j = jenisLKPM(l.jenis);
      l._m = L.marker([l.lat, l.lng], { keyboard: false, zIndexOffset: 600,
        icon: L.divIcon({ className: "lkpm-ikon", html: `<span style="background:${j.warna}">${j.emoji}</span>`, iconSize: [26, 26] }) })
        .bindTooltip(`${esc(l.nama)} · ${esc(j.nama)}`);
      l._m.on("click", () => tampilkanLKPM(l));
    });
    LKPM.siap = true;
    bangunPanelLKPM();
    segarkanLKPM();
    if (tingkatInfo === "awal") infoAwal();
  } catch (e) {
    const el = $("lkpm"); if (el) el.textContent = "Data perusahaan belum tersedia.";
  }
}

function bangunPanelLKPM() {
  $("lkpm").innerHTML = LKPM.jenis.map(j => `<label><input type="checkbox" data-lkpm-jenis="${j.id}" checked>
    <span class="kom-sw lkpm-sw" style="background:${j.warna}">${j.emoji}</span>${esc(j.nama)} <small id="cnt-lkpm-${j.id}"></small></label>`).join("") +
    `<p class="catatan">${esc(CATATAN_LKPM)}</p>`;
  document.querySelectorAll("#lkpm input").forEach(cb => cb.addEventListener("change", () => {
    if (cb.checked) LKPM.aktif.add(cb.dataset.lkpmJenis); else LKPM.aktif.delete(cb.dataset.lkpmJenis);
    segarkanLKPM();
    if (cb.checked) zoomLKPM(cb.dataset.lkpmJenis);   // baru dicentang -> otomatis zoom ke titik-titiknya
  }));
}

// Tampilkan titik sesuai jenis yang dicentang, di kecamatan terpilih (kalau ada) dan dalam cakupan proyek
function segarkanLKPM() {
  if (!LKPM.grup) return;
  LKPM.grup.clearLayers();
  const hitung = {};
  LKPM.lokasi.forEach(l => {
    if (!dalamPilihan(l.kec) || !dalamCakupanNama(l.kec)) return;
    hitung[l.jenis] = (hitung[l.jenis] || 0) + 1;
    if (LKPM.aktif.has(l.jenis)) LKPM.grup.addLayer(l._m);
  });
  LKPM.jenis.forEach(j => { const el = $("cnt-lkpm-" + j.id); if (el) el.textContent = `(${hitung[j.id] || 0})`; });
}

// Zoom ke semua titik satu jenis perusahaan (hanya yang terlihat: sesuai filter kecamatan & cakupan proyek)
function zoomLKPM(id) {
  const ll = LKPM.lokasi.filter(l => l.jenis === id && dalamPilihan(l.kec) && dalamCakupanNama(l.kec)).map(l => [l.lat, l.lng]);
  if (!ll.length) { if (typeof toast === "function") toast("Tidak ada perusahaan jenis ini di area yang dipilih.", 3000); return; }
  zoomKeBatas(L.latLngBounds(ll));
}

// ---- panel info satu perusahaan (klik titik / hasil pencarian / daftar di info kecamatan) ----
function tampilkanLKPM(l, semuaLokasi = false) {   // semuaLokasi: zoom ke gabungan semua cabang (dari pencarian); klik titik -> zoom ke titik itu
  const j = jenisLKPM(l.jenis);
  const semua = LKPM.lokasi.filter(x => x.jenis === l.jenis && x.nama.toUpperCase() === l.nama.toUpperCase());
  tingkatInfo = "awal"; fokusKec = null; fokusDesa = null;
  if (sorot) map.removeLayer(sorot);
  sorot = L.layerGroup().addTo(map);
  semua.forEach(x => L.circleMarker([x.lat, x.lng], { pane: "sorot", interactive: false, radius: 18, color: warnaSorot(), weight: 3, fill: false }).addTo(sorot));
  if (semuaLokasi && semua.length > 1) map.flyToBounds(L.latLngBounds(semua.map(x => [x.lat, x.lng])), { padding: [60, 60], maxZoom: 15, duration: 0.8 });
  else zoomKePosisi(L.latLng(l.lat, l.lng));   // langsung zoom ke titik perusahaan yang diklik

  const baris = (k, v) => v ? `<tr><td>${k}</td><td>${v}</td></tr>` : "";
  const blok = x => {
    const kegiatan = x.kegiatan.map(k => `<tr><td>${k.kode ? esc(k.kode) : "–"}</td><td>${esc(k.uraian)}${k.n > 1 ? ` <span class="hint">×${k.n}</span>` : ""}</td></tr>`).join("");
    return `${semua.length > 1 ? `<p class="subjudul">Desa ${esc(x.desa)}, Kec. ${esc(x.kec)}</p>` : ""}
      <table class="tbl big">
        ${baris("Alamat", esc(x.alamat))}
        ${baris("Desa / kelurahan", `<a href="#" data-nav="desa" data-kec="${esc(x.kec)}" data-desa="${esc(x.desa)}">${esc(x.desa)}</a>`)}
        ${baris("Kecamatan", `<a href="#" data-nav="kec" data-kec="${esc(x.kec)}">${esc(x.kec)}</a>`)}
        ${baris("Periode laporan", esc([...x.periode].join(", ")))}
        ${baris("Status penanaman modal", esc([...x.pm].join(", ")))}
        ${baris("Skala risiko", esc([...x.risiko].join(", ")))}
      </table>
      <p class="subjudul">Kegiatan usaha (KBLI) · ${x.kegiatan.length}</p>
      <table class="tbl big">${kegiatan}</table>`;
  };
  $("info").innerHTML = `${remah("teks", null, null, "Perusahaan: " + l.nama)}<h2>${j.emoji} ${esc(l.nama)}</h2>
    <p><span class="lkpm-badge" style="background:${j.warna}">${esc(j.nama)}</span>
      <span class="hint"> · ${semua.length} lokasi di ${new Set(semua.map(x => x.kec)).size} kecamatan</span></p>
    ${semua.map(blok).join("")}
    <p class="catatan">${esc(CATATAN_LKPM)}</p>
    <button class="btn" id="btnLkpmSemua">Kembali ke seluruh kabupaten</button>`;
  $("btnLkpmSemua").addEventListener("click", () => navigasiRemah("kab"));
  perbaruiPetunjuk();
}

// Dipanggil dari pencarian: pastikan kecamatan & jenisnya tidak tersaring, lalu tampilkan
function tampilkanLKPMCari(l) {
  pastikanDalamFilter(l.kec);
  if (!LKPM.aktif.has(l.jenis)) {
    LKPM.aktif.add(l.jenis);
    const cb = document.querySelector(`#lkpm input[data-lkpm-jenis="${l.jenis}"]`); if (cb) cb.checked = true;
    segarkanLKPM();
  }
  tampilkanLKPM(l, true);
}

// ---- bagian di panel info kecamatan / desa ----
function bagianLKPM(kn, dn, tutup) {
  if (!LKPM.siap) return "";
  const wil = dn ? "Desa " + dn : "Kecamatan " + kn;
  const daftar = LKPM.lokasi.filter(l => l.kec === kn && (!dn || l.desa === dn));
  if (!daftar.length)
    return `<details class="sec"><summary>Perusahaan (LKPM)</summary><p class="hint">Belum ada perusahaan LKPM tercatat di ${esc(wil)}.</p></details>`;
  const hitung = LKPM.jenis.map(j => `${j.nama}: <b>${daftar.filter(l => l.jenis === j.id).length}</b>`).join(" · ");
  const tampil = daftar.filter(l => LKPM.aktif.has(l.jenis));
  const MAKS = 40;
  const baris = tampil.slice(0, MAKS).map(l => { const j = jenisLKPM(l.jenis);
    return `<tr><td><a href="#" data-lkpm="${LKPM.lokasi.indexOf(l)}">${esc(l.nama)}</a>${dn ? "" : ` <span class="hint">· ${esc(l.desa)}</span>`}</td>
      <td><span class="lkpm-dot" style="background:${j.warna}"></span>${esc(j.nama)}<br><span class="hint">${l.kegiatan.length} kegiatan usaha</span></td></tr>`; }).join("");
  return `<details class="sec"${tutup ? "" : " open"}><summary>Perusahaan (LKPM) (${daftar.length})</summary>
    <p class="hint">${hitung}</p>
    ${baris ? `<table class="tbl big">${baris}</table>` : '<p class="hint">Jenis perusahaan yang dicentang di panel kiri tidak ada di wilayah ini.</p>'}
    ${tampil.length > MAKS ? `<p class="hint">… dan ${tampil.length - MAKS} lainnya (gunakan pencarian untuk menemukannya).</p>` : ""}
    <p class="catatan">${esc(CATATAN_LKPM)}</p></details>`;
}

// ---- ringkasan kabupaten / kecamatan terpilih ----
function ringkasLKPM(daftarKec, judul = "Perusahaan (LKPM)", buka = false) {
  if (!LKPM.siap) return "";
  const set = new Set(daftarKec), dalam = LKPM.lokasi.filter(l => set.has(l.kec));
  const unik = arr => new Set(arr.map(l => l.nama.toUpperCase())).size;
  const ringkas = LKPM.jenis.map(j => { const a = dalam.filter(l => l.jenis === j.id);
    return `<tr><td><span class="lkpm-dot" style="background:${j.warna}"></span>${esc(j.nama)}</td><td>${unik(a)} perusahaan · ${a.length} lokasi</td></tr>`; }).join("");
  const per = daftarKec.map(kn => ({ kn, n: LKPM.jenis.map(j => dalam.filter(l => l.kec === kn && l.jenis === j.id).length) }))
    .filter(x => x.n[0] + x.n[1]).sort((a, b) => (b.n[0] + b.n[1]) - (a.n[0] + a.n[1]))
    .map(x => `<tr><td><a href="#" data-nav="kec" data-kec="${esc(x.kn)}">${esc(x.kn)}</a></td><td>${LKPM.jenis.map((j, i) => x.n[i] ? `${x.n[i]} ${esc(j.nama)}` : "").filter(Boolean).join(" · ")}</td></tr>`).join("");
  return `<details class="sec"${buka ? " open" : ""}><summary>${judul}</summary><table class="tbl big">${ringkas}</table>
    ${per ? `<p class="subjudul">Per kecamatan (lokasi)</p><table class="tbl big">${per}</table>` : ""}<p class="catatan">${esc(CATATAN_LKPM)}</p></details>`;
}

// ---- pencarian: satu hasil per perusahaan ----
function cariLKPM(q) {
  if (!LKPM.siap) return [];
  const per = new Map();
  LKPM.lokasi.forEach(l => { const k = l.jenis + "|" + l.nama.toUpperCase();
    const e = per.get(k) || { l, n: 0, kec: new Set() }; e.n++; e.kec.add(l.kec); per.set(k, e); });
  const hasil = [];
  per.forEach(e => { const s = skorCari(e.l.nama, q); if (s === null) return; const j = jenisLKPM(e.l.jenis);
    hasil.push({ jenis: "lkpm", skor: s, ikon: j.emoji, judul: e.l.nama, sub: `${j.nama} · ${e.n} lokasi · Kec. ${[...e.kec].join(", ")}`, l: e.l }); });
  return hasil;
}

// klik nama perusahaan di daftar info kecamatan/desa
document.addEventListener("click", e => {
  const a = e.target.closest && e.target.closest("a[data-lkpm]");
  if (!a) return;
  e.preventDefault();
  const l = LKPM.lokasi[+a.dataset.lkpm];
  if (l) tampilkanLKPM(l);
});
