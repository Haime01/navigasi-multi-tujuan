/**
 * ============================================================
 *  SidebarPanel.jsx — Panel kontrol di sisi kiri
 * ============================================================
 * Menyusun semua bagian UI dari atas ke bawah:
 *   Header -> Pilih target input + pencarian -> Daftar titik
 *   -> Toggle mode (Sesuai Urutan / Otomatis Greedy) -> Tombol Hitung
 *   -> Hasil rute -> Simulasi -> Perbandingan efisiensi
 *
 * Komponen ini "bodoh": semua data & aksi datang dari props (hasil useRoutePlanner).
 */

import { AlertCircle, Flag, Loader2, MapPin, Navigation, Shuffle, ListOrdered, X } from 'lucide-react';
import SearchBox from './SearchBox';
import DestinationList from './DestinationList';
import RouteSummary from './RouteSummary';
import SimulationControls from './SimulationControls';
import ComparisonCard from './ComparisonCard';

/** Kontrol segmented (dua tombol pilihan) yang dipakai ulang untuk target input & mode rute. */
function Segmented({ value, onChange, options, disabled = false, ariaLabel }) {
  return (
    <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1" role="tablist" aria-label={ariaLabel}>
      {options.map((option) => {
        const active = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={active}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
              active ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            {option.icon}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export default function SidebarPanel({
  planner,
  simulation,
  followCamera,
  onToggleFollow,
  onPlaceSelected,
}) {
  const {
    start, destinations, mode, inputTarget, loading, error, notice,
    legs, stops, comparison, greedyTrace, hasRoute, canCalculate,
    totalDistance, totalDuration, routeSource,
  } = planner;

  return (
    <aside className="flex h-full w-full flex-col bg-slate-50">
      {/* Header */}
      <header className="flex items-center gap-3 bg-gradient-to-r from-brand-900 to-brand-600 px-5 py-4 text-white">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15">
          <Navigation className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-base font-bold leading-tight">Navigasi Multi-Tujuan</h1>
          <p className="text-xs text-brand-100">Sesuai urutan vs Greedy (Nearest Neighbor)</p>
        </div>
      </header>

      <div className="flex-1 space-y-5 overflow-y-auto p-4">
        {/* Target input + pencarian */}
        <section className="space-y-2">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Tambah titik (klik peta atau cari alamat)
          </h2>
          <Segmented
            ariaLabel="Jenis titik yang ditambahkan"
            value={inputTarget}
            onChange={planner.setInputTarget}
            options={[
              { value: 'start', label: 'Titik Awal', icon: <Flag className="h-4 w-4" /> },
              { value: 'destination', label: 'Titik Tujuan', icon: <MapPin className="h-4 w-4" /> },
            ]}
          />
          <SearchBox target={inputTarget} onSelect={onPlaceSelected} />
        </section>

        <DestinationList
          start={start}
          destinations={destinations}
          mode={mode}
          onMove={planner.moveDestination}
          onRemove={planner.removeDestination}
          onRemoveStart={planner.removeStart}
          onReset={planner.reset}
        />

        {/* Mode perhitungan + tombol hitung */}
        <section className="space-y-2">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Mode Perhitungan</h2>
          <Segmented
            ariaLabel="Mode perhitungan rute"
            value={mode}
            onChange={planner.selectMode}
            disabled={loading}
            options={[
              { value: 'sequential', label: 'Sesuai Urutan', icon: <ListOrdered className="h-4 w-4" /> },
              { value: 'greedy', label: 'Otomatis (Greedy)', icon: <Shuffle className="h-4 w-4" /> },
            ]}
          />
          <p className="text-xs text-slate-500">
            {mode === 'sequential'
              ? 'Tujuan dikunjungi persis sesuai urutan daftar di atas.'
              : 'Selalu menuju titik terdekat yang belum dikunjungi. Urutan daftar diabaikan.'}
          </p>

          <button
            type="button"
            onClick={planner.calculate}
            disabled={!canCalculate || loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-bold text-white shadow-float transition hover:bg-brand-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Navigation className="h-4 w-4" />}
            {loading ? 'Menghitung rute…' : hasRoute ? 'Hitung Ulang' : 'Hitung Rute'}
          </button>
          {!canCalculate && (
            <p className="text-center text-xs text-slate-400">Butuh 1 Titik Awal dan minimal 1 Titik Tujuan.</p>
          )}
        </section>

        {/* Pesan galat / peringatan */}
        {error && (
          <div className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="flex-1">{error}</p>
            <button type="button" onClick={planner.dismissError} aria-label="Tutup pesan" className="text-red-400 hover:text-red-600">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
        {notice && (
          <div className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>{notice}</p>
          </div>
        )}

        {/* Hasil */}
        {hasRoute && (
          <>
            <RouteSummary
              mode={mode}
              stops={stops}
              legs={legs}
              totalDistance={totalDistance}
              totalDuration={totalDuration}
              source={routeSource}
              greedyTrace={greedyTrace}
              activeLeg={simulation.activeLeg}
              simulationStarted={simulation.hasStarted}
            />
            <SimulationControls
              simulation={simulation}
              stops={stops}
              legCount={legs.length}
              followCamera={followCamera}
              onToggleFollow={onToggleFollow}
            />
          </>
        )}

        {comparison && destinations.length > 1 && (
          <ComparisonCard comparison={comparison} activeMode={mode} />
        )}

        <p className="pb-2 text-center text-[11px] text-slate-400">
          Data peta © OpenStreetMap contributors · OpenFreeMap · OSRM · Nominatim
        </p>
      </div>
    </aside>
  );
}
