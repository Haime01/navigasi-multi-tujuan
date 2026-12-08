/**
 * ============================================================
 *  config.js — Semua konstanta & pengaturan aplikasi
 * ============================================================
 * Dikumpulkan di satu tempat supaya mudah diubah tanpa menyentuh logika.
 * Semua layanan di bawah ini GRATIS dan TANPA API key.
 */

// ---------- Peta (MapLibre + OpenFreeMap) ----------
// Style vektor gratis dari OpenFreeMap (data OpenStreetMap). Mengandung layer "building"
// sehingga gedung bisa diekstrusi menjadi 3D.
export const MAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';

// Pusat peta awal: [longitude, latitude]. (MapLibre memakai urutan LNG, LAT!)
// Ubah sesuai kota yang ingin Anda tampilkan saat demo, mis. Surabaya: [112.7508, -7.2575]
export const DEFAULT_CENTER = [106.8272, -6.1754]; // Monas, Jakarta
export const DEFAULT_ZOOM = 13;

// Kemiringan kamera pada mode 3D (derajat) dan arah (bearing) awalnya
export const PITCH_3D = 60;
export const BEARING_3D = -17;

// ---------- Routing (OSRM Public API) ----------
export const OSRM_BASE_URL = 'https://router.project-osrm.org';
export const OSRM_PROFILE = 'driving';
export const OSRM_TIMEOUT_MS = 12000; // batas waktu tunggu sebelum fallback ke Haversine

// ---------- Geocoding (Nominatim OpenStreetMap) ----------
export const NOMINATIM_BASE_URL = 'https://nominatim.openstreetmap.org';
// Batasi pencarian ke negara tertentu (kode ISO-2, pisahkan dengan koma). Kosongkan '' untuk seluruh dunia.
export const GEOCODING_COUNTRY_CODES = 'id';
export const SEARCH_MIN_CHARS = 3;
export const SEARCH_DEBOUNCE_MS = 800; // Nominatim publik membatasi ±1 request/detik

// ---------- Batasan & fallback ----------
// OSRM publik membatasi jumlah koordinat pada Table API (±100). Kita batasi agar aman.
export const MAX_DESTINATIONS = 15;
// Kecepatan rata-rata (km/jam) untuk estimasi waktu saat memakai fallback Haversine
export const FALLBACK_SPEED_KMH = 30;

// ---------- Tampilan rute ----------
// Setiap ruas (segment) diberi warna berbeda agar alur perjalanan mudah dibaca
export const ROUTE_COLORS = [
  '#2563eb', // biru
  '#db2777', // pink
  '#059669', // hijau
  '#d97706', // oranye
  '#7c3aed', // ungu
  '#0891b2', // cyan
  '#dc2626', // merah
  '#65a30d', // lime
];
export const START_COLOR = '#059669';
export const DESTINATION_COLOR = '#4f46e5';

// ---------- Simulasi perjalanan ----------
// Simulasi dibuat "time-lapse": durasi animasi dihitung dari panjang rute,
// lalu dibatasi antara MIN dan MAX detik agar tidak terlalu cepat/lambat.
export const SIM_METERS_PER_SECOND = 400;
export const SIM_MIN_SECONDS = 8;
export const SIM_MAX_SECONDS = 60;
