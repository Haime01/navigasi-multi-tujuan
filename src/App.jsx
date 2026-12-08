/**
 * ============================================================
 *  App.jsx — Komponen akar: merangkai hook + komponen
 * ============================================================
 * Pembagian tugas:
 *   useRoutePlanner     -> state titik, mode, perhitungan Greedy & OSRM
 *   useRouteSimulation  -> animasi kendaraan di sepanjang rute
 *   SidebarPanel        -> seluruh panel kontrol
 *   MapView             -> peta MapLibre (2D/3D)
 *   MapToolbar          -> tombol 2D/3D & pusatkan
 *
 * App sendiri hanya menjadi "penghubung" (glue) antar bagian tersebut.
 */

import { useCallback, useRef, useState } from 'react';
import MapView from './components/MapView';
import MapToolbar from './components/MapToolbar';
import SidebarPanel from './components/SidebarPanel';
import { useRoutePlanner } from './hooks/useRoutePlanner';
import { useRouteSimulation } from './hooks/useRouteSimulation';

export default function App() {
  const planner = useRoutePlanner();
  const mapRef = useRef(null); // akses fungsi imperatif MapView (flyTo, moveVehicle, ...)

  const [is3D, setIs3D] = useState(true);
  const [followCamera, setFollowCamera] = useState(true);

  // Simulasi: tiap frame animasi langsung dikirim ke peta tanpa melalui state React
  const simulation = useRouteSimulation(planner.legs, {
    onFrame: (frame) => mapRef.current?.moveVehicle(frame),
    onReset: () => mapRef.current?.hideVehicle(),
  });

  // Klik peta -> tambahkan titik sesuai target input (Titik Awal / Titik Tujuan)
  const handleMapClick = useCallback(
    (coords) => planner.addPoint(planner.inputTarget, coords),
    [planner.addPoint, planner.inputTarget] // eslint-disable-line react-hooks/exhaustive-deps
  );

  // Pilih hasil pencarian -> tambahkan titik lalu terbang ke lokasinya
  const handlePlaceSelected = (place) => {
    planner.addPoint(planner.inputTarget, { lat: place.lat, lng: place.lng, name: place.name });
    mapRef.current?.flyTo(place.lat, place.lng);
  };

  return (
    <div className="flex h-full flex-col-reverse md:flex-row">
      {/* Panel kontrol: di bawah peta pada layar kecil, di kiri pada layar lebar */}
      <div className="h-[55%] shrink-0 border-t border-slate-200 md:h-full md:w-[420px] md:border-r md:border-t-0">
        <SidebarPanel
          planner={planner}
          simulation={simulation}
          followCamera={followCamera}
          onToggleFollow={() => setFollowCamera((value) => !value)}
          onPlaceSelected={handlePlaceSelected}
        />
      </div>

      {/* Peta */}
      <main className="relative min-h-0 flex-1">
        <MapView
          ref={mapRef}
          markers={planner.markers}
          legs={planner.legs}
          is3D={is3D}
          followCamera={followCamera}
          highlightLeg={simulation.hasStarted ? simulation.activeLeg : null}
          activeTarget={planner.inputTarget}
          onMapClick={handleMapClick}
          onMarkerDragEnd={planner.movePoint}
        />
        <MapToolbar
          is3D={is3D}
          onToggle3D={() => setIs3D((value) => !value)}
          onFit={() => mapRef.current?.fitToContent()}
          inputTarget={planner.inputTarget}
        />
      </main>
    </div>
  );
}
