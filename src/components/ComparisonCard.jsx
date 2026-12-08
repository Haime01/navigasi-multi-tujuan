/**
 * ============================================================
 *  ComparisonCard.jsx — Panel perbandingan efisiensi
 * ============================================================
 * Membandingkan total jarak Mode 1 (Sesuai Urutan) vs Mode 2 (Greedy).
 * Kedua angka dihitung dari MATRIKS jarak yang sama, sehingga perbandingannya adil.
 *
 * Catatan jujur: Greedy hanyalah heuristik. Bila urutan manual pengguna
 * kebetulan lebih pendek, kartu ini akan menampilkannya apa adanya.
 */

import { Scale } from 'lucide-react';
import { formatDistance, formatPercent } from '../utils/format';

function Bar({ label, meters, max, color, highlight }) {
  const width = max > 0 ? Math.max(6, (meters / max) * 100) : 0;
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className={`font-medium ${highlight ? 'text-slate-900' : 'text-slate-500'}`}>{label}</span>
        <span className="font-semibold text-slate-800">{formatDistance(meters)}</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}

export default function ComparisonCard({ comparison, activeMode }) {
  const { sequentialTotal, greedyTotal, savedMeters, savedPercent, source } = comparison;
  const max = Math.max(sequentialTotal, greedyTotal);
  const EPSILON = 1; // selisih < 1 meter dianggap sama

  let verdict;
  let tone;
  if (savedMeters > EPSILON) {
    verdict = `Greedy menghemat ${formatDistance(savedMeters)} (${formatPercent(savedPercent)}) dibanding urutan Anda.`;
    tone = 'bg-emerald-50 text-emerald-800';
  } else if (savedMeters < -EPSILON) {
    verdict = `Urutan Anda ${formatDistance(-savedMeters)} lebih pendek. Greedy hanya heuristik, tidak selalu optimal.`;
    tone = 'bg-amber-50 text-amber-800';
  } else {
    verdict = 'Kedua mode menghasilkan jarak yang sama.';
    tone = 'bg-slate-100 text-slate-700';
  }

  return (
    <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-800">
        <Scale className="h-4 w-4 text-brand-600" /> Perbandingan Efisiensi
      </h2>

      <Bar
        label="Sesuai Urutan"
        meters={sequentialTotal}
        max={max}
        color="bg-slate-400"
        highlight={activeMode === 'sequential'}
      />
      <Bar
        label="Otomatis (Greedy)"
        meters={greedyTotal}
        max={max}
        color="bg-brand-600"
        highlight={activeMode === 'greedy'}
      />

      <p className={`rounded-lg px-3 py-2 text-xs font-medium ${tone}`}>{verdict}</p>

      <p className="text-[11px] text-slate-400">
        {source === 'osrm'
          ? 'Dihitung dari matriks jarak jalan raya OSRM.'
          : 'Dihitung dari jarak garis lurus (Haversine) karena OSRM tidak tersedia.'}
      </p>
    </section>
  );
}
