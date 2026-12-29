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
  lastTimestampMs?: number;
  lastRawLat?: number;
  lastRawLng?: number;
  path?: [number, number][];
}

/**
 * Prevents HTTP polling vs WebSocket races from causing backward jumps or stuttering:
 * - 'stale': incoming GPS timestamp is strictly older than last accepted packet -> DROP
 * - 'duplicate': same timestamp OR same coordinates (<0.5m) with no newer timestamp -> SKIP motion reset
 * - 'accept': genuinely new GPS position -> animate smoothly
 */
export function classifyLivePacket(
  prev: LiveVehicleMotionState | undefined,
  nextLat: number,
  nextLng: number,
  nextTimestampMs: number,
): 'accept' | 'duplicate' | 'stale' {
  if (!prev) return 'accept';
  const prevTs = prev.lastTimestampMs ?? 0;
  if (nextTimestampMs > 0 && prevTs > 0 && nextTimestampMs < prevTs - 500) {
    return 'stale';
  }
  const rawLat = prev.lastRawLat ?? prev.targetLat;
  const rawLng = prev.lastRawLng ?? prev.targetLng;
  const rawDistM = haversineDistanceMeters(rawLat, rawLng, nextLat, nextLng);
  if (rawDistM < 0.5) {
    return 'duplicate';
  }
  if (nextTimestampMs > 0 && prevTs > 0 && nextTimestampMs === prevTs) {
    return 'duplicate';
  }
  return 'accept';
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

export function haversineDistanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function computeBearingDeg(lat1: number, lng1: number, lat2: number, lng2: number, fallback = 0): number {
  const distM = haversineDistanceMeters(lat1, lng1, lat2, lng2);
  if (distM < 4) return fallback;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const y = Math.sin(toRad(lng2 - lng1)) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lng2 - lng1));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/**
 * Spatial look-ahead bearing along a polyline path:
 * Accumulates forward path vertices until >= minLookAheadM (default 16m),
 * guaranteeing smooth turning around roundabouts & corners while ignoring < minTurnDistM micro-noise.
 */
export function computeLookAheadBearing(
  path: [number, number][],
  startSegIdx: number,
  fromLat: number,
  fromLng: number,
  minLookAheadM = 16,
  minTurnDistM = 8,
  fallback = 0,
): number {
  if (!path || path.length === 0) return fallback;
  const maxIdx = path.length - 1;
  let targetIdx = Math.min(maxIdx, Math.max(0, startSegIdx + 1));
  let distM = haversineDistanceMeters(fromLat, fromLng, path[targetIdx][0], path[targetIdx][1]);

  while (targetIdx < maxIdx && distM < minLookAheadM) {
    targetIdx += 1;
    distM = haversineDistanceMeters(fromLat, fromLng, path[targetIdx][0], path[targetIdx][1]);
  }

  if (distM < minTurnDistM) return fallback;
  return computeBearingDeg(fromLat, fromLng, path[targetIdx][0], path[targetIdx][1], fallback);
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
 * - For 0 <= t <= 1: glides smoothly from start -> target along the real GPS segment.
 * - For t > 1: holds smoothly at the true GPS coordinate (no blind off-road projection!)
 *   until the next real GPS packet arrives.
 */
export function stepLiveVehicleMotion(
  state: LiveVehicleMotionState,
  nowMs: number,
): { lat: number; lng: number; bearing: number; active: boolean } {
  const elapsed = Math.max(0, nowMs - state.startTimeMs);
  const dur = Math.max(800, state.durationMs);
  const t = Math.min(1, elapsed / dur);

  if (t < 1) {
    const lat = state.startLat + (state.targetLat - state.startLat) * t;
    const lng = state.startLng + (state.targetLng - state.startLng) * t;
    const bearing = lerpAngleDeg(state.startBearing, state.targetBearing, Math.min(1, t * 1.5));

    state.curLat = lat;
    state.curLng = lng;
    state.curBearing = bearing;
    return { lat, lng, bearing, active: true };
  }

  state.curLat = state.targetLat;
  state.curLng = state.targetLng;
  state.curBearing = state.targetBearing;
  return { lat: state.targetLat, lng: state.targetLng, bearing: state.targetBearing, active: false };
}
