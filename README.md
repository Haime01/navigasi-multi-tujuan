

# Navigasi Multi-Tujuan

Aplikasi web navigasi multi-tujuan (mirip fitur *multi-destination* di Grab/Gojek) untuk **Project Akhir**.
Pengguna menentukan 1 titik awal dan beberapa titik tujuan, lalu membandingkan dua cara menyusun rute:

| Mode | Cara kerja |
|------|-----------|
| **Sesuai Urutan** | Tujuan dikunjungi persis sesuai urutan daftar. |
| **Otomatis (Greedy)** | Algoritma *Nearest Neighbor*: selalu menuju titik terdekat yang belum dikunjungi. |

100% memakai layanan **gratis tanpa API key**: MapLibre GL JS + OpenFreeMap (peta & gedung 3D), OSRM Public API (routing), Nominatim (pencarian alamat).

## Cara Menjalankan

Prasyarat: **Node.js 18 atau lebih baru** ([nodejs.org](https://nodejs.org)) dan koneksi internet.

```bash
# 1. Ekstrak ZIP, lalu buka foldernya di VS Code (File > Open Folder)
# 2. Buka terminal VS Code (Ctrl + `) dan jalankan:
npm install
npm run dev
```

Browser akan terbuka otomatis di `http://localhost:5173`.

Perintah lain:

```bash
npm test          # tes otomatis algoritma Greedy, Haversine, parsing OSRM (tanpa internet)
npm run build     # build produksi ke folder dist/
npm run preview   # menjalankan hasil build
```
## Demo
[Tonton video demo di YouTube](https://youtu.be/QcVdBGgCQ04)

## Cara Memakai

1. Pilih jenis titik (**Titik Awal** / **Titik Tujuan**) di sidebar.
2. **Klik peta** atau **cari alamat** di kolom pencarian untuk menambahkan titik.
3. Seret pin untuk memindahkan lokasi; gunakan tombol ↑ ↓ untuk mengubah urutan, 🗑 untuk menghapus.
4. Pilih mode **Sesuai Urutan** atau **Otomatis (Greedy)**, lalu tekan **Hitung Rute**.
5. Lihat urutan kunjungan, jarak tiap ruas, jarak total + estimasi waktu, dan kartu **Perbandingan Efisiensi**.
6. Tekan **Simulasi Rute** untuk menjalankan kendaraan di sepanjang rute. Tombol **Mode 3D/2D** di peta mengubah kamera (pitch 60° + gedung 3D).

## Struktur Folder

```
navigasi-multi-tujuan/
├── index.html                  # Halaman HTML tunggal (titik masuk Vite)
├── package.json                # Dependensi & script npm
├── vite.config.js              # Konfigurasi Vite + plugin React
├── tailwind.config.js          # Konfigurasi Tailwind CSS
├── postcss.config.js           # PostCSS (Tailwind + autoprefixer)
├── tests/
│   └── app.test.mjs            # Tes otomatis (node:test)
└── src/
    ├── main.jsx                # Memasang <App /> ke #root
    ├── App.jsx                 # Merangkai hook + komponen (glue)
    ├── index.css               # Tailwind + gaya marker peta
    ├── constants/
    │   └── config.js           # URL layanan, warna, batas, parameter simulasi
    ├── utils/
    │   ├── greedyAlgorithm.js  # ★ Algoritma Greedy (Nearest Neighbor) + pembanding
    │   ├── haversine.js        # Rumus jarak garis lurus + matriks fallback
    │   ├── geo.js              # Bearing, jalur kumulatif, posisi simulasi, bounds
    │   └── format.js           # Format jarak, durasi, persen, nama
    ├── services/
    │   ├── routingService.js   # ★ OSRM Table & Route API + fallback Haversine
    │   └── geocodingService.js # Nominatim: pencarian & reverse geocoding
    ├── hooks/
    │   ├── useRoutePlanner.js  # ★ State titik, mode, alur perhitungan rute
    │   └── useRouteSimulation.js # Animasi kendaraan (requestAnimationFrame)
    └── components/
        ├── MapView.jsx         # ★ Peta MapLibre: marker, polyline, 3D, kendaraan
        ├── MapToolbar.jsx      # Tombol 2D/3D & pusatkan di atas peta
        ├── SidebarPanel.jsx    # Panel kontrol kiri (menyusun semua bagian)
        ├── SearchBox.jsx       # Pencarian alamat (debounce + batalkan request)
        ├── DestinationList.jsx # Daftar titik, naik/turun, hapus, reset
        ├── RouteSummary.jsx    # Urutan kunjungan, jarak ruas, total, jejak Greedy
        ├── SimulationControls.jsx # Kontrol simulasi rute
        └── ComparisonCard.jsx  # Perbandingan efisiensi dua mode
```

## Catatan Penting

- **Server publik punya batas pemakaian.** OSRM demo dan Nominatim bersifat "wajar-pakai" (Nominatim ±1 permintaan/detik). Jika OSRM tidak dapat dijangkau, aplikasi otomatis memakai **jarak garis lurus (Haversine)** dan menampilkan peringatan kuning; rute digambar sebagai garis lurus.
- **Pencarian alamat dibatasi ke Indonesia** (`GEOCODING_COUNTRY_CODES = 'id'`). Ubah/kosongkan di `src/constants/config.js` untuk pencarian global.
- **Lokasi awal peta** ada di `DEFAULT_CENTER` pada `src/constants/config.js` (format `[longitude, latitude]`). Ubah sesuai kota yang ingin ditampilkan saat demo.
- Maksimal **15 titik tujuan** (`MAX_DESTINATIONS`) agar aman bagi batas OSRM publik.
- Perbandingan efisiensi memakai **matriks jarak yang sama** untuk kedua mode, sehingga adil. Greedy adalah heuristik: jika urutan manual Anda kebetulan lebih pendek, kartu akan menampilkannya apa adanya.
- Atribusi data **© OpenStreetMap contributors** ditampilkan di peta sesuai ketentuan lisensi.

## Teknologi

React 18 · Vite 5 · Tailwind CSS 3 · Lucide React · MapLibre GL JS 4 · OpenFreeMap · OSRM · Nominatim
