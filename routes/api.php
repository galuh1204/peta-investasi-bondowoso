<?php

use App\Http\Controllers\DataController;
use App\Http\Controllers\PerusahaanController;
use Illuminate\Support\Facades\Route;

// Data perusahaan (tabel perusahaan_lkpm): UMK & Non UMK
Route::get('/perusahaan', [PerusahaanController::class, 'index'])->name('perusahaan');

// Semua data peta (GeoJSON & JSON ringkasan) diambil dari database MySQL.
// URL: /api/data/<path>, contoh:
//   /api/data/lbs_bondowoso.geojson
//   /api/data/tematik/rtrw_pola_ruang.geojson
//   /api/data/dasar/kecamatan.geojson
//   /api/data/ringkasan_kecamatan.json
Route::get('/data/{path}', [DataController::class, 'show'])
    ->where('path', '.+')
    ->name('data');
