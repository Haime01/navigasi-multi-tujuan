/**
 * ============================================================
 *  routingService.js — Pemanggilan OSRM Public API
 * ============================================================
 * OSRM (Open Source Routing Machine) menghitung rute di jaringan jalan OpenStreetMap.
 * Dua endpoint yang dipakai:
 *
 *  1. TABLE  /table/v1/driving/{koordinat}?annotations=distance
 *     -> mengembalikan MATRIKS jarak jalan raya antar semua titik.
 *        Dipakai oleh algoritma Greedy sebagai bobot jarak.
 *
 *  2. ROUTE  /route/v1/driving/{koordinat}?steps=true&geometries=geojson
 *     -> mengembalikan rute lengkap. Karena steps=true, tiap ruas (leg) membawa
 *        geometri jalannya sendiri, sehingga polyline bisa diberi warna per ruas.
 *
 * PERHATIAN: OSRM memakai urutan koordinat  LONGITUDE,LATITUDE  (bukan lat,lng!).
 *
 * Jika OSRM gagal/timeout/limit, semua fungsi otomatis FALLBACK ke rumus Haversine
 * sehingga aplikasi tetap berjalan (rute digambar sebagai garis lurus).
 */

import {
  OSRM_BASE_URL,
  OSRM_PROFILE,
  OSRM_TIMEOUT_MS,
  FALLBACK_SPEED_KMH,
} from '../constants/config.js';
import { buildHaversineMatrix, haversineDistance } from '../utils/haversine.js';

/** fetch JSON dengan batas waktu (timeout) memakai AbortController. */
async function fetchJson(url, timeoutMs = OSRM_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

/** [{lat,lng}, ...] -> "lng,lat;lng,lat;..." (format koordinat OSRM) */
function toCoordinateString(points) {
  return points.map((p) => `${p.lng},${p.lat}`).join(';');
}

/** Pesan peringatan ramah pengguna saat OSRM gagal. */
function fallbackWarning(error) {
  const reason = error?.name === 'AbortError' ? 'waktu tunggu habis' : error?.message || 'tidak diketahui';
  return `Server OSRM tidak dapat dijangkau (${reason}). Aplikasi memakai jarak garis lurus (Haversine) sebagai cadangan.`;
}

// ------------------------------------------------------------------
//  1. MATRIKS JARAK (OSRM Table API)
// ------------------------------------------------------------------

/**
 * Mengubah respons OSRM Table menjadi matriks jarak (meter).
 * Sel yang bernilai null (tidak ada rute antar dua titik) diganti jarak Haversine.
 * (Diekspor terpisah agar mudah diuji tanpa jaringan.)
 */
export function parseOsrmTable(json, points) {
  if (json?.code !== 'Ok' || !Array.isArray(json.distances)) {
    throw new Error(json?.message || json?.code || 'Respons OSRM Table tidak valid');
  }
  const haversine = buildHaversineMatrix(points);
  return json.distances.map((row, i) =>
    row.map((value, j) => (typeof value === 'number' && Number.isFinite(value) ? value : haversine[i][j]))
  );
}

/**
 * Mengambil matriks jarak jalan raya antar semua titik.
 * @param {Array<{lat:number,lng:number}>} points [Start, Tujuan1, ..., TujuanN]
 * @returns {Promise<{matrix:number[][], source:'osrm'|'haversine', warning:string|null}>}
 */
export async function getDistanceMatrix(points) {
  try {
    const url = `${OSRM_BASE_URL}/table/v1/${OSRM_PROFILE}/${toCoordinateString(points)}?annotations=distance`;
    const json = await fetchJson(url);
    return { matrix: parseOsrmTable(json, points), source: 'osrm', warning: null };
  } catch (error) {
    console.warn('[routingService] OSRM Table gagal, memakai Haversine:', error);
    return {
      matrix: buildHaversineMatrix(points),
      source: 'haversine',
      warning: fallbackWarning(error),
    };
  }
}

// ------------------------------------------------------------------
//  2. RUTE LENGKAP (OSRM Route API)
// ------------------------------------------------------------------

/**
 * Mengubah respons OSRM Route menjadi daftar ruas.
 * Tiap ruas: { coords: [[lng,lat],...], distance (m), duration (detik) }
 */
export function parseOsrmRoute(json) {
  if (json?.code !== 'Ok' || !json.routes?.length) {
    throw new Error(json?.message || json?.code || 'Rute tidak ditemukan');
  }

  const route = json.routes[0];
  const legs = route.legs.map((leg, index) => {
    // Gabungkan geometri semua langkah (step) dalam satu ruas, buang titik kembar berurutan
    const coords = [];
    for (const step of leg.steps ?? []) {
      for (const coord of step.geometry?.coordinates ?? []) {
        const last = coords[coords.length - 1];
        if (!last || last[0] !== coord[0] || last[1] !== coord[1]) coords.push(coord);
      }
    }

    // Jika ruas tanpa geometri (mis. dua titik identik), hubungkan titik waypoint hasil snap OSRM
    if (coords.length < 2) {
      const from = json.waypoints?.[index]?.location;
      const to = json.waypoints?.[index + 1]?.location;
      if (from && to) return { coords: [from, to], distance: leg.distance, duration: leg.duration };
    }

    return { coords, distance: leg.distance, duration: leg.duration };
  });

  return {
    legs,
    totalDistance: legs.reduce((sum, l) => sum + l.distance, 0),
    totalDuration: legs.reduce((sum, l) => sum + l.duration, 0),
    source: 'osrm',
    warning: null,
  };
}

/**
 * Rute cadangan: garis lurus antar titik, jarak Haversine, waktu = jarak / kecepatan rata-rata.
 */
export function buildFallbackRoute(points, warning = null) {
  const speedMps = (FALLBACK_SPEED_KMH * 1000) / 3600;
  const legs = [];
  for (let i = 0; i < points.length - 1; i++) {
    const distance = haversineDistance(points[i], points[i + 1]);
    legs.push({
      coords: [
        [points[i].lng, points[i].lat],
        [points[i + 1].lng, points[i + 1].lat],
      ],
      distance,
      duration: distance / speedMps,
    });
  }
  return {
    legs,
    totalDistance: legs.reduce((sum, l) => sum + l.distance, 0),
    totalDuration: legs.reduce((sum, l) => sum + l.duration, 0),
    source: 'haversine',
    warning,
  };
}

/**
 * Mengambil rute jalan raya yang melewati semua titik sesuai URUTAN yang diberikan.
 * @param {Array<{lat:number,lng:number}>} orderedPoints [Start, ..., TujuanTerakhir] sudah terurut
 */
export async function getRoute(orderedPoints) {
  try {
    const url =
      `${OSRM_BASE_URL}/route/v1/${OSRM_PROFILE}/${toCoordinateString(orderedPoints)}` +
      `?overview=false&steps=true&geometries=geojson`;
    const json = await fetchJson(url);
    return parseOsrmRoute(json);
  } catch (error) {
    console.warn('[routingService] OSRM Route gagal, memakai garis lurus:', error);
    return buildFallbackRoute(orderedPoints, fallbackWarning(error));
  }
}
