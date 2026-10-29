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

        // Satu baris per kecamatan (nama harus persis sama dengan kolom "kecamatan" di data LBS).
        // Nomor yang masih kosong otomatis memakai kontak "default" di atas.
        $kecamatan = [
            'Binakal',
            'Bondowoso',
            'Botolinggo',
            'Cermee',
            'Curahdami',
            'Grujugan',
            'Jambesari Darus Sholah',
            'Klabang',
            'Maesan',
            'Pakem',
            'Prajekan',
            'Pujer',
            'Sempol',
            'Sukosari',
            'Sumberwringin',
            'Taman Krocok',
            'Tamanan',
            'Tapen',
            'Tegalampel',
            'Tenggarang',
            'Tlogosari',
            'Wonosari',
            'Wringin',
        ];

        foreach ($kecamatan as $nama) {
            KontakWilayah::firstOrCreate(
                ['wilayah' => $nama],
                ['nama' => 'Petugas Kecamatan ' . $nama, 'nomor' => '']
            );
        }
    }
}
