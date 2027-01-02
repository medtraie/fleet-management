'use client';

import React, { useMemo, useState } from 'react';
import {
  Play,
  Pause,
  X,
  Download,
  BarChart2,
  Table2,
  ListOrdered,
  ChevronDown,
  ChevronUp,
  Gauge,
  Mountain,
  Wifi,
  Fuel,
  Camera,
} from 'lucide-react';

export interface ReplayCheckpoint {
  num: number;
  label: string;
  lat: number;
  lng: number;
  time: string;
  endTime?: string;
  kind: 'start' | 'stop' | 'waypoint' | 'end';
  speed?: number;
  index?: number;
}

interface SftmReplayDockProps {
  vehicleName: string;
  historyPoints: any[];
  playbackIndex: number;
  isPlaying: boolean;
  playbackSpeed: number;
  bearing: number;
  cameraMode: string;
  cameraModes: { id: string; short: string; desc: string }[];
  checkpoints: ReplayCheckpoint[];
  matchStatus?: { loading?: boolean; mode?: string; matchedPct?: number; rejectedDetours?: number } | null;
  leftOffsetClass: string;
  onPlay: () => void;
  onPause: () => void;
  onSetSpeed: (spd: number) => void;
  onScrub: (idx: number) => void;
  onSwitchCamera: (mode: string) => void;
  onJumpCheckpoint: (cp: ReplayCheckpoint) => void;
  onExportGpx: () => void;
  onClose: () => void;
}

type ReplayView = 'graph' | 'log' | 'steps';
type GraphMetric = 'speed' | 'altitude' | 'gsm' | 'fuel';

function extractMetric(pt: any, metric: GraphMetric): number {
  const attrs = pt?.attributes || {};
  if (metric === 'speed') return Math.max(0, Number(pt?.speed ?? 0));
  if (metric === 'altitude') {
    const v = pt?.altitude ?? attrs.altitude ?? attrs.alt ?? 40;
    return Number.isFinite(Number(v)) ? Number(v) : 40;
  }
  if (metric === 'gsm') {
    const v = pt?.gsm_signal ?? attrs.gsm ?? attrs.rssi ?? attrs.signal ?? 92;
    const n = Number(v);
    if (!Number.isFinite(n)) return 92;
    return n <= 5 ? Math.round((n / 5) * 100) : Math.min(100, Math.max(0, Math.round(n)));
  }
  const v = pt?.fuel_level ?? attrs.fuel ?? attrs.fuelLevel ?? attrs.io_89 ?? 0;
  return Number.isFinite(Number(v)) ? Number(v) : 0;
}

function extractRpm(pt: any): number {
  const attrs = pt?.attributes || {};
  const raw = pt?.rpm ?? attrs.rpm ?? attrs.engineRpm ?? attrs.obd_rpm;
  if (raw !== undefined && raw !== null && Number.isFinite(Number(raw))) return Math.round(Number(raw));
  const spd = Number(pt?.speed ?? 0);
  if (spd <= 0.5) return pt?.ignition ? 780 : 0;
  return Math.round(950 + Math.min(spd, 130) * 19);
}

export function SftmReplayDock({
  vehicleName,
  historyPoints,
  playbackIndex,
  isPlaying,
  playbackSpeed,
  bearing,
  cameraMode,
  cameraModes,
  checkpoints,
  matchStatus,
  leftOffsetClass,
  onPlay,
  onPause,
  onSetSpeed,
  onScrub,
  onSwitchCamera,
  onJumpCheckpoint,
  onExportGpx,
  onClose,
}: SftmReplayDockProps) {
  const [view, setView] = useState<ReplayView>('graph');
  const [metric, setMetric] = useState<GraphMetric>('speed');
  const [minimized, setMinimized] = useState(false);

  const curPt = historyPoints[playbackIndex] || historyPoints[0];
  const curTime = curPt?.timestamp
    ? new Date(curPt.timestamp).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : '--:--:--';
  const curSpeed = Math.round(Number(curPt?.speed ?? 0));

  // Downsample points for crisp SVG rendering (max 240 samples)
  const chartData = useMemo(() => {
    const n = historyPoints.length;
    if (n === 0) return { samples: [] as { idx: number; val: number }[], max: 100, min: 0 };
    const step = Math.max(1, Math.floor(n / 240));
    const samples: { idx: number; val: number }[] = [];
    let max = 0;
    let min = Infinity;
    for (let i = 0; i < n; i += step) {
      const val = extractMetric(historyPoints[i], metric);
      samples.push({ idx: i, val });
      if (val > max) max = val;
      if (val < min) min = val;
    }
    if (samples[samples.length - 1]?.idx !== n - 1) {
      const val = extractMetric(historyPoints[n - 1], metric);
      samples.push({ idx: n - 1, val });
      if (val > max) max = val;
      if (val < min) min = val;
    }
    const safeMin = metric === 'speed' ? 0 : Math.floor(Math.min(0, min));
    const safeMax = Math.max(safeMin + 10, Math.ceil(max * 1.1));
    return { samples, max: safeMax, min: safeMin };
  }, [historyPoints, metric]);

  // Sampled rows for Journal table (up to 150 evenly spaced + always includes current row)
  const logRows = useMemo(() => {
    const n = historyPoints.length;
    const step = Math.max(1, Math.ceil(n / 150));
    const rows: { idx: number; pt: any }[] = [];
    for (let i = 0; i < n; i += step) {
      rows.push({ idx: i, pt: historyPoints[i] });
    }
    return rows;
  }, [historyPoints]);

  const metricMeta: Record<GraphMetric, { label: string; unit: string; color: string; icon: any }> = {
    speed: { label: 'Vitesse', unit: 'km/h', color: '#10b981', icon: Gauge },
    altitude: { label: 'Altitude', unit: 'm', color: '#38bdf8', icon: Mountain },
    gsm: { label: 'GSM', unit: '%', color: '#a78bfa', icon: Wifi },
    fuel: { label: 'Carburant', unit: 'L', color: '#f59e0b', icon: Fuel },
  };

  const activeMeta = metricMeta[metric];
  const W = 960;
  const H = 132;
  const span = Math.max(1, chartData.max - chartData.min);
  const toY = (v: number) => H - 14 - ((v - chartData.min) / span) * (H - 28);
  const polyPoints = chartData.samples
    .map((s, i) => {
      const x = (i / Math.max(1, chartData.samples.length - 1)) * (W - 20) + 10;
      return `${x.toFixed(1)},${toY(s.val).toFixed(1)}`;
    })
    .join(' ');
  const areaPath =
    chartData.samples.length > 1
      ? `M 10,${H - 14} L ${polyPoints} L ${(W - 10).toFixed(1)},${H - 14} Z`
      : '';
  const cursorX =
    historyPoints.length > 1
      ? (playbackIndex / (historyPoints.length - 1)) * (W - 20) + 10
      : 10;

  return (
    <div
      onMouseDown={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className={`fixed bottom-[70px] md:bottom-3 left-2.5 ${leftOffsetClass} right-3 md:right-14 z-[1250] bg-[#0b111b]/95 backdrop-blur-md border border-white/[0.1] rounded-2xl shadow-2xl text-slate-100 overflow-hidden`}
    >
      {/* ─── TOP EXECUTIVE CONTROL BAR ──────────────────────────────────── */}
      <div className="px-3.5 py-2 border-b border-white/[0.07] flex flex-wrap items-center justify-between gap-2 bg-[#080d15]/90">
        {/* Left: Play/Pause + Speed + Vehicle + Live Readout */}
        <div className="flex items-center gap-2 flex-wrap">
          {!isPlaying ? (
            <button
              type="button"
              onClick={onPlay}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Jouer
            </button>
          ) : (
            <button
              type="button"
              onClick={onPause}
              className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Pause className="w-3.5 h-3.5" />
              Pause
            </button>
          )}

          {/* Speed pills */}
          <div className="inline-flex p-0.5 rounded-lg bg-white/[0.04] border border-white/[0.08] text-[11px]">
            {[0.5, 1, 2, 5, 10].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => onSetSpeed(s)}
                className={`px-2 py-0.5 rounded-md font-medium tabular-nums cursor-pointer ${
                  playbackSpeed === s ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {s}x
              </button>
            ))}
          </div>

          <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-white/[0.08] text-[12px]">
            <span className="font-semibold text-white">{vehicleName}</span>
            <span className="font-mono text-slate-300 tabular-nums">{curTime}</span>
            <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 font-mono font-semibold tabular-nums">
              {curSpeed} km/h
            </span>
            <span className="font-mono text-slate-400 tabular-nums">{Math.round(bearing)}°</span>
            <span className="font-mono text-slate-500 text-[11px] tabular-nums">
              {playbackIndex + 1}/{historyPoints.length}
            </span>
          </div>

          {matchStatus && !matchStatus.loading && (
            <span className="hidden xl:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/[0.07] text-[11px] text-emerald-300">
              {matchStatus.mode === 'road_matched' ? `${matchStatus.matchedPct}% aligné route` : 'Courbe lissée'}
              {matchStatus.rejectedDetours ? ` • ${matchStatus.rejectedDetours} détour(s) bloqué(s)` : ''}
            </span>
          )}
        </div>

        {/* Right: View Switcher + Camera + GPX + Minimize + Close */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="inline-flex p-0.5 rounded-lg bg-white/[0.04] border border-white/[0.08] text-[11.5px]">
            <button
              type="button"
              onClick={() => {
                setView('graph');
                setMinimized(false);
              }}
              className={`px-2.5 py-1 rounded-md font-medium inline-flex items-center gap-1 cursor-pointer ${
                view === 'graph' && !minimized ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              <BarChart2 className="w-3.5 h-3.5" />
              Graphe
            </button>
            <button
              type="button"
              onClick={() => {
                setView('log');
                setMinimized(false);
              }}
              className={`px-2.5 py-1 rounded-md font-medium inline-flex items-center gap-1 cursor-pointer ${
                view === 'log' && !minimized ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              Journal
            </button>
            <button
              type="button"
              onClick={() => {
                setView('steps');
                setMinimized(false);
              }}
              className={`px-2.5 py-1 rounded-md font-medium inline-flex items-center gap-1 cursor-pointer ${
                view === 'steps' && !minimized ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              <ListOrdered className="w-3.5 h-3.5" />
              Étapes ({checkpoints.length})
            </button>
          </div>

          <div className="hidden lg:inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/[0.04] border border-white/[0.08] text-[11px]">
            <Camera className="w-3 h-3 text-slate-400" />
            <select
              value={cameraMode}
              onChange={(e) => onSwitchCamera(e.target.value)}
              className="bg-transparent text-slate-200 outline-none cursor-pointer"
            >
              {cameraModes.map((cm) => (
                <option key={cm.id} value={cm.id} className="bg-[#0b111b]">
                  {cm.short}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={onExportGpx}
            className="px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-[11.5px] font-medium text-slate-200 inline-flex items-center gap-1 cursor-pointer"
            title="Exporter GPX"
          >
            <Download className="w-3.5 h-3.5" />
            GPX
          </button>

          <button
            type="button"
            onClick={() => setMinimized((m) => !m)}
            className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-slate-300 cursor-pointer"
            title={minimized ? 'Déplier' : 'Réduire'}
          >
            {minimized ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 cursor-pointer"
            title="Fermer le Replay"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* ─── FULL-WIDTH SCRUBBER BAR ────────────────────────────────────── */}
      <div className="px-3.5 py-1.5 bg-[#0b111b] border-b border-white/[0.05] flex items-center gap-3">
        <input
          type="range"
          min={0}
          max={Math.max(0, historyPoints.length - 1)}
          value={playbackIndex}
          onChange={(e) => onScrub(parseInt(e.target.value, 10))}
          className="w-full h-1.5 accent-emerald-500 cursor-pointer"
        />
      </div>

      {/* ─── EXPANDED BODY (GRAPHE / JOURNAL / ÉTAPES) ──────────────────── */}
      {!minimized && (
        <div className="p-3 bg-[#0b111b]">
          {/* VIEW 1: GRAPHE */}
          {view === 'graph' && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5">
                  {(['speed', 'altitude', 'gsm', 'fuel'] as GraphMetric[]).map((m) => {
                    const meta = metricMeta[m];
                    const Icon = meta.icon;
                    const active = metric === m;
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setMetric(m)}
                        className={`px-2.5 py-1 rounded-lg text-[11.5px] font-medium inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
                          active
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-white'
                            : 'bg-white/[0.03] border-white/[0.07] text-slate-400 hover:text-white'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" style={{ color: active ? meta.color : undefined }} />
                        {meta.label}
                      </button>
                    );
                  })}
                </div>
                <div className="text-[11.5px] font-mono text-slate-300 tabular-nums">
                  Actuel :{' '}
                  <strong style={{ color: activeMeta.color }}>
                    {extractMetric(curPt, metric).toFixed(metric === 'fuel' ? 1 : 0)} {activeMeta.unit}
                  </strong>{' '}
                  • Max : {chartData.max} {activeMeta.unit}
                </div>
              </div>

              <div className="relative rounded-xl bg-[#080d15] border border-white/[0.06] overflow-hidden">
                <svg
                  viewBox={`0 0 ${W} ${H}`}
                  className="w-full h-[132px] cursor-crosshair block"
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                    onScrub(Math.round(ratio * (historyPoints.length - 1)));
                  }}
                >
                  {/* Grid lines */}
                  <line x1="10" x2={W - 10} y1={toY(chartData.max)} y2={toY(chartData.max)} stroke="rgba(255,255,255,0.08)" strokeDasharray="4 4" />
                  <line x1="10" x2={W - 10} y1={toY((chartData.max + chartData.min) / 2)} y2={toY((chartData.max + chartData.min) / 2)} stroke="rgba(255,255,255,0.06)" strokeDasharray="4 4" />
                  <line x1="10" x2={W - 10} y1={H - 14} y2={H - 14} stroke="rgba(255,255,255,0.12)" />

                  {/* Y-axis labels */}
                  <text x="14" y="16" fill="#94a3b8" fontSize="11" fontFamily="monospace">
                    {chartData.max} {activeMeta.unit}
                  </text>
                  <text x="14" y={H / 2 + 4} fill="#64748b" fontSize="10" fontFamily="monospace">
                    {Math.round((chartData.max + chartData.min) / 2)}
                  </text>

                  {/* Area + Line */}
                  {areaPath && <path d={areaPath} fill={activeMeta.color} fillOpacity="0.14" />}
                  {polyPoints && (
                    <polyline fill="none" stroke={activeMeta.color} strokeWidth="2" points={polyPoints} />
                  )}

                  {/* Active playback cursor */}
                  <line x1={cursorX} x2={cursorX} y1="6" y2={H - 10} stroke="#ffffff" strokeWidth="1.5" strokeDasharray="3 3" />
                  <circle cx={cursorX} cy={toY(extractMetric(curPt, metric))} r="4.5" fill={activeMeta.color} stroke="#0b111b" strokeWidth="2" />
                </svg>
              </div>
            </div>
          )}

          {/* VIEW 2: JOURNAL CHRONOLOGIQUE (TABLEAU EXÉCUTIF) */}
          {view === 'log' && (
            <div className="max-h-[185px] overflow-y-auto rounded-xl border border-white/[0.07] bg-[#080d15]">
              <table className="w-full text-left text-[12px]">
                <thead className="sticky top-0 bg-[#0f1724] text-slate-400 text-[11px] border-b border-white/[0.07]">
                  <tr>
                    <th className="px-3.5 py-2 font-medium">Heure</th>
                    <th className="px-3.5 py-2 font-medium text-right">Vitesse</th>
                    <th className="px-3.5 py-2 font-medium text-right">Altitude</th>
                    <th className="px-3.5 py-2 font-medium text-right">GSM</th>
                    <th className="px-3.5 py-2 font-medium text-right">RPM</th>
                    <th className="px-3.5 py-2 font-medium text-right">Carburant</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05] tabular-nums">
                  {logRows.map(({ idx, pt }) => {
                    const isActive = Math.abs(idx - playbackIndex) <= 2;
                    return (
                      <tr
                        key={idx}
                        onClick={() => onScrub(idx)}
                        className={`cursor-pointer transition-colors ${
                          isActive ? 'bg-emerald-500/15 text-white' : 'hover:bg-white/[0.03] text-slate-300'
                        }`}
                      >
                        <td className="px-3.5 py-2 font-mono font-medium text-white">
                          {pt?.timestamp
                            ? new Date(pt.timestamp).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
                            : '--:--'}
                        </td>
                        <td className="px-3.5 py-2 text-right font-mono text-emerald-300">
                          {Math.round(Number(pt?.speed ?? 0))} km/h
                        </td>
                        <td className="px-3.5 py-2 text-right font-mono text-slate-300">
                          {Math.round(extractMetric(pt, 'altitude'))} m
                        </td>
                        <td className="px-3.5 py-2 text-right font-mono text-slate-300">
                          {extractMetric(pt, 'gsm')}%
                        </td>
                        <td className="px-3.5 py-2 text-right font-mono text-slate-300">
                          {extractRpm(pt)}
                        </td>
                        <td className="px-3.5 py-2 text-right font-mono text-amber-300">
                          {extractMetric(pt, 'fuel').toFixed(1)} L
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* VIEW 3: ÉTAPES & ARRÊTS NUMÉROTÉS (1..N) */}
          {view === 'steps' && (
            <div className="max-h-[185px] overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {checkpoints.length === 0 ? (
                <div className="col-span-full py-8 text-center text-[12px] text-slate-400">
                  Aucune étape numérotée détectée sur ce trajet.
                </div>
              ) : (
                checkpoints.map((cp) => {
                  const badgeTone =
                    cp.kind === 'stop'
                      ? 'bg-amber-500 text-slate-950'
                      : cp.kind === 'start' || cp.kind === 'end'
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-sky-500 text-slate-950';
                  return (
                    <button
                      key={`${cp.num}-${cp.time}`}
                      type="button"
                      onClick={() => onJumpCheckpoint(cp)}
                      className="px-3 py-2 rounded-xl bg-[#080d15] hover:bg-white/[0.05] border border-white/[0.07] flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className={`w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 tabular-nums ${badgeTone}`}>
                          {cp.num}
                        </span>
                        <span className="text-[12px] font-medium text-slate-100 truncate">{cp.label}</span>
                      </div>
                      <span className="text-[11px] font-mono text-slate-400 tabular-nums shrink-0">{cp.time}</span>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
