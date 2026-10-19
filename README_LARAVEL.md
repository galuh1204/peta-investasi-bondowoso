# Peta Investasi Bondowoso – versi Laravel

Folder ini BUKAN project Laravel utuh, hanya file yang perlu ditimpa/ditambahkan ke project Laravel baru.

## Syarat
PHP 8.2+, Composer, dan database (SQLite sudah cukup; atau MySQL via XAMPP/Laragon).

## Langkah
1. Buat project Laravel baru:
       composer create-project laravel/laravel peta-investasi
       cd peta-investasi
2. Salin SEMUA isi folder ini (app, database, public, resources, routes) ke dalam folder `peta-investasi`,
   pilih "Replace" jika diminta (routes/web.php akan tertimpa).
3. (Opsional MySQL) atur DB_* di file `.env`. Kalau dibiarkan, Laravel memakai SQLite.
4. Jalankan migrasi dan isi data kontak:
       php artisan migrate
       php artisan db:seed --class=KontakWilayahSeeder
5. Jalankan server:
       php artisan serve
   lalu buka http://127.0.0.1:8000

## Mengisi nomor WhatsApp
Ubah di `database/seeders/KontakWilayahSeeder.php` lalu jalankan seeder lagi, atau lewat tinker:
    php artisan tinker
    App\Models\KontakWilayah::where('wilayah','default')->update(['nomor'=>'081234567890']);

## Peta
- Tampilan: resources/views/peta.blade.php
- JS/CSS/data: public/js, public/css, public/data (GeoJSON LBS)
- Route: routes/web.php  ( / = peta, /kontak = JSON kontak )
