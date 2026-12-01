<?php

namespace App\Http\Controllers;

use App\Models\PerusahaanLkpm;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PerusahaanController extends Controller
{
    // GET /api/perusahaan            -> semua perusahaan (UMK & Non UMK)
    // GET /api/perusahaan?jenis=UMK  -> hanya satu jenis ("UMK" atau "Non UMK"; boleh jenis[]=UMK&jenis[]=Non UMK)
    public function index(Request $request): JsonResponse
    {
        $jenis = array_values(array_intersect((array) $request->query('jenis', []), ['UMK', 'Non UMK']));

        $data = PerusahaanLkpm::query()
            ->whereNotNull('lat')
            ->whereNotNull('lng')
            ->when($jenis, fn ($q) => $q->whereIn('jenis', $jenis))
            ->orderBy('jenis')
            ->orderBy('nama_pelaku_usaha')
            ->orderBy('id')
            ->get([
                'id',
                'jenis',
                'nama_pelaku_usaha as nama',
                'alamat',
                'kelurahan as desa',
                'kecamatan as kec',
                'kbli',
                'periode_laporan as periode',
                'status_penanaman_modal as pm',
                'skala_risiko as risiko',
                'lat',
                'lng',
                'akurasi_lokasi as akurasi',
            ]);

        return response()->json($data)->header('Cache-Control', 'public, max-age=300');
    }
}
