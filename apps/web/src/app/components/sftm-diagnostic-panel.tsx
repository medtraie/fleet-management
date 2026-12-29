'use client';

import React, { useEffect, useState } from 'react';
import {
  Stethoscope,
  Server,
  Wifi,
  Cpu,
  Gauge,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Loader2,
  RefreshCw,
  MapPin,
  Wrench,
  Send,
} from 'lucide-react';

export function SftmDiagnosticPanel({
  apiUrl,
  vehiclesList,
  selectedVehicleId,
  socketConnected,
  onFocusCoords,
}: {
  apiUrl: string;
  vehiclesList: any[];
  selectedVehicleId: string | null;
  socketConnected: boolean;
  onFocusCoords: (lat: number, lng: number) => void;
}) {
  const [vehicleId, setVehicleId] = useState<string>(selectedVehicleId || '');
  const [loading, setLoading] = useState(false);
  const [diag, setDiag] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [mechPhone, setMechPhone] = useState('');
  const [mechSent, setMechSent] = useState<string | null>(null);
  const [sendingMech, setSendingMech] = useState(false);

  useEffect(() => {
    if (!vehicleId && vehiclesList.length > 0) {
      setVehicleId(selectedVehicleId || vehiclesList[0].vehicleId);
    }
  }, [vehiclesList, selectedVehicleId, vehicleId]);

  const runDiagnostic = async (targetId = vehicleId) => {
    if (!targetId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${apiUrl}/api/v1/fleet-intel/diagnostic/${targetId}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('access_token')}` },
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Erreur lors du diagnostic');
      }
      setDiag(await res.json());
    } catch (e: any) {
      setError(e.message || 'Impossible de contacter le serveur');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (vehicleId) runDiagnostic(vehicleId);
  }, [vehicleId]);

  const badge = (ok: boolean, okText = 'OK', failText = 'Alerte') => (
    <span
      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase inline-flex items-center gap-1 ${
        ok ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
      }`}
    >
      {ok ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
      {ok ? okText : failText}
    </span>
  );

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="p-3 border-b border-white/[0.08] bg-white/[0.02] space-y-2 shrink-0">
        <div className="flex gap-1.5">
          <select
            value={vehicleId}
            onChange={(e) => setVehicleId(e.target.value)}
            className="flex-1 min-w-0 bg-slate-950/80 border border-white/[0.1] rounded-xl px-2.5 py-2 text-xs text-slate-100"
          >
            {vehiclesList.length === 0 && <option value="">Aucun véhicule</option>}
            {vehiclesList.map((v) => (
              <option key={v.vehicleId} value={v.vehicleId}>
                {v.name}
              </option>
            ))}
          </select>
          <button
            onClick={() => runDiagnostic(vehicleId)}
            disabled={loading || !vehicleId}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0 transition-colors"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            Scanner
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
        {error && (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" /> {error}
          </div>
        )}

        {diag && (
          <div className="space-y-4">
            {/* Score Global */}
            <div className="p-4 rounded-2xl bg-[#111827] border border-emerald-500/30 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
                  <Stethoscope className="w-3.5 h-3.5 text-emerald-400" /> Santé Globale Système
                </p>
                <p className="text-2xl font-bold text-white mt-0.5">{diag.overallScore}%</p>
                <p className="text-[11px] text-slate-400">
                  Vérifié à {new Date(diag.checkedAt).toLocaleTimeString()}
                </p>
              </div>
              <div
                className={`w-12 h-12 rounded-xl flex items-center justify-center font-bold text-sm border ${
                  diag.overallScore >= 85
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : diag.overallScore >= 60
                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                      : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                }`}
              >
                {diag.overallScore >= 85 ? 'A+' : diag.overallScore >= 60 ? 'B' : 'C'}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
            {/* 1. Serveur Contabo */}
            <div className="p-4 rounded-2xl bg-[#111827] border border-white/[0.08] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white flex items-center gap-1.5">
                  <Server className="w-3.5 h-3.5 text-emerald-400" /> État Serveur Contabo
                </span>
                {badge(diag.server.apiOnline && diag.server.postgresOnline, 'En ligne', 'Hors ligne')}
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                <div className="p-2 rounded-xl bg-slate-950/70 flex justify-between">
                  <span className="text-slate-400">PostgreSQL</span>
                  <strong className="text-emerald-300 font-mono">{diag.server.dbLatencyMs} ms</strong>
                </div>
                <div className="p-2 rounded-xl bg-slate-950/70 flex justify-between">
                  <span className="text-slate-400">TCP GPS</span>
                  <strong className={diag.server.gpsServerOnline ? 'text-emerald-300' : 'text-rose-300'}>
                    {diag.server.gpsServerOnline ? 'Actif' : 'Arrêté'}
                  </strong>
                </div>
              </div>
              <div className="flex gap-1.5 text-[11px] font-mono">
                {[
                  { port: 5001, label: 'TK103', ok: diag.server.gpsTcpPorts.p5001 },
                  { port: 5002, label: 'GT06', ok: diag.server.gpsTcpPorts.p5002 },
                  { port: 5027, label: 'Teltonika', ok: diag.server.gpsTcpPorts.p5027 },
                ].map((p) => (
                  <span
                    key={p.port}
                    className={`flex-1 py-1 rounded-lg text-center border ${
                      p.ok
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                        : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                    }`}
                  >
                    {p.label}:{p.port}
                  </span>
                ))}
              </div>
            </div>

            {/* 2. Connexion & Flux */}
            <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-emerald-300 flex items-center gap-1.5">
                  <Wifi className="w-3.5 h-3.5" /> Connexion & Télémétrie
                </span>
                {badge(diag.connection.online && socketConnected, 'Connecté', 'Inactif')}
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                <div className="p-2 rounded-xl bg-slate-950/70 flex justify-between">
                  <span className="text-slate-400">WebSocket</span>
                  <strong className={socketConnected ? 'text-emerald-300' : 'text-amber-300'}>
                    {socketConnected ? 'Temps Réel' : 'Reconnexion'}
                  </strong>
                </div>
                <div className="p-2 rounded-xl bg-slate-950/70 flex justify-between">
                  <span className="text-slate-400">Trames 24h</span>
                  <strong className="text-white font-mono">{diag.connection.packets24h}</strong>
                </div>
                <div className="p-2 rounded-xl bg-slate-950/70 flex justify-between">
                  <span className="text-slate-400">Dernier signal</span>
                  <strong className="text-emerald-400 font-mono">
                    {diag.connection.ageSeconds !== null
                      ? diag.connection.ageSeconds < 60
                        ? `${diag.connection.ageSeconds}s`
                        : `${Math.round(diag.connection.ageSeconds / 60)}m`
                      : 'Jamais'}
                  </strong>
                </div>
                <div className="p-2 rounded-xl bg-slate-950/70 flex justify-between">
                  <span className="text-slate-400">Alertes / Radars</span>
                  <strong className="text-amber-300 font-mono">
                    {diag.connection.alerts24h} / {diag.connection.radarViolations24h}
                  </strong>
                </div>
              </div>
            </div>

            {/* 3. Boîtier GPS */}
            <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-white flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5 text-emerald-400" /> Boîtier GPS & Satellite
                </span>
                {badge(diag.tracker.linked && diag.tracker.gpsFixValid, 'Fix GPS OK', 'À vérifier')}
              </div>
              <div className="space-y-1 text-[11px] bg-slate-950/70 p-2.5 rounded-xl">
                <div className="flex justify-between">
                  <span className="text-slate-400">IMEI</span>
                  <strong className="text-white font-mono">{diag.tracker.imei || 'Non associé'}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Protocole / SIM</span>
                  <strong className="text-emerald-400">
                    {diag.tracker.protocol || '--'} {diag.tracker.simNumber ? `• ${diag.tracker.simNumber}` : ''}
                  </strong>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Position GPS</span>
                  {diag.tracker.latitude !== null ? (
                    <button
                      onClick={() => onFocusCoords(diag.tracker.latitude, diag.tracker.longitude)}
                      className="text-emerald-300 hover:underline font-mono inline-flex items-center gap-1 cursor-pointer"
                    >
                      <MapPin className="w-3 h-3" />
                      {diag.tracker.latitude.toFixed(4)}, {diag.tracker.longitude.toFixed(4)}
                    </button>
                  ) : (
                    <strong className="text-slate-500">--</strong>
                  )}
                </div>
              </div>
            </div>

            {/* 4. Les Capteurs */}
            <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-amber-300 flex items-center gap-1.5">
                  <Gauge className="w-3.5 h-3.5" /> Les Capteurs ({diag.sensors.items.length})
                </span>
                <span className="text-[11px] text-slate-400">{diag.sensors.configuredCount} configuré(s)</span>
              </div>
              <div className="space-y-1">
                {diag.sensors.items.map((s: any, idx: number) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-slate-950/70 text-[11px]"
                  >
                    <span className="text-slate-300">{s.name}</span>
                    <strong className={s.ok ? 'text-emerald-300 font-mono' : 'text-slate-500 font-mono'}>
                      {s.value}
                    </strong>
                  </div>
                ))}
              </div>
            </div>

            {/* 5. OBD-II / CANBUS (Codes DTC & Moteur) */}
            <div className="p-3 rounded-2xl bg-slate-700 border border-indigo-400/30 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-indigo-200 flex items-center gap-1.5">
                  <Wrench className="w-3.5 h-3.5 text-indigo-300" /> OBD-II / CANBUS (Codes DTC)
                </span>
                {badge(
                  (diag.obd?.dtcCount || 0) === 0 && (diag.obd?.dtcCodes?.length || 0) === 0,
                  '0 Défaut',
                  `${Math.max(diag.obd?.dtcCount || 0, diag.obd?.dtcCodes?.length || 0)} DTC`,
                )}
              </div>

              <div className="grid grid-cols-3 gap-1.5 text-center text-[11px]">
                <div className="p-2 rounded-xl bg-slate-950/75 border border-white/[0.06]">
                  <span className="text-slate-400 block text-[11px]">Temp. Moteur</span>
                  <strong className="text-emerald-400 font-mono">
                    {diag.obd?.coolantTempC !== null && diag.obd?.coolantTempC !== undefined
                      ? `${diag.obd.coolantTempC}°C`
                      : '--'}
                  </strong>
                </div>
                <div className="p-2 rounded-xl bg-slate-950/75 border border-white/[0.06]">
                  <span className="text-slate-400 block text-[11px]">Régime (RPM)</span>
                  <strong className="text-emerald-300 font-mono">
                    {diag.obd?.engineRpm !== null && diag.obd?.engineRpm !== undefined ? diag.obd.engineRpm : '--'}
                  </strong>
                </div>
                <div className="p-2 rounded-xl bg-slate-950/75 border border-white/[0.06]">
                  <span className="text-slate-400 block text-[11px]">Conso OBD</span>
                  <strong className="text-amber-300 font-mono">
                    {diag.obd?.obdFuelL100 !== null && diag.obd?.obdFuelL100 !== undefined
                      ? `${diag.obd.obdFuelL100} L/100`
                      : '--'}
                  </strong>
                </div>
              </div>

              {diag.obd?.dtcCodes?.length > 0 && (
                <div className="space-y-1">
                  {diag.obd.dtcCodes.map((d: any, i: number) => (
                    <div
                      key={i}
                      className="p-2 rounded-xl bg-rose-500/15 border border-rose-400/30 flex items-start justify-between gap-2 text-[11px]"
                    >
                      <span className="font-mono font-semibold text-rose-300 shrink-0">{d.code}</span>
                      <span className="text-rose-100 text-right">{d.description}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex gap-1.5 pt-1">
                <input
                  value={mechPhone}
                  onChange={(e) => setMechPhone(e.target.value)}
                  placeholder="Tél. Mécanicien (optionnel)"
                  className="flex-1 bg-slate-950/80 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-[11px] text-slate-100 outline-none"
                />
                <button
                  type="button"
                  disabled={sendingMech}
                  onClick={async () => {
                    setSendingMech(true);
                    setMechSent(null);
                    try {
                      const r = await fetch(`${apiUrl}/api/v1/fleet-intel/diagnostic/${vehicleId}/send-mechanic`, {
                        method: 'POST',
                        headers: {
                          'Content-Type': 'application/json',
                          Authorization: `Bearer ${localStorage.getItem('access_token')}`,
                        },
                        body: JSON.stringify({ mechanic_phone: mechPhone.trim() || undefined }),
                      });
                      if (r.ok) setMechSent('Rapport OBD-II envoyé au mécanicien !');
                    } finally {
                      setSendingMech(false);
                    }
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-indigo-500/85 hover:bg-indigo-500 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50 shrink-0"
                >
                  <Send className="w-3 h-3" /> {sendingMech ? 'Envoi...' : 'Mécanicien'}
                </button>
              </div>
              {mechSent && <p className="text-[11px] text-emerald-300 font-bold">{mechSent}</p>}
            </div>

            {/* 6. Recommandations */}
            <div className="lg:col-span-2 p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-1.5">
              <p className="font-semibold text-emerald-300 text-xs">Diagnostic &amp; Recommandations</p>
              {diag.recommendations.map((rec: string, i: number) => (
                <p key={i} className="text-xs text-slate-200 leading-relaxed">
                  • {rec}
                </p>
              ))}
            </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
