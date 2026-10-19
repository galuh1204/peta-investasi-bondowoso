"""
Ubah file .gpkg hasil QGIS menjadi GeoJSON ringan untuk web.

Cara pakai (di terminal, dari folder project Laravel):
    pip install geopandas pyogrio shapely
    python tools/convert_tematik.py "F:\\path\\folder_berisi_gpkg" public/data/tematik

Nama file otomatis disesuaikan dengan id layer di public/js/config.js, contoh:
    KESESUAIAN_LAHAN_AR(1).gpkg  ->  kesesuaian_lahan_ar.geojson
    KAWASAN_HUTAN(AR)_1.gpkg     ->  kawasan_hutan_ar.geojson
"""
import os
import sys

import geopandas as gpd
import shapely

TOLERANSI = 0.00005   # ± 5 meter: cukup untuk tampilan web, bukan untuk pengukuran resmi
MAKS_MB = 8           # beri peringatan kalau satu file lebih besar dari ini


def nama_id(fn):
    n = os.path.splitext(fn)[0]
    n = n.replace("(AR)_1", "_AR").replace("(1)", "")
    return n.strip().lower()


def baca(path):
    try:
        return gpd.read_file(path, layer="refactored")
    except Exception:
        return gpd.read_file(path)


def konversi(src, dst):
    gdf = baca(src)
    if gdf.crs is not None and gdf.crs.to_epsg() != 4326:
        gdf = gdf.to_crs(4326)
    geom = shapely.force_2d(gdf.geometry.values)
    if any(t in ("Polygon", "MultiPolygon", "LineString", "MultiLineString")
           for t in gdf.geom_type.unique()):
        geom = shapely.simplify(geom, TOLERANSI, preserve_topology=True)
    geom = shapely.set_precision(geom, 1e-5)
    gdf = gdf.set_geometry(gpd.GeoSeries(geom, index=gdf.index, crs=4326))
    gdf = gdf[~gdf.geometry.is_empty]
    gdf = gdf[gdf.geometry.notna()]
    if len(gdf) == 0:
        raise ValueError("tidak ada objek yang tersisa (data kosong atau koordinat bukan lon/lat)")
    gdf = gdf.dropna(axis=1, how="all")
    gdf.to_file(dst, driver="GeoJSON", COORDINATE_PRECISION=5)
    return len(gdf)


def main():
    if len(sys.argv) != 3:
        print(__doc__)
        sys.exit(1)
    folder, out = sys.argv[1], sys.argv[2]
    os.makedirs(out, exist_ok=True)
    files = sorted(f for f in os.listdir(folder) if f.lower().endswith(".gpkg"))
    if not files:
        print("Tidak ada file .gpkg di", folder)
        sys.exit(1)
    for f in files:
        dst = os.path.join(out, nama_id(f) + ".geojson")
        try:
            n = konversi(os.path.join(folder, f), dst)
            mb = os.path.getsize(dst) / 1e6
            print(f"OK   {f} -> {os.path.basename(dst)}  ({n} objek, {mb:.1f} MB)"
                  + ("  <-- BESAR, pertimbangkan perbesar TOLERANSI" if mb > MAKS_MB else ""))
        except Exception as e:
            print(f"GAGAL {f}: {e}")


if __name__ == "__main__":
    main()
