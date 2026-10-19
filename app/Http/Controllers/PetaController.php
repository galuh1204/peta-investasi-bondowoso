<?php

namespace App\Http\Controllers;

use App\Models\KontakWilayah;
use Illuminate\Http\JsonResponse;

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

    // Daftar id layer tematik yang filenya sudah ada di public/data/tematik
    public function layers(): JsonResponse
    {
        $files = glob(public_path('data/tematik/*.geojson')) ?: [];

        return response()->json(array_values(array_map(
            fn ($f) => pathinfo($f, PATHINFO_FILENAME),
            $files
        )));
    }
}
