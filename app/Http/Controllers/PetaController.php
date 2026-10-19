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
}
