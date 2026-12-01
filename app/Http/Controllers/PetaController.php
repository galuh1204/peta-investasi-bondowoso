<?php

namespace App\Http\Controllers;

use App\Models\KontakWilayah;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class PetaController extends Controller
{
    public function index()
    {
        return view('peta');
    }

    // Dipakai JavaScript peta: { "default": {nama, nomor}, "Tapen": {...}, ... }
    public function kontak(): JsonResponse
    {
        $kontak = KontakWilayah::all()->mapWithKeys(fn ($k) => [
            $k->wilayah => ['nama' => $k->nama, 'nomor' => $k->nomor ?? ''],
        ]);

        return response()->json($kontak);
    }

    // Daftar id layer tematik yang datanya sudah ada di database (tabel data_spasial, kategori "tematik").
    // Di-cache 10 menit; setelah menambah layer baru jalankan: php artisan cache:clear
    public function layers(): JsonResponse
    {
        $layers = Cache::remember('layers_tematik', 600, fn () => DB::table('data_spasial')
            ->where('kategori', 'tematik')
            ->groupBy('nama_layer')
            ->orderBy('nama_layer')
            ->pluck('nama_layer')
            ->all());

        return response()->json($layers);
    }
}
