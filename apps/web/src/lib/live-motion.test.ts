import assert from 'node:assert/strict';
import {
  lerpAngleDeg,
  computeBearingDeg,
  nextAdaptiveDuration,
  stepLiveVehicleMotion,
} from './live-motion';
import { filterGpsJitter, catmullRomSpline } from './smart-trace-reasoner';

// 1. Shortest-arc heading interpolation (350° -> 10° must pass through 0°, never -340°)
const midAngle = lerpAngleDeg(350, 10, 0.5);
assert.equal(Math.round(midAngle), 0, '350->10 midpoint should be 0°');

// 2. Adaptive packet interval matching
const d1 = nextAdaptiveDuration(0, 10000);
assert.equal(d1.avgMs, 10000);
assert.equal(d1.durationMs, 10800, 'duration should slightly overlap packet interval');
const d2 = nextAdaptiveDuration(d1.avgMs, 12000);
assert.ok(d2.avgMs > 10000 && d2.avgMs < 12000, 'EMA should adapt smoothly');

// 3. Continuous Dead-Reckoning motion (zero stop, zero jump across packet boundary)
const st = {
  startLat: 33.5731,
  startLng: -7.5898,
  targetLat: 33.5741,
  targetLng: -7.5898,
  curLat: 33.5731,
  curLng: -7.5898,
  startBearing: 0,
  targetBearing: 0,
  curBearing: 0,
  speedKmh: 50,
  ignition: true,
  startTimeMs: 0,
  durationMs: 10000,
  lastPacketTimeMs: 0,
  avgIntervalMs: 10000,
};

const atMid = stepLiveVehicleMotion(st, 5000);
assert.ok(atMid.lat > 33.5735 && atMid.lat < 33.5737, 'Midpoint should be halfway');
assert.equal(atMid.active, true);

// At t = 1.2 (12s, next packet delayed by 2s): vehicle must keep gliding forward smoothly!
const atDelayed = stepLiveVehicleMotion(st, 12000);
assert.ok(atDelayed.lat > 33.5741, 'Dead-reckoning should continue gliding forward while awaiting packet');
assert.equal(atDelayed.active, true);

// 4. GPS Jitter Filter (< 5m stationary drift removed) + Catmull-Rom Spline curve
const jittered = [
  { latitude: 33.5731, longitude: -7.5898, speed: 0 },
  { latitude: 33.57311, longitude: -7.58981, speed: 0 }, // < 5m stationary drift
  { latitude: 33.5745, longitude: -7.5880, speed: 45 },
  { latitude: 33.5760, longitude: -7.5895, speed: 48 },
];
const filtered = filterGpsJitter(jittered);
assert.equal(filtered.length, 3, 'Should drop <5m stationary jitter');

const curved = catmullRomSpline(
  filtered.map((p) => [p.latitude, p.longitude] as [number, number]),
  4,
);
assert.ok(curved.length > filtered.length, 'Spline should subdivide into smooth curve points');

console.log('✅ All 4 SmartTraceReasoner & Continuous Live Motion tests passed!');
