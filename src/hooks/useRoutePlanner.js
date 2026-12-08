/**
 * ============================================================
 *  useRoutePlanner.js — "Otak" aplikasi (state + alur perhitungan)
 * ============================================================
 * Custom hook ini memisahkan LOGIKA dari TAMPILAN. Komponen hanya membaca state
 * dan memanggil aksi yang dikembalikan hook ini.
 *
 * Alur saat tombol "Hitung Rute" ditekan (fungsi calculate):
 *   1. Ambil MATRIKS jarak jalan raya semua titik   (routingService.getDistanceMatrix)
 *   2. Hitung urutan Mode 1 (sesuai input) dan Mode 2 (Greedy)  (greedyAlgorithm)
 *   3. Ambil RUTE lengkap untuk mode yang sedang aktif          (routingService.getRoute)
 *   4. Simpan hasil -> UI menggambar polyline, daftar ruas, total, dan perbandingan
 *
 * Perubahan titik apa pun (tambah/hapus/geser/urut ulang) membuat hasil lama
 * kedaluwarsa, sehingga rute dihapus dan pengguna menekan "Hitung Rute" lagi.
 */

import { useCallback, useMemo, useRef, useState } from 'react';
import { getDistanceMatrix, getRoute } from '../services/routingService';
import { reverseGeocode } from '../services/geocodingService';
import {
  nearestNeighborOrder,
  sequentialOrder,
  calculateOrderDistance,
  compareModes,
} from '../utils/greedyAlgorithm';
import { formatCoord } from '../utils/format';
import {
  MAX_DESTINATIONS,
  ROUTE_COLORS,
  START_COLOR,
  DESTINATION_COLOR,
} from '../constants/config';

/** Dua urutan dianggap sama jika isinya identik (dipakai agar tidak memanggil OSRM dua kali). */
const sameOrder = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

export function useRoutePlanner() {
  // ---------- State utama ----------
  const [start, setStart] = useState(null); // {id,name,lat,lng} | null
  const [destinations, setDestinations] = useState([]); // [{id,name,lat,lng}]
  const [mode, setMode] = useState('sequential'); // 'sequential' | 'greedy'
  const [inputTarget, setInputTarget] = useState('start'); // 'start' | 'destination'

  // ---------- Hasil perhitungan ----------
  const [plan, setPlan] = useState(null); // analisis: urutan & total kedua mode
  const [routes, setRoutes] = useState({}); // cache rute per mode: {sequential, greedy}

  // ---------- Status UI ----------
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Penghitung id unik & penanda "permintaan terbaru" (mencegah hasil basi menimpa hasil baru)
  const idCounter = useRef(0);
  const requestRef = useRef(0);
  const nameTokens = useRef({}); // id -> token, agar reverse geocoding lama tidak menimpa nama baru

  /** Membuang hasil rute lama + membatalkan perhitungan yang sedang berjalan. */
  const invalidate = useCallback(() => {
    requestRef.current += 1;
    setPlan(null);
    setRoutes({});
    setError(null);
    setLoading(false);
  }, []);

  // ------------------------------------------------------------------
  //  Nama titik (reverse geocoding)
  // ------------------------------------------------------------------
  const resolveName = useCallback(async (id, lat, lng) => {
    const token = (nameTokens.current[id] = (nameTokens.current[id] || 0) + 1);
    const name = await reverseGeocode(lat, lng);
    if (!name || nameTokens.current[id] !== token) return; // gagal / sudah ada pembaruan lebih baru

    if (id === 'start') {
      setStart((prev) => (prev ? { ...prev, name } : prev));
    } else {
      setDestinations((prev) => prev.map((d) => (d.id === id ? { ...d, name } : d)));
    }
  }, []);

  const bumpToken = (id) => {
    nameTokens.current[id] = (nameTokens.current[id] || 0) + 1;
  };

  // ------------------------------------------------------------------
  //  Manajemen titik
  // ------------------------------------------------------------------

  /** Menambah titik awal/tujuan. Jika `name` kosong (klik peta), nama dicari via Nominatim. */
  const addPoint = useCallback(
    (target, { lat, lng, name }) => {
      if (target === 'destination' && destinations.length >= MAX_DESTINATIONS) {
        setError(`Maksimal ${MAX_DESTINATIONS} titik tujuan.`);
        return;
      }

      const id = target === 'start' ? 'start' : `dest-${++idCounter.current}`;
      bumpToken(id);
      const point = { id, lat, lng, name: name || `Titik ${formatCoord(lat, lng)}` };

      invalidate();
      if (target === 'start') {
        setStart(point);
        setInputTarget('destination'); // setelah Start terisi, input berikutnya = tujuan
      } else {
        setDestinations((prev) => [...prev, point]);
      }
      if (!name) resolveName(id, lat, lng);
    },
    [destinations.length, invalidate, resolveName]
  );

  /** Menggeser titik (drag marker): posisi berubah -> rute lama tidak berlaku lagi. */
  const movePoint = useCallback(
    (id, { lat, lng }) => {
      const provisional = `Titik ${formatCoord(lat, lng)}`;
      bumpToken(id);
      invalidate();
      if (id === 'start') {
        setStart((prev) => (prev ? { ...prev, lat, lng, name: provisional } : prev));
      } else {
        setDestinations((prev) =>
          prev.map((d) => (d.id === id ? { ...d, lat, lng, name: provisional } : d))
        );
      }
      resolveName(id, lat, lng);
    },
    [invalidate, resolveName]
  );

  /** Menukar posisi tujuan dengan tetangganya. direction: -1 (naik) | +1 (turun). */
  const moveDestination = useCallback(
    (id, direction) => {
      setDestinations((prev) => {
        const index = prev.findIndex((d) => d.id === id);
        const target = index + direction;
        if (index < 0 || target < 0 || target >= prev.length) return prev;
        const next = [...prev];
        [next[index], next[target]] = [next[target], next[index]];
        return next;
      });
      invalidate();
    },
    [invalidate]
  );

  const removeDestination = useCallback(
    (id) => {
      setDestinations((prev) => prev.filter((d) => d.id !== id));
      invalidate();
    },
    [invalidate]
  );

  const removeStart = useCallback(() => {
    setStart(null);
    setInputTarget('start');
    invalidate();
  }, [invalidate]);

  const reset = useCallback(() => {
    setStart(null);
    setDestinations([]);
    setInputTarget('start');
    invalidate();
  }, [invalidate]);

  // ------------------------------------------------------------------
  //  Perhitungan rute
  // ------------------------------------------------------------------

  /** Rute lengkap untuk satu urutan; titik terurut = [Start, ...tujuan sesuai order]. */
  const fetchRouteForOrder = useCallback(
    (order) => {
      const points = [start, ...destinations];
      return getRoute([start, ...order.map((index) => points[index])]);
    },
    [start, destinations]
  );

  /** Tombol "Hitung Rute": matriks -> dua urutan -> rute mode aktif. */
  const calculate = useCallback(async () => {
    if (!start || destinations.length === 0) {
      setError('Tentukan 1 Titik Awal dan minimal 1 Titik Tujuan terlebih dahulu.');
      return;
    }

    const requestId = ++requestRef.current;
    setLoading(true);
    setError(null);

    try {
      const points = [start, ...destinations];

      // 1) Matriks jarak jalan raya (fallback Haversine otomatis bila OSRM gagal)
      const { matrix, source, warning } = await getDistanceMatrix(points);
      if (requestId !== requestRef.current) return;

      // 2) Urutan Mode 1 (sesuai input) dan Mode 2 (Greedy Nearest Neighbor)
      const sequentialIdx = sequentialOrder(destinations.length);
      const greedy = nearestNeighborOrder(matrix, 0);
      const newPlan = {
        matrixSource: source,
        warning,
        sequential: {
          order: sequentialIdx,
          total: calculateOrderDistance(matrix, sequentialIdx),
        },
        greedy: { order: greedy.order, total: greedy.totalDistance, steps: greedy.steps },
      };

      // 3) Rute lengkap untuk mode yang sedang dipilih
      const route = await fetchRouteForOrder(newPlan[mode].order);
      if (requestId !== requestRef.current) return;

      // Jika kedua mode menghasilkan urutan sama, rute yang sama dipakai untuk keduanya
      const sameBoth = sameOrder(newPlan.sequential.order, newPlan.greedy.order);
      setPlan(newPlan);
      setRoutes(sameBoth ? { sequential: route, greedy: route } : { [mode]: route });
    } catch (err) {
      if (requestId !== requestRef.current) return;
      setError(`Gagal menghitung rute: ${err?.message || 'kesalahan tidak diketahui'}`);
    } finally {
      if (requestId === requestRef.current) setLoading(false);
    }
  }, [start, destinations, mode, fetchRouteForOrder]);

  /** Ganti mode. Bila rute mode tujuan belum ada di cache, ambil dari OSRM (matriks tidak dihitung ulang). */
  const selectMode = useCallback(
    async (newMode) => {
      setMode(newMode);
      if (!plan || routes[newMode]) return;

      const requestId = ++requestRef.current;
      setLoading(true);
      setError(null);
      try {
        const route = await fetchRouteForOrder(plan[newMode].order);
        if (requestId !== requestRef.current) return;
        setRoutes((prev) => ({ ...prev, [newMode]: route }));
      } catch (err) {
        if (requestId !== requestRef.current) return;
        setError(`Gagal menghitung rute: ${err?.message || 'kesalahan tidak diketahui'}`);
      } finally {
        if (requestId === requestRef.current) setLoading(false);
      }
    },
    [plan, routes, fetchRouteForOrder]
  );

  // ------------------------------------------------------------------
  //  Data turunan (dihitung dari state, dipakai langsung oleh komponen)
  // ------------------------------------------------------------------
  const activeRoute = routes[mode] ?? null;
  const activeOrder = plan && activeRoute ? plan[mode].order : null;

  /** Ruas-ruas rute aktif + warnanya. */
  const legs = useMemo(
    () =>
      activeRoute
        ? activeRoute.legs.map((leg, i) => ({ ...leg, color: ROUTE_COLORS[i % ROUTE_COLORS.length] }))
        : [],
    [activeRoute]
  );

  /** Urutan kunjungan: [{label,fullName}, ...] dimulai dari Start. */
  const stops = useMemo(() => {
    if (!start || !activeOrder) return [];
    const points = [start, ...destinations];
    return [
      { id: start.id, label: 'Start', fullName: start.name },
      ...activeOrder.map((index) => ({
        id: points[index].id,
        label: points[index].name,
        fullName: points[index].name,
      })),
    ];
  }, [start, destinations, activeOrder]);

  /** Marker peta: nomor = urutan kunjungan (jika rute ada) atau urutan daftar; warna = warna ruas yang menuju titik itu. */
  const markers = useMemo(() => {
    const list = [];
    if (start) {
      list.push({
        id: start.id, role: 'start', label: 'S', color: START_COLOR,
        name: `Titik Awal: ${start.name}`, lat: start.lat, lng: start.lng,
      });
    }

    const visitNumber = new Map(); // id tujuan -> nomor kunjungan
    if (activeOrder) {
      const points = [start, ...destinations];
      activeOrder.forEach((index, k) => visitNumber.set(points[index].id, k + 1));
    }

    destinations.forEach((d, i) => {
      const visit = visitNumber.get(d.id);
      list.push({
        id: d.id,
        role: 'destination',
        label: String(visit ?? i + 1),
        color: visit && legs[visit - 1] ? legs[visit - 1].color : DESTINATION_COLOR,
        name: `Tujuan ${visit ?? i + 1}: ${d.name}`,
        lat: d.lat,
        lng: d.lng,
      });
    });
    return list;
  }, [start, destinations, activeOrder, legs]);

  /** Perbandingan efisiensi (Sesuai Urutan vs Greedy) berdasarkan matriks jarak yang sama. */
  const comparison = useMemo(
    () => (plan ? { ...compareModes(plan.sequential.total, plan.greedy.total), source: plan.matrixSource } : null),
    [plan]
  );

  /** Jejak keputusan Greedy dengan nama titik, untuk penjelasan langkah demi langkah. */
  const greedyTrace = useMemo(() => {
    if (!plan || !start) return [];
    const nameOf = (index) => (index === 0 ? 'Start' : destinations[index - 1]?.name ?? '-');
    return plan.greedy.steps.map((s) => ({
      fromName: nameOf(s.from),
      toName: nameOf(s.to),
      distance: s.distance,
    }));
  }, [plan, start, destinations]);

  return {
    // state
    start, destinations, mode, inputTarget, loading, error,
    // hasil turunan
    legs, stops, markers, comparison, greedyTrace,
    totalDistance: activeRoute?.totalDistance ?? 0,
    totalDuration: activeRoute?.totalDuration ?? 0,
    routeSource: activeRoute?.source ?? null,
    notice: activeRoute?.warning || plan?.warning || null,
    hasRoute: Boolean(activeRoute),
    canCalculate: Boolean(start) && destinations.length > 0,
    // aksi
    setInputTarget, addPoint, movePoint, moveDestination,
    removeDestination, removeStart, reset, calculate, selectMode,
    dismissError: () => setError(null),
  };
}
