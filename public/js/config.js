// ===== Pengaturan peta & daftar layer =====
// Untuk menambah data baru (LSD, LP2B, RTRW/RDTR, dll):
// 1) taruh file .geojson di folder data/
// 2) ubah status jadi "tersedia" dan isi "file"
// 3) tambahkan cara menampilkannya di js/app.js

const PETA = {
  pusat: [-7.91, 113.82],
  zoom: 10
};

// Daftar data sesuai materi proyek (data yang kemungkinan diperlukan)
const DAFTAR_DATA = [
  { id: "batas",     nama: "Batas wilayah (kecamatan & desa)", status: "belum" },
  { id: "lbs",       nama: "LBS – Lahan Baku Sawah",           status: "tersedia", file: "data/lbs_bondowoso.geojson" },
  { id: "lsd",       nama: "LSD – Lahan Sawah Dilindungi",     status: "belum" },
  { id: "lp2b",      nama: "LP2B – Lahan Pertanian Pangan Berkelanjutan", status: "belum" },
  { id: "rtrw",      nama: "RTRW dan RDTR (tata ruang)",       status: "belum" },
  { id: "gunalahan", nama: "Penggunaan lahan",                 status: "belum" },
  { id: "infra",     nama: "Infrastruktur (jalan, listrik, air)", status: "belum" },
  { id: "kondisi",   nama: "Kondisi wilayah (elevasi, lereng, rawan bencana)", status: "belum" }
];

// Aturan kesesuaian hijau / kuning / merah.
// SENGAJA KOSONG: kriteria final harus dikonfirmasi ke pembimbing / DPMPTSP.
const ATURAN_KESESUAIAN = null;

// Kontak WhatsApp per wilayah sekarang diambil dari database (tabel kontak_wilayah) lewat route /kontak.

// ===== Layer tematik (dari Data_Tematik.qgs) =====
// Taruh file GeoJSON di public/data/tematik/<id>.geojson. Layer yang filenya belum ada tampil abu-abu & nonaktif.
const PALET = ["#2563eb", "#9333ea", "#0891b2", "#be185d", "#4d7c0f", "#b45309", "#475569", "#7c3aed", "#0d9488", "#c026d3"];
// Layer yang dipakai, sesuai daftar "Yg dibutuhkan" di Investasi_Daerah.xlsx.
// [id (= nama file di public/data/tematik), nama tampil, kelompok, tipe, kolom kelas untuk pewarnaan, prioritas]
const _T = [
  ["lsd", "Lahan Sawah Dilindungi (LSD)", "LSD & LP2B", "area", "Kesimpulan", "Penting"],

  ["usaha_bernama", "Usaha bernama (titik)", "Perusahaan & usaha", "titik", "Jenis_Usaha"],
  ["fasilitas_energi", "Fasilitas energi (titik)", "Perusahaan & usaha", "titik", "Jenis"],
  ["lsd_pengaju_izin", "Lahan dengan pengaju izin (PT/CV/UD)", "Perusahaan & usaha", "area", "Dokumen"],

  ["rtrw_pola_ruang", "Rencana Pola Ruang 2024", "RTRW 2024 (rencana)", "area", "Pola_Ruang", "Wajib"],
  ["rtrw_pusat_permukiman", "Sistem Pusat Permukiman", "RTRW 2024 (rencana)", "titik", "NAMOBJ", "Pendukung"],
  ["rtrw_jaringan_transportasi_pt", "Rencana Jaringan Transportasi (titik)", "RTRW 2024 (rencana)", "titik", "NAMOBJ", "Opsional"],
  ["rtrw_jaringan_energi_ln", "Rencana Jaringan Energi (garis)", "RTRW 2024 (rencana)", "garis", "NAMOBJ", "Opsional"],

  ["kawasan_hutan", "Kawasan Hutan", "Lahan & kawasan", "area", "Ket_Tmbhan", "Penting"],
  ["penggunaan_lahan", "Penggunaan Lahan", "Lahan & kawasan", "area", "Nama_Obj", "Pendukung"],
  ["daerah_irigasi", "Daerah Irigasi", "Lahan & kawasan", "area", "Keterangan", "Opsional"],

  ["jaringan_transportasi_ln", "Jaringan Transportasi", "Infrastruktur", "garis", "Nama_Obj", "Pendukung"],
  ["jaringan_energi_ln", "Jaringan Energi", "Infrastruktur", "garis", "Nama_Obj", "Opsional"],
  ["jaringan_sumber_daya_air_ln", "Jaringan Sumber Daya Air", "Infrastruktur", "garis", "Nama_Obj", "Opsional"],

  ["rawan_bencana_banjir", "Rawan Banjir", "Rawan bencana", "area", "Kelas", "Opsional"],
  ["rawan_bencana_tanah_longsor", "Rawan Tanah Longsor", "Rawan bencana", "area", "Kelas", "Opsional"]
];

// Pengaturan tambahan per layer: pilihan kolom pewarnaan & catatan yang tampil di legenda
const EXTRA = {
  usaha_bernama: { judulKolom: "Nama", catatan: "Daftar usaha ber-SPAL (Dinas Lingkungan Hidup, 2023). Bukan semua usaha di Bondowoso." },
  fasilitas_energi: { judulKolom: "Nama" },
  lsd_pengaju_izin: { judulKolom: "Pengaju", catatan: "Hanya pemohon berbadan usaha (PT, CV, UD, koperasi) pada data verifikasi LSD. Nama perorangan tidak ditampilkan." },
  lsd: {
    opsi: [["Kesimpulan", "Kesimpulan"], ["Penetapan_LP2B", "Penetapan LP2B / LCP2B"], ["Status_LSD", "Dalam / luar kawasan hutan"],
           ["Pola_Ruang_RTRW", "Pola ruang RTRW"], ["Irigasi", "Irigasi"], ["Kesesuaian_RTRW", "Kesesuaian dgn kawasan pangan RTRW"]],
    catatan: "Data LSD (81 ribu bidang) diringkas per kecamatan dan kelas. Luas dan jumlah bidang pada info adalah total satu kelompok."
  }
};
const LAYER_TEMATIK = _T.map(([id, nama, kelompok, tipe, kelas, prioritas], i) => ({ id, nama, kelompok, tipe, kelas, prioritas, warna: PALET[i % PALET.length], ...(EXTRA[id] || {}) }));

// Cakupan proyek: nama kecamatan (persis seperti di data) tempat semua fitur peta berfungsi.
// Kecamatan lain tetap tampil sebagai gambar peta saja (tanpa klik, filter, data, maupun pencarian).
// Kosongkan ([]) kalau semua kecamatan di kabupaten ingin diaktifkan.
const KECAMATAN_PROYEK = ["Prajekan", "Klabang"];

// Rute akses jalan menuju lahan (satu arah):
//   "jalan_utama"      = dari jalan raya utama terdekat (kelas jalan di KELAS_JALAN_UTAMA) menuju lahan
//   "kantor_kabupaten" = dari Kantor Pemerintah Kabupaten Bondowoso menuju lahan
const ASAL_RUTE = "jalan_utama";
const KELAS_JALAN_UTAMA = ["Jalan Kolektor Primer"];   // jalan raya utama: Bondowoso - Jember, Bondowoso - Situbondo, dan jalan protokol kota
