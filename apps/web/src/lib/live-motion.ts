export interface LiveVehicleMotionState {
  startLat: number;
  startLng: number;
  targetLat: number;
  targetLng: number;
  curLat: number;
  curLng: number;
  startBearing: number;
  targetBearing: number;
  curBearing: number; // Continuous unwrapped degrees (prevents 359° -> 0° spin!)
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
 * Prevents HTTP polling vs WebSocket races and GPS glitches from causing backward jumps or wild zigzags:
 * - 'stale': incoming GPS timestamp is strictly older than last accepted packet OR impossible GPS spike -> DROP
 * - 'duplicate': same timestamp OR same coordinates (<0.5m) -> SKIP motion reset
 * - 'accept': genuinely new GPS position -> animate smoothly
 */
export function classifyLivePacket(
  prev: LiveVehicleMotionState | undefined,
  nextLat: number,
  nextLng: number,
  nextTimestampMs: number,
  reportedSpeedKmh?: number,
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
  // Reject impossible GPS multipath spikes (e.g. >120m jump in <2s while reported speed < 35 km/h)
  if (nextTimestampMs > 0 && prevTs > 0 && reportedSpeedKmh !== undefined) {
    const dtSec = (nextTimestampMs - prevTs) / 1000;
    if (dtSec > 0 && dtSec < 12) {
      const impliedKmh = (rawDistM / dtSec) * 3.6;
      if (impliedKmh > 230 && reportedSpeedKmh < 60 && rawDistM < 4000) {
        return 'stale';
      }
    }
  }
  return 'accept';
}

/**
 * Shortest-arc angle interpolation returning continuous unwrapped angle
 * so crossing North (359° <-> 1°) NEVER spins 358° backwards.
 */
export function lerpAngleDeg(fromDeg: number, toDeg: number, t: number): number {
  const curMod = ((fromDeg % 360) + 360) % 360;
  const tgtMod = ((toDeg % 360) + 360) % 360;
  let diff = tgtMod - curMod;
  if (diff > 180) diff -= 360;
  if (diff < -180) diff += 360;
  return fromDeg + diff * Math.max(0, Math.min(1, t));
}

/**
 * Rate-limited continuous unwrapped steering for realistic vehicle turning in both Live & Replay.
 */
export function smoothHeadingUnwrapped(
  currentUnwrapped: number,
  targetDeg360: number,
  dtSec: number,
  maxDegPerSec = 135,
  responseRate = 7.5,
): number {
  const curMod = ((currentUnwrapped % 360) + 360) % 360;
  const tgtMod = ((targetDeg360 % 360) + 360) % 360;
  let delta = tgtMod - curMod;
  if (delta > 180) delta -= 360;
  if (delta < -180) delta += 360;
  if (Math.abs(delta) < 0.4) return currentUnwrapped;
  const alpha = 1 - Math.exp(-Math.max(0.001, dtSec) * responseRate);
  const maxStep = Math.max(1, maxDegPerSec * Math.max(0.001, dtSec));
  const step = Math.max(-maxStep, Math.min(maxStep, delta * alpha));
  return currentUnwrapped + step;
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
  if (distM < 3) return fallback;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const y = Math.sin(toRad(lng2 - lng1)) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lng2 - lng1));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/**
 * Symmetric road-tangent heading along a polyline:
 * Walks 3m backward and 6.5m forward along the asphalt so roundabouts & 90° street corners
 * steer tangentially along the road instead of cutting across corners.
 */
export function computeSymmetricTangentBearing(
  path: [number, number][],
  segIdx: number,
  lat: number,
  lng: number,
  fallback = 0,
): number {
  if (!path || path.length < 2) return fallback;
  let fLat = lat;
  let fLng = lng;
  let fAcc = 0;
  let fi = Math.max(0, Math.min(path.length - 2, segIdx));
  let pLat = lat;
  let pLng = lng;
  while (fi < path.length - 1 && fAcc < 6.5) {
    const nLat = path[fi + 1][0];
    const nLng = path[fi + 1][1];
    const d = haversineDistanceMeters(pLat, pLng, nLat, nLng);
    if (fAcc + d >= 6.5 && d > 0.01) {
      const frac = (6.5 - fAcc) / d;
      fLat = pLat + (nLat - pLat) * frac;
      fLng = pLng + (nLng - pLng) * frac;
      fAcc = 6.5;
      break;
    }
    fAcc += d;
    pLat = nLat;
    pLng = nLng;
    fLat = nLat;
    fLng = nLng;
    fi += 1;
  }

  let bLat = lat;
  let bLng = lng;
  let bAcc = 0;
  let bi = Math.max(0, Math.min(path.length - 1, segIdx));
  pLat = lat;
  pLng = lng;
  while (bi >= 0 && bAcc < 3.0) {
    const prevLat = path[bi][0];
    const prevLng = path[bi][1];
    const d = haversineDistanceMeters(pLat, pLng, prevLat, prevLng);
    if (bAcc + d >= 3.0 && d > 0.01) {
      const frac = (3.0 - bAcc) / d;
      bLat = pLat + (prevLat - pLat) * frac;
      bLng = pLng + (prevLng - pLng) * frac;
      bAcc = 3.0;
      break;
    }
    bAcc += d;
    pLat = prevLat;
    pLng = prevLng;
    bLat = prevLat;
    bLng = prevLng;
    bi -= 1;
  }

  if (haversineDistanceMeters(bLat, bLng, fLat, fLng) < 1.5) return fallback;
  return computeBearingDeg(bLat, bLng, fLat, fLng, fallback);
}

/**
 * Spatial look-ahead bearing along a polyline path (kept for backwards compatibility).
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
 * Measures adaptive packet interval with EMA smoothing (clamp 1.5s .. 32s)
 * so 20-30s GPS box reporting intervals glide continuously without racing & freezing!
 */
export function nextAdaptiveDuration(prevAvgMs: number, measuredDeltaMs: number): { avgMs: number; durationMs: number } {
  const clampedDelta = Math.max(1500, Math.min(32000, measuredDeltaMs));
  const avgMs = prevAvgMs > 0 ? prevAvgMs * 0.55 + clampedDelta * 0.45 : clampedDelta;
  const durationMs = Math.round(Math.min(32000, Math.max(1500, avgMs * 1.02)));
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
 * Evaluates a vehicle's continuous 60fps position & unwrapped bearing at `nowMs`:
 * - If `state.path` (>=2 road-snapped vertices) is present, glides smoothly along the real road curve
 *   by arc-length and steers tangentially around roundabouts & corners!
 * - Otherwise glides smoothly from start -> target along the real GPS segment.
 */
export function stepLiveVehicleMotion(
  state: LiveVehicleMotionState,
  nowMs: number,
): { lat: number; lng: number; bearing: number; active: boolean } {
  const elapsed = Math.max(0, nowMs - state.startTimeMs);
  const dur = Math.max(800, state.durationMs);
  const t = Math.min(1, elapsed / dur);

  if (t < 1) {
    if (state.path && state.path.length >= 2) {
      // Arc-length interpolation along road-snapped polyline
      const pts = state.path;
      let totalLen = 0;
      const segLens: number[] = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const d = haversineDistanceMeters(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
        segLens.push(d);
        totalLen += d;
      }
      if (totalLen > 0.5) {
        let targetDist = totalLen * t;
        let segIdx = 0;
        while (segIdx < segLens.length - 1 && targetDist > segLens[segIdx]) {
          targetDist -= segLens[segIdx];
          segIdx++;
        }
        const segLen = Math.max(0.01, segLens[segIdx]);
        const frac = Math.min(1, Math.max(0, targetDist / segLen));
        const a = pts[segIdx];
        const b = pts[segIdx + 1];
        const lat = a[0] + (b[0] - a[0]) * frac;
        const lng = a[1] + (b[1] - a[1]) * frac;
        const tanBrg = computeSymmetricTangentBearing(pts, segIdx, lat, lng, state.curBearing);
        const bearing = smoothHeadingUnwrapped(state.curBearing, tanBrg, 0.016, 130, 8);
        state.curLat = lat;
        state.curLng = lng;
        state.curBearing = bearing;
        return { lat, lng, bearing, active: true };
      }
    }

    const lat = state.startLat + (state.targetLat - state.startLat) * t;
    const lng = state.startLng + (state.targetLng - state.startLng) * t;
    const bearing = lerpAngleDeg(state.startBearing, state.targetBearing, Math.min(1, t * 1.8));

    state.curLat = lat;
    state.curLng = lng;
    state.curBearing = bearing;
    return { lat, lng, bearing, active: true };
  }

  const finalBearing = lerpAngleDeg(state.startBearing, state.targetBearing, 1);
  state.curLat = state.targetLat;
  state.curLng = state.targetLng;
  state.curBearing = finalBearing;
  return { lat: state.targetLat, lng: state.targetLng, bearing: finalBearing, active: false };
}
