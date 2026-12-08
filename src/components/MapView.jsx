/**
 * ============================================================
 *  MapView.jsx — Peta MapLibre GL JS (2D/3D, marker, polyline, kendaraan)
 * ============================================================
 * Komponen ini membungkus MapLibre. React TIDAK merender isi peta; MapLibre
 * menggambar sendiri di <canvas>. Karena itu pola yang dipakai:
 *   1. useEffect pertama membuat objek peta SEKALI.
 *   2. useEffect lain "menyinkronkan" prop React -> objek peta
 *      (marker, data rute, mode 3D, highlight ruas).
 *   3. Fungsi imperatif (flyTo, moveVehicle, ...) dibuka ke induk lewat ref.
 *
 * Lapisan (layer) yang ditambahkan ke peta:
 *   - gedung-3d   : fill-extrusion dari data bangunan OSM  -> efek gedung 3D
 *   - rute-casing : garis putih tebal di bawah rute (outline)
 *   - rute-garis  : garis rute berwarna per ruas
 *   - rute-panah  : panah kecil searah perjalanan di sepanjang garis
 */

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  MAP_STYLE_URL,
  DEFAULT_CENTER,
  DEFAULT_ZOOM,
  PITCH_3D,
  BEARING_3D,
} from '../constants/config';
import { boundsOfCoords, shortestAngleDiff } from '../utils/geo';

const ROUTE_SOURCE = 'rute';
const ARROW_IMAGE = 'panah-rute';
const BUILDING_LAYER = 'gedung-3d';

// ------------------------------------------------------------------
//  Fungsi bantu pembuatan elemen & layer
// ------------------------------------------------------------------

/** Isi HTML pin marker. Warna & label berasal dari kode kita sendiri (bukan input pengguna). */
function renderMarkerContent(element, marker) {
  element.title = marker.name;
  element.innerHTML = `
    <div class="marker-pin ${marker.role === 'start' ? 'is-start' : ''}" style="background:${marker.color}">
      <span>${marker.label}</span>
    </div>`;
}

/** Elemen ikon kendaraan (mobil tampak atas, menghadap ke atas = utara saat rotasi 0). */
function createVehicleElement() {
  const element = document.createElement('div');
  element.className = 'vehicle-marker';
  element.innerHTML = `
    <svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true">
      <rect x="11" y="4" width="18" height="32" rx="7" fill="#0f172a" stroke="#ffffff" stroke-width="2.5"/>
      <rect x="14" y="9" width="12" height="7" rx="2" fill="#7dd3fc"/>
      <rect x="14" y="26" width="12" height="4" rx="1.5" fill="#7dd3fc"/>
      <circle cx="15" cy="6.5" r="1.7" fill="#fde047"/>
      <circle cx="25" cy="6.5" r="1.7" fill="#fde047"/>
    </svg>`;
  return element;
}

/** Gambar panah putih (menghadap kanan) untuk simbol arah di sepanjang garis rute. */
function createArrowImage() {
  const size = 32;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(9, 8);
  ctx.lineTo(25, 16);
  ctx.lineTo(9, 24);
  ctx.lineTo(13, 16);
  ctx.closePath();
  ctx.fill();
  return ctx.getImageData(0, 0, size, size);
}

/**
 * Memastikan ada layer gedung 3D. Jika style bawaan sudah punya layer "fill-extrusion",
 * pakai itu; jika belum, tambahkan sendiri dari source vektor + source-layer "building".
 * @returns {string[]} id layer gedung 3D (untuk di-toggle tampil/sembunyi)
 */
function ensureBuildingLayer(map) {
  const style = map.getStyle();
  const existing = style.layers.filter((l) => l.type === 'fill-extrusion').map((l) => l.id);
  if (existing.length > 0) return existing;

  const vectorSource = Object.entries(style.sources).find(([, s]) => s.type === 'vector');
  if (!vectorSource) return [];

  // Sisipkan di bawah label teks pertama agar nama jalan tetap terbaca di atas gedung
  const firstSymbol = style.layers.find((l) => l.type === 'symbol');

  map.addLayer(
    {
      id: BUILDING_LAYER,
      type: 'fill-extrusion',
      source: vectorSource[0],
      'source-layer': 'building',
      minzoom: 14,
      paint: {
        // Warna makin gelap untuk gedung yang makin tinggi
        'fill-extrusion-color': [
          'interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 6],
          0, '#e2e8f0', 60, '#cbd5e1', 200, '#94a3b8',
        ],
        'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 6],
        'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
        'fill-extrusion-opacity': 0.88,
      },
    },
    firstSymbol?.id
  );
  return [BUILDING_LAYER];
}

/**
 * Zoom agar semua koordinat terlihat. fitBounds secara bawaan MERESET pitch & bearing ke 0,
 * sehingga kemiringan 3D hilang; karena itu nilai kamera saat ini dioper ulang.
 */
function fitToCoords(map, coords) {
  map.fitBounds(boundsOfCoords(coords), {
    padding: 80,
    maxZoom: 16,
    duration: 900,
    pitch: map.getPitch(),
    bearing: map.getBearing(),
  });
}

/** Menambah source + layer garis rute (kosong dulu; datanya diisi lewat setData). */
function addRouteLayers(map) {
  map.addImage(ARROW_IMAGE, createArrowImage());

  map.addSource(ROUTE_SOURCE, {
    type: 'geojson',
    data: { type: 'FeatureCollection', features: [] },
  });

  const lineLayout = { 'line-cap': 'round', 'line-join': 'round' };
  const width = ['interpolate', ['linear'], ['zoom'], 10, 3, 14, 6, 18, 12];

  map.addLayer({
    id: 'rute-casing',
    type: 'line',
    source: ROUTE_SOURCE,
    layout: lineLayout,
    paint: { 'line-color': '#ffffff', 'line-width': ['+', width, 4], 'line-opacity': 0.9 },
  });
  map.addLayer({
    id: 'rute-garis',
    type: 'line',
    source: ROUTE_SOURCE,
    layout: lineLayout,
    paint: { 'line-color': ['get', 'color'], 'line-width': width, 'line-opacity': 1 },
  });
  map.addLayer({
    id: 'rute-panah',
    type: 'symbol',
    source: ROUTE_SOURCE,
    layout: {
      'symbol-placement': 'line',
      'symbol-spacing': 90,
      'icon-image': ARROW_IMAGE,
      'icon-size': 0.55,
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
    },
  });
}

// ------------------------------------------------------------------
//  Komponen
// ------------------------------------------------------------------

const MapView = forwardRef(function MapView(
  { markers, legs, is3D, followCamera, highlightLeg, onMapClick, onMarkerDragEnd, activeTarget },
  ref
) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerObjectsRef = useRef(new Map()); // id -> maplibregl.Marker
  const vehicleRef = useRef(null);
  const buildingLayersRef = useRef([]);
  const followUntilRef = useRef(0); // jeda jumpTo setelah easeTo pertama saat mode "ikuti"

  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState(null);

  // Simpan prop terbaru di ref supaya handler peta (dibuat sekali) tidak memakai nilai basi
  const latest = useRef({});
  latest.current = { onMapClick, onMarkerDragEnd, followCamera, is3D };

  // ---------- 1) Membuat peta (sekali) ----------
  useEffect(() => {
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: MAP_STYLE_URL,
      center: DEFAULT_CENTER, // [lng, lat]
      zoom: DEFAULT_ZOOM,
      pitch: latest.current.is3D ? PITCH_3D : 0,
      bearing: latest.current.is3D ? BEARING_3D : 0,
      maxPitch: 70,
      attributionControl: { compact: true }, // atribusi © OpenStreetMap wajib tetap tampil
    });
    mapRef.current = map;

    // Kontrol zoom + kompas (visualizePitch: ikon kompas ikut miring) & skala jarak
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');

    map.on('load', () => {
      buildingLayersRef.current = ensureBuildingLayer(map);
      addRouteLayers(map);
      setMapError(null);
      setMapReady(true);
    });

    // Klik di peta -> beri tahu induk (untuk menambah titik)
    map.on('click', (event) => {
      // Klik pada pin marker (atau akhir drag) jangan dianggap sebagai klik peta baru
      if (event.originalEvent?.target?.closest?.('.map-marker, .vehicle-marker')) return;
      latest.current.onMapClick?.({ lat: event.lngLat.lat, lng: event.lngLat.lng });
    });

    // Hanya galat tingkat style (bukan satu tile yang gagal) yang dianggap peta gagal dimuat
    map.on('error', (event) => {
      console.warn('[MapView] error peta:', event.error);
      if (!event.sourceId && !event.tile && !map.isStyleLoaded()) {
        setMapError('Peta gagal dimuat. Periksa koneksi internet Anda.');
      }
    });

    return () => {
      markerObjectsRef.current.forEach((marker) => marker.remove());
      markerObjectsRef.current.clear();
      vehicleRef.current?.remove();
      vehicleRef.current = null;
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
  }, []);

  // ---------- 2) Sinkronisasi marker ----------
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const objects = markerObjectsRef.current;

    // Hapus marker yang sudah tidak ada di daftar
    const nextIds = new Set(markers.map((m) => m.id));
    for (const [id, marker] of objects) {
      if (!nextIds.has(id)) {
        marker.remove();
        objects.delete(id);
      }
    }

    // Tambah marker baru / perbarui yang sudah ada
    markers.forEach((item) => {
      let marker = objects.get(item.id);
      if (!marker) {
        const element = document.createElement('div');
        element.className = 'map-marker';
        // Ujung bawah pin berada ±24px di bawah pusat elemen -> offset ke atas agar tepat di koordinat
        marker = new maplibregl.Marker({ element, anchor: 'center', offset: [0, -24], draggable: true })
          .setLngLat([item.lng, item.lat])
          .addTo(map);
        // Setelah drag selesai, kirim koordinat baru ke induk
        marker.on('dragend', () => {
          const { lng, lat } = marker.getLngLat();
          latest.current.onMarkerDragEnd?.(item.id, { lat, lng });
        });
        objects.set(item.id, marker);
      } else {
        marker.setLngLat([item.lng, item.lat]);
      }
      renderMarkerContent(marker.getElement(), item);
    });
  }, [markers, mapReady]);

  // ---------- 3) Sinkronisasi garis rute ----------
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const features = legs.map((leg, index) => ({
      type: 'Feature',
      properties: { legIndex: index, color: leg.color },
      geometry: { type: 'LineString', coordinates: leg.coords },
    }));
    map.getSource(ROUTE_SOURCE)?.setData({ type: 'FeatureCollection', features });

    // Zoom otomatis supaya seluruh rute terlihat
    if (legs.length > 0) {
      fitToCoords(map, legs.flatMap((leg) => leg.coords));
    }
  }, [legs, mapReady]);

  // ---------- 4) Mode 2D / 3D ----------
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    // Gedung 3D tampil hanya pada mode 3D
    buildingLayersRef.current.forEach((id) => {
      if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', is3D ? 'visible' : 'none');
    });

    // Miringkan / ratakan kamera dengan animasi halus
    map.easeTo({
      pitch: is3D ? PITCH_3D : 0,
      bearing: is3D ? map.getBearing() || BEARING_3D : 0,
      duration: 900,
    });
  }, [is3D, mapReady]);

  // ---------- 5) Sorot ruas yang sedang dilewati kendaraan ----------
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !map.getLayer('rute-garis')) return;
    const opacity =
      highlightLeg == null
        ? 1
        : ['case', ['==', ['get', 'legIndex'], highlightLeg], 1, 0.35];
    map.setPaintProperty('rute-garis', 'line-opacity', opacity);
  }, [highlightLeg, mapReady, legs]);

  // ---------- 6) Kursor crosshair agar jelas bahwa peta bisa diklik ----------
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    map.getCanvas().style.cursor = activeTarget ? 'crosshair' : '';
  }, [activeTarget, mapReady]);

  // ---------- Fungsi yang dapat dipanggil induk lewat ref ----------
  useImperativeHandle(ref, () => ({
    /** Terbang ke satu lokasi (dipakai setelah memilih hasil pencarian). */
    flyTo(lat, lng) {
      mapRef.current?.flyTo({ center: [lng, lat], zoom: Math.max(mapRef.current.getZoom(), 14), duration: 1100 });
    },

    /** Zoom agar semua marker/rute terlihat. */
    fitToContent() {
      const map = mapRef.current;
      if (!map) return;
      const coords =
        legs.length > 0
          ? legs.flatMap((leg) => leg.coords)
          : markers.map((m) => [m.lng, m.lat]);
      if (coords.length === 0) return;
      if (coords.length === 1) {
        map.flyTo({ center: coords[0], zoom: 15 });
        return;
      }
      fitToCoords(map, coords);
    },

    /** Menggerakkan ikon kendaraan (dipanggil tiap frame animasi). */
    moveVehicle({ lng, lat, bearing, isFirst }) {
      const map = mapRef.current;
      if (!map) return;

      if (!vehicleRef.current) {
        vehicleRef.current = new maplibregl.Marker({
          element: createVehicleElement(),
          rotationAlignment: 'map', // ikon ikut berputar bersama peta
          pitchAlignment: 'map',    // ikon ikut "rebah" saat kamera dimiringkan
        });
      }
      const vehicle = vehicleRef.current;
      vehicle.setLngLat([lng, lat]).setRotation(bearing);
      // Marker.remove() melepas elemennya dari DOM; jika terlepas, pasang lagi ke peta
      if (!vehicle.getElement().isConnected) vehicle.addTo(map);

      // Mode "ikuti kendaraan": kamera mengikuti dan berputar searah perjalanan
      if (latest.current.followCamera) {
        if (isFirst) {
          map.easeTo({ center: [lng, lat], zoom: Math.max(map.getZoom(), 16), duration: 700 });
          followUntilRef.current = performance.now() + 750;
        } else if (performance.now() > followUntilRef.current) {
          const current = map.getBearing();
          const smoothed = current + shortestAngleDiff(current, bearing) * 0.06; // rotasi halus
          map.jumpTo({ center: [lng, lat], bearing: smoothed });
        }
      }
    },

    /** Menyembunyikan ikon kendaraan (saat simulasi direset). */
    hideVehicle() {
      vehicleRef.current?.remove();
    },
  }));

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="absolute inset-0" />
      {mapError && (
        <div className="absolute inset-x-0 top-4 z-10 mx-auto w-fit rounded-xl bg-red-600 px-4 py-2 text-sm font-medium text-white shadow-float">
          {mapError}
        </div>
      )}
    </div>
  );
});

export default MapView;
