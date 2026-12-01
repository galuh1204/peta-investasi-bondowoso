<?php

namespace App\Http\Controllers;

use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

/**
 * Menyajikan data peta dari database (menggantikan file di public/data).
 *
 *  - *.geojson  -> tabel `data_spasial` (satu baris = satu fitur), dirakit jadi FeatureCollection
 *      batas_bondowoso.geojson, lbs_bondowoso.geojson      => kategori "utama"
 *      dasar/<nama>.geojson                                 => kategori "dasar"
 *      tematik/<nama>.geojson                               => kategori "tematik"
 *  - *.json     -> tabel `data_json` (kolom `sumber_file` = path yang diminta)
 */
class DataController extends Controller
{
    private const CACHE = 'public, max-age=3600';

    public function show(string $path): Response
    {
        if (preg_match('#^(?:(tematik|dasar)/)?([A-Za-z0-9_\-]+)\.geojson$#', $path, $m)) {
            return $this->geojson($m[1] !== '' ? $m[1] : 'utama', $m[2]);
        }

        if (preg_match('#^[A-Za-z0-9_\-/]+\.json$#', $path)) {
            return $this->json($path);
        }

        abort(404);
    }

    private function json(string $path): Response
    {
        $isi = DB::table('data_json')->where('sumber_file', $path)->value('isi_data');
        abort_if($isi === null, 404, 'Data tidak ditemukan di database.');

        return response($isi, 200, [
            'Content-Type'  => 'application/json; charset=utf-8',
            'Cache-Control' => self::CACHE,
        ]);
    }

    private function geojson(string $kategori, string $layer): Response
    {
        $ada = DB::table('data_spasial')
            ->where('nama_layer', $layer)
            ->where('kategori', $kategori)
            ->exists();
        abort_unless($ada, 404, 'Layer tidak ditemukan di database.');

        return response()->stream(function () use ($kategori, $layer) {
            echo '{"type":"FeatureCollection","features":[';
            $pertama = true;

            // properties & geometry di DB sudah berupa teks JSON -> langsung disambung (tanpa decode/encode ulang)
            DB::table('data_spasial')
                ->select('id', 'properties', 'geometry')
                ->where('nama_layer', $layer)
                ->where('kategori', $kategori)
                ->chunkById(500, function ($rows) use (&$pertama) {
                    $buf = '';
                    foreach ($rows as $r) {
                        $buf .= ($pertama ? '' : ',')
                            . '{"type":"Feature","properties":' . ($r->properties ?: '{}')
                            . ',"geometry":' . ($r->geometry ?: 'null') . '}';
                        $pertama = false;
                    }
                    echo $buf;
                    if (ob_get_level() > 0) {
                        ob_flush();
                    }
                    flush();
                });

            echo ']}';
        }, 200, [
            'Content-Type'  => 'application/json; charset=utf-8',
            'Cache-Control' => self::CACHE,
        ]);
    }
}
