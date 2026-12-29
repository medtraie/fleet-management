/**
 * Unified Native Bridge for SFTM Driver (Capacitor 6 iOS / Android + Web PWA fallback).
 * Works with zero extra runtime dependencies inside Next.js by accessing window.Capacitor.Plugins
 * when running inside the native iOS/Android shell, and gracefully falling back to Web APIs in browsers.
 */

export type NativePlatform = 'ios' | 'android' | 'web';

function getCap(): any {
  if (typeof window === 'undefined') return null;
  return (window as any).Capacitor || null;
}

export function isNativeApp(): boolean {
  const cap = getCap();
  try {
    return Boolean(cap?.isNativePlatform?.());
  } catch {
    return false;
  }
}

export function getNativePlatform(): NativePlatform {
  const cap = getCap();
  try {
    const p = cap?.getPlatform?.();
    if (p === 'ios' || p === 'android') return p;
  } catch {}
  return 'web';
}

export async function initNativeShell(): Promise<void> {
  const cap = getCap();
  if (!cap?.isNativePlatform?.()) return;
  try {
    await cap.Plugins?.StatusBar?.setStyle?.({ style: 'DARK' });
    await cap.Plugins?.StatusBar?.setBackgroundColor?.({ color: '#090d16' });
  } catch {}
  try {
    await cap.Plugins?.SplashScreen?.hide?.();
  } catch {}
}

export async function triggerHaptic(
  kind: 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error' = 'light',
): Promise<void> {
  const cap = getCap();
  try {
    if (cap?.Plugins?.Haptics) {
      if (kind === 'success' || kind === 'warning' || kind === 'error') {
        await cap.Plugins.Haptics.notification({ type: kind.toUpperCase() });
      } else {
        await cap.Plugins.Haptics.impact({ style: kind.toUpperCase() });
      }
      return;
    }
  } catch {}
  // Web fallback vibration on Android Chrome
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(kind === 'error' || kind === 'heavy' ? [60, 40, 60] : 20);
    }
  } catch {}
}

/**
 * Captures a compressed JPEG photo using the native iOS/Android camera if available.
 * Returns a data URL (`data:image/jpeg;base64,...`) or null if running on Web (use <input type="file">).
 */
export async function captureNativePhoto(): Promise<string | null> {
  const cap = getCap();
  if (!cap?.isNativePlatform?.() || !cap?.Plugins?.Camera?.getPhoto) return null;
  try {
    const img = await cap.Plugins.Camera.getPhoto({
      quality: 75,
      allowEditing: false,
      resultType: 'dataUrl',
      source: 'CAMERA',
      width: 1280,
    });
    return img?.dataUrl || null;
  } catch {
    return null;
  }
}

export interface NativePosition {
  lat: number;
  lng: number;
  speedKmh: number;
  heading: number;
  accuracy: number;
}

/**
 * One-shot high-accuracy GPS lookup using Capacitor Geolocation on iOS/Android (avoids WebChromeClient issues)
 * with graceful fallback to browser Geolocation on Web.
 */
export async function getNativeCurrentPosition(): Promise<NativePosition | null> {
  const cap = getCap();
  if (cap?.isNativePlatform?.() && cap?.Plugins?.Geolocation?.getCurrentPosition) {
    try {
      await cap.Plugins.Geolocation.requestPermissions?.().catch(() => {});
      const pos = await cap.Plugins.Geolocation.getCurrentPosition({
        enableHighAccuracy: true,
        timeout: 10000,
      });
      if (pos?.coords) {
        return {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          speedKmh: Math.max(0, Math.round((pos.coords.speed || 0) * 3.6)),
          heading: Math.round(pos.coords.heading || 0),
          accuracy: Math.round(pos.coords.accuracy || 0),
        };
      }
    } catch {
      return null;
    }
    return null;
  }

  if (typeof navigator === 'undefined' || !navigator.geolocation) return null;
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          speedKmh: Math.max(0, Math.round((pos.coords.speed || 0) * 3.6)),
          heading: Math.round(pos.coords.heading || 0),
          accuracy: Math.round(pos.coords.accuracy || 0),
        }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  });
}

/**
 * Watches high-accuracy GPS position using native Capacitor Geolocation when inside iOS/Android,
 * or standard browser Geolocation API on Web PWA. Returns a cleanup function.
 */
export function watchNativePosition(
  onPosition: (pos: NativePosition) => void,
  onError?: (err: any) => void,
): () => void {
  const cap = getCap();
  if (cap?.isNativePlatform?.() && cap?.Plugins?.Geolocation?.watchPosition) {
    let watchIdPromise: Promise<string> | null = null;
    try {
      watchIdPromise = cap.Plugins.Geolocation.watchPosition(
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 3000 },
        (pos: any, err: any) => {
          if (err) {
            onError?.(err);
            return;
          }
          if (!pos?.coords) return;
          onPosition({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            speedKmh: Math.max(0, Math.round((pos.coords.speed || 0) * 3.6)),
            heading: Math.round(pos.coords.heading || 0),
            accuracy: Math.round(pos.coords.accuracy || 0),
          });
        },
      );
    } catch (e) {
      onError?.(e);
    }
    return () => {
      watchIdPromise
        ?.then((id) => {
          if (id) cap.Plugins.Geolocation.clearWatch({ id }).catch?.(() => {});
        })
        .catch(() => {});
    };
  }

  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return () => {};
  }
  const id = navigator.geolocation.watchPosition(
    (pos) => {
      onPosition({
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        speedKmh: Math.max(0, Math.round((pos.coords.speed || 0) * 3.6)),
        heading: Math.round(pos.coords.heading || 0),
        accuracy: Math.round(pos.coords.accuracy || 0),
      });
    },
    (err) => onError?.(err),
    { enableHighAccuracy: true, maximumAge: 3000, timeout: 12000 },
  );
  return () => navigator.geolocation.clearWatch(id);
}

/**
 * Subscribes to native Network changes (iOS/Android) + browser online/offline events.
 */
export function subscribeNativeNetwork(onStatusChange: (connected: boolean) => void): () => void {
  const onOnline = () => onStatusChange(true);
  const onOffline = () => onStatusChange(false);
  if (typeof window !== 'undefined') {
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
  }
  const cap = getCap();
  let handlePromise: Promise<any> | null = null;
  if (cap?.isNativePlatform?.() && cap?.Plugins?.Network?.addListener) {
    try {
      handlePromise = cap.Plugins.Network.addListener('networkStatusChange', (status: any) => {
        onStatusChange(Boolean(status?.connected));
      });
    } catch {}
  }
  return () => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    }
    handlePromise?.then((h) => h?.remove?.()).catch(() => {});
  };
}

/**
 * Requests Screen Wake Lock while live GPS tracking is active so the driver screen doesn't sleep.
 */
export async function acquireWakeLock(): Promise<(() => void) | null> {
  try {
    const wl = await (navigator as any)?.wakeLock?.request?.('screen');
    if (wl) {
      return () => {
        wl.release?.().catch?.(() => {});
      };
    }
  } catch {}
  return null;
}

/**
 * Opens turn-by-turn navigation in Google Maps or Waze (works on iOS, Android, and Web).
 */
export function openExternalNavigation(
  provider: 'waze' | 'google',
  destination: { lat?: number; lng?: number; address?: string },
): void {
  const hasCoords = Number.isFinite(destination.lat) && Number.isFinite(destination.lng);
  let url = '';
  if (provider === 'waze') {
    url = hasCoords
      ? `https://waze.com/ul?ll=${destination.lat},${destination.lng}&navigate=yes`
      : `https://waze.com/ul?q=${encodeURIComponent(destination.address || '')}&navigate=yes`;
  } else {
    url = hasCoords
      ? `https://www.google.com/maps/dir/?api=1&destination=${destination.lat},${destination.lng}&travelmode=driving`
      : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination.address || '')}&travelmode=driving`;
  }
  if (typeof window !== 'undefined' && url) {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}
