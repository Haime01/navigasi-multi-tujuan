/**
 * ============================================================
 *  geocodingService.js — Pencarian tempat via Nominatim (OSM)
 * ============================================================
 *  - searchPlaces   : nama tempat/alamat  ->  daftar koordinat (forward geocoding)
 *  - reverseGeocode : koordinat hasil klik peta -> nama tempat (reverse geocoding)
 *
 * Aturan pemakaian Nominatim publik: maksimal ±1 request/detik. Karena itu
 * pencarian memakai debounce + cache (lihat SearchBox.jsx) agar tidak membanjiri server.
 */

import {
  NOMINATIM_BASE_URL,
  GEOCODING_COUNTRY_CODES,
  SEARCH_MIN_CHARS,
} from '../constants/config.js';
import { shortName } from '../utils/format.js';

// Cache sederhana di memori: kata kunci -> hasil, supaya pencarian yang sama tidak diulang
const searchCache = new Map();

/**
 * Mencari tempat berdasarkan teks.
 * @param {string} query
 * @param {{signal?: AbortSignal}} [options] signal untuk membatalkan request lama
 * @returns {Promise<Array<{id:string,name:string,fullName:string,lat:number,lng:number}>>}
 */
export async function searchPlaces(query, { signal } = {}) {
  const text = query.trim();
  if (text.length < SEARCH_MIN_CHARS) return [];

  const cacheKey = text.toLowerCase();
  if (searchCache.has(cacheKey)) return searchCache.get(cacheKey);

  const params = new URLSearchParams({
    q: text,
    format: 'jsonv2',
    limit: '6',
    'accept-language': 'id',
  });
  if (GEOCODING_COUNTRY_CODES) params.set('countrycodes', GEOCODING_COUNTRY_CODES);

  const response = await fetch(`${NOMINATIM_BASE_URL}/search?${params}`, { signal });
  if (!response.ok) throw new Error(`Nominatim HTTP ${response.status}`);

  const data = await response.json();
  const results = data.map((item) => ({
    id: String(item.place_id),
    name: item.name || shortName(item.display_name),
    fullName: item.display_name,
    lat: parseFloat(item.lat), // Nominatim mengirim angka sebagai string
    lng: parseFloat(item.lon),
  }));

  searchCache.set(cacheKey, results);
  return results;
}

/**
 * Mengubah koordinat menjadi nama tempat singkat. Mengembalikan null jika gagal
 * (pemanggil cukup mempertahankan nama sementara berupa koordinat).
 */
export async function reverseGeocode(lat, lng) {
  try {
    const params = new URLSearchParams({
      lat: String(lat),
      lon: String(lng),
      format: 'jsonv2',
      zoom: '18',
      'accept-language': 'id',
    });
    const response = await fetch(`${NOMINATIM_BASE_URL}/reverse?${params}`);
    if (!response.ok) return null;
    const data = await response.json();
    if (!data || data.error) return null;
    return data.name || shortName(data.display_name) || null;
  } catch {
    return null;
  }
}
