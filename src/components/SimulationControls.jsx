/**
 * ============================================================
 *  SimulationControls.jsx — Kontrol "Simulasi Rute"
 * ============================================================
 * Tombol putar/jeda, reset, pilihan kecepatan, opsi kamera mengikuti kendaraan,
 * serta indikator ruas yang sedang dilewati + bilah progres.
 */

import { Car, Pause, Play, RotateCcw } from 'lucide-react';

const SPEEDS = [1, 2, 4];

export default function SimulationControls({
  simulation,
  stops,
  followCamera,
  onToggleFollow,
  legCount,
}) {
  const { isPlaying, speed, setSpeed, progress, activeLeg, hasStarted, play, pause, stop } = simulation;
  const finished = progress >= 1 && !isPlaying;

  const from = stops[activeLeg]?.label;
  const to = stops[activeLeg + 1]?.label;

  return (
    <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-800">
        <Car className="h-4 w-4 text-brand-600" /> Simulasi Perjalanan
      </h2>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={isPlaying ? pause : play}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 active:scale-[0.98]"
        >
          {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          {isPlaying ? 'Jeda' : finished ? 'Ulangi Simulasi' : hasStarted ? 'Lanjutkan' : 'Simulasi Rute'}
        </button>
        <button
          type="button"
          onClick={stop}
          disabled={!hasStarted}
          aria-label="Reset simulasi"
          title="Reset simulasi"
          className="rounded-xl border border-slate-200 p-2.5 text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>

      {/* Bilah progres + indikator ruas */}
      <div>
        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-brand-600 transition-[width] duration-100" style={{ width: `${progress * 100}%` }} />
        </div>
        <p className="mt-1.5 text-xs text-slate-500">
          {hasStarted
            ? finished
              ? 'Tiba di tujuan terakhir.'
              : <>Ruas <b>{activeLeg + 1}</b> dari {legCount}: {from} → {to}</>
            : 'Tekan tombol untuk menjalankan kendaraan di sepanjang rute.'}
        </p>
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="inline-flex rounded-lg bg-slate-100 p-0.5" role="group" aria-label="Kecepatan simulasi">
          {SPEEDS.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setSpeed(value)}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                speed === value ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {value}x
            </button>
          ))}
        </div>

        <label className="flex cursor-pointer select-none items-center gap-2 text-xs text-slate-600">
          <input
            type="checkbox"
            checked={followCamera}
            onChange={onToggleFollow}
            className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
          />
          Kamera ikuti kendaraan
        </label>
      </div>
    </section>
  );
}
