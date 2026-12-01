<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Peta Investasi Daerah – Bondowoso</title>
  <meta name="color-scheme" content="light dark">
  <script>
    // Pasang tema sebelum halaman digambar supaya tidak berkedip: pilihan tersimpan, atau ikuti pengaturan perangkat
    (function () {
      var t = null; try { t = localStorage.getItem("peta_tema"); } catch (e) {}
      if (t !== "gelap" && t !== "terang") t = window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches ? "gelap" : "terang";
      document.documentElement.dataset.tema = t; document.documentElement.style.colorScheme = t === "gelap" ? "dark" : "light";
    })();
  </script>
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.css">
  <link rel="stylesheet" href="{{ asset('css/style.css') }}">
  <link rel="stylesheet" href="{{ asset('css/lkpm.css') }}">
  <link rel="stylesheet" href="{{ asset('css/komoditas.css') }}">
  <link rel="stylesheet" href="{{ asset('css/panduan.css') }}">
</head>
<body>
  <div id="app">
    <aside id="panel">
      <h1>Peta Investasi Daerah</h1>
      <p class="sub">Kabupaten Bondowoso, Jawa Timur</p>
      <p class="catatan" id="cakupanInfo" hidden></p>

      {{-- Kolom pencarian disembunyikan sementara. Hapus atribut "hidden" di bawah untuk mengaktifkannya lagi. --}}
      <section class="cari" hidden>
        <label class="visually-hidden" for="cari">Cari</label>
        <input type="search" id="cari" placeholder="Cari desa, kecamatan, lahan (ID), komoditas, atau perusahaan…" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="hasilCari">
        <ul id="hasilCari" role="listbox" hidden></ul>
      </section>

      <section>
        <h2>Ringkasan tampilan</h2>
        <div class="stat">
          <div><b id="statBidang">–</b><span>bidang</span></div>
          <div><b id="statLuas">–</b><span>hektare</span></div>
        </div>
      </section>

      <section>
        <h2>Filter kecamatan <small id="kecInfo">Semua kecamatan</small></h2>
        <div class="aksi-kec">
          <button type="button" class="btn kecil" id="kecBersih">Kosongkan</button>
        </div>
        <div id="kecDaftar" class="kec-daftar" role="group" aria-label="Pilih kecamatan">Memuat...</div>
        <p class="catatan">Centang satu atau beberapa kecamatan untuk menampilkan lahannya saja. Tanpa centang = semua kecamatan.</p>
      </section>

      <section>
        <h2>Komoditas unggulan</h2>
        <div class="pintas" data-pilih="#komoditas input"><button type="button" class="tautan" data-aksi="semua">Pilih semua</button> · <button type="button" class="tautan" data-aksi="kosong">Kosongkan</button></div>
        <div id="komoditas">Memuat...</div>
      </section>

      <section>
        <h2>Perusahaan <small>jenis usaha</small></h2>
        <div class="pintas" data-pilih="#lkpm input"><button type="button" class="tautan" data-aksi="semua">Pilih semua</button> · <button type="button" class="tautan" data-aksi="kosong">Kosongkan</button></div>
        <div id="lkpm">Memuat...</div>
      </section>

      <section>
        <h2>Lahan Baku Sawah (LBS)</h2>
        <div class="pintas" data-pilih="#fIrigasi, #fNonIrigasi"><button type="button" class="tautan" data-aksi="semua">Pilih semua</button> · <button type="button" class="tautan" data-aksi="kosong">Kosongkan</button></div>
        <label><input type="checkbox" id="fIrigasi" checked><i class="sw irigasi"></i>Sawah irigasi</label>
        <label><input type="checkbox" id="fNonIrigasi" checked><i class="sw nonirigasi"></i>Sawah non irigasi</label>
        <div class="row">
          Luas (ha): <input type="number" id="luasMin" min="0" step="0.5" value="0" aria-label="Luas minimum">
          sampai <input type="number" id="luasMax" min="0" step="0.5" placeholder="tanpa batas" aria-label="Luas maksimum">
        </div>
      </section>

      <section>
        <h2>Layer tematik</h2>
        <div class="pintas" data-pilih="#layerTematik input"><button type="button" class="tautan" data-aksi="semua">Pilih semua</button> · <button type="button" class="tautan" data-aksi="kosong">Kosongkan</button></div>
        <div id="layerTematik">Memuat daftar layer...</div>
      </section>

      <section class="note">
        <b>Kesesuaian investasi belum ditentukan.</b>
        Arti warna hijau, kuning, dan merah menunggu konfirmasi pembimbing / DPMPTSP.
        Warna pada peta ini hanya membedakan jenis sawah.
      </section>
    </aside>
    <main id="map"></main>
    <aside id="info"></aside>
  </div>

  <script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.js"></script>
  <script>
    window.APP = { base: @json(url('/api') . '/'), img: @json(asset('img/komoditas') . '/'), kontakUrl: @json(route('kontak')), layersUrl: @json(route('layers')) };
  </script>
  <script src="{{ asset('js/dasar.js') }}"></script>
  <script src="{{ asset('js/rute.js') }}"></script>
  <script src="{{ asset('js/komoditas.js') }}"></script>
  <script src="{{ asset('js/komoditas_lain.js') }}"></script>
  <script src="{{ asset('js/perusahaan.js') }}"></script>
  <script src="{{ asset('js/lkpm.js') }}"></script>
  <script src="{{ asset('js/zoomlayer.js') }}"></script>
  <script src="{{ asset('js/bantuan.js') }}"></script>
  <script src="{{ asset('js/filter.js') }}"></script>
  <script src="{{ asset('js/cari.js') }}"></script>
  <script src="{{ asset('js/pintas.js') }}"></script>
  <script src="{{ asset('js/tema.js') }}"></script>
  <script src="{{ asset('js/config.js') }}"></script>
  <script src="{{ asset('js/app.js') }}"></script>
</body>
</html>
