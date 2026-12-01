<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Peta BWS – Kabupaten Bondowoso</title>
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.css">
  <link rel="stylesheet" href="{{ asset('css/bws.css') }}">
</head>
<body>
  <div id="app">
    <main id="map"></main>
    <aside id="info">
      <header>
        <h1 id="judul">Peta BWS</h1>
        <p id="sub">Kabupaten Bondowoso, Jawa Timur</p>
      </header>
      <div id="isi"></div>
    </aside>
  </div>

  <script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.js"></script>
  <script>window.APP = { base: @json(url('/api') . '/') };</script>
  <script src="{{ asset('js/dasar.js') }}"></script>
  <script src="{{ asset('js/bws.js') }}"></script>
</body>
</html>
