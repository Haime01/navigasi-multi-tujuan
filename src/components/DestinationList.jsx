/**
 * ============================================================
 *  DestinationList.jsx — Daftar Titik Awal & Titik Tujuan
 * ============================================================
 * Menampilkan 1 Titik Awal dan daftar tujuan, dengan tombol naik/turun (mengubah
 * urutan manual), hapus, dan reset semua. Urutan daftar inilah yang dipakai
 * oleh Mode 1 (Sesuai Urutan).
 */

import { ArrowDown, ArrowUp, Flag, RotateCcw, Trash2 } from 'lucide-react';
import { START_COLOR, DESTINATION_COLOR, MAX_DESTINATIONS } from '../constants/config';

function IconButton({ onClick, disabled, label, children, danger = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`rounded-lg p-1.5 transition disabled:cursor-not-allowed disabled:opacity-30 ${
        danger
          ? 'text-slate-400 hover:bg-red-50 hover:text-red-600'
          : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
      }`}
    >
      {children}
    </button>
  );
}

export default function DestinationList({
  start,
  destinations,
  mode,
  onMove,
  onRemove,
  onRemoveStart,
  onReset,
}) {
  const hasAny = Boolean(start) || destinations.length > 0;

  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Titik Perjalanan
        </h2>
        {hasAny && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:bg-red-50 hover:text-red-600"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset semua
          </button>
        )}
      </div>

      {/* Titik Awal */}
      <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-2.5 shadow-sm">
        <span
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white"
          style={{ background: START_COLOR }}
        >
          <Flag className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">Titik Awal</p>
          <p className="truncate text-sm text-slate-800">
            {start ? start.name : <span className="text-slate-400">Belum dipilih — klik peta / cari alamat</span>}
          </p>
        </div>
        {start && (
          <IconButton onClick={onRemoveStart} label="Hapus Titik Awal" danger>
            <Trash2 className="h-4 w-4" />
          </IconButton>
        )}
      </div>

      {/* Daftar tujuan */}
      {destinations.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 px-3 py-4 text-center text-sm text-slate-400">
          Belum ada Titik Tujuan. Pilih mode <b>Titik Tujuan</b> lalu klik peta atau cari alamat.
        </p>
      ) : (
        <ol className="space-y-2">
          {destinations.map((destination, index) => (
            <li
              key={destination.id}
              className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-2.5 shadow-sm"
            >
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
                style={{ background: DESTINATION_COLOR }}
              >
                {index + 1}
              </span>
              <p className="min-w-0 flex-1 truncate text-sm text-slate-800" title={destination.name}>
                {destination.name}
              </p>
              <IconButton onClick={() => onMove(destination.id, -1)} disabled={index === 0} label="Naikkan urutan">
                <ArrowUp className="h-4 w-4" />
              </IconButton>
              <IconButton
                onClick={() => onMove(destination.id, 1)}
                disabled={index === destinations.length - 1}
                label="Turunkan urutan"
              >
                <ArrowDown className="h-4 w-4" />
              </IconButton>
              <IconButton onClick={() => onRemove(destination.id)} label="Hapus tujuan" danger>
                <Trash2 className="h-4 w-4" />
              </IconButton>
            </li>
          ))}
        </ol>
      )}

      <p className="text-xs text-slate-400">
        {destinations.length}/{MAX_DESTINATIONS} tujuan
        {mode === 'greedy' && destinations.length > 1 && ' · urutan daftar diabaikan pada mode Otomatis'}
      </p>
    </section>
  );
}
