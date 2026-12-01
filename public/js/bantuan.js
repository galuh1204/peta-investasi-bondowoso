// Lapisan bantuan agar peta mudah dipakai: tulisan navigasi, petunjuk kontekstual, sorotan saat kursor melintas,
// tombol beranda, kartu "Cara memakai", pesan singkat (toast), dan indikator memuat.
let _petunjuk = null, _kursor = null, _toast = null, _memuat = null, _bantuan = null;
let _hoverLayer = null, _hoverKunci = null, _tungguHover = false, _timerToast = null;
const KUNCI_BANTUAN = "peta_bantuan_dilihat_v2";   // naikkan angkanya kalau isi panduan diubah, supaya tampil lagi sekali

// "Bondowoso › Kec. X › Desa Y › Lahan #12": tiap bagian yang bergaris bawah bisa diklik untuk naik tingkat
function remah(level, kn, dn, label) {
  const a = (nav, teks, k, d) => `<a href="#" data-nav="${nav}"${k ? ` data-kec="${esc(k)}"` : ""}${d ? ` data-desa="${esc(d)}"` : ""}>${teks}</a>`;
  const bagian = [a("kab", "Bondowoso")];
  if (level === "kecamatan") bagian.push(`<b>Kec. ${esc(kn)}</b>`);
  else if (level === "pilihan") bagian.push(`<b>${kn} kecamatan terpilih</b>`);
  else if (level === "teks") bagian.push(`<b>${esc(label)}</b>`);
  else if (level === "desa") { bagian.push(a("kec", "Kec. " + esc(kn), kn)); bagian.push(`<b>Desa ${esc(dn)}</b>`); }
  else if (level === "detail") {
    bagian.push(a("kec", "Kec. " + esc(kn), kn));
    if (dn) bagian.push(a("desa", "Desa " + esc(dn), kn, dn));
    bagian.push(`<b>${esc(label)}</b>`);
  }
  return `<nav class="remah" aria-label="Posisi">${bagian.join(" › ")}</nav>`;
}

function kotakPetunjuk() {
  return `<div class="tip"><b>Klik desa mana pun</b> di peta untuk memperbesar dan melihat informasinya di sini.
    Centang komoditas atau perusahaan di panel kiri untuk melihat titiknya.
    <a href="#" data-bantuan>Cara memakai peta</a></div>`;
}

// Tulisan petunjuk di bawah peta, menyesuaikan tahap yang sedang dibuka
function perbaruiPetunjuk() {
  if (!_petunjuk) return;
  const filter = !!DASAR.pilihan;
  let t;
  if (tingkatInfo === "awal") t = filter ? "Mode filter: klik titik mana pun di peta untuk detailnya" : "Klik desa mana pun di peta untuk melihat informasinya";
  else if (tingkatInfo === "kecamatan") t = filter ? "Mode filter: klik titik mana pun di kecamatan terpilih untuk detailnya" : "Klik desa di dalam kecamatan ini untuk melihat info desa";
  else if (tingkatInfo === "desa") t = "Klik lagi di dalam desa untuk detail titik · klik lahan sawah untuk detail dan rute jalan · klik desa lain untuk pindah";
  else t = "Klik titik lain untuk detail berikutnya · Esc atau tulisan di atas panel kanan untuk kembali";
  _petunjuk.textContent = t;
}

function toast(pesan, ms = 3800) {
  if (!_toast) return;
  _toast.textContent = pesan; _toast.classList.add("tampil");
  clearTimeout(_timerToast); _timerToast = setTimeout(() => _toast.classList.remove("tampil"), ms);
}

function tampilkanMemuat(ya) { if (_memuat) _memuat.hidden = !ya; }

const bantuanTerbuka = () => !!_bantuan && !_bantuan.hidden;
function bukaBantuan() { if (_bantuan) _bantuan.hidden = false; }
function tutupBantuan() {
  if (_bantuan) _bantuan.hidden = true;
  try { localStorage.setItem(KUNCI_BANTUAN, "1"); } catch (e) { /* tidak apa-apa */ }
}

// ---- sorotan & keterangan kecil di dekat kursor: memberi tahu apa yang terjadi kalau diklik ----
function setHover(fitur, kunci) {
  if (kunci === _hoverKunci) return;
  _hoverKunci = kunci;
  if (_hoverLayer) { map.removeLayer(_hoverLayer); _hoverLayer = null; }
  if (fitur) _hoverLayer = L.geoJSON(fitur, { pane: "sorot", interactive: false,
    style: { color: warnaSorot(), weight: 2, fillColor: "#22c55e", fillOpacity: 0.2 } }).addTo(map);
}
function sembunyiHover() { if (_kursor) _kursor.style.display = "none"; setHover(null, null); }

function prosesHover(ll) {
  const k = keputusanKlik(ll);
  let teks = null, fitur = null, kunci = null;
  if (k.aksi === "desa") {
    fitur = k.desa; kunci = "D" + k.kec.properties.nama + "|" + k.desa.properties.nama;
    teks = `Desa ${k.desa.properties.nama} · Kec. ${k.kec.properties.nama} — klik untuk melihat info desa`;
  } else if (k.aksi === "kecamatan") {
    fitur = k.kec; kunci = "K" + k.kec.properties.nama; teks = `Kecamatan ${k.kec.properties.nama} — klik untuk melihat info kecamatan`;
  } else if (k.aksi === "detail") {
    const lh = lahanDi(ll);
    if (lh) { const p = lh.properties; fitur = lh; kunci = "L" + p.id; teks = `Lahan sawah ${p.jenis_sawah} · ${fmt(p.luas_ha)} ha — klik untuk detail dan rute jalan`; }
    else { kunci = "T"; teks = "Klik untuk detail titik ini"; }
  } else { kunci = "X"; teks = k.aksi === "luar-cakupan" && DASAR.pilihan ? "Di luar kecamatan yang dipilih" : null; }
  setHover(fitur, kunci);
  if (teks) { _kursor.textContent = teks; _kursor.style.display = "block"; } else _kursor.style.display = "none";
}

function pasangUX() {
  const ci = $("cakupanInfo");   // catatan di panel kiri: area yang berfungsi
  if (ci && KECAMATAN_PROYEK.length) { ci.textContent = "Fitur peta aktif di Kecamatan " + KECAMATAN_PROYEK.join(" dan ") + ". Kecamatan lain hanya tampil sebagai gambar peta."; ci.hidden = false; }
  const wadah = map.getContainer(), buat = (tag, kelas, html) => { const e = L.DomUtil.create(tag, kelas, wadah); if (html) e.innerHTML = html; return e; };
  _petunjuk = buat("div", "petunjuk-peta"); _petunjuk.setAttribute("aria-live", "polite");
  _kursor = buat("div", "petunjuk-kursor");
  _toast = buat("div", "toast-peta"); _toast.setAttribute("role", "status");
  _memuat = buat("div", "memuat-peta", '<span class="putar"></span> Memuat data peta…');
  _bantuan = buat("div", "bantuan", `<b class="bt-judul">Cara memakai peta</b>
    <p class="bt-sub">Cukup 3 langkah. Klik tombol <b>?</b> kapan saja untuk membuka panduan ini lagi.</p>
    ${KECAMATAN_PROYEK.length ? `<p class="bt-cakupan">Saat ini fitur peta aktif di <b>Kecamatan ${KECAMATAN_PROYEK.join(" dan ")}</b>. Kecamatan lain hanya tampil sebagai gambar peta.</p>` : ""}
    <ol class="bt-langkah">
      <li><b>Lihat info wilayah</b><span>Klik desa mana pun di peta. Peta langsung memperbesar ke desa itu dan infonya muncul di <b>panel kanan</b>.
        Klik lagi di dalam desa untuk detail titik, atau klik <b>bidang sawah</b> untuk detail lahan dan rute jalannya.</span></li>
      <li><b>Tampilkan data di peta</b><span>Di <b>panel kiri</b>, centang data yang ingin dilihat. Peta otomatis zoom ke datanya.</span>
        <ul>
          <li><b>Filter kecamatan</b>: batasi peta ke kecamatan tertentu.</li>
          <li><b>Komoditas unggulan</b>: titik bergambar (padi, kopi, tebu, dan lainnya).</li>
          <li><b>Perusahaan</b>: centang <b>Non UMK</b> dan/atau <b>UMK</b>.</li>
          <li><b>Layer tematik</b>: tata ruang, sungai, jaringan energi, dan lainnya.</li>
        </ul>
        <span class="bt-kecil">Tombol <i>Pilih semua</i> dan <i>Kosongkan</i> mencentang atau membatalkan sekaligus.</span></li>
      <li><b>Klik titik atau objek</b><span>Klik titik komoditas, titik perusahaan, atau objek layer: peta langsung zoom ke posisi yang diklik dan rinciannya
        (misalnya alamat dan kegiatan usaha perusahaan) muncul di panel kanan.</span></li>
    </ol>
    <div class="bt-tips"><b>Kembali &amp; pengaturan</b>
      <ul>
        <li>Kembali ke tampilan awal: klik tulisan <b>Bondowoso</b> di atas panel kanan, tombol <b>⌂ Seluruh kabupaten</b>, atau tekan <b>Esc</b>.</li>
        <li>Mode gelap / terang: tombol di pojok kanan atas peta.</li>
      </ul></div>
    <button class="btn" type="button">Mengerti</button>`);
  _bantuan.hidden = true;
  _bantuan.querySelector("button").addEventListener("click", tutupBantuan);
  L.DomEvent.disableClickPropagation(_bantuan); L.DomEvent.disableScrollPropagation(_bantuan);

  // tombol di pojok peta: beranda (kiri) dan bantuan (kanan)
  const tombol = (posisi, html, judul, fungsi) => {
    const c = L.control({ position: posisi });
    c.onAdd = () => { const b = L.DomUtil.create("button", "kontrol-dasar kontrol-tombol"); b.type = "button"; b.innerHTML = html; b.title = judul; b.setAttribute("aria-label", judul);
      L.DomEvent.disableClickPropagation(b); b.addEventListener("click", fungsi); return b; };
    c.addTo(map);
  };
  tombol("topleft", "⌂ Seluruh kabupaten", "Kembali melihat seluruh Kabupaten Bondowoso", () => navigasiRemah("kab"));
  tombol("topright", "?", "Cara memakai peta", () => (bantuanTerbuka() ? tutupBantuan() : bukaBantuan()));

  // tulisan navigasi di panel kanan & tautan "Cara memakai peta"
  $("info").addEventListener("click", e => {
    const t = e.target.closest ? e.target.closest("[data-nav],[data-bantuan]") : null;
    if (!t) return;
    e.preventDefault();
    if (t.hasAttribute("data-bantuan")) bukaBantuan(); else navigasiRemah(t.dataset.nav, t.dataset.kec, t.dataset.desa);
  });

  // keterangan di dekat kursor (tidak muncul di layar sentuh)
  map.on("mousemove", e => {
    _kursor.style.left = Math.min(e.containerPoint.x + 16, Math.max(0, wadah.clientWidth - 260)) + "px";
    _kursor.style.top = (e.containerPoint.y + 18) + "px";
    if (_tungguHover) return;
    _tungguHover = true;
    setTimeout(() => { _tungguHover = false; if (DASAR.kecamatan) prosesHover(e.latlng); }, 50);
  });
  map.on("mouseout movestart zoomstart", sembunyiHover);

  // kunjungan pertama: tampilkan cara memakai
  try { if (!localStorage.getItem(KUNCI_BANTUAN)) bukaBantuan(); } catch (e) { bukaBantuan(); }
  perbaruiPetunjuk();
}
