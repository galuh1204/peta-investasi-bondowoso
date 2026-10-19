# Update: layer tematik di web

## 1. Salin file ke project Laravel
Salin isi zip ini ke folder project Laravel-mu (yang ada `artisan`), pilih Replace:
- app/Http/Controllers/PetaController.php
- routes/web.php
- resources/views/peta.blade.php
- public/js/app.js, public/js/config.js, public/css/style.css
- public/data/tematik/  (folder kosong tempat GeoJSON)
- tools/convert_tematik.py

## 2. Ubah data QGIS jadi GeoJSON ringan
Siapkan satu folder berisi file .gpkg hasil QGIS (yang ada "(1)" di namanya). Lalu di terminal, di folder project:

    pip install geopandas pyogrio shapely
    python tools/convert_tematik.py "F:\path\folder_gpkg" public/data/tematik

Skrip mencetak OK / GAGAL per file. File GeoJSON otomatis diberi nama yang cocok dengan id layer.

## 3. Jalankan
    php artisan optimize:clear
    php artisan serve
Buka http://127.0.0.1:8000, lalu di panel kiri buka "Layer tematik" dan centang layernya.
Layer yang filenya belum ada tampil abu-abu dengan tulisan "belum ada data".
