'use client';

import React, { useMemo, useState } from 'react';
import { Radar, AlertTriangle, Plus, Trash2, MapPin, CheckCircle2, Search } from 'lucide-react';

export interface RadarItem {
  id: string;
  tenant_id: string | null;
  name: string;
  radar_type: 'speed' | 'redlight' | string;
  speed_limit: number;
  latitude: number;
  longitude: number;
  radius_m: number;
}

export interface RadarAlertItem {
  id: string;
  vehicle_id: string;
  radar_id: string | null;
  vehicle_name: string;
  radar_name: string;
  speed_kmh: number;
  speed_limit: number;
  excess_kmh: number;
  latitude: number;
  longitude: number;
  is_acknowledged: boolean;
  created_at: string;
}

export function SftmRadarPanel({
  apiUrl,
  radars,
  radarAlerts,
  onRefresh,
  onFocusViolation,
  onFocusRadar,
}: {
  apiUrl: string;
  radars: RadarItem[];
  radarAlerts: RadarAlertItem[];
  onRefresh: () => void;
  onFocusViolation: (alert: RadarAlertItem) => void;
  onFocusRadar: (radar: RadarItem) => void;
}) {
  const [tab, setTab] = useState<'alerts' | 'radars'>('alerts');
  const [query, setQuery] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    name: '',
    radar_type: 'speed',
    speed_limit: '60',
    latitude: '33.5731',
    longitude: '-7.5898',
    radius_m: '180',
  });

  const headers = () => ({
    'Content-Type': 'application/json',
    Authorization: `Bearer ${localStorage.getItem('access_token')}`,
  });

  const createRadar = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`${apiUrl}/api/v1/fleet-intel/radars`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setShowAdd(false);
      setForm({ name: '', radar_type: 'speed', speed_limit: '60', latitude: '33.5731', longitude: '-7.5898', radius_m: '180' });
      onRefresh();
    }
  };

  const ackAlert = async (id: string) => {
    await fetch(`${apiUrl}/api/v1/fleet-intel/radar-alerts/${id}/ack`, {
      method: 'PUT',
      headers: headers(),
    });
    onRefresh();
  };

  const deleteRadar = async (id: string) => {
    await fetch(`${apiUrl}/api/v1/fleet-intel/radars/${id}`, {
      method: 'DELETE',
      headers: headers(),
    });
    onRefresh();
  };

  const filteredRadars = useMemo(() => {
    const q = query.trim().toLowerCase();
    return radars
      .filter((r) => !q || r.name.toLowerCase().includes(q) || String(r.speed_limit).includes(q))
      .slice(0, 80);
  }, [radars, query]);

  const unackCount = radarAlerts.filter((a) => !a.is_acknowledged).length;

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="p-2.5 border-b border-white/[0.08] grid grid-cols-2 gap-1.5 bg-white/[0.02] text-xs font-bold shrink-0">
        <button
          onClick={() => setTab('alerts')}
          className={`py-2 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
            tab === 'alerts'
              ? 'bg-rose-500/25 text-rose-200 border border-rose-400/45 shadow'
              : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          Infractions ({unackCount})
        </button>
        <button
          onClick={() => setTab('radars')}
          className={`py-2 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
            tab === 'radars'
              ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/45 shadow'
              : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
          }`}
        >
          <Radar className="w-3.5 h-3.5" />
          Radars ({radars.length})
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2.5 text-xs">
        {tab === 'alerts' && (
          <>
            <div className="p-3 rounded-2xl bg-gradient-to-r from-rose-500/15 to-amber-500/10 border border-rose-400/30 space-y-1">
              <p className="font-black text-rose-300 flex items-center gap-1.5">
                <Radar className="w-4 h-4 animate-pulse" /> Alertes Excès de Vitesse Radar
              </p>
              <p className="text-[10px] text-slate-300">
                Cliquez sur une alerte pour zoomer directement sur le lieu de l&apos;infraction avec disques lumineux.
              </p>
            </div>

            {radarAlerts.length === 0 ? (
              <div className="text-center py-10 text-slate-500 space-y-2">
                <Radar className="w-10 h-10 mx-auto text-slate-700" />
                <p>Aucune infraction radar enregistrée.</p>
                <p className="text-[10px] text-slate-600">
                  Dès qu&apos;un véhicule dépasse la limite d&apos;un radar, l&apos;alerte apparaît ici.
                </p>
              </div>
            ) : (
              radarAlerts.map((a) => (
                <div
                  key={a.id}
                  onClick={() => onFocusViolation(a)}
                  className={`p-3 rounded-2xl border cursor-pointer transition-all space-y-1.5 ${
                    a.is_acknowledged
                      ? 'bg-white/[0.02] border-white/[0.06] opacity-75'
                      : 'bg-rose-500/12 border-rose-400/45 hover:bg-rose-500/20 shadow-[0_8px_24px_-6px_rgba(244,63,94,0.35)]'
                  }`}
                >
                  <div className="flex justify-between items-center gap-2">
                    <span className="font-black text-white truncate">{a.vehicle_name}</span>
                    <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black font-mono shrink-0">
                      {Math.round(a.speed_kmh)} / {a.speed_limit} km/h (+{Math.round(a.excess_kmh)})
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-300">
                    <span className="truncate flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-rose-400 shrink-0" /> {a.radar_name}
                    </span>
                    <span className="text-slate-400 shrink-0">
                      {new Date(a.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  {!a.is_acknowledged && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        ackAlert(a.id);
                      }}
                      className="w-full mt-1 py-1 rounded-xl bg-white/[0.06] hover:bg-emerald-500/20 text-emerald-300 font-bold text-[10px] flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3 h-3" /> Acquitter l&apos;alerte
                    </button>
                  )}
                </div>
              ))
            )}
          </>
        )}

        {tab === 'radars' && (
          <>
            <button
              onClick={() => setShowAdd(!showAdd)}
              className="w-full py-2 rounded-xl bg-gradient-to-r from-cyan-500/20 to-emerald-500/20 border border-cyan-400/40 text-cyan-200 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Ajouter un Radar Personnalisé
            </button>

            {showAdd && (
              <form onSubmit={createRadar} className="p-3 rounded-2xl bg-slate-950/85 border border-white/[0.1] space-y-2">
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Nom (ex: Radar Autoroute Casa)"
                  className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-slate-100"
                />
                <div className="grid grid-cols-2 gap-1.5">
                  <select
                    value={form.radar_type}
                    onChange={(e) => setForm({ ...form, radar_type: e.target.value })}
                    className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                  >
                    <option value="speed">Radar Vitesse</option>
                    <option value="redlight">Radar Feu Rouge</option>
                  </select>
                  <input
                    type="number"
                    required
                    value={form.speed_limit}
                    onChange={(e) => setForm({ ...form, speed_limit: e.target.value })}
                    placeholder="Limite km/h"
                    className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                  />
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    value={form.latitude}
                    onChange={(e) => setForm({ ...form, latitude: e.target.value })}
                    placeholder="Latitude"
                    required
                    className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100 font-mono"
                  />
                  <input
                    value={form.longitude}
                    onChange={(e) => setForm({ ...form, longitude: e.target.value })}
                    placeholder="Longitude"
                    required
                    className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100 font-mono"
                  />
                </div>
                <button type="submit" className="w-full py-2 rounded-xl bg-emerald-500 text-slate-950 font-black cursor-pointer">
                  Enregistrer Radar
                </button>
              </form>
            )}

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filtrer radar ou vitesse (60, 80, 120)..."
                className="w-full bg-slate-950/70 border border-white/[0.1] rounded-xl pl-8 pr-3 py-2 text-xs text-slate-100"
              />
            </div>

            {filteredRadars.map((r) => (
              <div
                key={r.id}
                onClick={() => onFocusRadar(r)}
                className="p-2.5 rounded-2xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.08] flex items-center justify-between cursor-pointer transition-all"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-black border-2 shrink-0 ${
                      r.radar_type === 'redlight'
                        ? 'bg-rose-500/20 border-rose-500 text-rose-300'
                        : 'bg-cyan-500/15 border-rose-500 text-white'
                    }`}
                  >
                    {r.speed_limit}
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-white truncate">{r.name}</p>
                    <p className="text-[10px] text-slate-400 font-mono">
                      {r.latitude.toFixed(4)}, {r.longitude.toFixed(4)}
                    </p>
                  </div>
                </div>
                {r.tenant_id && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteRadar(r.id);
                    }}
                    className="text-slate-500 hover:text-rose-400 p-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
