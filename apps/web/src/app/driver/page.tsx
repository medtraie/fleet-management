'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import {
  acquireWakeLock,
  captureNativePhoto,
  getNativeCurrentPosition,
  getNativePlatform,
  initNativeShell,
  isNativeApp,
  NativePlatform,
  openExternalNavigation,
  subscribeNativeNetwork,
  triggerHaptic,
  watchNativePosition,
} from '../../lib/capacitor-bridge';
import {
  Smartphone,
  ClipboardCheck,
  FileSignature,
  MessageSquare,
  ListChecks,
  CheckCircle2,
  Send,
  MapPin,
  Lock,
  Mail,
  LogOut,
  Download,
  Navigation,
  ShieldAlert,
  Radio,
  Truck,
  Camera,
  Eye,
  EyeOff,
  RefreshCw,
  ExternalLink,
  Copy,
  X,
  AlertTriangle,
  Gauge,
  Wifi,
  WifiOff,
  Compass,
  CheckCheck,
  Sparkles,
} from 'lucide-react';

interface DriverAccessInfo {
  email?: string;
  first_name?: string;
  last_name?: string;
  role?: string;
  vehicle_id?: string | null;
  vehicle_name?: string | null;
  license_plate?: string | null;
}

const TOKEN_KEY = 'driver_access_token';

function compassLabel(deg: number) {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
  return dirs[Math.round(((deg % 360) / 45)) % 8] || 'N';
}

export default function DriverPwaPage() {
  // ─── Auth & Access State ───────────────────────────────────────────────────
  const [token, setToken] = useState<string>('');
  const [authReady, setAuthReady] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [accessInfo, setAccessInfo] = useState<DriverAccessInfo | null>(null);

  // ─── PWA / Native iOS & Android Environment State ──────────────────────────
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [nativePlatform, setNativePlatform] = useState<NativePlatform>('web');
  const [isSecureHttps, setIsSecureHttps] = useState(true);
  const [showInstallModal, setShowInstallModal] = useState(false);

  // ─── Real-Time Socket State ────────────────────────────────────────────────
  const [socketConnected, setSocketConnected] = useState(false);
  const [unreadChat, setUnreadChat] = useState(0);
  const socketRef = useRef<Socket | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // ─── Driver Cockpit State ──────────────────────────────────────────────────
  const [tab, setTab] = useState<'cockpit' | 'tasks' | 'epod' | 'dvir' | 'chat'>('cockpit');
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [vehicleId, setVehicleId] = useState('');
  const [tasks, setTasks] = useState<any[]>([]);
  const [pods, setPods] = useState<any[]>([]);
  const [messages, setMessages] = useState<any[]>([]);
  const [toast, setToast] = useState<{ text: string; tone?: 'ok' | 'err' } | null>(null);

  // ─── Live GPS & SOS State ──────────────────────────────────────────────────
  const [coords, setCoords] = useState<{
    lat?: number;
    lng?: number;
    speedKmh: number;
    heading: number;
    accuracy?: number;
  }>({ speedKmh: 0, heading: 0 });
  const [liveTrackerOn, setLiveTrackerOn] = useState(false);
  const [lastSentAt, setLastSentAt] = useState<string | null>(null);
  const [sentCount, setSentCount] = useState(0);
  const [sosConfirm, setSosConfirm] = useState(false);
  const [sosSending, setSosSending] = useState(false);
  const [shiftStatus, setShiftStatus] = useState<'active' | 'pause' | 'off'>('active');
  const [qrInput, setQrInput] = useState('');
  const [showQrModal, setShowQrModal] = useState(false);
  const lastGpsPushRef = useRef<number>(0);

  // ─── e-POD & Mission Link State ────────────────────────────────────────────
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [taskFilter, setTaskFilter] = useState<'active' | 'completed'>('active');
  const [recipient, setRecipient] = useState('');
  const [podNotes, setPodNotes] = useState('');
  const [photo, setPhoto] = useState('');
  const [podSubmitting, setPodSubmitting] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const hasSignatureRef = useRef(false);

  // ─── DVIR State ────────────────────────────────────────────────────────────
  const [dvirType, setDvirType] = useState<'pre_trip' | 'post_trip'>('pre_trip');
  const [dvirSubmitting, setDvirSubmitting] = useState(false);
  const [dvir, setDvir] = useState({
    driver_name: '',
    defects: '',
    checklist: {
      brakes: true,
      tires: true,
      lights: true,
      oil: true,
      mirrors: true,
      horn: true,
      safety: true,
      documents: true,
    } as Record<string, boolean>,
  });

  // ─── Chat State ────────────────────────────────────────────────────────────
  const [chatText, setChatText] = useState('');
  const [sendingChat, setSendingChat] = useState(false);

  // ─── Offline Queue State (4G Drop Resilience for APK & PWA) ─────────────────
  const OFFLINE_QUEUE_KEY = 'sftm_driver_offline_queue';
  const [isOnline, setIsOnline] = useState(true);
  const [offlineQueue, setOfflineQueue] = useState<
    Array<{ id: string; path: string; method: 'POST' | 'PUT'; body: any; label: string; createdAt: string }>
  >([]);

  const enqueueOffline = useCallback(
    (path: string, method: 'POST' | 'PUT', body: any, label: string) => {
      setOfflineQueue((prev) => {
        const next = [
          ...prev,
          { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, path, method, body, label, createdAt: new Date().toISOString() },
        ];
        try {
          localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(next));
        } catch {}
        return next;
      });
    },
    [],
  );

  const tabRef = useRef(tab);
  useEffect(() => {
    tabRef.current = tab;
    if (tab === 'chat') {
      setUnreadChat(0);
      setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
    }
  }, [tab]);

  const apiUrl =
    typeof window !== 'undefined'
      ? window.location.origin
      : process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

  const say = useCallback((text: string, tone: 'ok' | 'err' = 'ok') => {
    setToast({ text, tone });
    setTimeout(() => setToast(null), 3200);
  }, []);

  const authHeaders = useCallback(
    (overrideToken?: string) => ({
      'Content-Type': 'application/json',
      Authorization: `Bearer ${overrideToken ?? token}`,
    }),
    [token],
  );

  // ─── Register Service Worker, Init Native iOS/Android Shell & Capture Install Prompt ──
  useEffect(() => {
    if (typeof window === 'undefined') return;

    initNativeShell();
    const plat = getNativePlatform();
    setNativePlatform(plat);
    setIsSecureHttps(window.isSecureContext);
    const standalone =
      isNativeApp() ||
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true;
    setIsInstalled(standalone);

    if ('serviceWorker' in navigator) {
      if (isNativeApp()) {
        // Capacitor Android/iOS WebView conflicts with PWA Service Workers on remote server.url
        navigator.serviceWorker
          .getRegistrations()
          .then((regs) => regs.forEach((r) => r.unregister().catch(() => {})))
          .catch(() => {});
      } else {
        navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
      }
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setShowInstallModal(false);
      say('Application SFTM Driver installée sur votre téléphone !');
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);

    const saved = localStorage.getItem(TOKEN_KEY) || '';
    if (saved) setToken(saved);
    try {
      const q = new URLSearchParams(window.location.search).get('qr');
      if (q) sessionStorage.setItem('pending_vehicle_qr', q);
    } catch {}
    setAuthReady(true);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [say]);

  // ─── Real-Time Socket.IO Connection (Instant Chat + Live Sync) ─────────────
  useEffect(() => {
    if (!token || typeof window === 'undefined') {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      setSocketConnected(false);
      return;
    }

    const socketUrl =
      window.location.protocol === 'https:'
        ? window.location.origin
        : `http://${window.location.hostname}:3001`;
    const s = io(socketUrl, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 20,
      reconnectionDelay: 1500,
    });

    s.on('connect', () => setSocketConnected(true));
    s.on('disconnect', () => setSocketConnected(false));

    s.on('chat:new', (msg: any) => {
      if (!msg?.id) return;
      setMessages((prev) => {
        if (prev.some((m) => m.id === msg.id)) return prev;
        return [...prev, msg];
      });
      if (tabRef.current === 'chat') {
        setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
      } else {
        setUnreadChat((c) => c + 1);
        try {
          navigator.vibrate?.([80, 40, 80]);
        } catch {}
      }
    });

    s.on('task:update', (t: any) => {
      if (!t?.id) return;
      setTasks((prev) => {
        const idx = prev.findIndex((x) => x.id === t.id);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = { ...copy[idx], ...t };
          return copy;
        }
        try {
          navigator.vibrate?.([100, 50, 100]);
        } catch {}
        say(` Nouvelle mission : ${t.title}`);
        return [t, ...prev];
      });
    });

    s.on('epod:new', (pod: any) => {
      if (!pod?.id) return;
      setPods((prev) => (prev.some((x) => x.id === pod.id) ? prev : [pod, ...prev]));
    });

    socketRef.current = s;
    return () => {
      s.disconnect();
      socketRef.current = null;
      setSocketConnected(false);
    };
  }, [token]);

  // ─── Load Driver Data Once Authenticated ───────────────────────────────────
  const loadDriverWorkspace = useCallback(
    async (activeToken: string) => {
      if (!activeToken) return;
      try {
        const aRes = await fetch(`${apiUrl}/api/v1/fleet-intel/my-access`, {
          headers: authHeaders(activeToken),
        });
        if (aRes.status === 401) {
          localStorage.removeItem(TOKEN_KEY);
          setToken('');
          setAccessInfo(null);
          return;
        }

        let assignedId = '';
        if (aRes.ok) {
          const acc: DriverAccessInfo = await aRes.json();
          setAccessInfo(acc);
          if (acc?.vehicle_id) {
            assignedId = acc.vehicle_id;
            setVehicleId(acc.vehicle_id);
          }
          const fullName = [acc?.first_name, acc?.last_name].filter(Boolean).join(' ').trim();
          if (fullName) {
            setDvir((prev) => ({ ...prev, driver_name: prev.driver_name || fullName }));
          }
        }

        const [vRes, tRes, cRes, pRes] = await Promise.all([
          assignedId
            ? Promise.resolve(null)
            : fetch(`${apiUrl}/api/v1/vehicles`, { headers: authHeaders(activeToken) }).catch(() => null),
          fetch(`${apiUrl}/api/v1/fleet-tools/tasks`, { headers: authHeaders(activeToken) }).catch(() => null),
          fetch(`${apiUrl}/api/v1/fleet-tools/chat`, { headers: authHeaders(activeToken) }).catch(() => null),
          fetch(`${apiUrl}/api/v1/fleet-intel/epod`, { headers: authHeaders(activeToken) }).catch(() => null),
        ]);

        if (vRes?.ok) {
          const vs = await vRes.json();
          if (Array.isArray(vs)) {
            setVehicles(vs);
            if (!assignedId && vs[0]) setVehicleId((cur) => cur || vs[0].id);
          }
        }
        if (tRes?.ok) {
          const ts = await tRes.json();
          if (Array.isArray(ts)) setTasks(ts);
        }
        if (cRes?.ok) {
          const cs = await cRes.json();
          if (Array.isArray(cs)) setMessages(cs.slice(-60));
        }
        if (pRes?.ok) {
          const ps = await pRes.json();
          if (Array.isArray(ps)) setPods(ps.slice(0, 15));
        }
      } catch {}
    },
    [apiUrl, authHeaders],
  );

  const submitQrCheckin = useCallback(
    async (rawCode: string, activeToken?: string) => {
      const tok = activeToken || token;
      if (!tok || !rawCode.trim()) return;
      let code = rawCode.trim();
      try {
        if (code.includes('qr=')) {
          code = new URL(code).searchParams.get('qr') || code;
        }
      } catch {}
      try {
        const r = await fetch(`${apiUrl}/api/v1/fleet-intel/driver-qr-checkin`, {
          method: 'POST',
          headers: authHeaders(tok),
          body: JSON.stringify({ qr_token: code }),
        });
        const d = await r.json().catch(() => ({}));
        if (r.ok && d?.checked_in) {
          setVehicleId(d.vehicle_id);
          setAccessInfo((prev) => ({
            ...(prev || {}),
            vehicle_id: d.vehicle_id,
            vehicle_name: d.vehicle_name,
            license_plate: d.license_plate,
          }));
          setShiftStatus('active');
          setShowQrModal(false);
          setQrInput('');
          say(` Véhicule lié via QR : ${d.vehicle_name} !`);
        } else {
          say(d?.message || 'QR Code invalide.', 'err');
        }
      } catch {
        say('Erreur réseau QR Check-in.', 'err');
      }
    },
    [token, apiUrl, authHeaders, say],
  );

  useEffect(() => {
    if (token) {
      loadDriverWorkspace(token).then(() => {
        try {
          const pendingQr = sessionStorage.getItem('pending_vehicle_qr');
          if (pendingQr) {
            sessionStorage.removeItem('pending_vehicle_qr');
            submitQrCheckin(pendingQr, token);
          }
        } catch {}
      });
    }
  }, [token, loadDriverWorkspace, submitQrCheckin]);

  // ─── Fast Fallback Sync (every 4s when Chat open or Socket disconnected) ────
  useEffect(() => {
    if (!token) return;
    const timer = setInterval(async () => {
      if (socketConnected && tabRef.current !== 'tasks') return;
      try {
        const [tRes, cRes] = await Promise.all([
          fetch(`${apiUrl}/api/v1/fleet-tools/tasks`, { headers: authHeaders() }),
          fetch(`${apiUrl}/api/v1/fleet-tools/chat`, { headers: authHeaders() }),
        ]);
        if (tRes.ok) {
          const ts = await tRes.json();
          if (Array.isArray(ts)) setTasks(ts);
        }
        if (cRes.ok) {
          const cs = await cRes.json();
          if (Array.isArray(cs)) setMessages(cs);
        }
      } catch {}
    }, 4000);
    return () => clearInterval(timer);
  }, [token, socketConnected, apiUrl, authHeaders]);

  // ─── Geolocation Watcher & Live Mobile GPS Push ────────────────────────────
  const pushGpsToServer = useCallback(
    async (lat: number, lng: number, speedKmh: number, heading: number, accuracy?: number) => {
      if (!token || !vehicleId) return;
      try {
        const r = await fetch(`${apiUrl}/api/v1/fleet-intel/driver-gps`, {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({
            vehicle_id: vehicleId,
            latitude: lat,
            longitude: lng,
            speed: speedKmh,
            course: heading,
            accuracy,
          }),
        });
        if (r.ok) {
          setLastSentAt(new Date().toLocaleTimeString('fr-FR'));
          setSentCount((c) => c + 1);
        }
      } catch {}
    },
    [token, vehicleId, apiUrl, authHeaders],
  );

  useEffect(() => {
    if (!token || typeof window === 'undefined') return;
    let cancelled = false;

    getNativeCurrentPosition().then((pos) => {
      if (!cancelled && pos) {
        setCoords({
          lat: pos.lat,
          lng: pos.lng,
          speedKmh: pos.speedKmh,
          heading: pos.heading,
          accuracy: pos.accuracy,
        });
      }
    });

    if (!liveTrackerOn) {
      return () => {
        cancelled = true;
      };
    }

    let releaseWakeLock: (() => void) | null = null;
    acquireWakeLock().then((rel) => {
      releaseWakeLock = rel;
    });

    const stopWatch = watchNativePosition((pos) => {
      if (cancelled) return;
      setCoords({
        lat: pos.lat,
        lng: pos.lng,
        speedKmh: pos.speedKmh,
        heading: pos.heading,
        accuracy: pos.accuracy,
      });

      const now = Date.now();
      if (now - lastGpsPushRef.current >= 8000) {
        lastGpsPushRef.current = now;
        pushGpsToServer(pos.lat, pos.lng, pos.speedKmh, pos.heading, pos.accuracy);
      }
    });

    return () => {
      cancelled = true;
      stopWatch();
      releaseWakeLock?.();
    };
  }, [token, liveTrackerOn, pushGpsToServer]);

  // ─── Handlers: Install, Login, Logout, SOS, Chat ───────────────────────────
  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice.catch(() => null);
      if (choice?.outcome === 'accepted') {
        setDeferredPrompt(null);
      }
      return;
    }
    setShowInstallModal(true);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError(null);
    try {
      const res = await fetch(`${apiUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.accessToken) {
        const msg = Array.isArray(data?.message)
          ? data.message.join(', ')
          : data?.message || 'Email ou mot de passe incorrect.';
        throw new Error(msg);
      }
      localStorage.setItem(TOKEN_KEY, data.accessToken);
      setToken(data.accessToken);
      setPassword('');
      say('Bienvenue dans SFTM Driver !');
    } catch (err: any) {
      setLoginError(err?.message || 'Impossible de se connecter au serveur.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = () => {
    setLiveTrackerOn(false);
    localStorage.removeItem(TOKEN_KEY);
    setToken('');
    setAccessInfo(null);
    setEmail('');
    setPassword('');
  };

  const flushOfflineQueue = useCallback(async () => {
    if (!token || (typeof navigator !== 'undefined' && !navigator.onLine)) return;
    let current: Array<{ id: string; path: string; method: 'POST' | 'PUT'; body: any; label: string; createdAt: string }> = [];
    try {
      const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
      if (raw) current = JSON.parse(raw);
    } catch {}
    if (!Array.isArray(current) || current.length === 0) return;

    const remaining: typeof current = [];
    let synced = 0;
    for (const item of current) {
      try {
        const r = await fetch(`${apiUrl}${item.path}`, {
          method: item.method,
          headers: authHeaders(),
          body: JSON.stringify(item.body),
        });
        if (r.ok) {
          synced++;
        } else if (r.status >= 500) {
          remaining.push(item);
        }
      } catch {
        remaining.push(item);
      }
    }
    try {
      localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(remaining));
    } catch {}
    setOfflineQueue(remaining);
    if (synced > 0) {
      say(` ${synced} action(s) hors-ligne synchronisée(s) !`);
      loadDriverWorkspace(token);
    }
  }, [token, apiUrl, authHeaders, say, loadDriverWorkspace]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setIsOnline(navigator.onLine);
    try {
      const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setOfflineQueue(parsed);
      }
    } catch {}
    return subscribeNativeNetwork((connected) => {
      setIsOnline(connected);
      if (connected) flushOfflineQueue();
    });
  }, [flushOfflineQueue]);

  useEffect(() => {
    if (token && isOnline && offlineQueue.length > 0) {
      flushOfflineQueue();
    }
  }, [token, isOnline, offlineQueue.length, flushOfflineQueue]);

  const updateMissionStatus = async (taskId: string, status: string, label: string) => {
    triggerHaptic('medium');
    const path = `/api/v1/fleet-tools/tasks/${taskId}/status`;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      enqueueOffline(path, 'PUT', { status }, `Statut: ${label}`);
      setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status } : t)));
      say(` Hors-ligne : ${label} sauvegardé`);
      return;
    }
    try {
      const r = await fetch(`${apiUrl}${path}`, {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({ status }),
      });
      if (r.ok) {
        const updated = await r.json().catch(() => null);
        setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, ...(updated || {}), status } : t)));
        say(`Mission : ${label}`);
      } else {
        say('Impossible de mettre à jour le statut.', 'err');
      }
    } catch {
      enqueueOffline(path, 'PUT', { status }, `Statut: ${label}`);
      setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status } : t)));
      say(` Hors-ligne : ${label} sauvegardé`);
    }
  };

  const handleTriggerSos = async () => {
    setSosSending(true);
    triggerHaptic('heavy');
    try {
      const r = await fetch(`${apiUrl}/api/v1/fleet-intel/driver-sos`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          vehicle_id: vehicleId,
          latitude: coords.lat,
          longitude: coords.lng,
          message: `Alerte SOS envoyée depuis SFTM Driver (${nativePlatform.toUpperCase()})`,
        }),
      });
      if (r.ok) {
        setSosConfirm(false);
        triggerHaptic('error');
        say('Alerte SOS critique envoyée au centre & WhatsApp.');
      } else {
        say('Erreur lors de l’envoi SOS.', 'err');
      }
    } catch {
      say('Serveur injoignable pour SOS.', 'err');
    } finally {
      setSosSending(false);
    }
  };

  const sendChatNow = async (textToSend: string) => {
    const clean = textToSend.trim();
    if (!clean || sendingChat) return;
    setSendingChat(true);
    const driverLabel =
      [accessInfo?.first_name, accessInfo?.last_name].filter(Boolean).join(' ').trim() ||
      'Chauffeur';
    const payload = {
      vehicle_id: vehicleId || null,
      sender_role: 'driver',
      sender_name: driverLabel,
      message: clean,
    };
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      enqueueOffline('/api/v1/fleet-tools/chat', 'POST', payload, 'Message Chat');
      setMessages((prev) => [...prev, { id: `local-${Date.now()}`, ...payload, created_at: new Date().toISOString() }]);
      setChatText('');
      setSendingChat(false);
      say(' Hors-ligne : message en file d’attente');
      return;
    }
    try {
      const r = await fetch(`${apiUrl}/api/v1/fleet-tools/chat`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(payload),
      });
      if (r.ok) {
        const created = await r.json().catch(() => null);
        if (created?.id) {
          setMessages((prev) => (prev.some((m) => m.id === created.id) ? prev : [...prev, created]));
        }
        setChatText('');
        setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 40);
      } else {
        say('Erreur envoi message.', 'err');
      }
    } catch {
      enqueueOffline('/api/v1/fleet-tools/chat', 'POST', payload, 'Message Chat');
      setMessages((prev) => [...prev, { id: `local-${Date.now()}`, ...payload, created_at: new Date().toISOString() }]);
      setChatText('');
      say(' Hors-ligne : message en file d’attente');
    } finally {
      setSendingChat(false);
    }
  };

  const sendQuickStatus = async (statusKey: 'active' | 'pause' | 'off', label: string) => {
    setShiftStatus(statusKey);
    await sendChatNow(
      `Statut : ${label}${coords.lat ? ` (${coords.lat.toFixed(4)}, ${coords.lng?.toFixed(4)})` : ''}`,
    );
    say(`Statut mis à jour : ${label}`);
  };

  const currentVehicle =
    vehicles.find((v) => v.id === vehicleId) ||
    (accessInfo?.vehicle_id
      ? {
          id: accessInfo.vehicle_id,
          name: accessInfo.vehicle_name || 'Véhicule Assigné',
          license_plate: accessInfo.license_plate || '',
        }
      : null);

  const driverDisplayName =
    [accessInfo?.first_name, accessInfo?.last_name].filter(Boolean).join(' ').trim() ||
    accessInfo?.email ||
    'Chauffeur SFTM';

  const driverInitials = driverDisplayName
    .split(' ')
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() || '')
    .join('') || 'DR';

  const visibleTasks = vehicleId
    ? tasks.filter((t) => !t.vehicle_id || t.vehicle_id === vehicleId)
    : tasks;

  // Speedometer SVG ring calculation (0-180 km/h)
  const speedPct = Math.min(1, Math.max(0, coords.speedKmh / 160));
  const ringRadius = 54;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringDash = ringCirc * 0.75; // 270 deg arc
  const ringOffset = ringDash * (1 - speedPct);

  // ─── Android-Style Install Bottom Sheet ────────────────────────────────────
  const renderInstallModal = () => {
    if (!showInstallModal) return null;
    const shareUrl = typeof window !== 'undefined' ? `${window.location.origin}/driver` : '/driver';
    return (
      <div className="fixed inset-0 z-50 bg-black/85 flex items-end sm:items-center justify-center p-3">
        <div className="w-full max-w-md rounded-2xl bg-[#0c1324] border border-emerald-400/30 p-5 space-y-4 shadow-2xl animate-in slide-in-from-bottom duration-200">
          <div className="w-10 h-1 rounded-full bg-white/20 mx-auto" />
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <img
                src="/pwa-icon-192.png"
                alt="SFTM Driver"
                className="w-12 h-12 rounded-2xl border border-emerald-400/40 shadow-lg"
              />
              <div>
                <h3 className="text-base font-semibold text-white">SFTM Driver App</h3>
                <p className="text-[11px] text-emerald-300">Installation Android / iOS sans Store</p>
              </div>
            </div>
            <button
              onClick={() => setShowInstallModal(false)}
              className="p-2 rounded-full bg-white/[0.06] text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {!isSecureHttps && (
            <div className="p-3 rounded-2xl bg-amber-500/12 border border-amber-400/35 text-[11px] text-amber-200 leading-relaxed">
              <span className="font-semibold text-amber-300 block mb-0.5">
                ℹ Mode HTTP détecté ({typeof window !== 'undefined' ? window.location.host : ''})
              </span>
              Android Chrome n’affiche le téléchargement automatique APK que sur <strong>HTTPS</strong>. Sur HTTP, utilisez l’installation manuelle en 2 secondes ci-dessous :
            </div>
          )}

          <div className="space-y-2.5 text-xs">
            <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-400/25 space-y-1">
              <p className="font-semibold text-emerald-300"> Android (Chrome / Samsung Internet)</p>
              <p className="text-slate-300 leading-relaxed">
                1. Touchez le menu <span className="px-1.5 py-0.5 rounded bg-white/10 font-semibold text-white">⋮</span> en haut à droite.
                <br />
                2. Touchez <span className="font-semibold text-emerald-300">« Ajouter à l’écran d’accueil »</span> → <span className="font-semibold text-white">Installer / Ajouter</span>.
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 space-y-1">
              <p className="font-semibold text-emerald-400"> iPhone / iPad (Safari)</p>
              <p className="text-slate-300 leading-relaxed">
                1. Touchez <span className="font-semibold text-white">Partager ⬆</span> en bas de l’écran.
                <br />
                2. Touchez <span className="font-semibold text-emerald-400">« Sur l’écran d’accueil »</span> → <span className="font-semibold text-white">Ajouter</span>.
              </p>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(shareUrl);
                say('Lien /driver copié !');
              }}
              className="flex-1 py-3 rounded-2xl bg-white/[0.07] border border-white/[0.12] text-xs font-bold text-slate-200 flex items-center justify-center gap-1.5"
            >
              <Copy className="w-3.5 h-3.5" /> Copier Lien
            </button>
            <button
              type="button"
              onClick={() => setShowInstallModal(false)}
              className="px-6 py-3 rounded-2xl bg-emerald-500 text-slate-950 text-xs font-semibold"
            >
              OK
            </button>
          </div>
        </div>
      </div>
    );
  };

  if (!authReady) {
    return (
      <div className="h-[100dvh] bg-[#050811] flex flex-col items-center justify-center gap-3 text-emerald-400">
        <img src="/pwa-icon-192.png" alt="SFTM" className="w-16 h-16 rounded-3xl " />
        <span className="text-xs font-semibold tracking-widest uppercase">SFTM Driver OS</span>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 1. MANDATORY ACCÈS LOGIN SCREEN ( Android Splash & Auth)
  // ═══════════════════════════════════════════════════════════════════════════
  if (!token) {
    return (
      <div className="min-h-[100dvh] bg-[#050811] text-slate-100 flex flex-col justify-between max-w-md mx-auto px-5 py-6 relative overflow-hidden select-none">
        <div className="pointer-events-none absolute -top-28 -left-24 w-80 h-80 rounded-full bg-emerald-500/20 blur-3xl" />
        <div className="pointer-events-none absolute bottom-0 -right-24 w-80 h-80 rounded-full bg-emerald-500/15 blur-3xl" />

        {renderInstallModal()}

        {toast && (
          <div className="mb-3 p-3 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-bold flex items-center gap-2 z-20">
            <CheckCircle2 className="w-4 h-4 shrink-0" /> {toast.text}
          </div>
        )}

        {/* Top Android App Header */}
        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src="/pwa-icon-192.png"
              alt="SFTMGPS"
              className="w-11 h-11 rounded-2xl border border-emerald-400/40 shadow-lg "
            />
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-semibold tracking-wide text-white">SFTMGPS</span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/35 text-[11px] font-semibold text-emerald-300">
                  ANDROID 
                </span>
              </div>
              <p className="text-[11px] text-slate-400">Application Chauffeur</p>
            </div>
          </div>

          {!isInstalled && (
            <button
              type="button"
              onClick={handleInstallClick}
              className="px-3.5 py-2 rounded-full bg-emerald-500 text-slate-950 text-[11px] font-semibold flex items-center gap-1.5 shadow-lg active:scale-95 transition"
            >
              <Download className="w-3.5 h-3.5" />
              Installer
            </button>
          )}
        </div>

        {/* Center Material-Glass Login Card */}
        <div className="relative z-10 my-auto py-5">
          <div className="rounded-3xl bg-[#111827] border border-white/[0.1] p-6 shadow-2xl space-y-5">
            <div className="space-y-1.5 text-center">
              <div className="mx-auto w-14 h-14 rounded-[20px] bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center text-emerald-300 mb-2">
                <Lock className="w-6 h-6" />
              </div>
              <h1 className="text-xl font-semibold text-white tracking-tight">Accès Chauffeur</h1>
              <p className="text-xs text-slate-400">
                Connectez-vous avec votre <span className="text-emerald-300 font-bold">Email</span> et <span className="text-emerald-300 font-bold">Mot de passe</span> créés dans Accès.
              </p>
            </div>

            {loginError && (
              <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-400/35 text-rose-200 text-xs font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
                <span>{loginError}</span>
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-widest px-1">
                  Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="chauffeur@entreprise.ma"
                    className="w-full bg-slate-950/90 border border-white/[0.12] focus:border-emerald-400 rounded-2xl pl-11 pr-4 py-3.5 text-sm text-white outline-none transition"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-widest px-1">
                  Mot de passe (Mdps)
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPwd ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-slate-950/90 border border-white/[0.12] focus:border-emerald-400 rounded-2xl pl-11 pr-11 py-3.5 text-sm text-white outline-none transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((v) => !v)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1"
                  >
                    {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loginLoading}
                className="w-full py-4 rounded-2xl bg-emerald-600 text-slate-950 font-semibold text-sm shadow-xl active:scale-[0.98] disabled:opacity-50 transition"
              >
                {loginLoading ? 'Connexion en cours...' : 'Ouvrir Mon Cockpit'}
              </button>
            </form>

            {!isInstalled && (
              <div className="space-y-2">
                <a
                  href="/download/driver-apk"
                  download="SFTM-Driver.apk"
                  className="w-full py-3 rounded-2xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-xs font-semibold text-emerald-200 flex items-center justify-center gap-2 active:scale-[0.98] transition"
                >
                  <Download className="w-4 h-4 text-emerald-400" />
                  Télécharger SFTM-Driver.apk (Android)
                </a>
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="w-full py-3 rounded-2xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.12] text-xs font-medium text-slate-200 flex items-center justify-center gap-2 active:scale-[0.98] transition"
                >
                  <Smartphone className="w-4 h-4 text-slate-400" />
                  {deferredPrompt
                    ? 'Installer Web App (PWA)'
                    : 'Installer sur l’Écran d’Accueil (iOS / Android)'}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Native Badges */}
        <div className="relative z-10 grid grid-cols-4 gap-1.5 text-center text-[11px] font-medium text-slate-400">
          <div className="p-2.5 rounded-2xl bg-white/[0.03] border border-white/[0.06]">GPS Live</div>
          <div className="p-2.5 rounded-2xl bg-white/[0.03] border border-white/[0.06]">Chat Live</div>
          <div className="p-2.5 rounded-2xl bg-white/[0.03] border border-white/[0.06]">e-POD</div>
          <div className="p-2.5 rounded-2xl bg-white/[0.03] border border-white/[0.06]">SOS</div>
        </div>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. NATIVE ANDROID DRIVER COCKPIT
  // ═══════════════════════════════════════════════════════════════════════════
  return (
    <div className="h-[100dvh] bg-[#050811] text-slate-100 flex flex-col max-w-md mx-auto border-x border-white/[0.08] relative overflow-hidden overscroll-y-contain">
      {renderInstallModal()}

      {/* Native Android Top App Bar (solid surface, zero heavy GPU backdrop-blur for Android 15 stability) */}
      <header className="px-4 pt-3 pb-3 bg-[#0e1420] border-b border-white/[0.08] shrink-0 z-20 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-emerald-600 flex items-center justify-center text-slate-950 font-semibold text-xs shrink-0 shadow-lg ">
              {driverInitials}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="text-sm font-semibold text-white truncate">{driverDisplayName}</h1>
                <span
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[11px] font-semibold ${
                    socketConnected
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                      : 'bg-amber-500/20 text-amber-300 border border-amber-400/35'
                  }`}
                >
                  {socketConnected ? <Wifi className="w-2.5 h-2.5" /> : <WifiOff className="w-2.5 h-2.5" />}
                  {socketConnected ? 'LIVE' : 'SYNC'}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 flex items-center gap-1 truncate">
                <MapPin className="w-3 h-3 text-emerald-400 shrink-0" />
                {coords.lat
                  ? `${coords.lat.toFixed(4)}, ${coords.lng?.toFixed(4)} ${
                      coords.accuracy ? `(±${coords.accuracy}m)` : ''
                    }`
                  : 'Acquisition GPS mobile...'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!isInstalled && (
              <button
                type="button"
                onClick={handleInstallClick}
                title="Installer App"
                className="p-2.5 rounded-2xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 active:scale-90 transition"
              >
                <Download className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => loadDriverWorkspace(token)}
              title="Actualiser"
              className="p-2.5 rounded-2xl bg-white/[0.05] border border-white/[0.08] text-slate-300 active:scale-90 transition"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleLogout}
              title="Déconnexion"
              className="p-2.5 rounded-2xl bg-rose-500/15 border border-rose-400/30 text-rose-300 active:scale-90 transition"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Assigned Vehicle Pill */}
        <div className="flex items-center justify-between px-3.5 py-2 rounded-2xl bg-white/[0.04] border border-white/[0.08] text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <Truck className="w-4 h-4 text-emerald-400 shrink-0" />
            {accessInfo?.vehicle_id ? (
              <div className="truncate">
                <span className="font-semibold text-white">
                  {currentVehicle?.name || accessInfo.vehicle_name || 'Véhicule'}
                </span>
                {currentVehicle?.license_plate && (
                  <span className="ml-2 px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-[11px] text-emerald-400 font-mono">
                    {currentVehicle.license_plate}
                  </span>
                )}
              </div>
            ) : (
              <select
                value={vehicleId}
                onChange={(e) => setVehicleId(e.target.value)}
                className="bg-transparent text-white font-bold text-xs outline-none truncate max-w-[200px]"
              >
                {vehicles.length === 0 && <option value="">Aucun véhicule</option>}
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id} className="bg-slate-900 text-white">
                    {v.name} {v.license_plate ? `(${v.license_plate})` : ''}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {(!isOnline || offlineQueue.length > 0) && (
              <button
                type="button"
                onClick={flushOfflineQueue}
                className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[11px] font-bold"
              >
                {!isOnline ? ' Hors-ligne' : ' Sync'} {offlineQueue.length > 0 ? `(${offlineQueue.length})` : ''}
              </button>
            )}
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase flex items-center gap-1.5 shrink-0 ${
              liveTrackerOn
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                : 'bg-slate-800/80 text-slate-400'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                liveTrackerOn ? 'bg-emerald-400 ' : 'bg-slate-500'
              }`}
            />
            {liveTrackerOn ? 'GPS ACTIF' : 'VEILLE'}
          </span>
          </div>
        </div>
      </header>

      {/* Floating Toast */}
      {toast && (
        <div
          className={`mx-4 mt-2.5 p-3 rounded-2xl border text-xs font-bold flex items-center gap-2 shrink-0 ${
            toast.tone === 'err'
              ? 'bg-rose-500/20 border-rose-400/40 text-rose-200'
              : 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" /> {toast.text}
        </div>
      )}

      {/* Scrollable Native App Viewport */}
      <main className="flex-1 p-4 space-y-3.5 overflow-y-auto pb-24 text-xs">
        {/* ─── TAB 1: COCKPIT ─── */}
        {tab === 'cockpit' && (
          <div className="space-y-3.5">
            {/* Spatial Radial Speedometer Card */}
            <div className="rounded-2xl bg-[#111827] border border-white/[0.1] p-5 relative overflow-hidden">
              <div className="flex items-center justify-between gap-3">
                {/* Radial Gauge */}
                <div className="relative w-32 h-32 flex items-center justify-center shrink-0">
                  <svg className="w-32 h-32 -rotate-[225deg]" viewBox="0 0 128 128">
                    <defs>
                      <linearGradient id="spdGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#34d399" />
                        <stop offset="100%" stopColor="#22d3ee" />
                      </linearGradient>
                    </defs>
                    <circle
                      cx="64"
                      cy="64"
                      r={ringRadius}
                      fill="none"
                      stroke="rgba(255,255,255,0.08)"
                      strokeWidth="10"
                      strokeLinecap="round"
                      strokeDasharray={`${ringDash} ${ringCirc}`}
                    />
                    <circle
                      cx="64"
                      cy="64"
                      r={ringRadius}
                      fill="none"
                      stroke="url(#spdGrad)"
                      strokeWidth="10"
                      strokeLinecap="round"
                      strokeDasharray={`${ringDash} ${ringCirc}`}
                      strokeDashoffset={ringOffset}
                      className="transition-all duration-500"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-3xl font-semibold text-white tracking-tight">
                      {coords.speedKmh}
                    </span>
                    <span className="text-[11px] font-bold text-emerald-300 uppercase">km/h</span>
                  </div>
                </div>

                {/* Telemetry Pills */}
                <div className="flex-1 space-y-2">
                  <div className="p-2.5 rounded-2xl bg-white/[0.05] border border-white/[0.08] flex items-center justify-between">
                    <span className="text-[11px] text-slate-400 flex items-center gap-1">
                      <Compass className="w-3.5 h-3.5 text-emerald-400" /> Cap
                    </span>
                    <span className="font-semibold text-emerald-400">
                      {coords.heading}° {compassLabel(coords.heading)}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-white/[0.05] border border-white/[0.08] flex items-center justify-between">
                    <span className="text-[11px] text-slate-400 flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5 text-emerald-300" /> Points GPS
                    </span>
                    <span className="font-semibold text-emerald-300">{sentCount}</span>
                  </div>
                  {lastSentAt && (
                    <p className="text-[11px] text-slate-400 text-right">Sync : {lastSentAt}</p>
                  )}
                </div>
              </div>

              {/* Android Quick Toggle: Mobile GPS Tracker */}
              <div className="mt-4 pt-3.5 border-t border-white/[0.08] flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-white text-xs flex items-center gap-1.5">
                    <Radio className="w-4 h-4 text-emerald-400" />
                    Traceur GPS Téléphone
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Diffusion temps réel sur la carte SFTMGPS
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const next = !liveTrackerOn;
                    setLiveTrackerOn(next);
                    if (next && coords.lat && coords.lng) {
                      pushGpsToServer(coords.lat, coords.lng, coords.speedKmh, coords.heading, coords.accuracy);
                      say(' Traceur GPS Mobile activé !');
                    } else if (!next) {
                      say('Traceur GPS Mobile en veille.');
                    }
                  }}
                  className={`px-4 py-2.5 rounded-2xl font-semibold text-xs shrink-0 active:scale-95 transition ${
                    liveTrackerOn
                      ? 'bg-emerald-500 text-slate-950 shadow-lg '
                      : 'bg-white/[0.09] text-slate-100 border border-white/[0.14]'
                  }`}
                >
                  {liveTrackerOn ? 'ACTIF ●' : 'ACTIVER'}
                </button>
              </div>
            </div>

            {/* Android Quick-Settings Shift Tiles */}
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'active' as const, label: 'En service', dot: 'bg-emerald-400' },
                { id: 'pause' as const, label: 'En pause', dot: 'bg-amber-400' },
                { id: 'off' as const, label: 'Fin service', dot: 'bg-rose-400' },
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => sendQuickStatus(s.id, s.label)}
                  className={`p-3 rounded-2xl font-semibold text-[11px] border flex items-center justify-center gap-1.5 active:scale-95 transition ${
                    shiftStatus === s.id
                      ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-200 shadow-md'
                      : 'bg-white/[0.03] border-white/[0.08] text-slate-400'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${s.dot}`} />
                  {s.label}
                </button>
              ))}
            </div>

            {/* Bento Action Shortcuts */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setTab('tasks')}
                className="p-4 rounded-2xl bg-white/[0.04] border border-white/[0.08] text-left space-y-1 active:scale-95 transition"
              >
                <span className="text-[11px] text-emerald-400 font-semibold uppercase">Missions</span>
                <p className="text-2xl font-semibold text-white">{visibleTasks.length}</p>
                <p className="text-[11px] text-slate-400">Ouvrir itinéraire →</p>
              </button>
              <button
                type="button"
                onClick={() => setTab('epod')}
                className="p-4 rounded-2xl bg-white/[0.04] border border-white/[0.08] text-left space-y-1 active:scale-95 transition"
              >
                <span className="text-[11px] text-emerald-300 font-semibold uppercase">e-POD Signés</span>
                <p className="text-2xl font-semibold text-white">{pods.length}</p>
                <p className="text-[11px] text-slate-400">Nouvelle signature →</p>
              </button>
            </div>

            {/* Optional QR Check-in Card */}
            <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-semibold text-emerald-400 text-xs"> QR Check-in Cabine (Optionnel)</p>
                  <p className="text-[11px] text-slate-400">
                    Scannez le QR dans la cabine ou saisissez le code SFTM-...
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowQrModal(!showQrModal)}
                  className="px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/35 text-slate-200 font-semibold text-[11px] active:scale-95"
                >
                  {showQrModal ? 'Fermer' : 'Code QR'}
                </button>
              </div>
              {showQrModal && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    submitQrCheckin(qrInput);
                  }}
                  className="flex gap-2 pt-1"
                >
                  <input
                    value={qrInput}
                    onChange={(e) => setQrInput(e.target.value)}
                    placeholder="SFTM-XXXX..."
                    className="flex-1 bg-slate-950 border border-white/[0.12] rounded-xl px-3 py-2 text-xs text-white font-mono outline-none"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-semibold text-xs"
                  >
                    Valider
                  </button>
                </form>
              )}
            </div>

            {/* SOS Emergency Card */}
            <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-400/30 space-y-2.5">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-rose-500/20 flex items-center justify-center text-rose-400">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-semibold text-rose-200 text-xs">SOS Urgence Chauffeur</p>
                  <p className="text-[11px] text-rose-300/80">
                    Alerte immédiate console + WhatsApp direction
                  </p>
                </div>
              </div>

              {!sosConfirm ? (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('warning');
                    setSosConfirm(true);
                  }}
                  className="w-full py-3 rounded-2xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/50 text-rose-100 font-semibold text-xs active:scale-95 transition flex items-center justify-center gap-2"
                >
                  <ShieldAlert className="w-4 h-4 text-rose-300" />
                  DÉCLENCHER ALERTE SOS
                </button>
              ) : (
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={sosSending}
                    onClick={handleTriggerSos}
                    className="flex-1 py-3 rounded-2xl bg-rose-500 text-white font-semibold text-xs shadow-lg shadow-rose-500/30 active:scale-95"
                  >
                    {sosSending ? 'Envoi SOS...' : 'CONFIRMER SOS'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSosConfirm(false)}
                    className="px-4 py-3 rounded-2xl bg-slate-900 border border-white/[0.1] text-slate-300 font-bold text-xs"
                  >
                    Annuler
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ─── TAB 2: MISSIONS (Live ETA + Lifecycle + 1-Tap Nav) ─── */}
        {tab === 'tasks' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="font-semibold text-emerald-400 uppercase text-[11px]">
                Missions ({visibleTasks.filter((t) => (taskFilter === 'active' ? t.status !== 'completed' : t.status === 'completed')).length})
              </h2>
              <div className="flex items-center gap-1.5">
                <div className="flex rounded-xl bg-slate-950 p-0.5 border border-white/[0.08] text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setTaskFilter('active')}
                    className={`px-2.5 py-1 rounded-lg ${taskFilter === 'active' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400'}`}
                  >
                    Actives
                  </button>
                  <button
                    type="button"
                    onClick={() => setTaskFilter('completed')}
                    className={`px-2.5 py-1 rounded-lg ${taskFilter === 'completed' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400'}`}
                  >
                    Livrées
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => loadDriverWorkspace(token)}
                  className="p-1.5 rounded-xl bg-white/[0.05] text-emerald-300"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {visibleTasks.filter((t) => (taskFilter === 'active' ? t.status !== 'completed' : t.status === 'completed')).length === 0 ? (
              <div className="text-center text-slate-500 py-14 rounded-2xl bg-white/[0.02] border border-white/[0.06] space-y-1">
                <ListChecks className="w-8 h-8 mx-auto text-slate-600 mb-1" />
                <p className="font-bold text-slate-400">
                  {taskFilter === 'active' ? 'Aucune mission active' : 'Aucune mission livrée'}
                </p>
                <p className="text-[11px]">Les missions envoyées par le dispatch apparaissent ici en direct.</p>
              </div>
            ) : (
              visibleTasks
                .filter((t) => (taskFilter === 'active' ? t.status !== 'completed' : t.status === 'completed'))
                .map((t) => {
                  const destLat = t.delivery_lat ?? t.latitude;
                  const destLng = t.delivery_lng ?? t.longitude;
                  const destAddr = t.delivery_address || t.address;
                  const navQuery =
                    destLat && destLng
                      ? `${destLat},${destLng}`
                      : encodeURIComponent(destAddr || t.title || 'Casablanca');

                  let liveEta: { km: number; min: number } | null = null;
                  if (coords.lat && coords.lng && destLat && destLng && t.status !== 'completed') {
                    const R = 6371;
                    const dLat = ((Number(destLat) - coords.lat) * Math.PI) / 180;
                    const dLon = ((Number(destLng) - coords.lng) * Math.PI) / 180;
                    const a =
                      Math.sin(dLat / 2) ** 2 +
                      Math.cos((coords.lat * Math.PI) / 180) *
                        Math.cos((Number(destLat) * Math.PI) / 180) *
                        Math.sin(dLon / 2) ** 2;
                    const km = Math.round(R * 2 * Math.asin(Math.sqrt(a)) * 1.18 * 10) / 10;
                    const min = Math.max(1, Math.round((km / Math.max(35, coords.speedKmh || 45)) * 60));
                    liveEta = { km, min };
                  }

                  const statusMap: Record<string, string> = {
                    pending: 'En attente',
                    accepted: 'Acceptée',
                    en_route: 'En route',
                    arrived: 'Arrivé',
                    completed: 'Livrée ',
                    failed: 'Échec',
                  };

                  return (
                    <div
                      key={t.id}
                      className="p-4 rounded-2xl bg-white/[0.04] border border-white/[0.09] space-y-2.5"
                    >
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <span className="font-semibold text-white text-sm">{t.title}</span>
                          {t.priority && (
                            <span className="ml-2 px-1.5 py-0.5 rounded-md bg-amber-500/20 text-amber-300 text-[11px] font-bold uppercase">
                              {t.priority}
                            </span>
                          )}
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[11px] font-semibold uppercase shrink-0">
                          {statusMap[t.status] || t.status || 'Assignée'}
                        </span>
                      </div>

                      {t.pickup_address && (
                        <p className="text-[11px] text-slate-400"> Départ : {t.pickup_address}</p>
                      )}
                      {destAddr && <p className="text-[11px] text-slate-200"> Livraison : {destAddr}</p>}
                      {t.notes && <p className="text-[11px] text-slate-200/90"> {t.notes}</p>}

                      <div className="flex flex-wrap items-center gap-2">
                        {liveEta && (
                          <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-[11px] font-semibold text-slate-200">
                             ETA ~{liveEta.min} min • {liveEta.km} km
                          </span>
                        )}
                        {t.due_at && (
                          <span className="text-[11px] text-slate-400">
                             {new Date(t.due_at).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}
                          </span>
                        )}
                      </div>

                      {t.status !== 'completed' && (
                        <div className="grid grid-cols-3 gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => updateMissionStatus(t.id, 'accepted', 'Mission acceptée')}
                            className={`py-2 rounded-xl text-[11px] font-semibold border ${
                              t.status === 'accepted'
                                ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                                : 'bg-white/[0.05] text-slate-200 border-white/[0.1]'
                            }`}
                          >
                             Accepter
                          </button>
                          <button
                            type="button"
                            onClick={() => updateMissionStatus(t.id, 'en_route', 'En route vers client')}
                            className={`py-2 rounded-xl text-[11px] font-semibold border ${
                              t.status === 'en_route'
                                ? 'bg-amber-400 text-slate-950 border-amber-300'
                                : 'bg-white/[0.05] text-slate-200 border-white/[0.1]'
                            }`}
                          >
                             En route
                          </button>
                          <button
                            type="button"
                            onClick={() => updateMissionStatus(t.id, 'arrived', 'Arrivé chez le client')}
                            className={`py-2 rounded-xl text-[11px] font-semibold border ${
                              t.status === 'arrived'
                                ? 'bg-emerald-400 text-slate-950 border-emerald-300'
                                : 'bg-white/[0.05] text-slate-200 border-white/[0.1]'
                            }`}
                          >
                             Arrivé
                          </button>
                        </div>
                      )}

                      <div className="grid grid-cols-3 gap-1.5 pt-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('light');
                            openExternalNavigation('google', {
                              lat: t.dest_lat ? Number(t.dest_lat) : undefined,
                              lng: t.dest_lng ? Number(t.dest_lng) : undefined,
                              address: destAddr || t.title,
                            });
                          }}
                          className="py-2.5 rounded-xl bg-slate-800/90 border border-white/[0.1] text-slate-200 font-medium text-[11px] flex items-center justify-center gap-1 active:scale-95"
                        >
                          <ExternalLink className="w-3.5 h-3.5 text-emerald-400" /> Maps
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('light');
                            openExternalNavigation('waze', {
                              lat: t.dest_lat ? Number(t.dest_lat) : undefined,
                              lng: t.dest_lng ? Number(t.dest_lng) : undefined,
                              address: destAddr || t.title,
                            });
                          }}
                          className="py-2.5 rounded-xl bg-slate-800/90 border border-white/[0.1] text-slate-200 font-medium text-[11px] flex items-center justify-center gap-1 active:scale-95"
                        >
                          <Navigation className="w-3.5 h-3.5 text-sky-400" /> Waze
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('medium');
                            setSelectedTaskId(t.id);
                            if (t.notes && !podNotes) setPodNotes(t.notes);
                            setTab('epod');
                          }}
                          className="py-2.5 rounded-xl bg-emerald-600 text-white font-semibold text-[11px] active:scale-95"
                        >
                          Livrer e-POD
                        </button>
                      </div>
                    </div>
                  );
                })
            )}
          </div>
        )}

        {/* ─── TAB 3: e-POD ─── */}
        {tab === 'epod' && (
          <div className="space-y-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!vehicleId) {
                  say('Aucun véhicule sélectionné.', 'err');
                  return;
                }
                setPodSubmitting(true);
                const sig =
                  canvasRef.current && hasSignatureRef.current
                    ? canvasRef.current.toDataURL('image/png')
                    : '';
                const epodPayload = {
                  vehicle_id: vehicleId,
                  task_id: selectedTaskId || null,
                  recipient_name: recipient,
                  notes: podNotes,
                  signature_data: sig,
                  photo_data: photo,
                  latitude: coords.lat,
                  longitude: coords.lng,
                };
                const resetPodForm = () => {
                  if (selectedTaskId) {
                    setTasks((prev) =>
                      prev.map((t) => (t.id === selectedTaskId ? { ...t, status: 'completed' } : t)),
                    );
                  }
                  setSelectedTaskId('');
                  setRecipient('');
                  setPodNotes('');
                  setPhoto('');
                  hasSignatureRef.current = false;
                  canvasRef.current?.getContext('2d')?.clearRect(0, 0, 360, 150);
                };
                if (typeof navigator !== 'undefined' && !navigator.onLine) {
                  enqueueOffline('/api/v1/fleet-intel/epod', 'POST', epodPayload, `e-POD: ${recipient}`);
                  resetPodForm();
                  setPodSubmitting(false);
                  say(' Hors-ligne : e-POD sauvegardé, envoi auto au retour 4G !');
                  return;
                }
                try {
                  const r = await fetch(`${apiUrl}/api/v1/fleet-intel/epod`, {
                    method: 'POST',
                    headers: authHeaders(),
                    body: JSON.stringify(epodPayload),
                  });
                  if (r.ok) {
                    const created = await r.json().catch(() => null);
                    if (created) setPods((prev) => (prev.some((x) => x.id === created.id) ? prev : [created, ...prev]));
                    resetPodForm();
                    say(' e-POD enregistré et mission clôturée !');
                  } else {
                    const errBody = await r.json().catch(() => ({}));
                    const errMsg = Array.isArray(errBody?.message)
                      ? errBody.message.join(', ')
                      : errBody?.message || `HTTP ${r.status}`;
                    say(`Erreur e-POD : ${errMsg}`, 'err');
                  }
                } catch {
                  enqueueOffline('/api/v1/fleet-intel/epod', 'POST', epodPayload, `e-POD: ${recipient}`);
                  resetPodForm();
                  say(' Hors-ligne : e-POD sauvegardé, envoi auto au retour 4G !');
                } finally {
                  setPodSubmitting(false);
                }
              }}
              className="space-y-3 rounded-2xl bg-white/[0.03] border border-white/[0.08] p-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-emerald-300 uppercase text-[11px]">
                  Preuve de Livraison (e-POD)
                </h2>
                <span className="text-[11px] text-slate-400">
                  {coords.lat ? ' GPS Verrouillé' : ' Sans GPS'}
                </span>
              </div>

              {visibleTasks.filter((t) => t.status !== 'completed').length > 0 && (
                <select
                  value={selectedTaskId}
                  onChange={(e) => setSelectedTaskId(e.target.value)}
                  className="w-full bg-slate-950 border border-emerald-500/35 rounded-2xl px-3.5 py-2.5 text-slate-200 text-xs outline-none"
                >
                  <option value=""> Lier à une mission active (optionnel)</option>
                  {visibleTasks
                    .filter((t) => t.status !== 'completed')
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                </select>
              )}

              <input
                required
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                placeholder="Nom & Prénom du destinataire *"
                className="w-full bg-slate-950 border border-white/[0.12] rounded-2xl px-3.5 py-3 text-slate-100 outline-none focus:border-emerald-400"
              />

              {/* Quick Condition Chips */}
              <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                {['Livré conforme ', 'Remis au gardien ', 'Colis endommagé '].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setPodNotes(chip)}
                    className={`px-2.5 py-1 rounded-full border text-[11px] font-bold whitespace-nowrap shrink-0 ${
                      podNotes === chip
                        ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                        : 'bg-white/[0.05] border-white/[0.1] text-slate-300'
                    }`}
                  >
                    {chip}
                  </button>
                ))}
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>Signature tactile du client :</span>
                  <button
                    type="button"
                    onClick={() => {
                      hasSignatureRef.current = false;
                      canvasRef.current?.getContext('2d')?.clearRect(0, 0, 360, 150);
                    }}
                    className="text-rose-300 font-bold"
                  >
                    Effacer
                  </button>
                </div>
                <canvas
                  ref={canvasRef}
                  width={360}
                  height={150}
                  onPointerDown={(e) => {
                    drawingRef.current = true;
                    hasSignatureRef.current = true;
                    const c = canvasRef.current;
                    const ctx = c?.getContext('2d');
                    if (c && ctx) {
                      const rect = c.getBoundingClientRect();
                      const scaleX = c.width / rect.width;
                      const scaleY = c.height / rect.height;
                      ctx.strokeStyle = '#34d399';
                      ctx.lineWidth = 2.8;
                      ctx.lineCap = 'round';
                      ctx.beginPath();
                      ctx.moveTo((e.clientX - rect.left) * scaleX, (e.clientY - rect.top) * scaleY);
                    }
                  }}
                  onPointerMove={(e) => {
                    if (!drawingRef.current) return;
                    const c = canvasRef.current;
                    const ctx = c?.getContext('2d');
                    if (c && ctx) {
                      const rect = c.getBoundingClientRect();
                      const scaleX = c.width / rect.width;
                      const scaleY = c.height / rect.height;
                      ctx.lineTo((e.clientX - rect.left) * scaleX, (e.clientY - rect.top) * scaleY);
                      ctx.stroke();
                    }
                  }}
                  onPointerUp={() => {
                    drawingRef.current = false;
                  }}
                  className="w-full h-[150px] bg-slate-950 border border-dashed border-emerald-400/35 rounded-2xl touch-none"
                />
              </div>

              {nativePlatform !== 'web' ? (
                <button
                  type="button"
                  onClick={async () => {
                    triggerHaptic('light');
                    const captured = await captureNativePhoto();
                    if (captured) {
                      setPhoto(captured);
                      triggerHaptic('success');
                      say('Photo capturée avec la caméra native.');
                    }
                  }}
                  className="w-full flex items-center justify-center gap-2 py-3 px-3 rounded-2xl bg-slate-800/90 border border-white/[0.1] text-slate-100 font-semibold cursor-pointer active:scale-95"
                >
                  <Camera className="w-4 h-4 text-emerald-400" />
                  <span>{photo ? 'Photo jointe (Reprendre)' : 'Prendre une photo (Caméra native)'}</span>
                </button>
              ) : (
              <label className="flex items-center justify-center gap-2 py-3 px-3 rounded-2xl bg-white/[0.05] border border-white/[0.1] text-slate-200 font-bold cursor-pointer active:scale-95">
                <Camera className="w-4 h-4 text-emerald-400" />
                <span>{photo ? 'Photo jointe (Changer)' : 'Prendre une photo du colis'}</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      const rawUrl = String(reader.result || '');
                      const img = new Image();
                      img.onload = () => {
                        const maxW = 1024;
                        const scale = img.width > maxW ? maxW / img.width : 1;
                        const c = document.createElement('canvas');
                        c.width = Math.round(img.width * scale);
                        c.height = Math.round(img.height * scale);
                        const ctx = c.getContext('2d');
                        if (ctx) {
                          ctx.drawImage(img, 0, 0, c.width, c.height);
                          setPhoto(c.toDataURL('image/jpeg', 0.72));
                        } else {
                          setPhoto(rawUrl);
                        }
                      };
                      img.onerror = () => setPhoto(rawUrl);
                      img.src = rawUrl;
                    };
                    reader.readAsDataURL(f);
                  }}
                  className="hidden"
                />
              </label>
              )}

              {photo && (
                <img
                  src={photo}
                  alt="Aperçu livraison"
                  className="w-full h-32 object-cover rounded-2xl border border-white/[0.12]"
                />
              )}

              <input
                value={podNotes}
                onChange={(e) => setPodNotes(e.target.value)}
                placeholder="Commentaire / N° Bon de livraison (optionnel)"
                className="w-full bg-slate-950 border border-white/[0.12] rounded-2xl px-3.5 py-2.5 text-slate-100 outline-none"
              />

              <button
                type="submit"
                disabled={podSubmitting}
                className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold active:scale-95 disabled:opacity-50 transition-colors"
              >
                {podSubmitting ? 'Transmission...' : 'Valider & Envoyer e-POD'}
              </button>
            </form>

            {pods.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase text-slate-400 px-1">
                  Derniers e-POD transmis ({pods.length})
                </p>
                {pods.slice(0, 5).map((p) => (
                  <div
                    key={p.id}
                    className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.07] flex items-center justify-between"
                  >
                    <div>
                      <p className="font-bold text-white">{p.recipient_name}</p>
                      <p className="text-[11px] text-slate-400">
                        {p.delivered_at ? new Date(p.delivered_at).toLocaleString('fr-FR') : ''}
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[11px] font-semibold">
                      SIGNÉ 
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ─── TAB 4: DVIR ─── */}
        {tab === 'dvir' && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!vehicleId) {
                say('Aucun véhicule sélectionné.', 'err');
                return;
              }
              setDvirSubmitting(true);
              const dvirPayload = {
                vehicle_id: vehicleId,
                inspection_type: dvirType,
                ...dvir,
              };
              if (typeof navigator !== 'undefined' && !navigator.onLine) {
                enqueueOffline('/api/v1/fleet-intel/inspections', 'POST', dvirPayload, 'Inspection DVIR');
                setDvir((prev) => ({ ...prev, defects: '' }));
                setDvirSubmitting(false);
                say(' Hors-ligne : DVIR sauvegardé, envoi auto au retour 4G !');
                return;
              }
              try {
                const r = await fetch(`${apiUrl}/api/v1/fleet-intel/inspections`, {
                  method: 'POST',
                  headers: authHeaders(),
                  body: JSON.stringify(dvirPayload),
                });
                if (r.ok) {
                  setDvir((prev) => ({ ...prev, defects: '' }));
                  say(' Rapport d’inspection DVIR enregistré !');
                } else {
                  say('Erreur lors de l’envoi DVIR.', 'err');
                }
              } catch {
                enqueueOffline('/api/v1/fleet-intel/inspections', 'POST', dvirPayload, 'Inspection DVIR');
                setDvir((prev) => ({ ...prev, defects: '' }));
                say(' Hors-ligne : DVIR sauvegardé, envoi auto au retour 4G !');
              } finally {
                setDvirSubmitting(false);
              }
            }}
            className="space-y-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.08] p-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-amber-300 uppercase text-[11px]">
                Inspection Véhicule (DVIR)
              </h2>
              <div className="flex rounded-xl bg-slate-950 p-0.5 border border-white/[0.08] text-[11px]">
                <button
                  type="button"
                  onClick={() => setDvirType('pre_trip')}
                  className={`px-2.5 py-1 rounded-lg font-bold ${
                    dvirType === 'pre_trip' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400'
                  }`}
                >
                  Départ
                </button>
                <button
                  type="button"
                  onClick={() => setDvirType('post_trip')}
                  className={`px-2.5 py-1 rounded-lg font-bold ${
                    dvirType === 'post_trip' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400'
                  }`}
                >
                  Retour
                </button>
              </div>
            </div>

            <input
              required
              value={dvir.driver_name}
              onChange={(e) => setDvir({ ...dvir, driver_name: e.target.value })}
              placeholder="Nom du chauffeur *"
              className="w-full bg-slate-950 border border-white/[0.12] rounded-2xl px-3.5 py-2.5 text-slate-100 outline-none"
            />

            <div className="grid grid-cols-2 gap-2">
              {Object.entries({
                brakes: ' Freins',
                tires: ' Pneus',
                lights: ' Feux & Phares',
                oil: ' Huile & Fluides',
                mirrors: ' Rétroviseurs',
                horn: ' Klaxon',
                safety: ' Extincteur',
                documents: ' Assurance',
              }).map(([k, lbl]) => {
                const ok = !!dvir.checklist[k];
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() =>
                      setDvir({
                        ...dvir,
                        checklist: { ...dvir.checklist, [k]: !ok },
                      })
                    }
                    className={`flex items-center justify-between p-3 rounded-2xl border font-bold text-left active:scale-95 transition ${
                      ok
                        ? 'bg-emerald-500/12 border-emerald-400/35 text-emerald-200'
                        : 'bg-rose-500/20 border-rose-400/45 text-rose-200'
                    }`}
                  >
                    <span className="truncate">{lbl}</span>
                    <span className="text-[11px] font-semibold">{ok ? 'OK' : 'KO'}</span>
                  </button>
                );
              })}
            </div>

            <textarea
              rows={3}
              value={dvir.defects}
              onChange={(e) => setDvir({ ...dvir, defects: e.target.value })}
              placeholder="Observations ou anomalies constatées..."
              className="w-full bg-slate-950 border border-white/[0.12] rounded-2xl p-3 text-slate-100 outline-none"
            />

            <button
              type="submit"
              disabled={dvirSubmitting}
              className="w-full py-3.5 rounded-2xl bg-emerald-500 text-slate-950 font-semibold shadow-lg active:scale-95 disabled:opacity-50"
            >
              {dvirSubmitting ? 'Envoi...' : 'Valider Inspection DVIR'}
            </button>
          </form>
        )}

        {/* ─── TAB 5: REAL-TIME ANDROID MESSENGER CHAT ─── */}
        {tab === 'chat' && (
          <div className="flex flex-col h-full space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h2 className="font-semibold text-emerald-400 uppercase text-[11px] flex items-center gap-1.5">
                Chat Direct Dispatch
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 text-[11px]">
                  {socketConnected ? ' Temps Réel' : 'Sync 4s'}
                </span>
              </h2>
            </div>

            {/* 1-Tap Quick Replies */}
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {[
                ' En route',
                ' Bien arrivé',
                ' Livraison OK',
                ' Retard trafic',
                ' Pause carburant',
              ].map((quick) => (
                <button
                  key={quick}
                  type="button"
                  onClick={() => sendChatNow(quick)}
                  className="px-3 py-1.5 rounded-full bg-white/[0.06] hover:bg-emerald-500/20 border border-white/[0.1] text-[11px] font-bold text-slate-200 whitespace-nowrap shrink-0 active:scale-95"
                >
                  {quick}
                </button>
              ))}
            </div>

            {/* Messages Thread */}
            <div className="flex-1 min-h-[42dvh] max-h-[54dvh] overflow-y-auto space-y-2 px-1 py-1">
              {messages.length === 0 ? (
                <p className="text-center text-slate-500 py-10">
                  Aucun message. Envoyez un message instantané au dispatch.
                </p>
              ) : (
                messages.map((m, i) => {
                  const isMe = m.sender_role === 'driver' || m.sender_name === driverDisplayName;
                  return (
                    <div
                      key={m.id || i}
                      className={`p-3 rounded-[20px] max-w-[85%] space-y-0.5 ${
                        isMe
                          ? 'ml-auto rounded-br-md bg-emerald-500/15 border border-emerald-400/35 text-emerald-50'
                          : 'mr-auto rounded-bl-md bg-white/[0.06] border border-white/[0.1] text-slate-100'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3 text-[11px] font-semibold">
                        <span className={isMe ? 'text-emerald-300' : 'text-emerald-400'}>
                          {isMe ? 'Vous' : m.sender_name || 'Dispatch'}
                        </span>
                        <span className="text-slate-400 flex items-center gap-0.5">
                          {m.created_at
                            ? new Date(m.created_at).toLocaleTimeString('fr-FR', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : ''}
                          {isMe && <CheckCheck className="w-3 h-3 text-emerald-300" />}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed">{m.message}</p>
                    </div>
                  );
                })
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Messenger Input Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendChatNow(chatText);
              }}
              className="flex gap-2 pt-1"
            >
              <input
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Message instantané..."
                className="flex-1 bg-slate-950 border border-white/[0.14] focus:border-emerald-400 rounded-full px-4 py-3 text-slate-100 outline-none"
              />
              <button
                type="submit"
                disabled={sendingChat}
                className="w-11 h-11 rounded-full bg-emerald-600 text-slate-950 font-semibold flex items-center justify-center shrink-0 active:scale-90 disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}
      </main>

      {/* Native Android Material 3 Floating Pill Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 max-w-md mx-auto px-2 pb-2 pt-1.5 bg-[#0e1420] border-t border-white/[0.09] grid grid-cols-5 gap-1 z-20">
        {[
          { id: 'cockpit' as const, label: 'Cockpit', icon: Gauge },
          { id: 'tasks' as const, label: 'Missions', icon: ListChecks },
          { id: 'epod' as const, label: 'e-POD', icon: FileSignature },
          { id: 'dvir' as const, label: 'DVIR', icon: ClipboardCheck },
          { id: 'chat' as const, label: 'Chat', icon: MessageSquare, badge: unreadChat },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className="relative py-1.5 rounded-2xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold active:scale-90 transition"
            >
              <div
                className={`px-3.5 py-1 rounded-full transition ${
                  active
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/35'
                    : 'text-slate-400'
                }`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <span className={active ? 'text-emerald-300 font-semibold' : 'text-slate-400'}>
                {item.label}
              </span>
              {!!item.badge && item.badge > 0 && (
                <span className="absolute top-0.5 right-3 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[11px] font-semibold flex items-center justify-center">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
