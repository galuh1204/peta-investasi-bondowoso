// Zoom otomatis ke layer: komoditas unggulan, perusahaan, dan layer tematik.
//  - Mencentang sebuah layer  -> peta terbang & zoom ke objek layer itu.
//  - "Pilih semua" mencentang banyak layer sekaligus -> zoom satu kali ke gabungan semuanya.
//  - Klik titik komoditas / perusahaan / objek layer di peta -> langsung zoom ke posisi yang diklik.
const ZOOM_LAYER = { batas: null, timer: null };
const ZOOM_KLIK = 16;   // zoom minimal saat sebuah titik/objek diklik

// Klik titik/objek -> langsung terbang & zoom ke posisi itu (tidak pernah zoom out kalau sudah lebih dekat)
function zoomKePosisi(ll, zoom = ZOOM_KLIK) {
  map.flyTo(ll, Math.max(map.getZoom(), zoom), { duration: 0.8 });
}

// Klik tepat pada objek layer aktif (RTRW, sungai, dll.) -> beri tanda di titik klik lalu zoom ke sana
function zoomKeObjek(ll) {
  if (sorot) L.circleMarker(ll, { pane: "sorot", interactive: false, radius: 7, color: warnaSorot(), weight: 2, fillColor: "#fff", fillOpacity: 1 }).addTo(sorot);
  zoomKePosisi(ll);
}

function zoomKeBatas(bounds) {
  if (!bounds || !bounds.isValid()) return;
  ZOOM_LAYER.batas = ZOOM_LAYER.batas
    ? ZOOM_LAYER.batas.extend(bounds)
    : L.latLngBounds(bounds.getSouthWest(), bounds.getNorthEast());
  clearTimeout(ZOOM_LAYER.timer);
  ZOOM_LAYER.timer = setTimeout(() => {   // tunggu sebentar agar beberapa layer yang dicentang bersamaan digabung
    const b = ZOOM_LAYER.batas; ZOOM_LAYER.batas = null;
    if (b && b.isValid()) map.flyToBounds(b, { padding: [50, 50], maxZoom: 15, duration: 0.8 });
  }, 250);
}
