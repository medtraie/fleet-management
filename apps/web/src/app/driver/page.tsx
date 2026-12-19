'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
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

  // ─── PWA Install State ─────────────────────────────────────────────────────
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [showInstallModal, setShowInstallModal] = useState(false);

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
  const lastGpsPushRef = useRef<number>(0);

  // ─── e-POD State ───────────────────────────────────────────────────────────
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

  const apiUrl =
    typeof window !== 'undefined' ? process.env.NEXT_PUBLIC_API_URL || window.location.origin : '';

  const say = useCallback((text: string, tone: 'ok' | 'err' = 'ok') => {
    setToast({ text, tone });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const authHeaders = useCallback(
    (overrideToken?: string) => ({
      'Content-Type': 'application/json',
      Authorization: `Bearer ${overrideToken ?? token}`,
    }),
    [token],
  );

  // ─── Register Service Worker & Capture PWA Install Prompt ──────────────────
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const standalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true;
    setIsInstalled(standalone);

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setShowInstallModal(false);
      say('Application SFTM Driver installée avec succès !');
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);

    const saved = localStorage.getItem(TOKEN_KEY) || '';
    if (saved) setToken(saved);
    setAuthReady(true);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [say]);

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
          fetch(`${apiUrl}/api/v1/vehicles`, { headers: authHeaders(activeToken) }),
          fetch(`${apiUrl}/api/v1/fleet-tools/tasks`, { headers: authHeaders(activeToken) }),
          fetch(`${apiUrl}/api/v1/fleet-tools/chat`, { headers: authHeaders(activeToken) }),
          fetch(`${apiUrl}/api/v1/fleet-intel/epod`, { headers: authHeaders(activeToken) }),
        ]);

        if (vRes.ok) {
          const vs = await vRes.json();
          if (Array.isArray(vs)) {
            setVehicles(vs);
            if (!assignedId && vs[0]) setVehicleId((cur) => cur || vs[0].id);
          }
        }
        if (tRes.ok) {
          const ts = await tRes.json();
          if (Array.isArray(ts)) setTasks(ts);
        }
        if (cRes.ok) {
          const cs = await cRes.json();
          if (Array.isArray(cs)) setMessages(cs);
        }
        if (pRes.ok) {
          const ps = await pRes.json();
          if (Array.isArray(ps)) setPods(ps);
        }
      } catch {
        // Offline / network transient
      }
    },
    [apiUrl, authHeaders],
  );

  useEffect(() => {
    if (token) {
      loadDriverWorkspace(token);
    }
  }, [token, loadDriverWorkspace]);

  // ─── Periodic Chat & Tasks Refresh ─────────────────────────────────────────
  useEffect(() => {
    if (!token) return;
    const timer = setInterval(async () => {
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
    }, 15000);
    return () => clearInterval(timer);
  }, [token, apiUrl, authHeaders]);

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
    if (!token || typeof navigator === 'undefined' || !navigator.geolocation) return;

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          speedKmh: Math.max(0, Math.round((pos.coords.speed || 0) * 3.6)),
          heading: Math.round(pos.coords.heading || 0),
          accuracy: Math.round(pos.coords.accuracy || 0),
        });
      },
      () => {},
      { enableHighAccuracy: true, timeout: 10000 },
    );

    if (!liveTrackerOn) return;

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const speedKmh = Math.max(0, Math.round((pos.coords.speed || 0) * 3.6));
        const heading = Math.round(pos.coords.heading || 0);
        const accuracy = Math.round(pos.coords.accuracy || 0);
        setCoords({ lat, lng, speedKmh, heading, accuracy });

        const now = Date.now();
        if (now - lastGpsPushRef.current >= 8000) {
          lastGpsPushRef.current = now;
          pushGpsToServer(lat, lng, speedKmh, heading, accuracy);
        }
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 12000 },
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [token, liveTrackerOn, pushGpsToServer]);

  // ─── Handlers: Install, Login, Logout, SOS ─────────────────────────────────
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
      say('Connexion Accès Chauffeur réussie !');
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

  const handleTriggerSos = async () => {
    setSosSending(true);
    try {
      const r = await fetch(`${apiUrl}/api/v1/fleet-intel/driver-sos`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          vehicle_id: vehicleId,
          latitude: coords.lat,
          longitude: coords.lng,
          message: 'Alerte SOS envoyée depuis SFTM Driver PWA',
        }),
      });
      if (r.ok) {
        setSosConfirm(false);
        say('🆘 Alerte SOS critique envoyée au centre & WhatsApp !');
      } else {
        say('Erreur lors de l’envoi SOS.', 'err');
      }
    } catch {
      say('Serveur injoignable pour SOS.', 'err');
    } finally {
      setSosSending(false);
    }
  };

  const sendQuickStatus = async (statusKey: 'active' | 'pause' | 'off', label: string) => {
    setShiftStatus(statusKey);
    const driverLabel =
      [accessInfo?.first_name, accessInfo?.last_name].filter(Boolean).join(' ').trim() ||
      'Chauffeur';
    try {
      const r = await fetch(`${apiUrl}/api/v1/fleet-tools/chat`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          vehicle_id: vehicleId,
          sender_name: driverLabel,
          message: `Statut service : ${label}${
            coords.lat ? ` (${coords.lat.toFixed(4)}, ${coords.lng?.toFixed(4)})` : ''
          }`,
        }),
      });
      if (r.ok) {
        setMessages((prev) => [
          ...prev,
          { sender_name: driverLabel, message: `Statut service : ${label}`, created_at: new Date().toISOString() },
        ]);
        say(`Statut mis à jour : ${label}`);
      }
    } catch {}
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

  const visibleTasks = vehicleId
    ? tasks.filter((t) => !t.vehicle_id || t.vehicle_id === vehicleId)
    : tasks;

  // ─── Install Modal (Works on HTTP Contabo IP, Android, iOS & Desktop) ──────
  const renderInstallModal = () => {
    if (!showInstallModal) return null;
    const shareUrl = typeof window !== 'undefined' ? `${window.location.origin}/driver` : '/driver';
    return (
      <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-4">
        <div className="w-full max-w-sm rounded-3xl bg-[#0a1020] border border-emerald-400/30 p-5 space-y-4 shadow-2xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-400 to-cyan-400 flex items-center justify-center text-slate-950 font-black">
                <Download className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-white">Installer SFTM Driver</h3>
                <p className="text-[11px] text-emerald-300">Application mobile sans Play Store</p>
              </div>
            </div>
            <button
              onClick={() => setShowInstallModal(false)}
              className="p-1.5 rounded-xl bg-white/[0.06] text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-400/25 space-y-1">
              <p className="font-black text-emerald-300">📱 Sur Android (Chrome / Edge)</p>
              <p className="text-slate-300 leading-relaxed">
                1. Appuyez sur le menu <span className="font-black text-white">⋮</span> en haut à droite du navigateur.
                <br />
                2. Choisissez <span className="font-black text-emerald-300">« Ajouter à l’écran d’accueil »</span> ou{' '}
                <span className="font-black text-emerald-300">« Installer l’application »</span>.
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-cyan-500/10 border border-cyan-400/25 space-y-1">
              <p className="font-black text-cyan-300">🍏 Sur iPhone / iPad (Safari)</p>
              <p className="text-slate-300 leading-relaxed">
                1. Appuyez sur le bouton <span className="font-black text-white">Partager ⬆️</span> en bas de Safari.
                <br />
                2. Sélectionnez <span className="font-black text-cyan-300">« Sur l’écran d’accueil »</span> puis{' '}
                <span className="font-black text-white">Ajouter</span>.
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/[0.08] space-y-1">
              <p className="font-black text-slate-200">💻 Sur PC (Chrome / Edge)</p>
              <p className="text-slate-400 leading-relaxed">
                Menu <span className="text-white font-bold">⋮</span> →{' '}
                <span className="text-white font-bold">Caster, enregistrer et partager</span> →{' '}
                <span className="text-emerald-300 font-bold">Installer la page en tant qu’application</span>.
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
              className="flex-1 py-2.5 rounded-2xl bg-white/[0.07] border border-white/[0.12] text-xs font-bold text-slate-200 flex items-center justify-center gap-1.5"
            >
              <Copy className="w-3.5 h-3.5" /> Copier lien /driver
            </button>
            <button
              type="button"
              onClick={() => setShowInstallModal(false)}
              className="px-5 py-2.5 rounded-2xl bg-emerald-500 text-slate-950 text-xs font-black"
            >
              Compris
            </button>
          </div>
        </div>
      </div>
    );
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#050811] flex items-center justify-center text-emerald-400 text-xs font-bold">
        Initialisation SFTM Driver...
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 1. MANDATORY ACCÈS LOGIN SCREEN (Email + Mot de passe)
  // ═══════════════════════════════════════════════════════════════════════════
  if (!token) {
    return (
      <div className="min-h-screen bg-[#050811] text-slate-100 flex flex-col justify-between max-w-md mx-auto px-5 py-7 relative overflow-hidden">
        {/* Ambient 2027 Aurora Glow */}
        <div className="pointer-events-none absolute -top-24 -left-20 w-72 h-72 rounded-full bg-emerald-500/20 blur-3xl" />
        <div className="pointer-events-none absolute top-1/3 -right-24 w-72 h-72 rounded-full bg-cyan-500/15 blur-3xl" />

        {renderInstallModal()}

        {toast && (
          <div className="mb-3 p-3 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-bold flex items-center gap-2 z-10">
            <CheckCircle2 className="w-4 h-4 shrink-0" /> {toast.text}
          </div>
        )}

        {/* Top Brand + Download PWA Button */}
        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-400 via-emerald-500 to-cyan-400 flex items-center justify-center text-slate-950 shadow-lg shadow-emerald-500/25">
              <Navigation className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-black tracking-wide text-white">SFTMGPS</span>
                <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/30 text-[9px] font-black text-emerald-300">
                  DRIVER PWA
                </span>
              </div>
              <p className="text-[10px] text-slate-400">Hyperion Mobile Cockpit 2027</p>
            </div>
          </div>

          {!isInstalled && (
            <button
              type="button"
              onClick={handleInstallClick}
              className="px-3 py-2 rounded-2xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-300 text-[11px] font-black flex items-center gap-1.5 shadow-lg shadow-emerald-500/10 transition"
            >
              <Download className="w-3.5 h-3.5" />
              Installer
            </button>
          )}
        </div>

        {/* Center Login Card */}
        <div className="relative z-10 my-auto py-6">
          <div className="rounded-3xl bg-white/[0.04] backdrop-blur-2xl border border-white/[0.1] p-6 shadow-2xl space-y-5">
            <div className="space-y-1 text-center">
              <div className="mx-auto w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-300 mb-2">
                <Lock className="w-5 h-5" />
              </div>
              <h1 className="text-lg font-black text-white">Connexion Accès Chauffeur</h1>
              <p className="text-xs text-slate-400">
                Entrez vos identifiants <span className="text-emerald-300 font-bold">Accès</span> (Email &amp; Mot de passe) créés par votre gestionnaire.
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
                <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">
                  Email Accès
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="chauffeur@entreprise.ma"
                    className="w-full bg-slate-950/80 border border-white/[0.12] focus:border-emerald-400 rounded-2xl pl-10 pr-3.5 py-3 text-sm text-white outline-none transition"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">
                  Mot de passe (Mdps)
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPwd ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-slate-950/80 border border-white/[0.12] focus:border-emerald-400 rounded-2xl pl-10 pr-10 py-3 text-sm text-white outline-none transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                  >
                    {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loginLoading}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-400 via-emerald-500 to-cyan-400 text-slate-950 font-black text-sm shadow-lg shadow-emerald-500/25 hover:opacity-95 disabled:opacity-50 transition"
              >
                {loginLoading ? 'Vérification Accès...' : 'Se Connecter au Véhicule'}
              </button>
            </form>

            {!isInstalled && (
              <button
                type="button"
                onClick={handleInstallClick}
                className="w-full py-3 rounded-2xl bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.1] text-xs font-bold text-cyan-300 flex items-center justify-center gap-2 transition"
              >
                <Smartphone className="w-4 h-4" />
                📲 Télécharger / Ajouter l’App sur le Téléphone
              </button>
            )}
          </div>
        </div>

        {/* Footer Feature Pills */}
        <div className="relative z-10 grid grid-cols-4 gap-1.5 text-center text-[10px] text-slate-400">
          <div className="p-2 rounded-xl bg-white/[0.03] border border-white/[0.06]">📡 GPS Live</div>
          <div className="p-2 rounded-xl bg-white/[0.03] border border-white/[0.06]">📦 Missions</div>
          <div className="p-2 rounded-xl bg-white/[0.03] border border-white/[0.06]">✍️ e-POD</div>
          <div className="p-2 rounded-xl bg-white/[0.03] border border-white/[0.06]">🛡️ DVIR/SOS</div>
        </div>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. AUTHENTICATED DRIVER COCKPIT 2027
  // ═══════════════════════════════════════════════════════════════════════════
  return (
    <div className="min-h-screen bg-[#050811] text-slate-100 flex flex-col max-w-md mx-auto border-x border-white/[0.08] relative">
      {renderInstallModal()}

      {/* Sticky 2027 Header */}
      <header className="px-4 py-3 bg-[#080d1a]/90 backdrop-blur-xl border-b border-white/[0.08] sticky top-0 z-20 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-emerald-400 to-cyan-400 flex items-center justify-center text-slate-950 font-black shrink-0 shadow-md shadow-emerald-500/20">
              <Navigation className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="text-xs font-black text-white truncate">{driverDisplayName}</h1>
                <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[9px] font-black uppercase">
                  {accessInfo?.role || 'driver'}
                </span>
              </div>
              <p className="text-[10px] text-slate-400 flex items-center gap-1 truncate">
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
                title="Installer l'application"
                className="p-2 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 hover:bg-emerald-500/25"
              >
                <Download className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => loadDriverWorkspace(token)}
              title="Actualiser"
              className="p-2 rounded-xl bg-white/[0.05] border border-white/[0.08] text-slate-300 hover:text-white"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleLogout}
              title="Déconnexion"
              className="p-2 rounded-xl bg-rose-500/15 border border-rose-400/30 text-rose-300 hover:bg-rose-500/25"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Assigned Vehicle Lock Bar */}
        <div className="flex items-center justify-between px-3 py-2 rounded-2xl bg-white/[0.04] border border-white/[0.08] text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <Truck className="w-4 h-4 text-cyan-400 shrink-0" />
            {accessInfo?.vehicle_id ? (
              <div className="truncate">
                <span className="text-[10px] text-slate-400 mr-1.5">Véhicule lié :</span>
                <span className="font-black text-white">
                  {currentVehicle?.name || accessInfo.vehicle_name || 'Véhicule'}
                </span>
                {currentVehicle?.license_plate && (
                  <span className="ml-1.5 text-[10px] text-cyan-300 font-mono">
                    [{currentVehicle.license_plate}]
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

          <span
            className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase flex items-center gap-1 shrink-0 ${
              liveTrackerOn
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                : 'bg-slate-800 text-slate-400'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                liveTrackerOn ? 'bg-emerald-400 animate-ping' : 'bg-slate-500'
              }`}
            />
            {liveTrackerOn ? 'LIVE GPS' : 'STANDBY'}
          </span>
        </div>
      </header>

      {/* Toast Feedback */}
      {toast && (
        <div
          className={`mx-4 mt-3 p-3 rounded-2xl border text-xs font-bold flex items-center gap-2 ${
            toast.tone === 'err'
              ? 'bg-rose-500/20 border-rose-400/40 text-rose-200'
              : 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" /> {toast.text}
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 p-4 space-y-3.5 overflow-y-auto pb-24 text-xs">
        {/* ─── TAB 1: COCKPIT (Speedometer, Mobile GPS Tracker, Shift & SOS) ─── */}
        {tab === 'cockpit' && (
          <div className="space-y-3.5">
            {/* Digital Speedometer + Telemetry Bento */}
            <div className="rounded-3xl bg-gradient-to-br from-emerald-500/12 via-slate-900/90 to-cyan-500/10 border border-white/[0.1] p-5 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-emerald-300 flex items-center gap-1">
                    <Gauge className="w-3.5 h-3.5" /> Vitesse Mobile Live
                  </p>
                  <div className="flex items-baseline gap-1.5 mt-1">
                    <span className="text-5xl font-black tracking-tight text-white">
                      {coords.speedKmh}
                    </span>
                    <span className="text-xs font-bold text-slate-400">km/h</span>
                  </div>
                </div>

                <div className="text-right space-y-1">
                  <div className="px-2.5 py-1 rounded-xl bg-white/[0.06] border border-white/[0.08] text-[10px] text-slate-300">
                    Cap : <span className="font-black text-cyan-300">{coords.heading}°</span>
                  </div>
                  <div className="px-2.5 py-1 rounded-xl bg-white/[0.06] border border-white/[0.08] text-[10px] text-slate-300">
                    Points transmis : <span className="font-black text-emerald-300">{sentCount}</span>
                  </div>
                  {lastSentAt && (
                    <p className="text-[9px] text-slate-400">Dernier envoi : {lastSentAt}</p>
                  )}
                </div>
              </div>

              {/* Mobile GPS Tracker Toggle */}
              <div className="mt-4 pt-4 border-t border-white/[0.08] flex items-center justify-between gap-3">
                <div>
                  <p className="font-black text-white text-xs flex items-center gap-1.5">
                    <Radio className="w-4 h-4 text-emerald-400" />
                    Traceur GPS Téléphone
                  </p>
                  <p className="text-[10px] text-slate-400">
                    Transmet votre position en direct sur la carte centrale SFTMGPS
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const next = !liveTrackerOn;
                    setLiveTrackerOn(next);
                    if (next && coords.lat && coords.lng) {
                      pushGpsToServer(coords.lat, coords.lng, coords.speedKmh, coords.heading, coords.accuracy);
                      say('📡 Traceur GPS Mobile activé en direct !');
                    } else if (!next) {
                      say('Traceur GPS Mobile mis en pause.');
                    }
                  }}
                  className={`px-4 py-2.5 rounded-2xl font-black text-xs shrink-0 transition ${
                    liveTrackerOn
                      ? 'bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/25'
                      : 'bg-white/[0.08] text-slate-200 border border-white/[0.12]'
                  }`}
                >
                  {liveTrackerOn ? 'Actif ●' : 'Activer'}
                </button>
              </div>
            </div>

            {/* Shift Status Selector */}
            <div className="p-3.5 rounded-3xl bg-white/[0.03] border border-white/[0.08] space-y-2.5">
              <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                Statut de Service Chauffeur
              </p>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'active' as const, label: '🟢 En service' },
                  { id: 'pause' as const, label: '☕ En pause' },
                  { id: 'off' as const, label: '🔴 Fin service' },
                ].map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => sendQuickStatus(s.id, s.label)}
                    className={`py-2.5 px-2 rounded-2xl font-bold text-[11px] border transition ${
                      shiftStatus === s.id
                        ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                        : 'bg-slate-900/70 border-white/[0.06] text-slate-400'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Quick KPIs */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setTab('tasks')}
                className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/[0.08] text-left space-y-1 hover:border-cyan-400/40 transition"
              >
                <span className="text-[10px] text-cyan-300 font-black uppercase">Missions</span>
                <p className="text-xl font-black text-white">{visibleTasks.length}</p>
                <p className="text-[10px] text-slate-400">Voir itinéraires →</p>
              </button>
              <button
                type="button"
                onClick={() => setTab('epod')}
                className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/[0.08] text-left space-y-1 hover:border-emerald-400/40 transition"
              >
                <span className="text-[10px] text-emerald-300 font-black uppercase">Livraisons e-POD</span>
                <p className="text-xl font-black text-white">{pods.length}</p>
                <p className="text-[10px] text-slate-400">Signer livraison →</p>
              </button>
            </div>

            {/* SOS Emergency Card */}
            <div className="p-4 rounded-3xl bg-rose-500/10 border border-rose-400/30 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5 text-rose-400" />
                  <div>
                    <p className="font-black text-rose-200 text-xs">Bouton SOS Urgence</p>
                    <p className="text-[10px] text-rose-300/80">
                      Alerte critique immédiate + notification WhatsApp direction
                    </p>
                  </div>
                </div>
              </div>

              {!sosConfirm ? (
                <button
                  type="button"
                  onClick={() => setSosConfirm(true)}
                  className="w-full py-3 rounded-2xl bg-rose-500/25 hover:bg-rose-500/35 border border-rose-400/50 text-rose-100 font-black text-xs tracking-wide transition"
                >
                  🆘 DÉCLENCHER ALERTE SOS
                </button>
              ) : (
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={sosSending}
                    onClick={handleTriggerSos}
                    className="flex-1 py-3 rounded-2xl bg-rose-500 text-white font-black text-xs shadow-lg shadow-rose-500/30"
                  >
                    {sosSending ? 'Envoi SOS...' : 'CONFIRMER SOS MAINTENANT'}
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

        {/* ─── TAB 2: MISSIONS (Tasks + 1-Tap Google Maps Navigation) ─── */}
        {tab === 'tasks' && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="font-black text-cyan-300 uppercase text-[11px]">
                Missions Assignées ({visibleTasks.length})
              </h2>
              <button
                type="button"
                onClick={() => loadDriverWorkspace(token)}
                className="text-[10px] text-emerald-300 font-bold flex items-center gap-1"
              >
                <RefreshCw className="w-3 h-3" /> Actualiser
              </button>
            </div>

            {visibleTasks.length === 0 ? (
              <div className="text-center text-slate-500 py-12 rounded-3xl bg-white/[0.02] border border-white/[0.06] space-y-1">
                <ListChecks className="w-7 h-7 mx-auto text-slate-600 mb-1" />
                <p className="font-bold text-slate-400">Aucune mission en attente</p>
                <p className="text-[10px]">Les missions envoyées par le dispatch apparaîtront ici.</p>
              </div>
            ) : (
              visibleTasks.map((t) => {
                const navQuery =
                  t.latitude && t.longitude
                    ? `${t.latitude},${t.longitude}`
                    : encodeURIComponent(t.address || t.title || 'Casablanca');
                return (
                  <div
                    key={t.id}
                    className="p-4 rounded-3xl bg-white/[0.04] border border-white/[0.09] space-y-2.5"
                  >
                    <div className="flex justify-between items-start gap-2">
                      <div>
                        <span className="font-black text-white text-sm">{t.title}</span>
                        {t.priority && (
                          <span className="ml-2 px-1.5 py-0.5 rounded-md bg-amber-500/20 text-amber-300 text-[9px] font-bold uppercase">
                            {t.priority}
                          </span>
                        )}
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[9px] font-black uppercase shrink-0">
                        {t.status || 'Assignée'}
                      </span>
                    </div>
                    {t.address && <p className="text-[11px] text-slate-300">📍 {t.address}</p>}
                    {t.due_at && (
                      <p className="text-[10px] text-slate-400">
                        🕒 Échéance : {new Date(t.due_at).toLocaleString('fr-FR')}
                      </p>
                    )}

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <a
                        href={`https://www.google.com/maps/dir/?api=1&destination=${navQuery}`}
                        target="_blank"
                        rel="noreferrer"
                        className="py-2 rounded-xl bg-cyan-500/15 border border-cyan-400/35 text-cyan-200 font-bold text-[11px] flex items-center justify-center gap-1"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> Naviguer GPS
                      </a>
                      <button
                        type="button"
                        onClick={() => setTab('epod')}
                        className="py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/35 text-emerald-200 font-bold text-[11px]"
                      >
                        ✍️ Signer e-POD
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* ─── TAB 3: e-POD (Signature Tactile + Photo Caméra + GPS Stamp) ─── */}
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
                try {
                  const sig =
                    canvasRef.current && hasSignatureRef.current
                      ? canvasRef.current.toDataURL('image/png')
                      : '';
                  const r = await fetch(`${apiUrl}/api/v1/fleet-intel/epod`, {
                    method: 'POST',
                    headers: authHeaders(),
                    body: JSON.stringify({
                      vehicle_id: vehicleId,
                      recipient_name: recipient,
                      notes: podNotes,
                      signature_data: sig,
                      photo_data: photo,
                      latitude: coords.lat,
                      longitude: coords.lng,
                    }),
                  });
                  if (r.ok) {
                    const created = await r.json().catch(() => null);
                    if (created) setPods((prev) => [created, ...prev]);
                    setRecipient('');
                    setPodNotes('');
                    setPhoto('');
                    hasSignatureRef.current = false;
                    canvasRef.current?.getContext('2d')?.clearRect(0, 0, 360, 150);
                    say('✅ Preuve de livraison e-POD enregistrée !');
                  } else {
                    say('Erreur lors de l’envoi e-POD.', 'err');
                  }
                } finally {
                  setPodSubmitting(false);
                }
              }}
              className="space-y-3 rounded-3xl bg-white/[0.03] border border-white/[0.08] p-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-black text-emerald-300 uppercase text-[11px]">
                  Preuve de Livraison (e-POD)
                </h2>
                <span className="text-[10px] text-slate-400">
                  {coords.lat ? '📍 GPS Verrouillé' : '📍 Sans GPS'}
                </span>
              </div>

              <input
                required
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                placeholder="Nom & Prénom du destinataire *"
                className="w-full bg-slate-950 border border-white/[0.12] rounded-2xl px-3.5 py-2.5 text-slate-100 outline-none focus:border-emerald-400"
              />

              <div className="space-y-1">
                <div className="flex justify-between text-[10px] text-slate-400">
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

              {/* Camera Capture */}
              <label className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-2xl bg-white/[0.05] border border-white/[0.1] text-slate-200 font-bold cursor-pointer hover:bg-white/[0.08]">
                <Camera className="w-4 h-4 text-cyan-300" />
                <span>{photo ? 'Photo jointe ✓ (Changer)' : 'Prendre une photo du colis'}</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const reader = new FileReader();
                    reader.onload = () => setPhoto(String(reader.result || ''));
                    reader.readAsDataURL(f);
                  }}
                  className="hidden"
                />
              </label>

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
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 font-black shadow-lg shadow-emerald-500/20 disabled:opacity-50"
              >
                {podSubmitting ? 'Transmission...' : 'Valider & Envoyer e-POD'}
              </button>
            </form>

            {pods.length > 0 && (
              <div className="space-y-2">
                <p className="text-[10px] font-black uppercase text-slate-400">
                  Derniers e-POD transmis ({pods.length})
                </p>
                {pods.slice(0, 5).map((p) => (
                  <div
                    key={p.id}
                    className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.07] flex items-center justify-between"
                  >
                    <div>
                      <p className="font-bold text-white">{p.recipient_name}</p>
                      <p className="text-[10px] text-slate-400">
                        {p.delivered_at ? new Date(p.delivered_at).toLocaleString('fr-FR') : ''}
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[9px] font-black">
                      SIGNÉ ✓
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ─── TAB 4: DVIR (8-Point Tactile Vehicle Inspection) ─── */}
        {tab === 'dvir' && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!vehicleId) {
                say('Aucun véhicule sélectionné.', 'err');
                return;
              }
              setDvirSubmitting(true);
              try {
                const r = await fetch(`${apiUrl}/api/v1/fleet-intel/inspections`, {
                  method: 'POST',
                  headers: authHeaders(),
                  body: JSON.stringify({
                    vehicle_id: vehicleId,
                    inspection_type: dvirType,
                    ...dvir,
                  }),
                });
                if (r.ok) {
                  setDvir((prev) => ({ ...prev, defects: '' }));
                  say('✅ Rapport d’inspection DVIR enregistré !');
                } else {
                  say('Erreur lors de l’envoi DVIR.', 'err');
                }
              } finally {
                setDvirSubmitting(false);
              }
            }}
            className="space-y-3.5 rounded-3xl bg-white/[0.03] border border-white/[0.08] p-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-black text-amber-300 uppercase text-[11px]">
                Inspection Véhicule (DVIR)
              </h2>
              <div className="flex rounded-xl bg-slate-950 p-0.5 border border-white/[0.08] text-[10px]">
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

            <p className="text-[10px] text-slate-400">
              Touchez un élément pour signaler un défaut (Vert = Conforme, Rouge = Défaut) :
            </p>

            <div className="grid grid-cols-2 gap-2">
              {Object.entries({
                brakes: '🛑 Freins',
                tires: '🛞 Pneus',
                lights: '💡 Feux & Phares',
                oil: '🛢️ Huile & Fluides',
                mirrors: '🪞 Rétroviseurs',
                horn: '📯 Klaxon',
                safety: '🧯 Extincteur',
                documents: '📄 Assurance / Papiers',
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
                    className={`flex items-center justify-between p-3 rounded-2xl border font-bold text-left transition ${
                      ok
                        ? 'bg-emerald-500/12 border-emerald-400/35 text-emerald-200'
                        : 'bg-rose-500/20 border-rose-400/45 text-rose-200'
                    }`}
                  >
                    <span className="truncate">{lbl}</span>
                    <span className="text-[10px] font-black">{ok ? 'OK' : 'KO'}</span>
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
              className="w-full py-3.5 rounded-2xl bg-emerald-500 text-slate-950 font-black shadow-lg shadow-emerald-500/20 disabled:opacity-50"
            >
              {dvirSubmitting ? 'Envoi...' : 'Valider Inspection DVIR'}
            </button>
          </form>
        )}

        {/* ─── TAB 5: CHAT DISPATCH + 1-TAP QUICK REPLIES ─── */}
        {tab === 'chat' && (
          <div className="space-y-3">
            <h2 className="font-black text-cyan-300 uppercase text-[11px]">
              Messagerie Directe Dispatch
            </h2>

            {/* 1-Tap Quick Replies */}
            <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {[
                '🚚 En route',
                '📍 Bien arrivé',
                '✅ Livraison OK',
                '⏳ Retard trafic',
                '⛽ Pause carburant',
              ].map((quick) => (
                <button
                  key={quick}
                  type="button"
                  onClick={async () => {
                    const r = await fetch(`${apiUrl}/api/v1/fleet-tools/chat`, {
                      method: 'POST',
                      headers: authHeaders(),
                      body: JSON.stringify({
                        vehicle_id: vehicleId,
                        message: quick,
                        sender_name: driverDisplayName,
                      }),
                    });
                    if (r.ok) {
                      setMessages((prev) => [
                        ...prev,
                        { sender_name: driverDisplayName, message: quick, created_at: new Date().toISOString() },
                      ]);
                    }
                  }}
                  className="px-3 py-1.5 rounded-full bg-white/[0.06] hover:bg-emerald-500/20 border border-white/[0.1] text-[11px] font-bold text-slate-200 whitespace-nowrap shrink-0"
                >
                  {quick}
                </button>
              ))}
            </div>

            <div className="space-y-2 max-h-[48vh] overflow-y-auto pr-1">
              {messages.length === 0 ? (
                <p className="text-center text-slate-500 py-8">
                  Aucun message. Envoyez un message rapide à l’administration.
                </p>
              ) : (
                messages.map((m, i) => {
                  const isMe =
                    m.sender_name === 'Chauffeur' || m.sender_name === driverDisplayName;
                  return (
                    <div
                      key={i}
                      className={`p-3 rounded-2xl max-w-[85%] ${
                        isMe
                          ? 'ml-auto bg-emerald-500/20 border border-emerald-400/35 text-emerald-50'
                          : 'bg-white/[0.05] border border-white/[0.08] text-slate-100'
                      }`}
                    >
                      <p className="text-[10px] text-emerald-300 font-black mb-0.5">
                        {m.sender_name || 'Dispatch'}
                      </p>
                      <p className="text-xs leading-relaxed">{m.message}</p>
                    </div>
                  );
                })
              )}
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!chatText.trim()) return;
                const text = chatText.trim();
                const r = await fetch(`${apiUrl}/api/v1/fleet-tools/chat`, {
                  method: 'POST',
                  headers: authHeaders(),
                  body: JSON.stringify({
                    vehicle_id: vehicleId,
                    message: text,
                    sender_name: driverDisplayName,
                  }),
                });
                if (r.ok) {
                  setMessages((prev) => [
                    ...prev,
                    { sender_name: driverDisplayName, message: text, created_at: new Date().toISOString() },
                  ]);
                  setChatText('');
                }
              }}
              className="flex gap-2 pt-1"
            >
              <input
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Écrire au centre de gestion..."
                className="flex-1 bg-slate-950 border border-white/[0.12] rounded-2xl px-3.5 py-2.5 text-slate-100 outline-none focus:border-emerald-400"
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-2xl bg-emerald-500 text-slate-950 font-black"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}
      </main>

      {/* Bottom 5-Tab Floating Dock */}
      <nav className="fixed bottom-0 left-0 right-0 max-w-md mx-auto h-16 bg-[#080d1a]/95 backdrop-blur-2xl border-t border-white/[0.1] grid grid-cols-5 gap-1 p-1.5 z-20">
        {[
          { id: 'cockpit' as const, label: 'Cockpit', icon: Gauge },
          { id: 'tasks' as const, label: 'Missions', icon: ListChecks },
          { id: 'epod' as const, label: 'e-POD', icon: FileSignature },
          { id: 'dvir' as const, label: 'DVIR', icon: ClipboardCheck },
          { id: 'chat' as const, label: 'Chat', icon: MessageSquare },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-2xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition ${
                active
                  ? 'bg-gradient-to-b from-emerald-500/25 to-cyan-500/15 text-emerald-300 border border-emerald-400/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
