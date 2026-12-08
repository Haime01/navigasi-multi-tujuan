/**
 * ============================================================
 *  useRouteSimulation.js — Animasi kendaraan menyusuri rute
 * ============================================================
 * Cara kerja:
 *   - Semua ruas digabung menjadi satu jalur dengan jarak kumulatif (geo.buildPath).
 *   - requestAnimationFrame memajukan "jarak tempuh" sesuai waktu yang berlalu.
 *   - Tiap frame, jarak tempuh diubah menjadi koordinat + arah (geo.pointAtDistance),
 *     lalu dikirim ke peta lewat callback `onFrame` (langsung ke MapView, TANPA
 *     setState 60x/detik supaya React tidak render ulang terus-menerus).
 *   - Hanya `progress` (dibulatkan) dan `activeLeg` yang disimpan sebagai state untuk UI.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { buildPath, pointAtDistance } from '../utils/geo';
import {
  SIM_METERS_PER_SECOND,
  SIM_MIN_SECONDS,
  SIM_MAX_SECONDS,
} from '../constants/config';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/**
 * @param {Array<{coords:number[][]}>} legs ruas rute aktif
 * @param {{onFrame:(f:{lng:number,lat:number,bearing:number,isFirst:boolean})=>void, onReset:()=>void}} callbacks
 */
export function useRouteSimulation(legs, { onFrame, onReset }) {
  const path = useMemo(() => buildPath(legs), [legs]);

  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1); // pengali kecepatan: 1x, 2x, 4x
  const [progress, setProgress] = useState(0); // 0..1
  const [activeLeg, setActiveLeg] = useState(0);

  // Nilai yang berubah tiap frame disimpan di ref (bukan state) agar tidak memicu render
  const distanceRef = useRef(0); // jarak tempuh saat ini (meter)
  const rafRef = useRef(null);
  const lastTimeRef = useRef(null);

  // Ref "terbaru" agar loop animasi selalu memakai nilai terkini tanpa dibuat ulang
  const pathRef = useRef(path);
  const speedRef = useRef(speed);
  const onFrameRef = useRef(onFrame);
  const onResetRef = useRef(onReset);
  pathRef.current = path;
  speedRef.current = speed;
  onFrameRef.current = onFrame;
  onResetRef.current = onReset;

  const cancelLoop = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    lastTimeRef.current = null;
  }, []);

  /** Hitung posisi kendaraan pada jarak tempuh saat ini lalu kirim ke peta + perbarui UI. */
  const emitFrame = useCallback((isFirst = false) => {
    const p = pathRef.current;
    if (p.total <= 0) return;
    const point = pointAtDistance(p, distanceRef.current);
    onFrameRef.current?.({ lng: point.lng, lat: point.lat, bearing: point.bearing, isFirst });
    setProgress(Math.round((distanceRef.current / p.total) * 500) / 500);
    setActiveLeg(point.legIndex);
  }, []);

  /** Satu iterasi animasi. */
  const tick = useCallback(
    (timestamp) => {
      const p = pathRef.current;
      if (lastTimeRef.current == null) lastTimeRef.current = timestamp;
      // dt dibatasi 0,1 dtk supaya tab yang sempat tidak aktif tidak membuat kendaraan "melompat"
      const dt = Math.min((timestamp - lastTimeRef.current) / 1000, 0.1);
      lastTimeRef.current = timestamp;

      const durationSec = clamp(p.total / SIM_METERS_PER_SECOND, SIM_MIN_SECONDS, SIM_MAX_SECONDS);
      const metersPerSecond = p.total / durationSec;
      distanceRef.current = Math.min(p.total, distanceRef.current + metersPerSecond * speedRef.current * dt);

      emitFrame();

      if (distanceRef.current >= p.total) {
        cancelLoop();
        setIsPlaying(false); // selesai
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    },
    [emitFrame, cancelLoop]
  );

  const play = useCallback(() => {
    if (pathRef.current.total <= 0) return;
    if (distanceRef.current >= pathRef.current.total) distanceRef.current = 0; // ulangi dari awal
    cancelLoop();
    setIsPlaying(true);
    if (distanceRef.current === 0) emitFrame(true);
    rafRef.current = requestAnimationFrame(tick);
  }, [cancelLoop, emitFrame, tick]);

  const pause = useCallback(() => {
    cancelLoop();
    setIsPlaying(false);
  }, [cancelLoop]);

  const stop = useCallback(() => {
    cancelLoop();
    setIsPlaying(false);
    distanceRef.current = 0;
    setProgress(0);
    setActiveLeg(0);
    onResetRef.current?.();
  }, [cancelLoop]);

  // Rute berganti (hitung ulang / ganti mode / edit titik) -> simulasi dihentikan & direset
  useEffect(() => {
    stop();
  }, [path, stop]);

  // Bersihkan animasi saat komponen dilepas
  useEffect(() => cancelLoop, [cancelLoop]);

  return {
    isPlaying,
    speed,
    setSpeed,
    progress,
    activeLeg,
    hasStarted: isPlaying || progress > 0,
    canPlay: path.total > 0,
    totalMeters: path.total,
    play,
    pause,
    stop,
  };
}
