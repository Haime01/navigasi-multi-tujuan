/**
 * ============================================================
 *  haversine.js — Jarak garis lurus di permukaan bumi
 * ============================================================
 * Rumus Haversine menghitung jarak "great-circle" antara dua titik lintang/bujur
 * pada bola. Dipakai sebagai FALLBACK ketika OSRM tidak dapat dijangkau.
 *
 *   a = sin²(Δφ/2) + cos φ1 · cos φ2 · sin²(Δλ/2)
 *   c = 2 · atan2(√a, √(1−a))
 *   d = R · c          (R = 6.371.000 meter)
 *
 * Catatan: ini jarak LURUS (burung terbang), selalu <= jarak jalan raya sebenarnya.
 */

const EARTH_RADIUS_M = 6371000;

/** Derajat -> radian */
export function toRad(deg) {
  return (deg * Math.PI) / 180;
}

/**
 * Jarak Haversine antara dua titik.
 * @param {{lat:number,lng:number}} a
 * @param {{lat:number,lng:number}} b
 * @returns {number} jarak dalam METER
 */
export function haversineDistance(a, b) {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;

  return 2 * EARTH_RADIUS_M * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

/**
 * Membangun matriks jarak N x N dari daftar titik memakai Haversine.
 * matrix[i][j] = jarak dari titik i ke titik j (meter). Diagonal = 0.
 * @param {Array<{lat:number,lng:number}>} points
 * @returns {number[][]}
 */
export function buildHaversineMatrix(points) {
  return points.map((from, i) =>
    points.map((to, j) => (i === j ? 0 : haversineDistance(from, to)))
  );
}
