import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateDistanceKm,
  formatCoordinate,
  formatDistanceKm,
  getGeolocationErrorMessage,
  sortCafesByDistance,
} from "../src/nearby.js";

test("Haversine calculates known distance and returns null for missing or invalid coordinates", () => {
  const distance = calculateDistanceKm(
    { latitude: 0, longitude: 0 },
    { latitude: 0, longitude: 1 },
  );
  assert.ok(Math.abs(distance - 111.195) < 0.01);
  assert.equal(calculateDistanceKm({ latitude: 0, longitude: 0 }, { latitude: null, longitude: 1 }), null);
  assert.equal(calculateDistanceKm({ latitude: 91, longitude: 0 }, { latitude: 0, longitude: 1 }), null);
});

test("cafes sort by distance with missing coordinates at the end and nearest marked", () => {
  const cafes = [
    { cafe_id: 3, latitude: null, longitude: null },
    { cafe_id: 2, latitude: 0, longitude: 2 },
    { cafe_id: 1, latitude: 0, longitude: 0.25 },
  ];
  const sorted = sortCafesByDistance(cafes, { latitude: 0, longitude: 0 });
  assert.deepEqual(sorted.map(({ cafe_id }) => cafe_id), [1, 2, 3]);
  assert.equal(sorted[0].is_nearest, true);
  assert.equal(sorted[1].is_nearest, false);
  assert.equal(sorted[2].distance_km, null);
  assert.equal(sorted[2].is_nearest, false);
  assert.deepEqual(
    sortCafesByDistance(cafes, null).map(({ cafe_id }) => cafe_id),
    [3, 2, 1],
  );
});

test("distance labels are readable and denied geolocation has a clear message", () => {
  assert.equal(formatDistanceKm(0), "0,0 km");
  assert.equal(formatDistanceKm(0.04), "< 0,1 km");
  assert.equal(formatDistanceKm(null), "Jarak belum tersedia");
  assert.match(getGeolocationErrorMessage({ code: 1 }), /Izin lokasi ditolak/);
});

test("coordinates display dynamically with six decimal places", () => {
  assert.equal(formatCoordinate(-1.23456789), "-1.234568");
  assert.equal(formatCoordinate(106.123456), "106.123456");
  assert.equal(formatCoordinate(Number.NaN), "—");
});
