/**
 * ============================================================
 *  SearchBox.jsx — Kolom pencarian alamat/lokasi (Nominatim)
 * ============================================================
 * Saran hasil muncul otomatis saat pengguna berhenti mengetik (debounce),
 * atau langsung dengan menekan Enter / tombol cari.
 *
 * Alasan debounce: Nominatim publik membatasi ±1 request/detik, jadi kita
 * tidak boleh memanggil API di setiap ketikan. Request lama juga dibatalkan
 * (AbortController) bila pengguna sudah mengetik lagi.
 */

import { useEffect, useRef, useState } from 'react';
import { Loader2, MapPin, Search, X } from 'lucide-react';
import { searchPlaces } from '../services/geocodingService';
import { SEARCH_DEBOUNCE_MS, SEARCH_MIN_CHARS } from '../constants/config';

export default function SearchBox({ target, onSelect }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState(null);
  const abortRef = useRef(null);

  /** Menjalankan pencarian ke Nominatim (membatalkan request sebelumnya bila ada). */
  const runSearch = async (text) => {
    abortRef.current?.abort();
    if (text.trim().length < SEARCH_MIN_CHARS) {
      setResults([]);
      setMessage(null);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setMessage(null);
    try {
      const found = await searchPlaces(text, { signal: controller.signal });
      setResults(found);
      setMessage(found.length === 0 ? 'Lokasi tidak ditemukan.' : null);
      setOpen(true);
    } catch (error) {
      if (error.name === 'AbortError') return; // dibatalkan karena ada ketikan baru
      setResults([]);
      setMessage('Pencarian gagal. Coba lagi sebentar lagi.');
      setOpen(true);
    } finally {
      if (abortRef.current === controller) setLoading(false);
    }
  };

  // Debounce: tunggu pengguna berhenti mengetik sebelum memanggil API
  useEffect(() => {
    const timer = setTimeout(() => runSearch(query), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  // Batalkan request yang masih berjalan saat komponen dilepas
  useEffect(() => () => abortRef.current?.abort(), []);

  const choose = (place) => {
    onSelect(place);
    setQuery('');
    setResults([]);
    setOpen(false);
  };

  const label = target === 'start' ? 'Titik Awal' : 'Titik Tujuan';

  return (
    <div className="relative">
      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-sm focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-100">
        <Search className="h-4 w-4 shrink-0 text-slate-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => results.length > 0 && setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') runSearch(query); // cari langsung tanpa menunggu debounce
            if (e.key === 'Escape') setOpen(false);
          }}
          placeholder={`Cari alamat untuk ${label}…`}
          className="min-w-0 flex-1 bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400"
          aria-label={`Cari lokasi untuk ${label}`}
        />
        {loading && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-brand-600" />}
        {query && !loading && (
          <button
            type="button"
            onClick={() => { setQuery(''); setResults([]); setOpen(false); }}
            className="rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Hapus pencarian"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {open && (results.length > 0 || message) && (
        <ul className="absolute left-0 right-0 top-full z-30 mt-1 max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-float">
          {message && <li className="px-3 py-2 text-sm text-slate-500">{message}</li>}
          {results.map((place) => (
            <li key={place.id}>
              {/* onMouseDown (bukan onClick) agar terpilih sebelum input kehilangan fokus */}
              <button
                type="button"
                onMouseDown={(e) => { e.preventDefault(); choose(place); }}
                className="flex w-full items-start gap-2 px-3 py-2 text-left hover:bg-brand-50"
              >
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-slate-800">{place.name}</span>
                  <span className="block truncate text-xs text-slate-500">{place.fullName}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
