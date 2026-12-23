export interface LiveVehicleMotionState {
  startLat: number;
  startLng: number;
  targetLat: number;
  targetLng: number;
  curLat: number;
  curLng: number;
  startBearing: number;
  targetBearing: number;
  curBearing: number;
  speedKmh: number;
  ignition: boolean;
  startTimeMs: number;
  durationMs: number;
  lastPacketTimeMs: number;
  avgIntervalMs: number;
  path?: [number, number][];
}

/**
 * Shortest-arc angle interpolation (e.g. 350° -> 10° turns +20° through 0°, never -340°).
 */
export function lerpAngleDeg(fromDeg: number, toDeg: number, t: number): number {
  const a = ((fromDeg % 360) + 360) % 360;
  const b = ((toDeg % 360) + 360) % 360;
  let diff = b - a;
  if (diff > 180) diff -= 360;
  if (diff < -180) diff += 360;
  return (((a + diff * Math.max(0, Math.min(1, t))) % 360) + 360) % 360;
}

export function computeBearingDeg(lat1: number, lng1: number, lat2: number, lng2: number, fallback = 0): number {
  const dLat = Math.abs(lat2 - lat1);
  const dLng = Math.abs(lng2 - lng1);
  if (dLat < 0.000012 && dLng < 0.000012) return fallback;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const y = Math.sin(toRad(lng2 - lng1)) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lng2 - lng1));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/**
 * Measures adaptive packet interval with EMA smoothing (clamp 1.5s .. 25s)
 * so animation duration automatically matches the server's real packet cadence.
 */
export function nextAdaptiveDuration(prevAvgMs: number, measuredDeltaMs: number): { avgMs: number; durationMs: number } {
  const clampedDelta = Math.max(1500, Math.min(25000, measuredDeltaMs));
  const avgMs = prevAvgMs > 0 ? prevAvgMs * 0.65 + clampedDelta * 0.35 : clampedDelta;
  // Slightly overlap (+8%) so the marker is still gliding smoothly as the next packet arrives
  const durationMs = Math.round(avgMs * 1.08);
  return { avgMs, durationMs };
}

/**
 * Projects a GPS coordinate forward along `bearingDeg` by `distanceMeters`.
 */
export function projectPoint(lat: number, lng: number, bearingDeg: number, distanceMeters: number): [number, number] {
  if (distanceMeters <= 0) return [lat, lng];
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const brng = toRad(bearingDeg);
  const lat1 = toRad(lat);
  const lng1 = toRad(lng);
  const dR = distanceMeters / R;

  const lat2 = Math.asin(Math.sin(lat1) * Math.cos(dR) + Math.cos(lat1) * Math.sin(dR) * Math.cos(brng));
  const lng2 =
    lng1 +
    Math.atan2(
      Math.sin(brng) * Math.sin(dR) * Math.cos(lat1),
      Math.cos(dR) - Math.sin(lat1) * Math.sin(lat2),
    );
  return [toDeg(lat2), toDeg(lng2)];
}

/**
 * Evaluates a vehicle's continuous 60fps position & bearing at `nowMs`:
 * - For 0 <= t <= 1: glides smoothly along `path` (or linear start->target).
 * - For t > 1 (waiting for next packet): applies damped Dead-Reckoning along `targetBearing`
 *   if moving (`speedKmh > 3 && ignition`), capped at 8s / 75m so there is zero freeze and zero jump!
 */
export function stepLiveVehicleMotion(
  state: LiveVehicleMotionState,
  nowMs: number,
): { lat: number; lng: number; bearing: number; active: boolean } {
  const elapsed = Math.max(0, nowMs - state.startTimeMs);
  const dur = Math.max(500, state.durationMs);
  const t = elapsed / dur;

  if (t <= 1) {
    let lat = state.startLat + (state.targetLat - state.startLat) * t;
    let lng = state.startLng + (state.targetLng - state.startLng) * t;
    let bearing = lerpAngleDeg(state.startBearing, state.targetBearing, Math.min(1, t * 1.4));

    if (state.path && state.path.length >= 2) {
      const segTotal = state.path.length - 1;
      const exactIdx = t * segTotal;
      const idx = Math.min(segTotal - 1, Math.floor(exactIdx));
      const localT = exactIdx - idx;
      const pA = state.path[idx];
      const pB = state.path[idx + 1];
      lat = pA[0] + (pB[0] - pA[0]) * localT;
      lng = pA[1] + (pB[1] - pA[1]) * localT;
      bearing = computeBearingDeg(pA[0], pA[1], pB[0], pB[1], state.targetBearing);
    }

    state.curLat = lat;
    state.curLng = lng;
    state.curBearing = bearing;
    return { lat, lng, bearing, active: true };
  }

  // t > 1: Dead-Reckoning continuation while waiting for next packet
  if (state.ignition && state.speedKmh > 3) {
    const extraSec = Math.min(8, (elapsed - dur) / 1000);
    if (extraSec < 8) {
      const dampedMetersPerSec = (state.speedKmh / 3.6) * 0.55;
      const extrapMeters = Math.min(75, dampedMetersPerSec * extraSec);
      const [eLat, eLng] = projectPoint(state.targetLat, state.targetLng, state.targetBearing, extrapMeters);
      state.curLat = eLat;
      state.curLng = eLng;
      state.curBearing = state.targetBearing;
      return { lat: eLat, lng: eLng, bearing: state.targetBearing, active: true };
    }
  }

  state.curLat = state.targetLat;
  state.curLng = state.targetLng;
  state.curBearing = state.targetBearing;
  return { lat: state.targetLat, lng: state.targetLng, bearing: state.targetBearing, active: false };
}
