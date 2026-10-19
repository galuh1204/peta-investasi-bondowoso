<?php

namespace Database\Seeders;

use App\Models\KontakWilayah;
use Illuminate\Database\Seeder;

class KontakWilayahSeeder extends Seeder
{
    public function run(): void
    {
        // Ganti nomor dengan nomor asli dari DPMPTSP / pihak yang ditunjuk.
        KontakWilayah::updateOrCreate(
            ['wilayah' => 'default'],
            ['nama' => 'DPMPTSP Kabupaten Bondowoso', 'nomor' => '']
        );

        // Contoh kontak per kecamatan (aktif setelah data GeoJSON punya kolom "kecamatan"):
        // KontakWilayah::updateOrCreate(['wilayah' => 'Tapen'], ['nama' => 'Petugas Kecamatan Tapen', 'nomor' => '08xxxxxxxxxx']);
    }
}
