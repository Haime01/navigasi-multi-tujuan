/**
 * ============================================================
 *  format.js — Fungsi pembantu format teks (jarak, waktu, nama)
 * ============================================================
 */

/**
 * Format jarak: < 1000 m ditampilkan meter, selebihnya kilometer (koma desimal Indonesia).
 * 850  -> "850 m"      2400 -> "2,4 km"
 */
export function formatDistance(meters) {
  if (!Number.isFinite(meters)) return '-';
  if (Math.abs(meters) < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} km`;
}

/**
 * Format durasi detik -> "12 mnt" atau "1 j 5 mnt". Minimal ditampilkan "1 mnt".
 */
export function formatDuration(seconds) {
  if (!Number.isFinite(seconds)) return '-';
  const totalMinutes = Math.max(1, Math.round(seconds / 60));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes} mnt`;
  return minutes === 0 ? `${hours} j` : `${hours} j ${minutes} mnt`;
}

/** Format persentase satu desimal dengan koma: 8.43 -> "8,4%" */
export function formatPercent(value) {
  return `${value.toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`;
}

/** Format koordinat untuk nama sementara titik: "-6.17540, 106.82720" */
export function formatCoord(lat, lng) {
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
}

/**
 * Memendekkan alamat panjang Nominatim, hanya ambil `parts` bagian pertama.
 * "Monas, Gambir, Jakarta Pusat, DKI Jakarta" -> "Monas, Gambir"
 */
export function shortName(text, parts = 2) {
  if (!text) return '';
  return text
    .split(',')
    .slice(0, parts)
    .map((part) => part.trim())
    .filter(Boolean)
    .join(', ');
}
