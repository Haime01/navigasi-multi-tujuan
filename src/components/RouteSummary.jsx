/**
 * ============================================================
 *  RouteSummary.jsx — Hasil rute (wajib tampil di kedua mode)
 * ============================================================
 * Menampilkan:
 *   1. Urutan kunjungan     (Start → Lokasi C → Lokasi A → ...)
 *   2. Jarak tiap ruas      (Ruas 1 (Start → Lokasi C): 2,4 km)
 *   3. Jarak total + estimasi waktu tempuh
 *   4. (Mode Greedy) jejak keputusan algoritma langkah demi langkah
 */

import { ChevronRight, ListOrdered, Route as RouteIcon, TriangleAlert } from 'lucide-react';
import { formatDistance, formatDuration } from '../utils/format';

export default function RouteSummary({
  mode,
  stops,
  legs,
  totalDistance,
  totalDuration,
  source,
  greedyTrace,
  activeLeg,
  simulationStarted,
}) {
  const isFallback = source === 'haversine';

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Hasil Rute</h2>
        <span
          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
            isFallback ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
          }`}
        >
          {isFallback ? 'Estimasi garis lurus' : 'Jalan raya (OSRM)'}
        </span>
      </div>

      {/* 1. Urutan kunjungan */}
      <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
        <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-500">
          <ListOrdered className="h-3.5 w-3.5" /> Urutan kunjungan
        </p>
        <div className="flex flex-wrap items-center gap-y-1.5 text-sm">
          {stops.map((stop, index) => (
            <span key={stop.id} className="flex items-center">
              {index > 0 && <ChevronRight className="mx-0.5 h-4 w-4 shrink-0 text-slate-300" />}
              <span
                title={stop.fullName}
                className={`max-w-[9rem] truncate rounded-md px-2 py-0.5 font-medium ${
                  index === 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-brand-50 text-brand-700'
                }`}
              >
                {stop.label}
              </span>
            </span>
          ))}
        </div>
      </div>

      {/* 2. Jarak tiap ruas */}
      <ul className="space-y-1.5">
        {legs.map((leg, index) => {
          const isActive = simulationStarted && activeLeg === index;
          return (
            <li
              key={index}
              className={`flex items-center gap-3 rounded-xl border bg-white px-3 py-2 shadow-sm transition ${
                isActive ? 'border-brand-500 ring-2 ring-brand-100' : 'border-slate-200'
              }`}
            >
              <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: leg.color }} />
              <p className="min-w-0 flex-1 text-sm text-slate-700">
                <span className="font-semibold">Ruas {index + 1}</span>{' '}
                <span className="text-slate-500">
                  ({stops[index]?.label} → {stops[index + 1]?.label})
                </span>
              </p>
              <div className="shrink-0 text-right">
                <p className="text-sm font-semibold text-slate-900">{formatDistance(leg.distance)}</p>
                <p className="text-[11px] text-slate-400">{formatDuration(leg.duration)}</p>
              </div>
            </li>
          );
        })}
      </ul>

      {/* 3. Total */}
      <div className="flex items-center gap-3 rounded-2xl bg-gradient-to-br from-brand-600 to-brand-900 p-4 text-white shadow-float">
        <RouteIcon className="h-8 w-8 shrink-0 opacity-80" />
        <div className="flex-1">
          <p className="text-xs font-medium text-brand-100">Jarak total</p>
          <p className="text-2xl font-bold leading-tight">{formatDistance(totalDistance)}</p>
        </div>
        <div className="text-right">
          <p className="text-xs font-medium text-brand-100">Estimasi waktu</p>
          <p className="text-lg font-semibold">{formatDuration(totalDuration)}</p>
        </div>
      </div>

      {isFallback && (
        <p className="flex items-start gap-1.5 text-xs text-amber-700">
          <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          Waktu tempuh diperkirakan dari jarak lurus dengan kecepatan rata-rata 30 km/jam.
        </p>
      )}

      {/* 4. Jejak algoritma Greedy */}
      {mode === 'greedy' && greedyTrace.length > 0 && (
        <details className="group rounded-xl border border-slate-200 bg-white p-3 text-sm shadow-sm">
          <summary className="cursor-pointer select-none text-xs font-semibold text-slate-600">
            Lihat langkah algoritma Greedy
          </summary>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-slate-600">
            {greedyTrace.map((step, index) => (
              <li key={index}>
                Dari <b>{step.fromName}</b>, titik terdekat yang belum dikunjungi adalah{' '}
                <b>{step.toName}</b> ({formatDistance(step.distance)}).
              </li>
            ))}
          </ol>
        </details>
      )}
    </section>
  );
}
