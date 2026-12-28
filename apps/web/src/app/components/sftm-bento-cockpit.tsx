'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Activity,
  Award,
  Wallet,
  Bell,
  Camera,
  Video,
  ShieldCheck,
  Search,
  Car,
  MapPin,
  Gauge,
  TrendingUp,
  Zap,
  CheckCircle2,
  ArrowUpRight,
  Printer,
  Cpu,
  Settings,
  ClipboardList,
  BarChart3,
  Radio,
} from 'lucide-react';

// ─── 1. INTERACTIVE MULTI-AXIS SVG TELEMETRY GRAPH (SPEED & FUEL) ────────────
export function SftmTelemetryGraph({
  points,
  activeIndex,
  onSelectIndex,
  height = 84,
}: {
  points: { speed: number; fuel_level?: number; timestamp?: string }[];
  activeIndex?: number;
  onSelectIndex?: (idx: number) => void;
  height?: number;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const hasRealData = Boolean(points && points.length >= 2);
  const safePoints = useMemo(() => {
    if (points && points.length >= 2) return points;
    return points && points.length === 1 ? [points[0], points[0]] : [];
  }, [points]);

  const width = 360;
  const maxSpeed = Math.max(120, ...safePoints.map((p) => p.speed || 0));
  const maxFuel = Math.max(80, ...safePoints.map((p) => p.fuel_level || 50));

  const speedCoords = safePoints.map((p, i) => {
    const x = safePoints.length > 1 ? (i / (safePoints.length - 1)) * width : width / 2;
    const y = height - 8 - ((p.speed || 0) / maxSpeed) * (height - 16);
    return { x, y, speed: p.speed || 0 };
  });

  const fuelCoords = safePoints.map((p, i) => {
    const x = safePoints.length > 1 ? (i / (safePoints.length - 1)) * width : width / 2;
    const y = height - 8 - (((p.fuel_level ?? 45) / maxFuel) * (height - 18));
    return { x, y };
  });

  const speedLine = speedCoords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const speedArea = speedCoords.length ? `${speedLine} L${width},${height} L0,${height} Z` : '';
  const fuelLine = fuelCoords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');

  // Topographique Signature Move: Radar speed limit thresholds (60 / 80 / 100 km/h)
  const limit100Y = height - 8 - (100 / maxSpeed) * (height - 16);
  const limit60Y = height - 8 - (60 / maxSpeed) * (height - 16);

  const highlighted = hoverIdx ?? activeIndex ?? Math.max(0, safePoints.length - 1);
  const currentPt = safePoints[Math.min(highlighted, Math.max(0, safePoints.length - 1))];
  const currentCoord = speedCoords[Math.min(highlighted, Math.max(0, speedCoords.length - 1))];

  return (
    <div className="relative w-full select-none">
      <div className="flex items-center justify-between text-[11px] mb-1 px-0.5">
        <span className="text-[#4A5A6D] font-medium flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[#0F7B55] inline-block" />
          Profil vitesse: <strong className="text-[#16263B] font-mono tabular-nums">{(currentPt?.speed || 0).toFixed(0)} km/h</strong>
        </span>
        <span className="text-[#4A5A6D] font-medium flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[#C27803] inline-block" />
          Fuel: <strong className="text-[#16263B] font-mono tabular-nums">{(currentPt?.fuel_level ?? 0).toFixed(1)} L</strong>
        </span>
      </div>

      {!hasRealData && safePoints.length === 0 ? (
        <div
          className="w-full rounded-lg bg-[#F4F2EC] border border-[#DBD8CE] flex items-center justify-center text-[11px] text-[#6C7A89]"
          style={{ height }}
        >
          En attente de télémétrie GPS
        </div>
      ) : (
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full overflow-visible rounded-lg bg-[#F4F2EC] border border-[#DBD8CE] cursor-crosshair"
          style={{ height }}
          onMouseLeave={() => setHoverIdx(null)}
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            setHoverIdx(Math.round(ratio * Math.max(0, safePoints.length - 1)));
          }}
          onClick={() => {
            if (hoverIdx !== null && onSelectIndex) onSelectIndex(hoverIdx);
          }}
        >
          <defs>
            <linearGradient id="sftmSpeedFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0F7B55" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#0F7B55" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Topographique Radar Speed Reference Lines (60 & 100 km/h) */}
          <line x1="0" y1={limit100Y} x2={width} y2={limit100Y} stroke="#D9381E" strokeOpacity="0.35" strokeWidth="1" strokeDasharray="3 3" />
          <line x1="0" y1={limit60Y} x2={width} y2={limit60Y} stroke="#6C7A89" strokeOpacity="0.28" strokeWidth="1" strokeDasharray="2 3" />

          {speedArea && <path d={speedArea} fill="url(#sftmSpeedFill)" />}
          {fuelLine && <path d={fuelLine} fill="none" stroke="#C27803" strokeWidth="1.25" strokeDasharray="4 3" opacity="0.7" />}
          {speedLine && <path d={speedLine} fill="none" stroke="#0F7B55" strokeWidth="2" strokeLinecap="round" />}

          {/* Vermilion breach notches whenever speed > 100 km/h */}
          {speedCoords
            .filter((c) => c.speed > 100)
            .map((c, idx) => (
              <circle key={idx} cx={c.x} cy={c.y} r="3" fill="#D9381E" stroke="#FFFFFF" strokeWidth="1" />
            ))}

          {currentCoord && (
            <>
              <line
                x1={currentCoord.x}
                y1={2}
                x2={currentCoord.x}
                y2={height - 2}
                stroke="#16263B"
                strokeOpacity="0.25"
                strokeDasharray="2 2"
              />
              <circle
                cx={currentCoord.x}
                cy={currentCoord.y}
                r="3.5"
                fill={currentCoord.speed > 100 ? '#D9381E' : '#0F7B55'}
                stroke="#FFFFFF"
                strokeWidth="1.5"
              />
            </>
          )}
        </svg>
      )}
    </div>
  );
}

// ─── 2. 2027 EXECUTIVE BENTO ANALYTICS COCKPIT OVERLAY (GPSWOX + HYPERION) ──
const VEHICLE_BAR_PALETTE = ['#ec4899', '#8b5cf6', '#22c55e', '#06b6d4', '#f59e0b', '#3b82f6', '#f43f5e', '#14b8a6'];

function cleanAlertMessage(msg: string): string {
  return String(msg || '').replace(/(\d+\.\d{1,2})\d+/g, '$1');
}

export const SftmBentoCockpit = React.memo(function SftmBentoCockpit({
  open,
  onClose,
  apiUrl,
  vehiclesList,
  alerts,
  onSelectVehicle,
  onOpenSettings,
}: {
  open: boolean;
  onClose: () => void;
  apiUrl: string;
  vehiclesList: any[];
  alerts: any[];
  onSelectVehicle: (vehicleId: string) => void;
  onOpenSettings?: () => void;
}) {
  const [overview, setOverview] = useState<any>(null);
  const [ecoScores, setEcoScores] = useState<any[]>([]);
  const [safetyAvg, setSafetyAvg] = useState<number>(96);
  const [diagIssues, setDiagIssues] = useState<number>(0);
  const [hoveredBar, setHoveredBar] = useState<{ day: string; name: string; km: number } | null>(null);
  const lastFetchedRef = useRef<number>(0);

  useEffect(() => {
    if (!open) return;
    if (Date.now() - lastFetchedRef.current < 25000 && overview) return;
    lastFetchedRef.current = Date.now();
    const token = localStorage.getItem('access_token');
    const headers = { Authorization: `Bearer ${token}` };
    Promise.all([
      fetch(`${apiUrl}/api/v1/fleet-tools/analytics-overview`, { headers }),
      fetch(`${apiUrl}/api/v1/fleet-tools/eco-driving`, { headers }),
      fetch(`${apiUrl}/api/v1/fleet-intel/safety-scores?days=7`, { headers }),
      fetch(`${apiUrl}/api/v1/fleet-intel/diagnostics`, { headers }),
    ])
      .then(async ([r1, r2, r3, r4]) => {
        if (r1.ok) setOverview(await r1.json());
        if (r2.ok) setEcoScores(await r2.json());
        if (r3.ok) {
          const s = await r3.json();
          if (Array.isArray(s) && s.length > 0) {
            setSafetyAvg(Math.round(s.reduce((a: number, b: any) => a + (b.safetyScore || 0), 0) / s.length));
          }
        }
        if (r4.ok) {
          const d = await r4.json();
          if (Array.isArray(d)) {
            setDiagIssues(d.filter((x: any) => x.dtcCount > 0 || x.coldChainStatus === 'Alerte').length);
          }
        }
      })
      .catch(() => {});
  }, [open, apiUrl, overview]);

  const moving = vehiclesList.filter((v) => v.speed > 2 && v.ignition).length;
  const idle = vehiclesList.filter((v) => v.speed <= 2 && v.ignition).length;
  const onlineCount = moving + idle;
  const offlineCount = Math.max(0, vehiclesList.length - onlineCount);
  const neverConnected = vehiclesList.filter(
    (v) => Math.abs(Number(v.latitude || 0)) < 0.01 && Math.abs(Number(v.longitude || 0)) < 0.01,
  ).length;
  const total = Math.max(1, vehiclesList.length);
  const activePct = Math.round((onlineCount / total) * 100);
  const offlinePct = Math.max(0, 100 - activePct);
  const circumference = 2 * Math.PI * 38;
  const strokeDashoffset = circumference - (activePct / 100) * circumference;

  const tco = overview?.tco || { fuelCost: 0, maintenanceCost: 0, expensesCost: 0, totalTco: 0, fuelLiters: 0 };
  const tcoMax = Math.max(1, tco.totalTco);
  const tasksSummary = overview?.tasksSummary || { pending: 0, inProgress: 0, completed: 0, failed: 0 };

  // GPSWOX-style alert category breakdown
  const alertBreakdown = useMemo(() => {
    const counts = {
      geofence: 0,
      disconnect: 0,
      driver: 0,
      overspeed: 0,
      stopDuration: 0,
      batteryTamper: 0,
      fuel: 0,
      offlineDuration: 0,
      other: 0,
    };
    for (const a of alerts || []) {
      const txt = `${a.type || ''} ${a.message || ''}`.toLowerCase();
      if (txt.includes('zone') || txt.includes('geofence') || txt.includes('géofence')) counts.geofence++;
      else if (txt.includes('déconnexion') || txt.includes('offline') || txt.includes('hors ligne')) counts.disconnect++;
      else if (txt.includes('conducteur') || txt.includes('driver') || txt.includes('rfid')) counts.driver++;
      else if (txt.includes('vitesse') || txt.includes('speed') || txt.includes('radar') || txt.includes('roule')) counts.overspeed++;
      else if (txt.includes('arrêt') || txt.includes('ralenti') || txt.includes('idle') || txt.includes('stop')) counts.stopDuration++;
      else if (txt.includes('batterie') || txt.includes('power') || txt.includes('brouillage') || txt.includes('tow') || txt.includes('remorquage')) counts.batteryTamper++;
      else if (txt.includes('carburant') || txt.includes('fuel')) counts.fuel++;
      else counts.other++;
    }
    return [
      { label: 'Zone dans / Géofence', count: counts.geofence },
      { label: 'Déconnexion', count: counts.disconnect },
      { label: 'Conducteur / RFID', count: counts.driver },
      { label: 'Survitesse & Radars', count: counts.overspeed },
      { label: "Durée d'arrêt / Ralenti", count: counts.stopDuration },
      { label: 'Batterie / Sabotage / Tow', count: counts.batteryTamper },
      { label: 'Carburant / Vol', count: counts.fuel },
      { label: 'Autres alertes', count: counts.other },
    ];
  }, [alerts]);

  // 5-day Distance Parcourue matrix
  const dist5d = overview?.distanceByVehicle5d || { days: [], vehicles: [] };
  const distDays: string[] = dist5d.days?.length
    ? dist5d.days
    : Array.from({ length: 5 }, (_, i) => {
        const d = new Date();
        d.setDate(d.getDate() - i);
        return d.toISOString().slice(0, 10);
      });
  const distVehicles: { vehicleId: string; name: string; distances: number[] }[] =
    dist5d.vehicles?.length > 0
      ? dist5d.vehicles
      : vehiclesList.slice(0, 6).map((v) => ({
          vehicleId: v.vehicleId,
          name: v.name,
          distances: [0, 0, 0, 0, 0],
        }));
  const maxDayKm = Math.max(
    20,
    ...distVehicles.flatMap((v) => v.distances || [0]),
  );
  const formatDayLabel = (iso: string) => {
    try {
      const dt = new Date(`${iso}T12:00:00`);
      return dt.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
    } catch {
      return iso;
    }
  };

  // Donut angles for Appareils (pourcentages)
  const donutR = 46;
  const donutCirc = 2 * Math.PI * donutR;
  const onlineArc = (activePct / 100) * donutCirc;
  const offlineArc = donutCirc - onlineArc;

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[2500] bg-[#F4F2EC] sftm-topo-surface overflow-y-auto p-6">
          <div className="max-w-7xl mx-auto space-y-6">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#DBD8CE]">
              <div>
                <h2 className="text-2xl font-semibold text-[#16263B]">
                  Cockpit analytique et performance
                </h2>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-3 h-9 rounded-lg bg-[#FFFFFF] border border-[#DBD8CE] text-[#16263B] text-xs font-mono tabular-nums flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#0F7B55]" strokeWidth={1.5} /> Sécurité {safetyAvg}/100
                </span>
                <span
                  className={`px-3 h-9 rounded-lg border text-xs font-mono tabular-nums flex items-center gap-2 ${
                    diagIssues > 0
                      ? 'bg-[#D9381E]/10 border-[#D9381E]/35 text-[#D9381E]'
                      : 'bg-[#FFFFFF] border-[#DBD8CE] text-[#4A5A6D]'
                  }`}
                >
                  <Cpu className="w-4 h-4 text-[#6C7A89]" strokeWidth={1.5} /> OBD/Froid · {diagIssues > 0 ? `${diagIssues} alerte(s)` : 'Nominal'}
                </span>
                {onOpenSettings && (
                  <button
                    onClick={() => {
                      onClose();
                      onOpenSettings();
                    }}
                    className="h-9 px-3 rounded-lg bg-[#FFFFFF] hover:bg-[#ECE9E0] border border-[#DBD8CE] text-xs font-medium text-[#16263B] flex items-center gap-2 cursor-pointer transition-colors"
                    title="Ouvrir Paramètres SFTMGPS"
                  >
                    <Settings className="w-4 h-4 text-[#4A5A6D]" strokeWidth={1.5} /> Paramètres
                  </button>
                )}
                <button
                  onClick={() => window.print()}
                  className="h-9 px-3 rounded-lg bg-[#FFFFFF] hover:bg-[#ECE9E0] border border-[#DBD8CE] text-xs font-medium text-[#16263B] flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Printer className="w-4 h-4 text-[#4A5A6D]" strokeWidth={1.5} /> Imprimer
                </button>
                <button
                  onClick={onClose}
                  className="h-9 px-4 rounded-lg bg-[#16263B] hover:bg-[#213652] text-[#FFFFFF] text-xs font-medium flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <MapPin className="w-4 h-4" strokeWidth={1.75} /> Carte en direct
                </button>
              </div>
            </div>

            {/* ── ROW 1: GPSWOX-STYLE 4 EXECUTIVE OVERVIEW CARDS ── */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Card 1: Appareils (pourcentages) Donut */}
              <div className="sftm-fast-card rounded-3xl p-4 flex flex-col justify-between">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-medium text-slate-200 flex items-center gap-1.5">
                    <Radio className="w-3.5 h-3.5 text-emerald-400" /> Appareils (pourcentages)
                  </span>
                  <span className="text-[10px] font-bold text-emerald-400">{activePct}% Online</span>
                </div>
                <div className="flex items-center justify-center py-2">
                  <div className="relative w-32 h-32">
                    <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                      <circle
                        cx="60"
                        cy="60"
                        r={donutR}
                        fill="none"
                        stroke="#e11d48"
                        strokeWidth="16"
                        strokeDasharray={`${donutCirc}`}
                        strokeDashoffset={0}
                      />
                      <circle
                        cx="60"
                        cy="60"
                        r={donutR}
                        fill="none"
                        stroke="#34d399"
                        strokeWidth="16"
                        strokeDasharray={`${onlineArc} ${offlineArc}`}
                        strokeDashoffset={0}
                        strokeLinecap="butt"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-xl font-semibold text-white">{activePct}%</span>
                      <span className="text-[9px] text-slate-400 uppercase font-bold">En ligne</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-center gap-4 text-[10px] pt-1">
                  <span className="flex items-center gap-1.5 text-slate-300 font-semibold">
                    <span className="w-3 h-1.5 rounded-full bg-emerald-400 inline-block" /> Online ({onlineCount})
                  </span>
                  <span className="flex items-center gap-1.5 text-slate-300 font-semibold">
                    <span className="w-3 h-1.5 rounded-full bg-rose-500 inline-block" /> Offline ({offlineCount})
                  </span>
                </div>
              </div>

              {/* Card 2: Nombre d'alertes par type */}
              <div className="sftm-fast-card rounded-3xl p-4 flex flex-col">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-medium text-slate-200 flex items-center gap-1.5">
                    <Bell className="w-3.5 h-3.5 text-rose-400" /> Nombre d&apos;alertes
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 font-bold">
                    {alerts.length} total
                  </span>
                </div>
                <div className="divide-y divide-white/[0.06] overflow-y-auto max-h-44 pr-1 text-[11px]">
                  {alertBreakdown.map((row) => (
                    <div key={row.label} className="py-1.5 flex items-center justify-between">
                      <span className="text-slate-300 truncate pr-2">{row.label}</span>
                      <span
                        className={`font-mono font-medium ${
                          row.count > 0 ? 'text-rose-300' : 'text-slate-500'
                        }`}
                      >
                        {row.count}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Card 3: Appareils (Statut détaillé) */}
              <div className="sftm-fast-card rounded-3xl p-4 flex flex-col">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-medium text-slate-200 flex items-center gap-1.5">
                    <Car className="w-3.5 h-3.5 text-cyan-400" /> Appareils
                  </span>
                  <span className="text-[10px] text-cyan-300 font-bold">{vehiclesList.length} GPS</span>
                </div>
                <div className="divide-y divide-white/[0.06] text-[11px]">
                  {[
                    { label: 'Compter (Total)', val: vehiclesList.length, color: 'text-white' },
                    { label: 'En ligne', val: onlineCount, color: 'text-emerald-400' },
                    { label: 'En mouvement', val: moving, color: 'text-cyan-300' },
                    { label: 'Ralenti moteur', val: idle, color: 'text-amber-300' },
                    { label: 'Hors ligne', val: offlineCount, color: 'text-rose-400' },
                    { label: 'Jamais connecté', val: neverConnected, color: 'text-slate-400' },
                    { label: 'Expiré', val: 0, color: 'text-slate-500' },
                  ].map((item) => (
                    <div key={item.label} className="py-1.5 flex items-center justify-between">
                      <span className="text-slate-300">{item.label}</span>
                      <span className={`font-mono font-medium underline decoration-white/20 ${item.color}`}>
                        {item.val}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Card 4: Tâches & Missions */}
              <div className="sftm-fast-card rounded-3xl p-4 flex flex-col">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-medium text-slate-200 flex items-center gap-1.5">
                    <ClipboardList className="w-3.5 h-3.5 text-amber-400" /> Tâches &amp; Missions
                  </span>
                  <span className="text-[10px] text-amber-300 font-bold">
                    {tasksSummary.pending + tasksSummary.inProgress + tasksSummary.completed + tasksSummary.failed} total
                  </span>
                </div>
                <div className="divide-y divide-white/[0.06] text-[11px]">
                  {[
                    { label: 'Nouvelle tâche', val: tasksSummary.pending, color: 'text-cyan-300' },
                    { label: 'Tâche en cours', val: tasksSummary.inProgress, color: 'text-amber-300' },
                    { label: 'Tâche terminée', val: tasksSummary.completed, color: 'text-emerald-400' },
                    { label: 'La tâche a échoué', val: tasksSummary.failed, color: 'text-rose-400' },
                  ].map((t) => (
                    <div key={t.label} className="py-2 flex items-center justify-between">
                      <span className="text-slate-300">{t.label}</span>
                      <span className={`font-mono font-medium ${t.color}`}>{t.val}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-auto pt-3 border-t border-white/[0.06] flex items-center justify-between text-[10px] text-slate-400">
                  <span>Zones: <strong className="text-slate-200">{overview?.counts?.geofences ?? 0}</strong></span>
                  <span>POI: <strong className="text-slate-200">{overview?.counts?.pois ?? 0}</strong></span>
                  <span>Chauffeurs: <strong className="text-slate-200">{overview?.counts?.drivers ?? 0}</strong></span>
                </div>
              </div>
            </div>

            {/* ── ROW 2: DISTANCE PARCOURUE (5 DERNIERS JOURS PAR VÉHICULE) ── */}
            <div className="rounded-2xl bg-[#19191b] border border-white/[0.08] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-[#10b981]" strokeWidth={1.5} />
                  <span className="text-sm font-medium text-[#ededed]">Distance parcourue · 5 derniers jours (km)</span>
                </div>
                {hoveredBar ? (
                  <span className="text-[11px] px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-200 font-bold">
                    {hoveredBar.name} • {hoveredBar.day} : <strong>{hoveredBar.km.toFixed(2)} km</strong>
                  </span>
                ) : (
                  <div className="flex items-center gap-3 flex-wrap">
                    {distVehicles.slice(0, 8).map((v, idx) => (
                      <button
                        key={v.vehicleId}
                        type="button"
                        onClick={() => {
                          onSelectVehicle(v.vehicleId);
                          onClose();
                        }}
                        className="flex items-center gap-1.5 text-[10px] font-bold text-slate-300 hover:text-white cursor-pointer"
                      >
                        <span
                          className="w-3 h-2 rounded-sm inline-block"
                          style={{ backgroundColor: VEHICLE_BAR_PALETTE[idx % VEHICLE_BAR_PALETTE.length] }}
                        />
                        {v.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="w-full overflow-x-auto">
                <div className="min-w-[540px] h-52 flex flex-col justify-end relative pt-4 pb-6 pl-10 pr-2">
                  {/* Horizontal Y-Axis Gridlines */}
                  {[1, 0.75, 0.5, 0.25, 0].map((frac) => (
                    <div
                      key={frac}
                      className="absolute left-10 right-2 border-t border-white/[0.06] flex items-center"
                      style={{ bottom: `${24 + frac * 155}px` }}
                    >
                      <span className="absolute -left-10 text-[9px] font-mono text-slate-500 w-9 text-right pr-1.5">
                        {(maxDayKm * frac).toFixed(0)}
                      </span>
                    </div>
                  ))}

                  {/* Grouped Bars per Day */}
                  <div className="grid grid-cols-5 gap-3 h-[155px] items-end relative z-10">
                    {distDays.map((dayIso, dIdx) => (
                      <div key={dayIso} className="h-full flex flex-col justify-end items-center">
                        <div className="w-full h-full flex items-end justify-center gap-1 px-1">
                          {distVehicles.slice(0, 8).map((v, vIdx) => {
                            const km = Number(v.distances?.[dIdx] || 0);
                            const barPct = Math.max(km > 0 ? 4 : 1.5, (km / maxDayKm) * 100);
                            const barColor = VEHICLE_BAR_PALETTE[vIdx % VEHICLE_BAR_PALETTE.length];
                            return (
                              <div
                                key={`${dayIso}-${v.vehicleId}`}
                                onMouseEnter={() =>
                                  setHoveredBar({ day: formatDayLabel(dayIso), name: v.name, km })
                                }
                                onMouseLeave={() => setHoveredBar(null)}
                                onClick={() => {
                                  onSelectVehicle(v.vehicleId);
                                  onClose();
                                }}
                                title={`${v.name} (${formatDayLabel(dayIso)}): ${km.toFixed(2)} km`}
                                className="flex-1 max-w-[28px] rounded-t cursor-pointer transition-opacity hover:opacity-100"
                                style={{
                                  height: `${barPct}%`,
                                  backgroundColor: barColor,
                                  opacity: km > 0 ? 0.92 : 0.22,
                                }}
                              />
                            );
                          })}
                        </div>
                        <span className="text-[10px] text-slate-400 font-semibold mt-1.5">
                          {formatDayLabel(dayIso)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* ── ROW 3: 2027 HYPERION INTELLIGENCE BENTO GRID ── */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              {/* Bento 1: Utilization Radial Ring (4 cols) */}
              <div className="md:col-span-4 sftm-fast-card rounded-3xl p-5 flex items-center justify-between">
                <div className="space-y-2">
                  <span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-emerald-400" /> Taux d&apos;Activité
                  </span>
                  <p className="text-3xl font-semibold text-white">{activePct}%</p>
                  <div className="space-y-1 text-[11px] text-slate-400">
                    <p>En mouvement : <strong className="text-emerald-400">{moving}</strong></p>
                    <p>Ralenti moteur : <strong className="text-amber-400">{idle}</strong></p>
                    <p>Total Flotte : <strong className="text-slate-100">{vehiclesList.length}</strong></p>
                  </div>
                </div>
                <svg className="w-24 h-24 -rotate-90 shrink-0" viewBox="0 0 96 96">
                  <circle cx="48" cy="48" r="38" stroke="rgba(255,255,255,0.07)" strokeWidth="8" fill="none" />
                  <circle
                    cx="48"
                    cy="48"
                    r="38"
                    stroke="url(#bentoRingGrad)"
                    strokeWidth="8"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    strokeLinecap="round"
                    fill="none"
                  />
                  <defs>
                    <linearGradient id="bentoRingGrad" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#10b981" />
                      <stop offset="100%" stopColor="#06b6d4" />
                    </linearGradient>
                  </defs>
                </svg>
              </div>

              {/* Bento 2: 7-Day Telemetry Trend Graph (5 cols) */}
              <div className="md:col-span-5 sftm-fast-card rounded-3xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5 text-cyan-400" /> Courbe Vélocité & Carburant
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 font-bold">
                    Temps Réel
                  </span>
                </div>
                <SftmTelemetryGraph
                  points={
                    overview?.dailyTrend?.length >= 2
                      ? overview.dailyTrend.map((d: any) => ({ speed: d.avg_speed || 45, fuel_level: 50 }))
                      : vehiclesList.map((v) => ({ speed: v.speed || 35, fuel_level: v.fuel_level ?? 48 }))
                  }
                  height={96}
                />
              </div>

              {/* Bento 3: TCO Financial Breakdown (3 cols) */}
              <div className="md:col-span-3 sftm-fast-card rounded-3xl p-5 flex flex-col justify-between space-y-3">
                <div>
                  <span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <Wallet className="w-3.5 h-3.5 text-amber-400" /> Coût Total (TCO)
                  </span>
                  <p className="text-2xl font-semibold text-white mt-1">
                    {tco.totalTco.toLocaleString()} <span className="text-xs text-emerald-400">MAD</span>
                  </p>
                </div>

                <div className="w-full h-2.5 rounded-full bg-slate-900 overflow-hidden flex">
                  <div style={{ width: `${(tco.fuelCost / tcoMax) * 100}%` }} className="bg-amber-400 h-full" />
                  <div style={{ width: `${(tco.maintenanceCost / tcoMax) * 100}%` }} className="bg-cyan-400 h-full" />
                  <div style={{ width: `${(tco.expensesCost / tcoMax) * 100}%` }} className="bg-emerald-400 h-full" />
                </div>

                <div className="grid grid-cols-3 gap-1 text-[10px] text-slate-400">
                  <div>
                    <span className="text-amber-400 font-bold block">Carburant</span>
                    {tco.fuelCost}
                  </div>
                  <div>
                    <span className="text-cyan-400 font-bold block">Entretien</span>
                    {tco.maintenanceCost}
                  </div>
                  <div>
                    <span className="text-emerald-400 font-bold block">Frais</span>
                    {tco.expensesCost}
                  </div>
                </div>
              </div>

              {/* Bento 4: Eco-Driving Safety Leaderboard (6 cols) */}
              <div className="md:col-span-6 sftm-fast-card rounded-3xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-emerald-400" /> Classement Eco-Driving & Sécurité
                  </span>
                  <span className="text-[10px] text-slate-500">Score IA / 100</span>
                </div>
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {ecoScores.length === 0 ? (
                    <p className="text-xs text-slate-500 py-6 text-center">Aucun véhicule évalué pour le moment.</p>
                  ) : (
                    ecoScores.slice(0, 6).map((e) => (
                      <div
                        key={e.vehicleId}
                        onClick={() => {
                          onSelectVehicle(e.vehicleId);
                          onClose();
                        }}
                        className="p-2.5 rounded-2xl bg-slate-950/60 border border-white/[0.05] hover:border-emerald-500/40 flex items-center justify-between cursor-pointer transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-8 h-8 rounded-xl font-semibold text-xs flex items-center justify-center ${
                              e.score >= 85
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : e.score >= 65
                                  ? 'bg-amber-500/20 text-amber-300'
                                  : 'bg-rose-500/20 text-rose-300'
                            }`}
                          >
                            {e.grade}
                          </span>
                          <div>
                            <p className="text-xs font-bold text-white">{e.name}</p>
                            <p className="text-[10px] text-slate-500">
                              {e.licensePlate} • Max {e.maxSpeed} km/h
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-emerald-400">{e.score}</span>
                          <ArrowUpRight className="w-3.5 h-3.5 text-slate-500" />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Bento 5: Exception-First Action Center (6 cols) */}
              <div className="md:col-span-6 sftm-fast-card rounded-3xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <Bell className="w-4 h-4 text-rose-400" /> Exceptions Critiques & Alertes Actives
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 font-bold">
                    {alerts.filter((a) => !a.resolved).length} non résolues
                  </span>
                </div>
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {alerts.filter((a) => !a.resolved).length === 0 ? (
                    <div className="py-8 text-center text-xs text-emerald-400 flex flex-col items-center gap-2">
                      <CheckCircle2 className="w-7 h-7" />
                      <span>Aucune anomalie critique en cours. Flotte nominale.</span>
                    </div>
                  ) : (
                    alerts
                      .filter((a) => !a.resolved)
                      .slice(0, 6)
                      .map((al) => (
                        <div
                          key={al.id}
                          className="p-3 rounded-2xl bg-rose-950/20 border border-rose-500/25 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-rose-200 truncate">{cleanAlertMessage(al.message)}</p>
                            <p className="text-[10px] text-slate-400">
                              {al.vehicles?.name || 'Véhicule'} • {new Date(al.timestamp).toLocaleTimeString()}
                            </p>
                          </div>
                          {al.vehicle_id && (
                            <button
                              onClick={() => {
                                onSelectVehicle(al.vehicle_id);
                                onClose();
                              }}
                              className="px-2.5 py-1 rounded-xl bg-slate-900 hover:bg-slate-800 text-[10px] font-bold text-cyan-300 shrink-0 cursor-pointer"
                            >
                              Localiser
                            </button>
                          )}
                        </div>
                      ))
                  )}
                </div>
              </div>
            </div>
          </div>
    </div>
  );
});

// ─── 3. AI DUAL DASHCAM VIDEO TELEMATICS WIDGET (SAMSARA / GPSWOX MEDIA) ─────
function resolvePlayableStreamUrl(rawUrl: string): string {
  const url = String(rawUrl || '').trim();
  if (!url) return '';
  if (url.startsWith('rtsp://') || url.startsWith('rtsps://')) {
    try {
      const parsed = new URL(url.replace(/^rtsps?:\/\//, 'http://'));
      const streamPath = parsed.pathname.replace(/^\/+/, '');
      if (typeof window !== 'undefined' && streamPath) {
        const base =
          window.location.protocol === 'https:'
            ? `${window.location.origin}/hls`
            : `http://${window.location.hostname}:8888`;
        return `${base}/${streamPath}/index.m3u8`;
      }
    } catch {
      return url;
    }
  }
  return url;
}

function HlsVideoPlayer({ src }: { src: string }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const resolved = useMemo(() => resolvePlayableStreamUrl(src), [src]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !resolved) return;

    if (!resolved.includes('.m3u8')) {
      video.src = resolved;
      return;
    }

    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = resolved;
      return;
    }

    let hlsInstance: any = null;
    let cancelled = false;

    const attachHls = () => {
      const HlsCtor = (window as any).Hls;
      if (cancelled || !HlsCtor || !HlsCtor.isSupported()) return;
      hlsInstance = new HlsCtor({ enableWorker: true, lowLatencyMode: true });
      hlsInstance.loadSource(resolved);
      hlsInstance.attachMedia(video);
    };

    if ((window as any).Hls) {
      attachHls();
    } else {
      const existingScript = document.querySelector('script[data-sftm-hls="1"]') as HTMLScriptElement | null;
      if (existingScript) {
        existingScript.addEventListener('load', attachHls, { once: true });
      } else {
        const s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/hls.js@1/dist/hls.min.js';
        s.async = true;
        s.setAttribute('data-sftm-hls', '1');
        s.onload = attachHls;
        document.head.appendChild(s);
      }
    }

    return () => {
      cancelled = true;
      if (hlsInstance) {
        try {
          hlsInstance.destroy();
        } catch {}
      }
    };
  }, [resolved]);

  return <video ref={videoRef} autoPlay muted playsInline controls className="absolute inset-0 w-full h-full object-cover" />;
}

export function SftmDashcamWidget({
  vehicle,
  apiUrl,
  onClose,
}: {
  vehicle: { vehicleId: string; name: string; speed: number; latitude: number; longitude: number } | null;
  apiUrl: string;
  onClose: () => void;
}) {
  const [channel, setChannel] = useState<'ch1' | 'ch2' | 'ch3' | 'ch4' | 'quad'>('ch1');
  const [capturing, setCapturing] = useState(false);
  const [showCfg, setShowCfg] = useState(false);
  const [showAdas, setShowAdas] = useState(false);
  const [adasEvents, setAdasEvents] = useState<any[]>([]);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [camCfg, setCamCfg] = useState<any>({
    protocol: 'JT1078',
    camera_imei: '',
    stream_url_ch1: '',
    stream_url_ch2: '',
    stream_url_ch3: '',
    stream_url_ch4: '',
  });

  const loadAdasEvents = () => {
    if (!vehicle?.vehicleId) return;
    const token = localStorage.getItem('access_token');
    fetch(`${apiUrl}/api/v1/fleet-intel/adas-dms?vehicle_id=${vehicle.vehicleId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => {
        if (Array.isArray(d)) setAdasEvents(d);
      })
      .catch(() => {});
  };

  useEffect(() => {
    if (!vehicle?.vehicleId) return;
    const token = localStorage.getItem('access_token');
    fetch(`${apiUrl}/api/v1/fleet-intel/cameras/${vehicle.vehicleId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setCamCfg(d);
      })
      .catch(() => {});
    loadAdasEvents();
  }, [vehicle?.vehicleId, apiUrl]);

  if (!vehicle) return null;

  const saveCamConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = localStorage.getItem('access_token');
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/cameras`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ ...camCfg, vehicle_id: vehicle.vehicleId }),
    });
    if (r.ok) {
      setShowCfg(false);
      setSavedMsg(`Flux ${camCfg.protocol} enregistré !`);
      setTimeout(() => setSavedMsg(null), 3000);
    }
  };

  const captureSnapshot = async () => {
    setCapturing(true);
    try {
      const token = localStorage.getItem('access_token');
      const res = await fetch(`${apiUrl}/api/v1/fleet-tools/media`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          vehicle_id: vehicle.vehicleId,
          camera_channel: channel === 'ch2' ? 'cabin_ai' : 'road_cam',
          event_type: 'hd_snapshot',
          speed: vehicle.speed,
          latitude: vehicle.latitude,
          longitude: vehicle.longitude,
          notes: `Capture ${camCfg.protocol} (${channel.toUpperCase()}) • ${vehicle.speed.toFixed(1)} km/h`,
        }),
      });
      if (res.ok) {
        setSavedMsg('Snapshot HD archivé sur Contabo !');
        setTimeout(() => setSavedMsg(null), 3000);
      }
    } finally {
      setCapturing(false);
    }
  };

  const renderChannelFeed = (chKey: 'ch1' | 'ch2' | 'ch3' | 'ch4', compact = false) => {
    const url = String(camCfg[`stream_url_${chKey}`] || '').trim();
    const labels = { ch1: 'CH1 Route', ch2: 'CH2 Cabine IA', ch3: 'CH3 Cargo', ch4: 'CH4 Arrière' };
    const isVideo =
      Boolean(url) &&
      (url.includes('.m3u8') ||
        url.includes('.mp4') ||
        url.includes('.webm') ||
        url.startsWith('rtsp://') ||
        url.startsWith('rtsps://'));
    const isImage = url && !isVideo && (url.startsWith('http') || url.startsWith('/'));

    return (
      <div className={`relative bg-gradient-to-b from-slate-900 via-[#0a1628] to-[#050811] flex flex-col justify-between p-2.5 overflow-hidden ${compact ? 'h-28 rounded-xl border border-white/[0.08]' : 'h-48'}`}>
        {isVideo ? (
          <HlsVideoPlayer src={url} />
        ) : isImage ? (
          <img src={url} alt={labels[chKey]} className="absolute inset-0 w-full h-full object-cover" />
        ) : (
          <svg className="absolute inset-0 w-full h-full opacity-35 pointer-events-none" viewBox="0 0 400 200">
            {chKey === 'ch1' || chKey === 'ch4' ? (
              <>
                <line x1="0" y1="95" x2="400" y2="95" stroke="#06b6d4" strokeWidth="0.6" strokeDasharray="4 4" />
                <polygon points="165,95 235,95 360,200 40,200" fill="rgba(16,185,129,0.12)" stroke="#10b981" strokeWidth="1.5" />
                <line x1="200" y1="95" x2="200" y2="200" stroke="#34d399" strokeWidth="1.5" strokeDasharray="8 8" />
              </>
            ) : (
              <>
                <circle cx="200" cy="92" r="42" fill="none" stroke="#10b981" strokeWidth="1.5" strokeDasharray="6 4" />
                <rect x="155" y="48" width="90" height="95" rx="14" fill="rgba(16,185,129,0.08)" stroke="#06b6d4" strokeWidth="1.2" />
              </>
            )}
          </svg>
        )}

        <div className="relative z-10 flex items-center justify-between text-[9px] font-mono">
          <span className="px-1.5 py-0.5 rounded bg-black/70 text-emerald-300 border border-emerald-500/30">
            {labels[chKey]} • {camCfg.protocol || 'JT1078'}
          </span>
          <span className="px-1.5 py-0.5 rounded bg-black/70 text-slate-300">
            {url ? (url.startsWith('rtsp://') ? 'RTSP Bridge' : 'LIVE HD') : 'Mode ADAS'}
          </span>
        </div>

        {!compact && (
          <div className="relative z-10 flex items-end justify-between text-[10px] font-mono text-slate-300">
            <div className="bg-black/65 px-2 py-1 rounded-lg">
              <span className="text-emerald-400 font-bold">{vehicle.speed.toFixed(1)} km/h</span> •{' '}
              {vehicle.latitude.toFixed(4)}, {vehicle.longitude.toFixed(4)}
            </div>
            <span className="bg-black/65 px-2 py-1 rounded-lg">{new Date().toLocaleTimeString()}</span>
          </div>
        )}
      </div>
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.93, y: -10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.93, y: -10 }}
      className="fixed top-20 right-4 md:right-16 z-[1100] w-[calc(100vw-6rem)] max-w-[440px] sftm-glass rounded-3xl overflow-hidden shadow-2xl border border-cyan-400/30"
    >
      <div className="px-3.5 py-2.5 border-b border-white/[0.08] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
          <span className="text-xs font-medium text-white truncate">
            Live Dashcam ({camCfg.protocol}) • {vehicle.name}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setShowAdas(!showAdas);
              setShowCfg(false);
            }}
            className={`text-[10px] px-2 py-0.5 rounded-lg font-bold cursor-pointer flex items-center gap-1 ${
              showAdas
                ? 'bg-rose-500 text-white'
                : adasEvents.some((e) => !e.acknowledged)
                  ? 'bg-rose-500/25 text-rose-200 border border-rose-400/40 animate-pulse'
                  : 'bg-white/[0.08] text-amber-300'
            }`}
          >
            👁️ ADAS/DMS ({adasEvents.filter((e) => !e.acknowledged).length})
          </button>
          <button
            type="button"
            onClick={() => {
              setShowCfg(!showCfg);
              setShowAdas(false);
            }}
            className="text-[10px] px-2 py-0.5 rounded-lg bg-white/[0.08] text-cyan-300 font-bold cursor-pointer"
          >
            ⚙️ Flux
          </button>
          <button onClick={onClose} className="text-slate-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {showAdas ? (
        <div className="p-3 bg-slate-950/95 space-y-2.5 text-[11px]">
          <div className="flex items-center justify-between">
            <span className="font-medium text-amber-300">Alertes IA Fatigue &amp; ADAS (JC400 / JT808)</span>
            <span className="text-[9px] text-slate-400">WhatsApp + Gmail Auto</span>
          </div>
          <div className="grid grid-cols-4 gap-1">
            {[
              { id: 'fatigue', label: '😴 Fatigue' },
              { id: 'phone_call', label: 'Tél.' },
              { id: 'smoking', label: '🚬 Tabac' },
              { id: 'fcw', label: '💥 Choc' },
            ].map((sim) => (
              <button
                key={sim.id}
                type="button"
                onClick={async () => {
                  const token = localStorage.getItem('access_token');
                  const r = await fetch(`${apiUrl}/api/v1/fleet-intel/adas-dms`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                    body: JSON.stringify({
                      vehicle_id: vehicle.vehicleId,
                      event_type: sim.id,
                      speed: vehicle.speed,
                      latitude: vehicle.latitude,
                      longitude: vehicle.longitude,
                    }),
                  });
                  if (r.ok) {
                    setSavedMsg(`Alerte ${sim.label} envoyée (App + WhatsApp) !`);
                    setTimeout(() => setSavedMsg(null), 3000);
                    loadAdasEvents();
                  }
                }}
                className="py-1 px-1.5 rounded-lg bg-white/[0.06] hover:bg-rose-500/25 border border-white/[0.08] text-[9px] font-bold text-slate-200 cursor-pointer"
              >
                {sim.label}
              </button>
            ))}
          </div>

          <div className="space-y-1.5 max-h-44 overflow-y-auto">
            {adasEvents.length === 0 ? (
              <p className="text-center text-slate-500 py-5 text-[10px]">
                Aucune alerte ADAS / DMS détectée pour ce véhicule.
              </p>
            ) : (
              adasEvents.map((ev) => (
                <div
                  key={ev.id}
                  className={`p-2 rounded-xl border flex items-center justify-between gap-2 ${
                    ev.acknowledged
                      ? 'bg-white/[0.02] border-white/[0.06] opacity-65'
                      : 'bg-rose-500/15 border-rose-400/35'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-bold text-white truncate">
                      [{ev.category}] {ev.event_type} • {Math.round(ev.speed || 0)} km/h
                    </div>
                    <div className="text-[9px] text-slate-400">
                      {ev.created_at ? new Date(ev.created_at).toLocaleString('fr-FR') : ''}
                    </div>
                  </div>
                  {!ev.acknowledged && (
                    <button
                      type="button"
                      onClick={async () => {
                        const token = localStorage.getItem('access_token');
                        await fetch(`${apiUrl}/api/v1/fleet-intel/adas-dms/${ev.id}/ack`, {
                          method: 'PUT',
                          headers: { Authorization: `Bearer ${token}` },
                        });
                        loadAdasEvents();
                      }}
                      className="px-2 py-1 rounded-lg bg-emerald-500 text-slate-950 text-[9px] font-semibold shrink-0 cursor-pointer"
                    >
                      OK
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      ) : showCfg ? (
        <form onSubmit={saveCamConfig} className="p-3 bg-slate-950/90 space-y-2 text-[11px]">
          <div className="grid grid-cols-2 gap-1.5">
            <select
              value={camCfg.protocol || 'JT1078'}
              onChange={(e) => setCamCfg({ ...camCfg, protocol: e.target.value })}
              className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
            >
              <option value="JT1078">JT/T 1078 (4G MDVR)</option>
              <option value="RTSP">RTSP / MediaMTX</option>
              <option value="HLS">HLS (.m3u8)</option>
              <option value="MJPEG">HTTP / MJPEG</option>
            </select>
            <input
              value={camCfg.camera_imei || ''}
              onChange={(e) => setCamCfg({ ...camCfg, camera_imei: e.target.value })}
              placeholder="IMEI Caméra (opt.)"
              className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
            />
          </div>
          {(['ch1', 'ch2', 'ch3', 'ch4'] as const).map((k, i) => (
            <input
              key={k}
              value={camCfg[`stream_url_${k}`] || ''}
              onChange={(e) => setCamCfg({ ...camCfg, [`stream_url_${k}`]: e.target.value })}
              placeholder={`URL Flux CH${i + 1} (https://.../stream.m3u8 ou rtsp://...)`}
              className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-slate-100 font-mono text-[10px]"
            />
          ))}
          <button type="submit" className="w-full py-2 rounded-xl bg-emerald-500 text-slate-950 font-semibold cursor-pointer">
            Enregistrer Flux Caméras
          </button>
        </form>
      ) : channel === 'quad' ? (
        <div className="grid grid-cols-2 gap-1.5 p-2 bg-slate-950">
          {(['ch1', 'ch2', 'ch3', 'ch4'] as const).map((k) => (
            <div key={k} onClick={() => setChannel(k)} className="cursor-pointer">
              {renderChannelFeed(k, true)}
            </div>
          ))}
        </div>
      ) : (
        renderChannelFeed(channel)
      )}

      {/* Controls */}
      <div className="p-2.5 bg-slate-950/80 flex items-center justify-between gap-2">
        <div className="flex gap-1 bg-slate-900 p-1 rounded-xl border border-white/[0.06] text-[10px] font-bold">
          {[
            { id: 'ch1' as const, lbl: 'CH1' },
            { id: 'ch2' as const, lbl: 'CH2' },
            { id: 'ch3' as const, lbl: 'CH3' },
            { id: 'ch4' as const, lbl: 'CH4' },
            { id: 'quad' as const, lbl: 'Quad' },
          ].map((c) => (
            <button
              key={c.id}
              onClick={() => setChannel(c.id)}
              className={`px-2 py-1 rounded-lg cursor-pointer ${
                channel === c.id ? 'bg-emerald-600 text-white' : 'text-slate-400'
              }`}
            >
              {c.lbl}
            </button>
          ))}
        </div>

        <button
          onClick={captureSnapshot}
          disabled={capturing}
          className="px-3 py-1.5 rounded-xl bg-[#10b981] text-slate-950 font-medium text-[11px] flex items-center gap-1 cursor-pointer"
        >
          <Camera className="w-3.5 h-3.5" />
          {capturing ? '...' : 'Capturer'}
        </button>
      </div>

      {savedMsg && (
        <div className="px-3 py-1.5 bg-emerald-500/20 text-emerald-300 text-[11px] font-bold text-center">
          {savedMsg}
        </div>
      )}
    </motion.div>
  );
}

// ─── 4. COMMAND PALETTE CTRL+K (2026 INSTANT GLOBAL SEARCH) ──────────────────
export function SftmCommandPalette({
  open,
  onClose,
  vehiclesList,
  pois,
  geofences,
  onSelectVehicle,
  onFocusCoords,
  onSelectTab,
}: {
  open: boolean;
  onClose: () => void;
  vehiclesList: any[];
  pois: any[];
  geofences: any[];
  onSelectVehicle: (id: string) => void;
  onFocusCoords: (lat: number, lng: number) => void;
  onSelectTab: (tab: any) => void;
}) {
  const [q, setQ] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (open) onClose();
      } else if (e.key === 'Escape' && open) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const term = q.trim().toLowerCase();
  const matchedVehicles = vehiclesList.filter(
    (v) => v.name.toLowerCase().includes(term) || (v.license_plate || '').toLowerCase().includes(term),
  );
  const matchedPois = pois.filter((p) => p.name.toLowerCase().includes(term));

  const quickModules = [
    { id: 'eco', label: 'Scorecard Eco-Driving & Sécurité' },
    { id: 'events', label: "Règles d'Alertes & Notifications" },
    { id: 'geofences', label: 'Zones Geofence, POI & Itinéraires' },
    { id: 'chat', label: 'Messagerie Chauffeurs & Caméra Dashcam' },
    { id: 'sharing', label: 'Générer Lien de Partage Live Client' },
    { id: 'reports', label: 'Exporter Rapports CSV / JSON / PDF' },
  ].filter((m) => m.label.toLowerCase().includes(term));

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[3200] bg-black/70 backdrop-blur-md flex items-start justify-center pt-20 p-4"
        >
          <motion.div
            initial={{ scale: 0.96, y: -10 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.96, y: -10 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg sftm-glass rounded-3xl overflow-hidden shadow-2xl"
          >
            <div className="p-4 border-b border-white/[0.08] flex items-center gap-3">
              <Search className="w-4 h-4 text-emerald-400 shrink-0" />
              <input
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Rechercher véhicule, plaque, POI, module SFTMGPS..."
                className="w-full bg-transparent text-sm text-white placeholder-slate-500 focus:outline-none"
              />
              <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-900 text-slate-400 border border-white/[0.06]">
                ESC
              </span>
            </div>

            <div className="max-h-80 overflow-y-auto p-2 space-y-2 text-xs">
              {matchedVehicles.length > 0 && (
                <div>
                  <p className="px-3 py-1 text-[10px] font-bold uppercase text-slate-500">Véhicules</p>
                  {matchedVehicles.slice(0, 5).map((v) => (
                    <button
                      key={v.vehicleId}
                      onClick={() => {
                        onSelectVehicle(v.vehicleId);
                        onClose();
                      }}
                      className="w-full px-3 py-2 rounded-2xl hover:bg-emerald-500/15 flex items-center justify-between text-left cursor-pointer"
                    >
                      <span className="flex items-center gap-2 font-bold text-slate-100">
                        <Car className="w-4 h-4 text-emerald-400" /> {v.name}
                      </span>
                      <span className="text-[11px] text-emerald-400 font-mono">{v.speed.toFixed(0)} km/h</span>
                    </button>
                  ))}
                </div>
              )}

              {matchedPois.length > 0 && (
                <div>
                  <p className="px-3 py-1 text-[10px] font-bold uppercase text-slate-500">Points d&apos;Intérêt (POI)</p>
                  {matchedPois.slice(0, 4).map((p) => (
                    <button
                      key={p.id}
                      onClick={() => {
                        onFocusCoords(p.latitude, p.longitude);
                        onClose();
                      }}
                      className="w-full px-3 py-2 rounded-2xl hover:bg-cyan-500/15 flex items-center justify-between text-left cursor-pointer"
                    >
                      <span className="flex items-center gap-2 font-semibold text-slate-200">
                        <MapPin className="w-4 h-4 text-cyan-400" /> {p.name}
                      </span>
                      <span className="text-[10px] text-slate-400 uppercase">{p.category}</span>
                    </button>
                  ))}
                </div>
              )}

              {quickModules.length > 0 && (
                <div>
                  <p className="px-3 py-1 text-[10px] font-bold uppercase text-slate-500">Accès Rapide Modules</p>
                  {quickModules.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => {
                        onSelectTab(m.id);
                        onClose();
                      }}
                      className="w-full px-3 py-2 rounded-2xl hover:bg-white/[0.06] flex items-center justify-between text-left text-slate-200 cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <Zap className="w-3.5 h-3.5 text-amber-400" /> {m.label}
                      </span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-slate-500" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
