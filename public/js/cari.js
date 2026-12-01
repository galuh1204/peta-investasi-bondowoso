// Pencarian: kecamatan, desa, lahan (nomor ID), komoditas unggulan, dan perusahaan.
const _cari = { hasil: [], aktif: -1, ids: null };
const normCari = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");

function indeksLahan() {
  if (!_cari.ids || (lbs && _cari.ids.size === 0)) {
    _cari.ids = new Map();
    if (lbs) lbs.eachLayer(l => _cari.ids.set(String(l.feature.properties.id), l.feature));
  }
  return _cari.ids;
}

// 0 = awalan nama, 1 = awalan salah satu kata, 2 = mengandung, null = tidak cocok
function skorCari(nama, q) {
  const n = normCari(nama);
  if (n.startsWith(q)) return 0;
  if (String(nama).toLowerCase().split(/[\s.\-]+/).some(w => normCari(w).startsWith(q))) return 1;
  return n.includes(q) ? 2 : null;
}

function cariHasil(teks) {
  const bersih = teks.trim().replace(/^(kecamatan|kec\.?|desa|kelurahan|kel\.?|lahan)\s+/i, "");
  const q = normCari(bersih);
  if (!q || !DASAR.kecamatan) return [];
  const urut = (arr, maks) => arr.sort((a, b) => a.skor - b.skor || a.judul.localeCompare(b.judul, "id")).slice(0, maks);
  const hasil = [];
  const kec = [], desa = [], kom = [], lahan = [];
  DASAR.kecamatan.features.forEach(f => { const n = f.properties.nama, s = skorCari(n, q); if (s !== null) kec.push({ jenis: "kecamatan", skor: s, ikon: "🗺️", judul: "Kecamatan " + n, sub: "", kec: n }); });
  DASAR.desa.features.forEach(f => { const p = f.properties, s = skorCari(p.nama, q); if (s !== null) desa.push({ jenis: "desa", skor: s, ikon: "📍", judul: "Desa " + p.nama, sub: "Kec. " + p.kecamatan, kec: p.kecamatan, desa: p.nama }); });
  KOMODITAS.daftar.forEach(k => { const s = skorCari(k.nama, q); if (s !== null) kom.push({ jenis: "komoditas", skor: s, ikon: k.emoji, judul: k.nama, sub: "Komoditas unggulan · " + KOMODITAS.titik.filter(t => t.k === k.id).length + " kecamatan", id: k.id }); });
  if (/^\d{2,}$/.test(q)) indeksLahan().forEach((f, id) => {
    if (!id.startsWith(q)) return;
    const p = f.properties;
    lahan.push({ jenis: "lahan", skor: id === q ? 0 : 1, ikon: "🌾", judul: "Lahan #" + id, sub: `${p.jenis_sawah} · ${fmt(p.luas_ha)} ha · Desa ${p.desa}, Kec. ${p.kecamatan}`, f });
  });
  const lain = typeof cariKomoditasLain === "function" ? cariKomoditasLain(q) : [], prs = typeof cariPerusahaan === "function" ? cariPerusahaan(q) : [], lk = typeof cariLKPM === "function" ? cariLKPM(q) : [];
  hasil.push(...urut(kec, 3), ...urut(desa, 6), ...urut(kom, 2), ...urut(lain, 3), ...urut(prs, 5), ...urut(lk, 5), ...urut(lahan, 5));
  return hasil;
}

function tutupHasilCari() { const ul = $("hasilCari"); ul.hidden = true; $("cari").setAttribute("aria-expanded", "false"); _cari.aktif = -1; }

function tampilHasilCari(teks) {
  const ul = $("hasilCari");
  _cari.hasil = cariHasil(teks); _cari.aktif = -1;
  if (!teks.trim()) { tutupHasilCari(); return; }
  ul.innerHTML = _cari.hasil.length
    ? _cari.hasil.map((h, i) => `<li role="option" id="hasil-${i}" data-i="${i}"><span class="ikon">${h.ikon}</span><span><b>${esc(h.judul)}</b>${h.sub ? `<small>${esc(h.sub)}</small>` : ""}</span></li>`).join("")
    : `<li class="kosong">Tidak ada hasil untuk "${esc(teks.trim())}"</li>`;
  ul.hidden = false; $("cari").setAttribute("aria-expanded", "true");
}

function geserAktif(arah) {
  const n = _cari.hasil.length; if (!n) return;
  _cari.aktif = (_cari.aktif + arah + n) % n;
  document.querySelectorAll("#hasilCari li").forEach((li, i) => li.classList.toggle("aktif", i === _cari.aktif));
  const li = $("hasil-" + _cari.aktif); if (li && li.scrollIntoView) li.scrollIntoView({ block: "nearest" });
  $("cari").setAttribute("aria-activedescendant", "hasil-" + _cari.aktif);
}

// Titik yang pasti berada di dalam poligon lahan
function titikDalamFitur(f) {
  const b = bboxFitur(f), tengah = { lng: (b[0] + b[2]) / 2, lat: (b[1] + b[3]) / 2 };
  if (dalamPoligonGeom(tengah, f.geometry)) return L.latLng(tengah.lat, tengah.lng);
  for (let i = 1; i <= 9; i++) for (let j = 1; j <= 9; j++) {
    const p = { lng: b[0] + (b[2] - b[0]) * i / 10, lat: b[1] + (b[3] - b[1]) * j / 10 };
    if (dalamPoligonGeom(p, f.geometry)) return L.latLng(p.lat, p.lng);
  }
  const c = (f.geometry.type === "Polygon" ? f.geometry.coordinates : f.geometry.coordinates[0])[0][0];
  return L.latLng(c[1], c[0]);
}

// Kalau hasil pencarian berada di kecamatan yang sedang tidak difilter, tambahkan kecamatan itu ke filter
function pastikanDalamFilter(kn) {
  if (DASAR.pilihan && !DASAR.pilihan.has(kn)) {
    terapkanPilihan(new Set([...DASAR.pilihan, kn]));
    toast(`Kecamatan ${kn} ditambahkan ke filter`);
  }
}

function tampilkanKomoditasCari(id) {
  const k = KOMODITAS.daftar.find(x => x.id === id);
  const titik = KOMODITAS.titik.filter(t => t.k === id && dalamPilihan(t.kec));
  if (!titik.length) { toast(`Tidak ada penghasil ${k.nama} di kecamatan yang dipilih. Kosongkan filter kecamatan untuk melihatnya.`); return; }
  KOMODITAS.aktif = new Set([id]);
  document.querySelectorAll("#komoditas input").forEach(cb => { cb.checked = cb.dataset.kom === id; });
  segarkanKomoditas();
  tingkatInfo = "awal"; fokusKec = null; fokusDesa = null;
  if (sorot) { map.removeLayer(sorot); sorot = null; }
  $("info").innerHTML = `${remah("teks", null, null, "Komoditas: " + k.nama)}<h2>${k.emoji} ${esc(k.nama)}</h2>
    <p class="hint">Komoditas unggulan di ${titik.length} kecamatan. Hanya komoditas ini yang ditampilkan di peta. Klik nama kecamatan untuk infonya.</p>
    <div>${titik.map(t => `<a class="kom-chip" href="#" data-nav="kec" data-kec="${esc(t.kec)}" style="border-color:${k.warna}">${esc(t.kec)}</a>`).join("")}</div>
    <p class="catatan">Titik menandai kecamatan penghasil, bukan koordinat kebun.</p>
    <button class="btn" id="btnKomSemua">Tampilkan semua komoditas</button>`;
  $("btnKomSemua").addEventListener("click", () => {
    KOMODITAS.daftar.forEach(x => KOMODITAS.aktif.add(x.id));
    document.querySelectorAll("#komoditas input").forEach(cb => { cb.checked = true; });
    segarkanKomoditas(); navigasiRemah("kab");
  });
  map.flyToBounds(L.latLngBounds(titik.map(t => [t.lat, t.lng])), { padding: [60, 60], maxZoom: 12, duration: 0.8 });
  perbaruiPetunjuk();
}

function pilihHasilCari(h) {
  tutupHasilCari(); $("cari").value = "";
  if (h.jenis === "kecamatan") {
    pastikanDalamFilter(h.kec);
    const kec = fiturKec(h.kec);
    if (DASAR.pilihan) tampilkanKecamatan(kec); else masukKecamatan(kec);
  } else if (h.jenis === "desa") {
    pastikanDalamFilter(h.kec);
    if (!DASAR.pilihan) { fokusKec = null; fokusDesa = { kec: h.kec, nama: h.desa }; }
    tampilkanDesa(fiturKec(h.kec), fiturDesa(h.kec, h.desa));
  } else if (h.jenis === "komoditas") tampilkanKomoditasCari(h.id);
  else if (h.jenis === "komoditas_lain") tampilkanKomoditasLain(h.nama);
  else if (h.jenis === "perusahaan") { if (h.tipe === "pengaju") tampilkanPerusahaan(h.nama); else tampilkanUsahaCari(h.f); }
  else if (h.jenis === "lkpm") tampilkanLKPMCari(h.l);
  else if (h.jenis === "lahan") {
    const f = h.f, p = f.properties;
    pastikanDalamFilter(p.kecamatan);
    // pastikan filter lahan (jenis sawah & luas) tidak menyembunyikan lahan yang dicari
    let disesuaikan = false;
    const cb = $(p.jenis_sawah === "Irigasi" ? "fIrigasi" : "fNonIrigasi");
    if (!cb.checked) { cb.checked = true; disesuaikan = true; }
    if (p.luas_ha < (parseFloat($("luasMin").value) || 0)) { $("luasMin").value = 0; disesuaikan = true; }
    const mx = parseFloat($("luasMax").value);
    if (mx && p.luas_ha > mx) { $("luasMax").value = ""; disesuaikan = true; }
    if (disesuaikan) { terapkanFilter(); toast("Filter lahan disesuaikan agar lahan ini terlihat."); }
    const ll = titikDalamFitur(f);
    fokusKec = null; fokusDesa = DASAR.pilihan ? null : { kec: p.kecamatan, nama: p.desa };
    const hasil = kumpulkanHasil(ll).filter(x => x.jenis !== "lbs");
    hasil.unshift({ jenis: "lbs", f });
    tampilkanHasil(ll, fiturKec(p.kecamatan), fiturDesa(p.kecamatan, p.desa), hasil);
  }
}

function pasangCari() {
  const input = $("cari"), ul = $("hasilCari");
  input.addEventListener("input", () => tampilHasilCari(input.value));
  input.addEventListener("focus", () => { if (input.value.trim()) tampilHasilCari(input.value); });
  input.addEventListener("keydown", e => {
    if (e.key === "ArrowDown") { e.preventDefault(); if (ul.hidden) tampilHasilCari(input.value); geserAktif(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); geserAktif(-1); }
    else if (e.key === "Enter") { e.preventDefault(); const h = _cari.hasil[_cari.aktif >= 0 ? _cari.aktif : 0]; if (h) pilihHasilCari(h); }
    else if (e.key === "Escape") { if (!ul.hidden) tutupHasilCari(); else input.value = ""; e.stopPropagation(); }
  });
  ul.addEventListener("mousedown", e => {   // mousedown agar terpilih sebelum kolom pencarian kehilangan fokus
    const li = e.target.closest && e.target.closest("li[data-i]");
    if (li) { e.preventDefault(); pilihHasilCari(_cari.hasil[+li.dataset.i]); }
  });
  document.addEventListener("click", e => { if (!e.target.closest || !e.target.closest(".cari")) tutupHasilCari(); });
}
