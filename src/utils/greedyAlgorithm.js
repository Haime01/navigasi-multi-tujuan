/**
 * ============================================================
 *  greedyAlgorithm.js — Algoritma Greedy (Nearest Neighbor)
 * ============================================================
 *
 * KONVENSI INDEKS (penting untuk dijelaskan saat presentasi):
 *   Daftar titik = [Start, Tujuan1, Tujuan2, ..., TujuanN]
 *   - indeks 0     -> Titik Awal (Start)
 *   - indeks 1..N  -> Titik Tujuan
 *   matrix[i][j]   -> jarak (meter) dari titik i ke titik j
 *
 * Semua fungsi di file ini adalah fungsi MURNI (pure function):
 * tidak memanggil API, tidak menyentuh React — sehingga mudah diuji & dijelaskan.
 */

/**
 * Urutan "Sesuai Urutan" (Mode 1): tujuan dikunjungi persis seperti daftar input.
 * @param {number} destinationCount jumlah titik tujuan (N)
 * @returns {number[]} [1, 2, ..., N]
 */
export function sequentialOrder(destinationCount) {
  return Array.from({ length: destinationCount }, (_, i) => i + 1);
}

/**
 * Menjumlahkan jarak sebuah urutan kunjungan, dimulai dari titik awal (indeks 0).
 * Contoh: order = [2, 1, 3]  ->  d(0,2) + d(2,1) + d(1,3)
 * @param {number[][]} matrix matriks jarak
 * @param {number[]} order urutan indeks tujuan (tanpa Start)
 * @returns {number} total jarak (meter)
 */
export function calculateOrderDistance(matrix, order, startIndex = 0) {
  let total = 0;
  let current = startIndex;
  for (const next of order) {
    total += matrix[current][next];
    current = next;
  }
  return total;
}

/**
 * ALGORITMA GREEDY — NEAREST NEIGHBOR (Tetangga Terdekat)
 * --------------------------------------------------------
 * Ide: di setiap langkah ambil keputusan yang TERLIHAT terbaik saat ini
 * (lokal), yaitu pergi ke titik yang belum dikunjungi dengan jarak terdekat.
 *
 * Langkah-langkah:
 *   1. Posisi sekarang = Titik Awal; tandai Start sebagai sudah dikunjungi.
 *   2. Dari posisi sekarang, cek SEMUA titik yang belum dikunjungi,
 *      pilih yang jaraknya paling kecil.
 *   3. Pindah ke titik itu, tandai dikunjungi, catat jaraknya.
 *   4. Ulangi langkah 2-3 sampai semua tujuan habis.
 *
 * Kompleksitas:
 *   - Waktu  : O(n²)  -> n-1 langkah, tiap langkah memindai maksimal n kandidat
 *   - Memori : O(n)   -> array visited + array hasil (matriks jarak sudah tersedia)
 *   (n = jumlah titik termasuk Start)
 *
 * Keterbatasan: Greedy TIDAK menjamin rute terpendek global (itu masalah TSP yang NP-hard),
 * karena keputusan lokal terbaik belum tentu terbaik secara keseluruhan.
 *
 * @param {number[][]} matrix matriks jarak (n x n)
 * @param {number} [startIndex=0] indeks titik awal
 * @returns {{
 *   order: number[],
 *   steps: Array<{from:number,to:number,distance:number}>,
 *   totalDistance: number
 * }}
 *   - order        : urutan indeks tujuan yang dikunjungi (tanpa Start)
 *   - steps        : jejak keputusan tiap langkah (berguna untuk penjelasan/visualisasi)
 *   - totalDistance: total jarak seluruh langkah
 */
export function nearestNeighborOrder(matrix, startIndex = 0) {
  const n = matrix.length;
  const visited = new Array(n).fill(false);
  visited[startIndex] = true; // Start tidak perlu dikunjungi lagi

  const order = [];
  const steps = [];
  let current = startIndex;
  let totalDistance = 0;

  // Dibutuhkan (n - 1) langkah karena Start sudah dianggap dikunjungi
  for (let step = 0; step < n - 1; step++) {
    let nearest = -1;
    let nearestDistance = Infinity;

    // Pindai semua titik yang belum dikunjungi, cari jarak minimum dari posisi sekarang
    for (let candidate = 0; candidate < n; candidate++) {
      if (visited[candidate]) continue;

      const distance = matrix[current][candidate];
      // Tanda "<" (bukan "<=") => jika ada jarak sama, titik dengan indeks lebih kecil menang
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = candidate;
      }
    }

    // Pengaman: jika semua jarak tidak valid (Infinity/NaN), ambil titik pertama yang tersisa
    if (nearest === -1) {
      nearest = visited.findIndex((v) => !v);
      nearestDistance = Number.isFinite(matrix[current][nearest])
        ? matrix[current][nearest]
        : 0;
    }

    visited[nearest] = true;
    order.push(nearest);
    steps.push({ from: current, to: nearest, distance: nearestDistance });
    totalDistance += nearestDistance;
    current = nearest; // titik terpilih menjadi posisi sekarang untuk iterasi berikutnya
  }

  return { order, steps, totalDistance };
}

/**
 * Membandingkan dua mode (Sesuai Urutan vs Greedy) berdasarkan total jarak.
 * @returns {{
 *   sequentialTotal:number, greedyTotal:number,
 *   savedMeters:number, savedPercent:number
 * }} savedMeters > 0 artinya Greedy lebih hemat; < 0 artinya urutan manual lebih pendek
 */
export function compareModes(sequentialTotal, greedyTotal) {
  const savedMeters = sequentialTotal - greedyTotal;
  const savedPercent = sequentialTotal > 0 ? (savedMeters / sequentialTotal) * 100 : 0;
  return { sequentialTotal, greedyTotal, savedMeters, savedPercent };
}
