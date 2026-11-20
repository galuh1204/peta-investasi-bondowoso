// Mode terang / gelap. Pilihan disimpan di browser; kalau belum memilih, mengikuti pengaturan perangkat.
const KUNCI_TEMA = "peta_tema";
let _tombolTema = null;

function temaTersimpan() {
  try { const t = localStorage.getItem(KUNCI_TEMA); return t === "gelap" || t === "terang" ? t : null; } catch (e) { return null; }
}

function perbaruiTombolTema() {
  if (!_tombolTema) return;
  const gelap = temaGelap();
  _tombolTema.textContent = gelap ? "☀️ Mode terang" : "🌙 Mode gelap";
  _tombolTema.title = gelap ? "Ganti ke mode terang" : "Ganti ke mode gelap";
  _tombolTema.setAttribute("aria-label", _tombolTema.title);
}

function setTema(nama, simpan) {
  document.documentElement.dataset.tema = nama;
  document.documentElement.style.colorScheme = nama === "gelap" ? "dark" : "light";
  if (simpan) { try { localStorage.setItem(KUNCI_TEMA, nama); } catch (e) { /* tidak apa-apa */ } }
  perbaruiTombolTema();
  if (DASAR.terapkanTema) DASAR.terapkanTema();
}

function pasangTema() {
  const kontrol = L.control({ position: "topright" });
  kontrol.onAdd = () => {
    const b = L.DomUtil.create("button", "kontrol-dasar kontrol-tombol"); b.type = "button";
    L.DomEvent.disableClickPropagation(b);
    b.addEventListener("click", () => setTema(temaGelap() ? "terang" : "gelap", true));
    _tombolTema = b; return b;
  };
  kontrol.addTo(map);
  perbaruiTombolTema();
  // belum pernah memilih: ikuti perubahan pengaturan perangkat
  if (window.matchMedia) {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const ikut = e => { if (!temaTersimpan()) setTema(e.matches ? "gelap" : "terang", false); };
    if (mq.addEventListener) mq.addEventListener("change", ikut); else if (mq.addListener) mq.addListener(ikut);
  }
}
