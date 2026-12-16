'use client';

import React, { useEffect, useState } from 'react';
import {
  Route as RouteIcon,
  Fuel,
  Leaf,
  ClipboardCheck,
  Wrench,
  Loader2,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Clock,
  PauseCircle,
  Droplets,
  TreePine,
} from 'lucide-react';

type Sub = 'trips' | 'fuel' | 'co2' | 'hos' | 'dvir' | 'service';

const CHECKLIST_ITEMS: { key: string; label: string }[] = [
  { key: 'brakes', label: 'Freins' },
  { key: 'tires', label: 'Pneus' },
  { key: 'lights', label: 'Feux' },
  { key: 'oil', label: 'Niveau huile' },
  { key: 'mirrors', label: 'Rétroviseurs' },
  { key: 'horn', label: 'Klaxon' },
];

const fmtTime = (ms: number) =>
  new Date(ms).toLocaleString([], { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

export function SftmIntelPanel({
  apiUrl,
  vehiclesList,
  onFocusCoords,
}: {
  apiUrl: string;
  vehiclesList: any[];
  onFocusCoords: (lat: number, lng: number) => void;
}) {
  const [sub, setSub] = useState<Sub>('trips');
  const [vehicleId, setVehicleId] = useState('');
  const [days, setDays] = useState('7');
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [tripData, setTripData] = useState<any>(null);
  const [fuelData, setFuelData] = useState<any>(null);
  const [co2Data, setCo2Data] = useState<any>(null);
  const [hosData, setHosData] = useState<any[]>([]);
  const [inspections, setInspections] = useState<any[]>([]);
  const [intervals, setIntervals] = useState<any[]>([]);

  const [showForm, setShowForm] = useState(false);
  const [dvirForm, setDvirForm] = useState<any>({
    vehicle_id: '',
    driver_name: '',
    inspection_type: 'pre_trip',
    defects: '',
    checklist: Object.fromEntries(CHECKLIST_ITEMS.map((c) => [c.key, true])),
  });
  const [svcForm, setSvcForm] = useState({ vehicle_id: '', name: '', every_km: '10000', every_days: '' });

  const headers = () => ({
    'Content-Type': 'application/json',
    Authorization: `Bearer ${localStorage.getItem('access_token')}`,
  });
  const base = `${apiUrl}/api/v1/fleet-intel`;
  const say = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    if (!vehicleId && vehiclesList.length > 0) setVehicleId(vehiclesList[0].vehicleId);
  }, [vehiclesList, vehicleId]);

  const load = async () => {
    setLoading(true);
    try {
      if (sub === 'trips' && vehicleId) {
        const r = await fetch(`${base}/trips/${vehicleId}?days=${days}`, { headers: headers() });
        setTripData(r.ok ? await r.json() : null);
      } else if (sub === 'fuel' && vehicleId) {
        const r = await fetch(`${base}/fuel-events/${vehicleId}?days=${days}`, { headers: headers() });
        setFuelData(r.ok ? await r.json() : null);
      } else if (sub === 'co2') {
        const r = await fetch(`${base}/sustainability?days=${days}`, { headers: headers() });
        setCo2Data(r.ok ? await r.json() : null);
      } else if (sub === 'hos') {
        const r = await fetch(`${base}/driving-hours?days=${days}`, { headers: headers() });
        if (r.ok) setHosData(await r.json());
      } else if (sub === 'dvir') {
        const r = await fetch(`${base}/inspections`, { headers: headers() });
        if (r.ok) setInspections(await r.json());
      } else if (sub === 'service') {
        const r = await fetch(`${base}/service-intervals`, { headers: headers() });
        if (r.ok) setIntervals(await r.json());
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setShowForm(false);
    load();
  }, [sub, vehicleId, days]);

  const submitDvir = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`${base}/inspections`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify(dvirForm),
    });
    if (res.ok) {
      setShowForm(false);
      say('Inspection enregistrée.');
      load();
    }
  };

  const submitService = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`${base}/service-intervals`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({
        vehicle_id: svcForm.vehicle_id,
        name: svcForm.name,
        every_km: svcForm.every_km ? parseInt(svcForm.every_km, 10) : null,
        every_days: svcForm.every_days ? parseInt(svcForm.every_days, 10) : null,
      }),
    });
    if (res.ok) {
      setShowForm(false);
      setSvcForm({ vehicle_id: '', name: '', every_km: '10000', every_days: '' });
      say('Intervalle de maintenance créé.');
      load();
    } else {
      const err = await res.json().catch(() => ({}));
      say(err.message || 'Erreur.');
    }
  };

  const act = async (url: string, method: string, msg: string) => {
    const res = await fetch(`${base}${url}`, { method, headers: headers() });
    if (res.ok) {
      say(msg);
      load();
    }
  };

  const subs: { id: Sub; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'trips', label: 'Trajets', icon: RouteIcon },
    { id: 'fuel', label: 'Fuel', icon: Fuel },
    { id: 'co2', label: 'CO₂', icon: Leaf },
    { id: 'hos', label: 'HOS', icon: Clock },
    { id: 'dvir', label: 'DVIR', icon: ClipboardCheck },
    { id: 'service', label: 'Entretien', icon: Wrench },
  ];

  const needsVehicle = sub === 'trips' || sub === 'fuel';
  const needsRange = sub === 'trips' || sub === 'fuel' || sub === 'co2' || sub === 'hos';

  const stat = (label: string, value: React.ReactNode, tone = 'text-white') => (
    <div className="p-2.5 rounded-2xl bg-slate-950/70 border border-white/[0.06]">
      <span className="text-[9px] uppercase font-bold text-slate-500 block">{label}</span>
      <span className={`text-sm font-black ${tone}`}>{value}</span>
    </div>
  );

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="p-2 border-b border-white/[0.07] grid grid-cols-6 gap-1 bg-slate-950/40 text-[9px] font-bold">
        {subs.map((s) => {
          const Icon = s.icon;
          return (
            <button
              key={s.id}
              onClick={() => setSub(s.id)}
              className={`py-1.5 rounded-lg flex flex-col items-center gap-0.5 cursor-pointer ${
                sub === s.id ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {s.label}
            </button>
          );
        })}
      </div>

      {(needsVehicle || needsRange) && (
        <div className="p-2.5 flex gap-1.5 border-b border-white/[0.05]">
          {needsVehicle && (
            <select
              value={vehicleId}
              onChange={(e) => setVehicleId(e.target.value)}
              className="flex-1 min-w-0 bg-slate-950 border border-slate-800 rounded-xl px-2 py-1.5 text-xs text-slate-100"
            >
              {vehiclesList.length === 0 && <option value="">Aucun véhicule</option>}
              {vehiclesList.map((v) => (
                <option key={v.vehicleId} value={v.vehicleId}>
                  {v.name}
                </option>
              ))}
            </select>
          )}
          <select
            value={days}
            onChange={(e) => setDays(e.target.value)}
            className="bg-slate-950 border border-slate-800 rounded-xl px-2 py-1.5 text-xs text-slate-100"
          >
            <option value="1">24 h</option>
            <option value="7">7 jours</option>
            <option value="30">30 jours</option>
          </select>
        </div>
      )}

      {toast && (
        <div className="mx-3 mt-2 px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> {toast}
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs">
        {loading && <Loader2 className="w-5 h-5 animate-spin mx-auto text-emerald-400" />}

        {/* ── TRIPS & STOPS ── */}
        {sub === 'trips' && tripData && (
          <>
            <div className="grid grid-cols-3 gap-2">
              {stat('Trajets', tripData.summary.tripCount, 'text-emerald-400')}
              {stat('Distance', `${tripData.summary.totalKm} km`, 'text-cyan-300')}
              {stat('Max', `${tripData.summary.maxSpeed} km/h`, 'text-rose-400')}
              {stat('Conduite', `${tripData.summary.drivingMinutes} min`)}
              {stat('Ralenti', `${tripData.summary.idleMinutes} min`, 'text-amber-400')}
              {stat('Arrêts', tripData.summary.stopCount)}
            </div>
            {tripData.trips.length === 0 && (
              <p className="text-center text-slate-500 py-6">Aucun trajet détecté sur cette période.</p>
            )}
            {tripData.trips.map((t: any, i: number) => (
              <div
                key={`t${i}`}
                onClick={() => onFocusCoords(t.from.lat, t.from.lng)}
                className="p-3 rounded-2xl bg-slate-950/60 border border-white/[0.06] hover:border-emerald-500/40 cursor-pointer space-y-1"
              >
                <div className="flex justify-between font-bold">
                  <span className="text-emerald-300 flex items-center gap-1.5">
                    <RouteIcon className="w-3.5 h-3.5" /> {t.distanceKm} km
                  </span>
                  <span className="text-slate-400">{t.durationMin} min</span>
                </div>
                <p className="text-[10px] text-slate-500 font-mono">
                  {fmtTime(t.start)} → {fmtTime(t.end)}
                </p>
                <p className="text-[10px] text-slate-400">
                  Moy. {t.avgSpeed} km/h • Max {t.maxSpeed} km/h
                </p>
              </div>
            ))}
            {tripData.stops.slice(0, 15).map((s: any, i: number) => (
              <div
                key={`s${i}`}
                onClick={() => onFocusCoords(s.lat, s.lng)}
                className="p-2.5 rounded-2xl bg-amber-500/5 border border-amber-500/20 cursor-pointer flex items-center justify-between"
              >
                <span className="flex items-center gap-1.5 text-amber-300 font-bold">
                  <PauseCircle className="w-3.5 h-3.5" /> Arrêt {s.durationMin} min
                </span>
                <span className="text-[10px] text-slate-500">
                  {fmtTime(s.start)} {s.ignitionOn ? '• moteur ON' : ''}
                </span>
              </div>
            ))}
          </>
        )}

        {/* ── FUEL FILLS / THEFT ── */}
        {sub === 'fuel' && fuelData && (
          <>
            <div className="grid grid-cols-2 gap-2">
              {stat('Pleins détectés', `${fuelData.summary.filledLiters} L`, 'text-emerald-400')}
              {stat('Vol suspect', `${fuelData.summary.suspectLiters} L`, 'text-rose-400')}
              {stat('Consommé', `${fuelData.summary.consumedLiters} L`, 'text-amber-400')}
              {stat('L / 100 km', fuelData.summary.lPer100 ?? '--', 'text-cyan-300')}
            </div>
            {fuelData.events.length === 0 && (
              <p className="text-center text-slate-500 py-6">
                Aucun événement carburant (capteur de niveau requis).
              </p>
            )}
            {fuelData.events.map((e: any, i: number) => (
              <div
                key={i}
                onClick={() => onFocusCoords(e.lat, e.lng)}
                className={`p-3 rounded-2xl border cursor-pointer flex items-center justify-between ${
                  e.type === 'fill'
                    ? 'bg-emerald-500/5 border-emerald-500/25'
                    : 'bg-rose-500/10 border-rose-500/35'
                }`}
              >
                <span
                  className={`flex items-center gap-1.5 font-bold ${
                    e.type === 'fill' ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {e.type === 'fill' ? <Droplets className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                  {e.type === 'fill' ? 'Plein' : 'Vol suspect'} {e.type === 'fill' ? '+' : '−'}
                  {e.liters} L
                </span>
                <span className="text-[10px] text-slate-500">{fmtTime(e.ts)}</span>
              </div>
            ))}
          </>
        )}

        {/* ── CO2 SUSTAINABILITY ── */}
        {sub === 'co2' && co2Data && (
          <>
            <div className="p-3 rounded-2xl bg-gradient-to-r from-emerald-500/10 to-cyan-500/10 border border-emerald-500/30 flex items-center justify-between">
              <div>
                <span className="text-[9px] uppercase font-bold text-slate-400 block">Empreinte totale</span>
                <span className="text-xl font-black text-emerald-300">{co2Data.totalCo2Kg} kg CO₂</span>
              </div>
              <div className="text-right text-[10px] text-slate-400">
                <TreePine className="w-5 h-5 text-emerald-400 ml-auto" />
                ≈ {co2Data.treesToOffset} arbres / an
              </div>
            </div>
            {co2Data.vehicles.map((v: any) => (
              <div key={v.vehicleId} className="p-3 rounded-2xl bg-slate-950/60 border border-white/[0.06] space-y-1">
                <div className="flex justify-between font-bold">
                  <span className="text-slate-100">{v.name}</span>
                  <span className="text-emerald-300">{v.co2Kg} kg</span>
                </div>
                <p className="text-[10px] text-slate-400">
                  {v.distanceKm} km • {v.fuelLiters} L • ralenti {v.idleMinutes} min ({v.idleLiters} L gaspillés)
                </p>
              </div>
            ))}
            <p className="text-[10px] text-slate-600 text-center">
              Facteur diesel {co2Data.factor} kg CO₂/L. Consommation estimée à 8,5 L/100 km sans capteur carburant.
            </p>
          </>
        )}

        {/* ── DVIR INSPECTIONS ── */}
        {sub === 'dvir' && (
          <>
            <button
              onClick={() => setShowForm(!showForm)}
              className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Nouvelle inspection
            </button>
            {showForm && (
              <form onSubmit={submitDvir} className="p-3 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                <select
                  required
                  value={dvirForm.vehicle_id}
                  onChange={(e) => setDvirForm({ ...dvirForm, vehicle_id: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-slate-100"
                >
                  <option value="">-- Véhicule --</option>
                  {vehiclesList.map((v) => (
                    <option key={v.vehicleId} value={v.vehicleId}>
                      {v.name}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    placeholder="Chauffeur"
                    value={dvirForm.driver_name}
                    onChange={(e) => setDvirForm({ ...dvirForm, driver_name: e.target.value })}
                    className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
                  />
                  <select
                    value={dvirForm.inspection_type}
                    onChange={(e) => setDvirForm({ ...dvirForm, inspection_type: e.target.value })}
                    className="bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-slate-100"
                  >
                    <option value="pre_trip">Avant départ</option>
                    <option value="post_trip">Après trajet</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {CHECKLIST_ITEMS.map((c) => (
                    <label
                      key={c.key}
                      className={`px-2.5 py-1.5 rounded-xl border flex items-center gap-2 cursor-pointer ${
                        dvirForm.checklist[c.key]
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                          : 'bg-rose-500/10 border-rose-500/40 text-rose-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={dvirForm.checklist[c.key]}
                        onChange={(e) =>
                          setDvirForm({
                            ...dvirForm,
                            checklist: { ...dvirForm.checklist, [c.key]: e.target.checked },
                          })
                        }
                      />
                      {c.label}
                    </label>
                  ))}
                </div>
                <input
                  placeholder="Défauts constatés (optionnel)"
                  value={dvirForm.defects}
                  onChange={(e) => setDvirForm({ ...dvirForm, defects: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
                />
                <button type="submit" className="w-full py-2 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">
                  Enregistrer
                </button>
              </form>
            )}
            {inspections.map((i) => (
              <div
                key={i.id}
                className={`p-3 rounded-2xl border space-y-1.5 ${
                  i.status === 'defect'
                    ? 'bg-rose-500/10 border-rose-500/35'
                    : 'bg-slate-950/60 border-white/[0.06]'
                }`}
              >
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-bold text-slate-100">{i.vehicle_name}</p>
                    <p className="text-[10px] text-slate-500">
                      {i.inspection_type === 'pre_trip' ? 'Avant départ' : 'Après trajet'} • {i.driver_name || '—'} •{' '}
                      {new Date(i.created_at).toLocaleString()}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                      i.status === 'ok'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : i.status === 'resolved'
                          ? 'bg-cyan-500/20 text-cyan-300'
                          : 'bg-rose-500/25 text-rose-300'
                    }`}
                  >
                    {i.status === 'ok' ? 'Conforme' : i.status === 'resolved' ? 'Résolu' : 'Défaut'}
                  </span>
                </div>
                {i.defects && <p className="text-[11px] text-rose-200">{i.defects}</p>}
                <div className="flex gap-1.5">
                  {i.status === 'defect' && (
                    <button
                      onClick={() => act(`/inspections/${i.id}/resolve`, 'PUT', 'Défaut marqué comme résolu.')}
                      className="flex-1 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold cursor-pointer"
                    >
                      Marquer résolu
                    </button>
                  )}
                  <button
                    onClick={() => act(`/inspections/${i.id}`, 'DELETE', 'Inspection supprimée.')}
                    className="px-2 py-1 rounded-lg text-slate-500 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </>
        )}

        {/* ── SERVICE INTERVALS ── */}
        {sub === 'service' && (
          <>
            <button
              onClick={() => setShowForm(!showForm)}
              className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Nouvel intervalle d&apos;entretien
            </button>
            {showForm && (
              <form onSubmit={submitService} className="p-3 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                <select
                  required
                  value={svcForm.vehicle_id}
                  onChange={(e) => setSvcForm({ ...svcForm, vehicle_id: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-slate-100"
                >
                  <option value="">-- Véhicule --</option>
                  {vehiclesList.map((v) => (
                    <option key={v.vehicleId} value={v.vehicleId}>
                      {v.name}
                    </option>
                  ))}
                </select>
                <input
                  required
                  placeholder="Ex: Vidange moteur"
                  value={svcForm.name}
                  onChange={(e) => setSvcForm({ ...svcForm, name: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    placeholder="Tous les X km"
                    value={svcForm.every_km}
                    onChange={(e) => setSvcForm({ ...svcForm, every_km: e.target.value })}
                    className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
                  />
                  <input
                    type="number"
                    placeholder="Tous les X jours"
                    value={svcForm.every_days}
                    onChange={(e) => setSvcForm({ ...svcForm, every_days: e.target.value })}
                    className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
                  />
                </div>
                <button type="submit" className="w-full py-2 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">
                  Créer
                </button>
              </form>
            )}
            {intervals.map((s) => (
              <div
                key={s.id}
                className={`p-3 rounded-2xl border space-y-1.5 ${
                  s.status === 'overdue'
                    ? 'bg-rose-500/10 border-rose-500/40'
                    : s.status === 'soon'
                      ? 'bg-amber-500/10 border-amber-500/35'
                      : 'bg-slate-950/60 border-white/[0.06]'
                }`}
              >
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-bold text-slate-100">{s.name}</p>
                    <p className="text-[10px] text-slate-500">
                      {s.vehicle_name} • odomètre {s.currentOdometer} km
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                      s.status === 'overdue'
                        ? 'bg-rose-500/25 text-rose-300'
                        : s.status === 'soon'
                          ? 'bg-amber-500/25 text-amber-300'
                          : 'bg-emerald-500/20 text-emerald-300'
                    }`}
                  >
                    {s.status === 'overdue' ? 'En retard' : s.status === 'soon' ? 'Bientôt' : 'OK'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 flex items-center gap-3">
                  {s.kmRemaining !== null && (
                    <span className="flex items-center gap-1">
                      <RouteIcon className="w-3 h-3" /> {s.kmRemaining} km restants
                    </span>
                  )}
                  {s.daysRemaining !== null && (
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {s.daysRemaining} j
                    </span>
                  )}
                </p>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => act(`/service-intervals/${s.id}/done`, 'PUT', 'Entretien effectué, compteur remis à zéro.')}
                    className="flex-1 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold cursor-pointer"
                  >
                    Entretien effectué
                  </button>
                  <button
                    onClick={() => act(`/service-intervals/${s.id}`, 'DELETE', 'Intervalle supprimé.')}
                    className="px-2 py-1 rounded-lg text-slate-500 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
            {intervals.length === 0 && !loading && (
              <p className="text-center text-slate-500 py-6">Aucun intervalle défini.</p>
            )}
          </>
        )}

        {/* ── HOS / TACHOGRAPH DRIVING HOURS ── */}
        {sub === 'hos' && (
          <>
            <div className="p-3 rounded-2xl bg-gradient-to-r from-cyan-500/10 to-emerald-500/10 border border-cyan-500/30 space-y-1">
              <p className="font-extrabold text-cyan-300 flex items-center gap-1.5">
                <Clock className="w-4 h-4" /> Heures de Conduite & Conformité (HOS)
              </p>
              <p className="text-[10px] text-slate-400">
                Suivi des temps de conduite (limite 9h/jour) et ralenti moteur.
              </p>
            </div>
            {hosData.length === 0 && !loading ? (
              <p className="text-center text-slate-500 py-6">Aucune donnée de conduite.</p>
            ) : (
              hosData.map((h) => (
                <div key={h.vehicleId} className="p-3 rounded-2xl bg-slate-950/60 border border-white/[0.06] space-y-2">
                  <div className="flex justify-between items-center">
                    <div>
                      <p className="font-bold text-slate-100">{h.name}</p>
                      <p className="text-[10px] text-slate-500">{h.licensePlate}</p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                        h.complianceStatus === 'exceeded'
                          ? 'bg-rose-500/20 text-rose-300'
                          : h.complianceStatus === 'warning'
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-emerald-500/20 text-emerald-300'
                      }`}
                    >
                      {h.drivingHours}h / {h.limitHours}h
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        h.complianceStatus === 'exceeded'
                          ? 'bg-rose-500'
                          : h.complianceStatus === 'warning'
                            ? 'bg-amber-400'
                            : 'bg-emerald-500'
                      }`}
                      style={{ width: `${h.usagePct}%` }}
                    />
                  </div>
                  <p className="text-[10px] text-slate-400">
                    Conduite : <strong className="text-slate-200">{h.drivingMinutes} min</strong> • Ralenti :{' '}
                    <strong className="text-amber-300">{h.idleMinutes} min</strong>
                  </p>
                </div>
              ))
            )}
          </>
        )}
      </div>
    </div>
  );
}
