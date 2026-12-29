import assert from 'node:assert/strict';
import {
  classifyLivePacket,
  lerpAngleDeg,
  computeBearingDeg,
  computeLookAheadBearing,
  nextAdaptiveDuration,
  stepLiveVehicleMotion,
} from './live-motion';
import {
  filterGpsJitter,
  catmullRomSpline,
  validateMatchedLeg,
  snapPointToPath,
} from './smart-trace-reasoner';

// 1. Shortest-arc heading interpolation (350° -> 10° must pass through 0°, never -340°)
const midAngle = lerpAngleDeg(350, 10, 0.5);
assert.equal(Math.round(midAngle), 0, '350->10 midpoint should be 0°');

// 2. Adaptive packet interval matching
const d1 = nextAdaptiveDuration(0, 10000);
assert.equal(d1.avgMs, 10000);
assert.equal(d1.durationMs, 10800, 'duration should slightly overlap packet interval');
const d2 = nextAdaptiveDuration(d1.avgMs, 12000);
assert.ok(d2.avgMs > 10000 && d2.avgMs < 12000, 'EMA should adapt smoothly');

// 3. Continuous Smooth Motion (zero jump across packet boundary, holds accurately at target)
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
  lastTimestampMs: 1700000010000,
  lastRawLat: 33.5741,
  lastRawLng: -7.5898,
};

// 3b. Stale & duplicate packet classification (prevents polling vs WS backward jumps)
assert.equal(classifyLivePacket(st, 33.5731, -7.5898, 1700000005000), 'stale', 'Older timestamp must be dropped');
assert.equal(classifyLivePacket(st, 33.5741, -7.5898, 1700000010000), 'duplicate', 'Same coords must be duplicate');
assert.equal(classifyLivePacket(st, 33.5750, -7.5898, 1700000020000), 'accept', 'Newer coords must be accepted');

const atMid = stepLiveVehicleMotion(st, 5000);
assert.ok(atMid.lat > 33.5735 && atMid.lat < 33.5737, 'Midpoint should be halfway');
assert.equal(atMid.active, true);

// At t >= 1: holds accurately at the true GPS target without drifting off-road
const atEnd = stepLiveVehicleMotion(st, 12000);
assert.equal(atEnd.lat, 33.5741, 'Should hold accurately at target GPS coordinate');
assert.equal(atEnd.active, false);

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

// 5. Look-ahead bearing ignores <8m micro-noise & smoothly tracks roundabout curves
const curvePts: [number, number][] = [
  [33.5731, -7.5898],
  [33.57314, -7.58979], // 4.5m micro step
  [33.57322, -7.58970], // curving East-Northeast around roundabout
  [33.57325, -7.58955], // >16m East
];
const brgCurve = computeLookAheadBearing(curvePts, 0, curvePts[0][0], curvePts[0][1], 16, 8, 0);
assert.ok(brgCurve > 30 && brgCurve < 90, `Look-ahead bearing should anticipate curve (${brgCurve})`);

const jitterPts: [number, number][] = [
  [33.5731, -7.5898],
  [33.57312, -7.58982], // <8m jitter
];
const brgJitter = computeLookAheadBearing(jitterPts, 0, jitterPts[0][0], jitterPts[0][1], 16, 8, 125);
assert.equal(brgJitter, 125, 'Should hold fallback bearing when total look-ahead < 8m');

// 6. Filter removes 1-point GPS glitch bounce (out >30m and back)
const bounced = filterGpsJitter([
  { latitude: 33.5731, longitude: -7.5898, speed: 30 },
  { latitude: 33.5736, longitude: -7.5898, speed: 30 }, // 55m spike out
  { latitude: 33.57312, longitude: -7.58981, speed: 30 }, // returns right back near start
  { latitude: 33.5740, longitude: -7.5890, speed: 35 },
]);
assert.equal(bounced.length, 3, 'Should drop isolated 1-point GPS glitch bounce');

// 7. Guardrail PASSES genuine roundabout arc (smooth 90-degree curve, ratio ~1.5x)
const pRoundA: [number, number] = [33.5730, -7.5898];
const pRoundB: [number, number] = [33.5734, -7.5894];
const roundaboutArc: [number, number][] = [
  [33.5730, -7.5898],
  [33.57322, -7.58978],
  [33.57336, -7.58964],
  [33.5734, -7.5894],
];
const roundCheck = validateMatchedLeg(pRoundA, pRoundB, roundaboutArc);
assert.equal(roundCheck.valid, true, `Genuine roundabout arc must pass guardrail (${roundCheck.reason})`);

// 8. Guardrail REJECTS fake around-the-block one-way detour (e.g. DECO SAMIR square loop!)
const fakeBlockDetour: [number, number][] = [
  [33.5730, -7.5898],
  [33.5730, -7.5880], // 165m East
  [33.5745, -7.5880], // 165m North
  [33.5745, -7.5898], // 165m West
  [33.5734, -7.5894], // returns near B (total ~620m for 55m direct!)
];
const detourCheck = validateMatchedLeg(pRoundA, pRoundB, fakeBlockDetour);
assert.equal(detourCheck.valid, false, 'Fake around-the-block one-way detour MUST be rejected');

// 9. snapPointToPath pulls building-offset pin (<45m) neatly onto asphalt road
const snappedPin = snapPointToPath(33.57325, -7.58960, roundaboutArc, 45);
assert.deepEqual(snappedPin, [33.57336, -7.58964], 'Pin within 45m should snap onto matched road vertex');

console.log('✅ All 9 SmartTraceReasoner, Guarded Map-Matching & Continuous Live Motion tests passed!');
