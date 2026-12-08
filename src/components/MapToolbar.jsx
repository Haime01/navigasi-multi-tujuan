/**
 * ============================================================
 *  MapToolbar.jsx — Tombol melayang di atas peta
 * ============================================================
 * - Toggle tampilan 2D / 3D (kamera miring 60° + gedung 3D)
 * - Tombol "pusatkan" untuk zoom ke seluruh rute/titik
 * - Petunjuk kecil jenis titik yang akan ditambahkan saat peta diklik
 */

import { Box, Layers, LocateFixed, Map as MapIcon } from 'lucide-react';

export default function MapToolbar({ is3D, onToggle3D, onFit, inputTarget }) {
  return (
    <>
      <div className="absolute left-3 top-3 z-10 flex flex-col gap-2">
        <button
          type="button"
          onClick={onToggle3D}
          aria-pressed={is3D}
          className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold shadow-float transition active:scale-95 ${
            is3D ? 'bg-brand-600 text-white' : 'bg-white text-slate-700 hover:bg-slate-50'
          }`}
          title="Ganti tampilan 2D / 3D"
        >
          {is3D ? <Box className="h-4 w-4" /> : <MapIcon className="h-4 w-4" />}
          {is3D ? 'Mode 3D' : 'Mode 2D'}
        </button>

        <button
          type="button"
          onClick={onFit}
          className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-float transition hover:bg-slate-50 active:scale-95"
          title="Zoom ke seluruh rute"
        >
          <LocateFixed className="h-4 w-4" /> Pusatkan
        </button>
      </div>

      <div className="pointer-events-none absolute bottom-8 left-1/2 z-10 -translate-x-1/2 px-3">
        <div className="flex items-center gap-2 whitespace-nowrap rounded-full bg-slate-900/85 px-4 py-2 text-xs font-medium text-white shadow-float backdrop-blur">
          <Layers className="h-3.5 w-3.5 shrink-0" />
          Klik peta untuk menambah{' '}
          <b className={inputTarget === 'start' ? 'text-emerald-300' : 'text-indigo-300'}>
            {inputTarget === 'start' ? 'Titik Awal' : 'Titik Tujuan'}
          </b>
          <span className="hidden text-slate-300 sm:inline">· seret pin untuk memindahkan</span>
        </div>
      </div>
    </>
  );
}
