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
const PALET = ["#2563eb","#9333ea","#0891b2","#be185d","#4d7c0f","#b45309","#475569","#7c3aed","#0d9488","#c026d3"];
const _T = [
  ["kesesuaian_lahan_ar","Kesesuaian Lahan","Lahan","area"],
  ["kemampuan_lahan_ar","Kemampuan Lahan","Lahan","area"],
  ["penggunaan_lahan_ar","Penggunaan Lahan","Lahan","area"],
  ["jenis_tanah_ar","Jenis Tanah","Lahan","area"],
  ["kawasan_hutan_ar","Kawasan Hutan","Lahan","area"],
  ["daerah_irigasi_ar","Daerah Irigasi","Lahan","area"],
  ["kelerengan_ar","Kelerengan","Kondisi wilayah","area"],
  ["ketinggian_ar","Ketinggian","Kondisi wilayah","area"],
  ["curah_hujan_ar","Curah Hujan","Kondisi wilayah","area"],
  ["geologi_ar","Geologi","Kondisi wilayah","area"],
  ["morfologi_ar","Morfologi","Kondisi wilayah","area"],
  ["das_ar","Daerah Aliran Sungai (DAS)","Kondisi wilayah","area"],
  ["rawan_bencana_banjir_ar","Rawan Banjir","Rawan bencana","area"],
  ["rawan_bencana_banjir_bandang_ar","Rawan Banjir Bandang","Rawan bencana","area"],
  ["rawan_bencana_tanah_longsor_ar","Rawan Tanah Longsor","Rawan bencana","area"],
  ["rawan_bencana_kekeringan_ar","Rawan Kekeringan","Rawan bencana","area"],
  ["rawan_bencana_karhutla_ar","Rawan Karhutla","Rawan bencana","area"],
  ["rawan_bencana_cuaca_ekstrim_ar","Rawan Cuaca Ekstrem","Rawan bencana","area"],
  ["rawan_bencana_letusan_gunung_api_ar","Rawan Letusan Gunung Api","Rawan bencana","area"],
  ["jaringan_transportasi_ln","Jaringan Transportasi (garis)","Infrastruktur","garis"],
  ["jaringan_transportasi_pt","Transportasi (titik)","Infrastruktur","titik"],
  ["jaringan_energi_ln","Jaringan Energi (garis)","Infrastruktur","garis"],
  ["jaringan_energi_pt","Energi (titik)","Infrastruktur","titik"],
  ["jaringan_sumber_daya_air_ln","Sumber Daya Air (garis)","Infrastruktur","garis"],
  ["jaringan_sumber_daya_air_pt","Sumber Daya Air (titik)","Infrastruktur","titik"],
  ["jaringan_telekomunikasi_ln","Telekomunikasi (garis)","Infrastruktur","garis"],
  ["jaringan_telekomunikasi_pt","Telekomunikasi (titik)","Infrastruktur","titik"],
  ["jaringan_prasarana_lainnya_ln","Prasarana Lainnya (garis)","Infrastruktur","garis"],
  ["jaringan_prasarana_lainnya_pt","Prasarana Lainnya (titik)","Infrastruktur","titik"],
  ["kepadatan_penduduk_ar","Kepadatan Penduduk","Penduduk","area"]
];
const LAYER_TEMATIK = _T.map(([id, nama, kelompok, tipe], i) => ({ id, nama, kelompok, tipe, warna: PALET[i % PALET.length] }));
