/**
 * Tes otomatis untuk logika murni (tanpa browser & tanpa internet).
 * Jalankan dengan:  npm test
 *
 * Yang diuji: Haversine, algoritma Greedy, format, geometri jalur simulasi,
 * serta parsing respons OSRM dan mekanisme fallback (memakai fetch tiruan).
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { haversineDistance, buildHaversineMatrix } from '../src/utils/haversine.js';
import {
  nearestNeighborOrder,
  sequentialOrder,
  calculateOrderDistance,
  compareModes,
} from '../src/utils/greedyAlgorithm.js';
import { formatDistance, formatDuration, shortName } from '../src/utils/format.js';
import { buildPath, pointAtDistance, bearingBetween, shortestAngleDiff } from '../src/utils/geo.js';
import {
  getDistanceMatrix,
  getRoute,
  parseOsrmTable,
  parseOsrmRoute,
} from '../src/services/routingService.js';

const near = (actual, expected, tolerance) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} tidak dekat ${expected} (±${tolerance})`);

// ---------------------------------------------------------------- Haversine
test('Haversine: 1 derajat bujur di ekuator ≈ 111,2 km', () => {
  near(haversineDistance({ lat: 0, lng: 0 }, { lat: 0, lng: 1 }), 111195, 150);
});

test('Haversine: matriks simetris dengan diagonal nol', () => {
  const points = [
    { lat: -6.17, lng: 106.82 },
    { lat: -6.2, lng: 106.85 },
    { lat: -6.25, lng: 106.8 },
  ];
  const m = buildHaversineMatrix(points);
  for (let i = 0; i < 3; i++) {
    assert.equal(m[i][i], 0);
    for (let j = 0; j < 3; j++) near(m[i][j], m[j][i], 1e-6);
  }
});

// ------------------------------------------------------------------ Greedy
// Titik 0 = Start. Jarak simetris:
//   d(0,1)=10 d(0,2)=5 d(0,3)=20 d(1,2)=3 d(1,3)=4 d(2,3)=8
const M = [
  [0, 10, 5, 20],
  [10, 0, 3, 4],
  [5, 3, 0, 8],
  [20, 4, 8, 0],
];

test('Greedy: memilih tetangga terdekat secara berurutan', () => {
  const result = nearestNeighborOrder(M, 0);
  assert.deepEqual(result.order, [2, 1, 3]); // 0->2 (5), 2->1 (3), 1->3 (4)
  assert.equal(result.totalDistance, 12);
  assert.deepEqual(result.steps.map((s) => s.distance), [5, 3, 4]);
});

test('Sesuai Urutan: jarak mengikuti urutan input', () => {
  const order = sequentialOrder(3);
  assert.deepEqual(order, [1, 2, 3]);
  assert.equal(calculateOrderDistance(M, order), 10 + 3 + 8);
});

test('Perbandingan: Greedy menghemat 9 satuan (≈42,9%)', () => {
  const c = compareModes(21, 12);
  assert.equal(c.savedMeters, 9);
  near(c.savedPercent, 42.857, 0.01);
});

test('Greedy bukan jaminan optimal (contoh garis 1 dimensi)', () => {
  // Start di x=0; tujuan di x=10, x=-11, x=50
  const xs = [0, 10, -11, 50];
  const line = xs.map((a) => xs.map((b) => Math.abs(a - b)));
  const greedy = nearestNeighborOrder(line, 0);
  assert.deepEqual(greedy.order, [1, 2, 3]); // 10 -> -11 -> 50 = 10 + 21 + 61 = 92
  assert.equal(greedy.totalDistance, 92);
  assert.equal(calculateOrderDistance(line, [2, 1, 3]), 72); // -11 -> 10 -> 50 lebih pendek
});

test('Greedy: jarak sama -> indeks lebih kecil dipilih (deterministik)', () => {
  const tie = [
    [0, 5, 5],
    [5, 0, 1],
    [5, 1, 0],
  ];
  assert.deepEqual(nearestNeighborOrder(tie, 0).order, [1, 2]);
});

test('Greedy: tetap menghasilkan permutasi lengkap bila ada jarak Infinity', () => {
  const bad = [
    [0, Infinity, Infinity],
    [Infinity, 0, Infinity],
    [Infinity, Infinity, 0],
  ];
  assert.deepEqual([...nearestNeighborOrder(bad, 0).order].sort(), [1, 2]);
});

test('Greedy: satu tujuan saja', () => {
  assert.deepEqual(nearestNeighborOrder([[0, 7], [7, 0]], 0).order, [1]);
});

// ------------------------------------------------------------------ Format
test('Format jarak & durasi (lokal Indonesia)', () => {
  assert.equal(formatDistance(850), '850 m');
  assert.equal(formatDistance(2400), '2,4 km');
  assert.equal(formatDuration(720), '12 mnt');
  assert.equal(formatDuration(3900), '1 j 5 mnt');
  assert.equal(shortName('Monas, Gambir, Jakarta Pusat'), 'Monas, Gambir');
});

// --------------------------------------------------------------------- Geo
const legA = { coords: [[0, 0], [0, 0.01]] }; // ke utara ≈ 1112 m
const legB = { coords: [[0, 0.01], [0.01, 0.01]] }; // ke timur ≈ 1112 m

test('Geo: buildPath menggabungkan ruas tanpa titik ganda', () => {
  const path = buildPath([legA, legB]);
  assert.equal(path.coords.length, 3);
  near(path.total, 2224, 5);
  near(path.legEnds[0], 1112, 3);
});

test('Geo: pointAtDistance memberi ruas & arah yang benar', () => {
  const path = buildPath([legA, legB]);
  const first = pointAtDistance(path, 300);
  assert.equal(first.legIndex, 0);
  near(first.bearing, 0, 1); // utara
  const second = pointAtDistance(path, 1500);
  assert.equal(second.legIndex, 1);
  near(second.bearing, 90, 1); // timur
  const end = pointAtDistance(path, path.total);
  near(end.lng, 0.01, 1e-6);
});

test('Geo: sudut', () => {
  near(bearingBetween([0, 0], [1, 0]), 90, 0.01);
  assert.equal(shortestAngleDiff(350, 10), 20);
  assert.equal(shortestAngleDiff(10, 350), -20);
});

// -------------------------------------------------------------------- OSRM
const points = [
  { lat: -6.17, lng: 106.82 },
  { lat: -6.2, lng: 106.85 },
];

test('OSRM Table: sel null diganti Haversine', () => {
  const matrix = parseOsrmTable({ code: 'Ok', distances: [[0, null], [3000, 0]] }, points);
  assert.equal(matrix[1][0], 3000);
  assert.ok(matrix[0][1] > 4000 && matrix[0][1] < 6000);
});

test('OSRM Route: ruas dipecah dari steps & jarak per ruas dibaca', () => {
  const json = {
    code: 'Ok',
    waypoints: [{ location: [106.82, -6.17] }, { location: [106.85, -6.2] }],
    routes: [
      {
        legs: [
          {
            distance: 5200,
            duration: 600,
            steps: [
              { geometry: { coordinates: [[106.82, -6.17], [106.83, -6.18]] } },
              { geometry: { coordinates: [[106.83, -6.18], [106.85, -6.2]] } },
            ],
          },
        ],
      },
    ],
  };
  const route = parseOsrmRoute(json);
  assert.equal(route.legs.length, 1);
  assert.equal(route.legs[0].coords.length, 3); // titik kembar di sambungan step dibuang
  assert.equal(route.totalDistance, 5200);
  assert.equal(route.totalDuration, 600);
});

test('Fallback: getDistanceMatrix & getRoute memakai Haversine saat fetch gagal', async () => {
  const originalFetch = globalThis.fetch;
  const originalWarn = console.warn;
  console.warn = () => {};
  globalThis.fetch = async () => {
    throw new Error('jaringan mati');
  };
  try {
    const table = await getDistanceMatrix(points);
    assert.equal(table.source, 'haversine');
    assert.ok(table.warning);
    assert.equal(table.matrix.length, 2);

    const route = await getRoute(points);
    assert.equal(route.source, 'haversine');
    assert.equal(route.legs.length, 1);
    assert.ok(route.totalDuration > 0);
  } finally {
    globalThis.fetch = originalFetch;
    console.warn = originalWarn;
  }
});

test('OSRM Table via fetch tiruan: koordinat dikirim berformat lng,lat', async () => {
  const originalFetch = globalThis.fetch;
  let requestedUrl = '';
  globalThis.fetch = async (url) => {
    requestedUrl = String(url);
    return { ok: true, json: async () => ({ code: 'Ok', distances: [[0, 4200], [4300, 0]] }) };
  };
  try {
    const table = await getDistanceMatrix(points);
    assert.equal(table.source, 'osrm');
    assert.equal(table.matrix[0][1], 4200);
    assert.ok(requestedUrl.includes('/table/v1/driving/106.82,-6.17;106.85,-6.2'));
  } finally {
    globalThis.fetch = originalFetch;
  }
});
