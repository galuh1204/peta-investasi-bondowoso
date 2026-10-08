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

// ===== Kontak WhatsApp per wilayah =====
// Isi nomor asli dari DPMPTSP / pihak yang ditunjuk. Format bebas: 0812..., +62812..., atau 62812...
// "default" dipakai kalau wilayah suatu bidang tidak punya kontak sendiri.
// Kunci lain = nama kecamatan/desa persis seperti di kolom "kecamatan" pada data GeoJSON
// (kolom itu belum ada di data LBS sekarang, jadi untuk sementara semua bidang memakai "default").
const KONTAK = {
  default: { nama: "DPMPTSP Kabupaten Bondowoso", nomor: "" },
  // "Tapen":   { nama: "Petugas Kecamatan Tapen",   nomor: "" },
  // "Wonosari": { nama: "Petugas Kecamatan Wonosari", nomor: "" },
};
