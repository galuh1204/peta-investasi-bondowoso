// Tombol pintas "Pilih semua · Kosongkan" untuk daftar centang (komoditas, lahan sawah, layer tematik).
// Filter kecamatan punya tombol Kosongkan sendiri (filter.js).

function pintasHtml(pilih) {
  return `<div class="pintas"${pilih ? ` data-pilih="${pilih}"` : ""}><button type="button" class="tautan" data-aksi="semua">Pilih semua</button>` +
    ` · <button type="button" class="tautan" data-aksi="kosong">Kosongkan</button></div>`;
}

// Ubah semua kotak centang (yang aktif) ke nilai tertentu dan jalankan penangannya masing-masing. Hasil: jumlah yang berubah.
function aturSemua(kotak, nilai) {
  const ubah = kotak.filter(c => !c.disabled && c.checked !== nilai);
  ubah.forEach(c => {
    c.checked = nilai;
    c.dispatchEvent(new Event("input", { bubbles: true }));
    c.dispatchEvent(new Event("change", { bubbles: true }));
  });
  return ubah.length;
}

function pasangPintas() {
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest(".pintas button[data-aksi]");
    if (!b) return;
    const wadah = b.closest(".pintas");
    const kotak = wadah.dataset.pilih
      ? [...document.querySelectorAll(wadah.dataset.pilih)]            // daftar yang ditunjuk (mis. semua layer)
      : [...wadah.closest("details").querySelectorAll("input[type=checkbox]")];   // kelompok layer tempat tombol berada
    const nilai = b.dataset.aksi === "semua";
    const n = aturSemua(kotak, nilai);
    if (nilai && n >= 3 && wadah.dataset.pilih !== "#komoditas input" && typeof toast === "function" &&
        kotak.some(c => c.closest("#layerTematik"))) toast(`Memuat ${n} layer… layer yang besar bisa butuh beberapa detik.`, 4500);
  });
}
