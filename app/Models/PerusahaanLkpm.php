<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

// Data perusahaan dari laporan LKPM (tabel perusahaan_lkpm): jenis "UMK" atau "Non UMK".
// Satu baris = satu kegiatan usaha (KBLI) beserta titik lokasinya.
class PerusahaanLkpm extends Model
{
    protected $table = 'perusahaan_lkpm';

    protected $guarded = [];

    protected $casts = [
        'lat' => 'float',
        'lng' => 'float',
    ];
}
