// Filter kecamatan berupa daftar centang: beberapa kecamatan bisa dipilih sekaligus.
// DASAR.pilihan = null (tidak ada yang dicentang = semua kecamatan) atau Set nama kecamatan terpilih.

const semuaKecLabel = () => KECAMATAN_PROYEK.length ? "Semua (" + KECAMATAN_PROYEK.join(" & ") + ")" : "Semua kecamatan";
const centangKecamatan = () => new Set([...document.querySelectorAll("#kecDaftar input:checked")].map(c => c.dataset.kec));

function pasangFilterKecamatan() {
  if (!DASAR.kecamatan) return;
  const nama = DASAR.kecamatan.features.map(f => f.properties.nama).sort((x, y) => x.localeCompare(y, "id"));
  $("kecDaftar").innerHTML = nama.map(n => `<label><input type="checkbox" data-kec="${esc(n)}"> ${esc(n)}</label>`).join("");
  $("kecDaftar").addEventListener("change", () => terapkanPilihan(centangKecamatan(), true));
  $("kecBersih").addEventListener("click", () => terapkanPilihan(null));
  $("kecInfo").textContent = semuaKecLabel();
}

// set = Set kecamatan yang dipilih (atau null untuk mengosongkan). Kosong atau lengkap 23 = tanpa filter.
function terapkanPilihan(set, dariCentang) {
  const total = DASAR.kecamatan ? DASAR.kecamatan.features.length : 0;
  // Dengan cakupan proyek, mencentang kecamatan (termasuk semuanya) selalu berarti filter aktif: sisanya tertutup polos
  const efektif = set && set.size > 0 && (KECAMATAN_PROYEK.length || set.size < total) ? new Set(set) : null;
  DASAR.pilihan = efektif; fokusKec = null; fokusDesa = null;   // filter menggantikan fokus dari klik
  if (!dariCentang) document.querySelectorAll("#kecDaftar input").forEach(c => { c.checked = !!set && set.has(c.dataset.kec); });
  $("kecInfo").textContent = efektif ? `${efektif.size} dari ${total} dipilih` : semuaKecLabel();
  const fitur = efektif ? DASAR.kecamatan.features.filter(f => efektif.has(f.properties.nama)) : null;
  DASAR.setTopeng(fitur);
  DASAR.segarkanLabel();
  terapkanFilter();
  segarkanKomoditas();
  if (typeof segarkanLKPM === "function") segarkanLKPM();
  if (sorot) { map.removeLayer(sorot); sorot = null; }
  if (!efektif) {
    tingkatInfo = "awal";
    infoAwal();
    if (batasAwalPeta) map.flyToBounds(batasAwalPeta, { padding: [20, 20], duration: 0.8 });
  } else if (efektif.size === 1) tampilkanKecamatan(fitur[0]);
  else tampilkanPilihan(fitur);
}

// Ringkasan gabungan beberapa kecamatan terpilih
function tampilkanPilihan(fitur) {
  fitur = fitur || DASAR.kecamatan.features.filter(f => DASAR.pilihan.has(f.properties.nama));
  tingkatInfo = "kecamatan";
  if (sorot) map.removeLayer(sorot);
  sorot = L.layerGroup().addTo(map);
  fitur.forEach(f => gambarOutline(sorot, f));
  map.flyToBounds(L.geoJSON(fitur).getBounds(), { padding: [30, 30], duration: 0.8 });

  const nama = fitur.map(f => f.properties.nama).sort((x, y) => x.localeCompare(y, "id"));
  const R = ringkasan || {};
  const t = { luas: 0, desa: 0, bidang: 0, iri: 0, non: 0, lsd: 0, lp2b: 0, lcp2b: 0 }, kes = {}, pola = {};
  const sawahKec = [];
  nama.forEach(n => {
    const r = R[n]; if (!r) return;
    t.luas += r.luas_ha; t.desa += r.desa.length; t.bidang += r.lbs.bidang; t.iri += r.lbs.irigasi_ha; t.non += r.lbs.non_irigasi_ha;
    t.lsd += r.lsd.total_ha; t.lp2b += r.lsd.lp2b_ha; t.lcp2b += r.lsd.lcp2b_ha;
    Object.entries(r.lsd.kesimpulan).forEach(([k, v]) => { kes[k] = (kes[k] || 0) + v; });
    r.pola_ruang.forEach(([k, v]) => { pola[k] = (pola[k] || 0) + v; });
    sawahKec.push([n, r.lbs.irigasi_ha + r.lbs.non_irigasi_ha]);
  });
  const ha = v => fmt(v) + " ha", baris = (k, v) => `<tr><td>${k}</td><td>${v}</td></tr>`;
  const urut = o => Object.entries(o).sort((a, b) => b[1] - a[1]);
  const tautan = n => `<a class="kom-chip" href="#" data-nav="kec" data-kec="${esc(n)}">${esc(n)}</a>`;
  const komodDi = KOMODITAS.daftar.map(k => ({ k, kec: KOMODITAS.titik.filter(x => x.k === k.id && DASAR.pilihan.has(x.kec)).map(x => x.kec) })).filter(x => x.kec.length);
  sawahKec.sort((a, b) => b[1] - a[1]);

  $("info").innerHTML = `${remah("pilihan", nama.length)}<h2>${nama.length} kecamatan terpilih</h2>
    <p class="hint">Peta hanya menampilkan lahan di kecamatan ini. Klik nama kecamatan untuk infonya, atau klik desa di peta.</p>
    <details class="sec" open><summary>Kecamatan terpilih</summary>${nama.map(tautan).join("")}</details>
    <details class="sec" open><summary>Gabungan wilayah</summary><table class="tbl big">
      ${baris("Luas wilayah", ha(t.luas))}${baris("Jumlah desa", t.desa)}${baris("Lahan sawah (LBS)", t.bidang.toLocaleString("id-ID") + " bidang")}
      ${baris("Sawah irigasi", ha(t.iri))}${baris("Sawah non irigasi", ha(t.non))}</table></details>
    <details class="sec" open><summary>Sawah per kecamatan</summary><table class="tbl big">
      ${sawahKec.map(([n, v]) => baris(tautan(n), ha(v))).join("")}</table></details>
    <details class="sec" open><summary>Lahan Sawah Dilindungi (LSD)</summary>${t.lsd ? `<table class="tbl big">
      ${baris("Total LSD", ha(t.lsd))}${baris("Ditetapkan LP2B", ha(t.lp2b))}${baris("Ditetapkan LCP2B", ha(t.lcp2b))}
      ${urut(kes).map(([k, v]) => baris(esc(k), ha(v))).join("")}</table>` : '<p class="hint">Tidak ada data LSD.</p>'}</details>
    <details class="sec"><summary>Pola ruang RTRW (6 terbesar)</summary><table class="tbl big">
      ${urut(pola).slice(0, 6).map(([k, v]) => baris(esc(k), ha(v))).join("")}</table></details>
    ${komodDi.length ? `<details class="sec"><summary>Komoditas unggulan</summary><table class="tbl big">
      ${komodDi.map(x => baris(x.k.emoji + " " + esc(x.k.nama), x.kec.map(esc).join(", "))).join("")}</table></details>` : ""}
    ${ringkasPerusahaan(nama, "Perusahaan &amp; usaha", false)}
    ${typeof ringkasLKPM === "function" ? ringkasLKPM(nama, "Perusahaan (LKPM): UMK &amp; Non UMK", true) : ""}
    <button class="btn" id="btnKosongkan">Kosongkan filter (lihat semua kecamatan)</button>`;
  $("btnKosongkan").addEventListener("click", () => terapkanPilihan(null));
  perbaruiPetunjuk();
}
