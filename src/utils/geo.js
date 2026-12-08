/**
 * ============================================================
 *  geo.js — Fungsi geometri untuk polyline, bearing & simulasi
 * ============================================================
 * Koordinat polyline memakai format GeoJSON/MapLibre: [longitude, latitude].
 */

import { haversineDistance, toRad } from './haversine.js';

/** Jarak (meter) antara dua koordinat [lng, lat]. */
export function coordDistance(a, b) {
  return haversineDistance({ lat: a[1], lng: a[0] }, { lat: b[1], lng: b[0] });
}

/**
 * Arah (bearing) dari koordinat a ke b dalam derajat 0-360 (0 = utara, 90 = timur).
 * Dipakai untuk memutar ikon kendaraan searah jalan.
 */
export function bearingBetween(a, b) {
  const lat1 = toRad(a[1]);
  const lat2 = toRad(b[1]);
  const dLng = toRad(b[0] - a[0]);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/** Selisih sudut terpendek (-180..180) dari a ke b; dipakai untuk memutar kamera dengan halus. */
export function shortestAngleDiff(from, to) {
  return ((((to - from) % 360) + 540) % 360) - 180;
}

/** Kotak pembatas [[minLng,minLat],[maxLng,maxLat]] dari daftar koordinat (untuk fitBounds). */
export function boundsOfCoords(coords) {
  let minLng = Infinity;
  let minLat = Infinity;
  let maxLng = -Infinity;
  let maxLat = -Infinity;
  for (const [lng, lat] of coords) {
    if (lng < minLng) minLng = lng;
    if (lat < minLat) minLat = lat;
    if (lng > maxLng) maxLng = lng;
    if (lat > maxLat) maxLat = lat;
  }
  return [
    [minLng, minLat],
    [maxLng, maxLat],
  ];
}

/**
 * Menggabungkan semua ruas (legs) menjadi SATU jalur panjang dan menghitung
 * jarak kumulatif tiap titik. Jalur ini dipakai untuk animasi simulasi.
 *
 * @param {Array<{coords:number[][]}>} legs
 * @returns {{
 *   coords:number[][],   // semua titik berurutan
 *   cum:number[],        // cum[i] = jarak dari awal sampai titik ke-i (meter)
 *   total:number,        // panjang total jalur (meter)
 *   legEnds:number[]     // legEnds[k] = jarak kumulatif saat ruas k selesai
 * }}
 */
export function buildPath(legs) {
  const coords = [];
  const cum = [];
  const legEnds = [];
  let total = 0;

  legs.forEach((leg, legIndex) => {
    leg.coords.forEach((coord, i) => {
      // Titik pertama ruas berikutnya sama dengan titik akhir ruas sebelumnya -> lewati
      if (legIndex > 0 && i === 0) return;

      if (coords.length > 0) {
        total += coordDistance(coords[coords.length - 1], coord);
      }
      coords.push(coord);
      cum.push(total);
    });
    legEnds.push(total);
  });

  return { coords, cum, total, legEnds };
}

/** Titik interpolasi pada jarak d (meter) di sepanjang jalur. */
function interpolateAt(path, distance) {
  const { coords, cum, total } = path;
  const d = Math.min(Math.max(distance, 0), total);

  // Pencarian biner: cari segmen [i, i+1] yang memuat jarak d
  let lo = 0;
  let hi = cum.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] <= d) lo = mid;
    else hi = mid;
  }

  const segLength = cum[hi] - cum[lo];
  const t = segLength > 0 ? (d - cum[lo]) / segLength : 0;
  return {
    coord: [
      coords[lo][0] + (coords[hi][0] - coords[lo][0]) * t,
      coords[lo][1] + (coords[hi][1] - coords[lo][1]) * t,
    ],
    segmentIndex: lo,
  };
}

/**
 * Posisi, arah, dan nomor ruas pada jarak tertentu di sepanjang jalur.
 * Arah dihitung dengan "melihat ke depan" ±15 m supaya ikon tidak bergetar di tikungan.
 * @returns {{lng:number, lat:number, bearing:number, legIndex:number}}
 */
export function pointAtDistance(path, distance) {
  if (path.coords.length === 0) return { lng: 0, lat: 0, bearing: 0, legIndex: 0 };
  if (path.coords.length === 1 || path.total === 0) {
    return { lng: path.coords[0][0], lat: path.coords[0][1], bearing: 0, legIndex: 0 };
  }

  const LOOK_AHEAD = 15;
  const here = interpolateAt(path, distance).coord;

  // Di ujung jalur: lihat ke belakang agar arah tetap valid
  const atEnd = distance + LOOK_AHEAD > path.total;
  const other = interpolateAt(path, atEnd ? distance - LOOK_AHEAD : distance + LOOK_AHEAD).coord;
  const bearing = atEnd ? bearingBetween(other, here) : bearingBetween(here, other);

  // Ruas aktif = ruas pertama yang jarak akhirnya belum terlewati
  let legIndex = path.legEnds.findIndex((end) => distance <= end);
  if (legIndex === -1) legIndex = path.legEnds.length - 1;

  return { lng: here[0], lat: here[1], bearing, legIndex };
}
