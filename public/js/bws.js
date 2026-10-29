// ===== Pengaturan =====
// Ganti "file" kalau data BWS-mu bukan layer DAS. Contoh: "data/tematik/bws.geojson"
const BWS = { nama: "Peta BWS", file: "data/tematik/daerah_aliran_sungai.geojson" };

const PALET = ["#2563eb", "#9333ea", "#0891b2", "#be185d", "#b45309", "#475569", "#7c3aed", "#0d9488"];
const LABEL = { Nama_DAS: "Nama DAS", Wil_Kerja: "Wilayah kerja", Sumber: "Sumber data",
                luas_ha: "Luas (ha)" };
const KUNCI_JUDUL = ["Nama_BWS", "Nama_WS", "NAMA_WS", "Nama_DAS", "Nama", "Nama_Obj"];
const ABAIKAN = /^(fid|objectid|id_obj.*|id_data|shape.*)$/i;

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = v => typeof v === "number" ? v.toLocaleString("id-ID", { maximumFractionDigits: 2 }) : v;
const judulDari = p => { const k = KUNCI_JUDUL.find(k => p[k]); return k ? p[k] : "Tanpa nama"; };

$("judul").textContent = BWS.nama;

const map = L.map("map", { zoomSnap: 0.25 }).setView([-7.91, 113.82], 10);
pasangPetaDasar(map);

let lapisan, batasAwal, terpilih = null;
const daftar = [];   // {l, warna, nama}

function gaya(l, warna) {
  const aktif = l === terpilih, adaPilihan = terpilih !== null;
  return { color: warna, weight: aktif ? 3.5 : 1.5, fillColor: warna,
           fillOpacity: aktif ? 0.55 : (adaPilihan ? 0.12 : 0.35) };
}
function segarkanGaya() { daftar.forEach(d => d.l.setStyle(gaya(d.l, d.warna))); }

function tampilDaftar() {
  $("isi").innerHTML = `<p class="hint">Klik area di peta atau pilih dari daftar untuk melihat informasinya.</p>` +
    daftar.map((d, i) => `<button class="item" data-i="${i}"><i class="sw" style="background:${d.warna}"></i>${esc(d.nama)}</button>`).join("");
  document.querySelectorAll(".item").forEach(b => b.addEventListener("click", () => pilih(daftar[b.dataset.i].l)));
}

function tampilDetail(d) {
  const p = d.l.feature.properties;
  const baris = Object.entries(p)
    .filter(([k, v]) => v !== null && v !== "" && !ABAIKAN.test(k))
    .map(([k, v]) => `<tr><td>${esc(LABEL[k] || k.replace(/_/g, " "))}</td><td>${esc(fmt(v))}</td></tr>`).join("");
  $("isi").innerHTML = `<div class="detail"><h2><i class="badge" style="background:${d.warna}"></i>${esc(d.nama)}</h2>
    <table>${baris}</table><button class="btn" id="btnReset">← Lihat semua</button></div>`;
  $("btnReset").addEventListener("click", reset);
}

function pilih(l) {
  terpilih = l;
  segarkanGaya();
  l.bringToFront();
  map.flyToBounds(l.getBounds(), { padding: [40, 40], maxZoom: 13, duration: 0.8 });
  tampilDetail(daftar.find(d => d.l === l));
}

function reset() {
  terpilih = null;
  segarkanGaya();
  map.flyToBounds(batasAwal, { padding: [20, 20], duration: 0.8 });
  tampilDaftar();
}
document.addEventListener("keydown", e => { if (e.key === "Escape" && terpilih) reset(); });

(async function () {
  try {
    const res = await fetch(APP.base + BWS.file);
    if (!res.ok) throw new Error(res.status);
    const gj = await res.json();
    lapisan = L.geoJSON(gj, {
      style: () => ({ weight: 1.5, fillOpacity: 0.35 }),
      onEachFeature: (f, l) => {
        const warna = PALET[daftar.length % PALET.length];
        daftar.push({ l, warna, nama: judulDari(f.properties) });
        l.on("click", () => pilih(l));
      }
    }).addTo(map);
    daftar.sort((a, b) => a.nama.localeCompare(b.nama, "id"));
    segarkanGaya();
    batasAwal = lapisan.getBounds();
    map.fitBounds(batasAwal, { padding: [20, 20] });
    batasiKeBondowoso(map, batasAwal);
    tampilDaftar();
  } catch (e) {
    $("isi").innerHTML = `<div class="err"><b>Data belum bisa dimuat.</b><br>
      File <code>public/${esc(BWS.file)}</code> belum ada atau tidak terbaca. Buat dulu dengan
      <code>python tools/convert_tematik.py</code>, lalu refresh.</div>`;
  }
})();
