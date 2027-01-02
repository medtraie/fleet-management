'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Route as RouteIcon,
  MapPin,
  Navigation,
  Play,
  Printer,
  RefreshCw,
  X,
  Plus,
  Trash2,
  Crosshair,
  Shield,
} from 'lucide-react';
import { SftmIntelPanel } from './sftm-intel-panel';

export type TrajetsCenterTab = 'history' | 'geofences' | 'traceur';

interface SftmTrajetsCenterProps {
  apiUrl: string;
  vehiclesList: { vehicleId: string; name: string; license_plate?: string }[];
  initialTab?: TrajetsCenterTab;
  initialVehicleId?: string | null;
  onClose: () => void;
  onLaunchReplay: (vehicleId: string, range: string) => void;
  onFocusCoords: (lat: number, lng: number) => void;
  onTraceurUpdated?: (profiles: Record<string, any>) => void;
  onZonesChanged?: () => void;
  // Route precision & camera options synced with map-view
  roadMatch: boolean;
  onToggleRoadMatch: () => void;
  smoothCurves: boolean;
  onToggleSmoothCurves: () => void;
  filterJitter: boolean;
  onToggleFilterJitter: () => void;
  colorBySpeed: boolean;
  onToggleColorBySpeed: () => void;
  showNumbers: boolean;
  onToggleShowNumbers: () => void;
  cameraMode: string;
  cameraModes: { id: string; short: string; desc: string }[];
  onSwitchCameraMode: (mode: string) => void;
  matchStatus?: { loading?: boolean; mode?: string; matchedPct?: number; rejectedDetours?: number } | null;
}

const POI_CATEGORIES = [
  { id: 'warehouse', label: 'Entrepôt / Dépôt' },
  { id: 'client', label: 'Client / Livraison' },
  { id: 'fuel', label: 'Station carburant' },
  { id: 'garage', label: 'Atelier / Garage' },
  { id: 'danger', label: 'Zone à risque' },
  { id: 'other', label: 'Autre point' },
];

export function SftmTrajetsCenter({
  apiUrl,
  vehiclesList,
  initialTab = 'history',
  initialVehicleId,
  onClose,
  onLaunchReplay,
  onFocusCoords,
  onTraceurUpdated,
  onZonesChanged,
  roadMatch,
  onToggleRoadMatch,
  smoothCurves,
  onToggleSmoothCurves,
  filterJitter,
  onToggleFilterJitter,
  colorBySpeed,
  onToggleColorBySpeed,
  showNumbers,
  onToggleShowNumbers,
  cameraMode,
  cameraModes,
  onSwitchCameraMode,
  matchStatus,
}: SftmTrajetsCenterProps) {
  const [activeTab, setActiveTab] = useState<TrajetsCenterTab>(initialTab);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // 1. History & Trips
  const [selectedVehId, setSelectedVehId] = useState(initialVehicleId || '');
  const [range, setRange] = useState<'today' | 'yesterday' | '24h' | '7d'>('today');
  const [tripsData, setTripsData] = useState<any>(null);

  // 2. Geofences & POIs
  const [zoneSub, setZoneSub] = useState<'geofences' | 'pois'>('geofences');
  const [geofences, setGeofences] = useState<any[]>([]);
  const [pois, setPois] = useState<any[]>([]);
  const [geoForm, setGeoForm] = useState({
    name: '',
    latitude: '33.5731',
    longitude: '-7.5898',
    radius: '300',
  });
  const [poiForm, setPoiForm] = useState({
    name: '',
    category: 'warehouse',
    latitude: '33.5731',
    longitude: '-7.5898',
    description: '',
  });

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3400);
  };

  const authHeaders = useCallback(() => {
    const token =
      typeof window !== 'undefined'
        ? localStorage.getItem('access_token') || localStorage.getItem('token') || ''
        : '';
    return { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
  }, []);

  const vehicleName = useCallback(
    (id?: string | null) => {
      if (!id) return 'Véhicule';
      const v = vehiclesList.find((x) => x.vehicleId === id);
      return v ? v.name : id.slice(0, 8);
    },
    [vehiclesList],
  );

  useEffect(() => {
    if (initialVehicleId) {
      setSelectedVehId(initialVehicleId);
    } else if (vehiclesList.length > 0 && !selectedVehId) {
      setSelectedVehId(vehiclesList[0].vehicleId);
    }
  }, [vehiclesList, selectedVehId, initialVehicleId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const loadTrips = useCallback(async () => {
    if (!selectedVehId) return;
    const days = range === '7d' ? 7 : range === 'yesterday' ? 2 : 1;
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/trips/${selectedVehId}?days=${days}`, {
      headers: authHeaders(),
    });
    if (r.ok) {
      setTripsData(await r.json());
    }
  }, [apiUrl, authHeaders, selectedVehId, range]);

  const loadZonesAndPois = useCallback(async () => {
    const [rg, rp] = await Promise.all([
      fetch(`${apiUrl}/api/v1/geofences`, { headers: authHeaders() }),
      fetch(`${apiUrl}/api/v1/fleet-tools/pois`, { headers: authHeaders() }),
    ]);
    if (rg.ok) {
      const d = await rg.json();
      setGeofences(Array.isArray(d) ? d : []);
    }
    if (rp.ok) {
      const d = await rp.json();
      setPois(Array.isArray(d) ? d : []);
    }
  }, [apiUrl, authHeaders]);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([loadTrips(), loadZonesAndPois()]);
    } finally {
      setLoading(false);
    }
  }, [loadTrips, loadZonesAndPois]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  // ── Actions ───────────────────────────────────────────────────────────────
  const createGeofence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!geoForm.name.trim()) return showToast('Nom de la zone requis.');
    const lat = Number(geoForm.latitude);
    const lng = Number(geoForm.longitude);
    const radius = Math.max(30, Number(geoForm.radius) || 300);
    const r = await fetch(`${apiUrl}/api/v1/geofences`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        name: geoForm.name.trim(),
        type: 'circle',
        latitude: lat,
        longitude: lng,
        radius,
        geom: { type: 'Point', coordinates: [lng, lat] },
      }),
    });
    if (r.ok) {
      showToast('Géofence enregistrée.');
      setGeoForm((f) => ({ ...f, name: '' }));
      await loadZonesAndPois();
      onZonesChanged?.();
    } else {
      showToast('Erreur lors de la création de la zone.');
    }
  };

  const deleteGeofence = async (id: string) => {
    const r = await fetch(`${apiUrl}/api/v1/geofences/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (r.ok) {
      showToast('Zone supprimée.');
      await loadZonesAndPois();
      onZonesChanged?.();
    }
  };

  const createPoi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!poiForm.name.trim()) return showToast('Nom du POI requis.');
    const r = await fetch(`${apiUrl}/api/v1/fleet-tools/pois`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        name: poiForm.name.trim(),
        category: poiForm.category,
        latitude: Number(poiForm.latitude),
        longitude: Number(poiForm.longitude),
        description: poiForm.description.trim() || null,
      }),
    });
    if (r.ok) {
      showToast('Point d’intérêt ajouté.');
      setPoiForm((f) => ({ ...f, name: '', description: '' }));
      await loadZonesAndPois();
      onZonesChanged?.();
    } else {
      showToast('Erreur lors de la création du POI.');
    }
  };

  const deletePoi = async (id: string) => {
    const r = await fetch(`${apiUrl}/api/v1/fleet-tools/pois/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (r.ok) {
      showToast('POI supprimé.');
      await loadZonesAndPois();
      onZonesChanged?.();
    }
  };

  const trips: any[] = Array.isArray(tripsData?.trips) ? tripsData.trips : [];
  const totalDist = trips.reduce((s, t) => s + Number(t.distanceKm || 0), 0);
  const maxSpeed = trips.reduce((m, t) => Math.max(m, Number(t.maxSpeed || 0)), 0);
  const totalMin = trips.reduce((s, t) => s + Number(t.durationMin || 0), 0);

  const exportTripsPdf = () => {
    const w = window.open('', '_blank', 'width=1024,height=780');
    if (!w) return;
    const rows = trips
      .map(
        (t, idx) =>
          `<tr><td>#${idx + 1}</td><td>${new Date(t.start).toLocaleString('fr-FR')}</td><td>${new Date(t.end).toLocaleString('fr-FR')}</td><td style="text-align:right">${t.durationMin} min</td><td style="text-align:right">${Number(t.distanceKm || 0).toFixed(2)} km</td><td style="text-align:right">${Math.round(t.avgSpeed || 0)} / ${Math.round(t.maxSpeed || 0)} km/h</td></tr>`,
      )
      .join('');
    w.document.write(`<!doctype html><html><head><title>SFTMGPS — Rapport Trajets</title>
      <style>body{font-family:Inter,system-ui,sans-serif;color:#0f172a;padding:28px;font-size:12px}h1{font-size:20px;margin:0 0 4px}table{width:100%;border-collapse:collapse;margin-top:14px}th,td{padding:7px 8px;border-bottom:1px solid #e2e8f0;text-align:left}th{background:#f8fafc;font-weight:600}</style>
      </head><body>
      <h1>SFTMGPS — Relevé des Trajets : ${vehicleName(selectedVehId)}</h1>
      <p style="color:#64748b">Distance totale : <strong>${totalDist.toFixed(1)} km</strong> • ${trips.length} trajets • Vitesse max : ${Math.round(maxSpeed)} km/h</p>
      <table><thead><tr><th>#</th><th>Départ</th><th>Arrivée</th><th style="text-align:right">Durée</th><th style="text-align:right">Distance</th><th style="text-align:right">Moy / Max</th></tr></thead><tbody>${rows || '<tr><td colspan="6">Aucun trajet</td></tr>'}</tbody></table>
      <script>window.onload=()=>window.print()</script></body></html>`);
    w.document.close();
  };

  const navItems: { id: TrajetsCenterTab; label: string; desc: string; icon: any; badge?: number }[] = [
    { id: 'history', label: 'Historique & Replay', desc: 'Trajets, arrêts & lecture carte', icon: RouteIcon, badge: trips.length || undefined },
    { id: 'geofences', label: 'Zones & POI', desc: 'Géofences & points d’intérêt', icon: MapPin, badge: geofences.length + pois.length || undefined },
    { id: 'traceur', label: 'Studio Traceur 3D', desc: 'Icônes, couleurs & précision', icon: Navigation },
  ];

  return (
    <div className="fixed inset-0 z-[1400] flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 md:p-6">
      <div className="w-full max-w-[1380px] h-[90vh] bg-[#0b111b] border border-white/[0.08] rounded-2xl shadow-2xl flex overflow-hidden text-slate-100">
        {/* ─── LEFT RAIL ────────────────────────────────────────────────── */}
        <aside className="w-[232px] shrink-0 bg-[#080d15] border-r border-white/[0.07] flex flex-col justify-between p-4">
          <div className="space-y-5">
            <div className="px-2 pt-1">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                  <RouteIcon className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-[14px] font-semibold text-white leading-tight">Trajets & Carte</h2>
                  <p className="text-[11px] text-slate-400">Replay, zones & traceur</p>
                </div>
              </div>
            </div>

            <nav className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full text-left px-3 py-2.5 rounded-xl transition-colors flex items-start gap-2.5 cursor-pointer ${
                      active
                        ? 'bg-emerald-500/12 text-white border border-emerald-500/30'
                        : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04] border border-transparent'
                    }`}
                  >
                    <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${active ? 'text-emerald-400' : 'text-slate-500'}`} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[13px] font-medium truncate">{item.label}</span>
                        {item.badge !== undefined && item.badge > 0 && (
                          <span className="px-1.5 py-0.5 rounded-md bg-white/[0.08] text-slate-200 text-[10px] font-semibold tabular-nums">
                            {item.badge}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">{item.desc}</p>
                    </div>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.06] space-y-2 text-[12px]">
            <div className="flex items-center justify-between text-slate-400">
              <span>Trajets chargés</span>
              <span className="font-semibold text-white tabular-nums">{trips.length}</span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>Distance totale</span>
              <span className="font-semibold text-emerald-400 tabular-nums">{totalDist.toFixed(1)} km</span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>Zones & POI</span>
              <span className="font-semibold text-slate-100 tabular-nums">{geofences.length + pois.length}</span>
            </div>
          </div>
        </aside>

        {/* ─── MAIN WORKSPACE ───────────────────────────────────────────── */}
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 shrink-0 px-6 border-b border-white/[0.07] flex items-center justify-between bg-[#0b111b]">
            <div className="flex items-center gap-3">
              <h1 className="text-[15px] font-semibold text-white">
                {navItems.find((n) => n.id === activeTab)?.label}
              </h1>
            </div>
            <div className="flex items-center gap-2">
              {toast && (
                <span className="px-3 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[12px] font-medium">
                  {toast}
                </span>
              )}
              {activeTab === 'history' && (
                <button
                  onClick={exportTripsPdf}
                  className="px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-[12px] font-medium text-slate-200 flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Exporter PDF
                </button>
              )}
              <button
                onClick={refreshAll}
                disabled={loading}
                className="px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-[12px] font-medium text-slate-200 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                Actualiser
              </button>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.07] cursor-pointer"
                title="Fermer (Échap)"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </header>

          <main className="flex-1 overflow-y-auto p-6 space-y-5">
            {/* ── TAB 1: HISTORIQUE & REPLAY ────────────────────────────── */}
            {activeTab === 'history' && (
              <>
                {/* Filter + Primary Replay Bar */}
                <div className="bg-[#0f1724] border border-white/[0.07] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <select
                      value={selectedVehId}
                      onChange={(e) => setSelectedVehId(e.target.value)}
                      className="bg-white/[0.04] border border-white/[0.1] rounded-lg px-3 py-2 text-[13px] text-white outline-none min-w-[210px]"
                    >
                      {vehiclesList.map((v) => (
                        <option key={v.vehicleId} value={v.vehicleId} className="bg-[#0f1724]">
                          {v.name} {v.license_plate ? `(${v.license_plate})` : ''}
                        </option>
                      ))}
                    </select>

                    <div className="inline-flex p-0.5 rounded-lg bg-white/[0.04] border border-white/[0.08] text-[12px]">
                      {[
                        { id: 'today', label: 'Aujourd’hui' },
                        { id: 'yesterday', label: 'Hier' },
                        { id: '24h', label: '24h' },
                        { id: '7d', label: '7 jours' },
                      ].map((r) => (
                        <button
                          key={r.id}
                          onClick={() => setRange(r.id as any)}
                          className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
                            range === r.id ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {r.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      if (!selectedVehId) return;
                      onLaunchReplay(selectedVehId, range);
                      onClose();
                    }}
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Tracer l’itinéraire &amp; Lancer le Replay
                  </button>
                </div>

                {/* Route Precision, Display Options & Camera Mode Strip */}
                <div className="bg-[#0f1724] border border-white/[0.07] rounded-xl p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                  <div className="lg:col-span-7 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={onToggleRoadMatch}
                      className={`px-3 py-1.5 rounded-lg border text-[12px] font-medium cursor-pointer transition-colors ${
                        roadMatch
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                          : 'bg-white/[0.03] border-white/[0.08] text-slate-400 hover:text-white'
                      }`}
                    >
                      Alignement Route &amp; Ronds-points (Anti-Détour)
                    </button>
                    <button
                      type="button"
                      onClick={onToggleSmoothCurves}
                      className={`px-3 py-1.5 rounded-lg border text-[12px] font-medium cursor-pointer transition-colors ${
                        smoothCurves
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                          : 'bg-white/[0.03] border-white/[0.08] text-slate-400 hover:text-white'
                      }`}
                    >
                      Lissage Courbes
                    </button>
                    <button
                      type="button"
                      onClick={onToggleFilterJitter}
                      className={`px-3 py-1.5 rounded-lg border text-[12px] font-medium cursor-pointer transition-colors ${
                        filterJitter
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                          : 'bg-white/[0.03] border-white/[0.08] text-slate-400 hover:text-white'
                      }`}
                    >
                      Anti-Parasites
                    </button>
                    <button
                      type="button"
                      onClick={onToggleColorBySpeed}
                      className={`px-3 py-1.5 rounded-lg border text-[12px] font-medium cursor-pointer transition-colors ${
                        colorBySpeed
                          ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                          : 'bg-white/[0.03] border-white/[0.08] text-slate-400 hover:text-white'
                      }`}
                    >
                      Couleur Vitesse
                    </button>
                    <button
                      type="button"
                      onClick={onToggleShowNumbers}
                      className={`px-3 py-1.5 rounded-lg border text-[12px] font-medium cursor-pointer transition-colors ${
                        showNumbers
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                          : 'bg-white/[0.03] border-white/[0.08] text-slate-400 hover:text-white'
                      }`}
                    >
                      Numéros 1..N
                    </button>
                  </div>

                  <div className="lg:col-span-5 flex flex-wrap items-center justify-between lg:justify-end gap-2.5">
                    <span className="text-[12px] text-slate-400 font-medium">Mode caméra :</span>
                    <div className="inline-flex p-0.5 rounded-lg bg-white/[0.04] border border-white/[0.08] text-[11.5px]">
                      {cameraModes.map((cm) => (
                        <button
                          key={cm.id}
                          type="button"
                          title={cm.desc}
                          onClick={() => onSwitchCameraMode(cm.id)}
                          className={`px-2.5 py-1 rounded-md font-medium cursor-pointer transition-colors ${
                            cameraMode === cm.id ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {cm.short}
                        </button>
                      ))}
                    </div>
                  </div>

                  {matchStatus && !matchStatus.loading && (
                    <div className="lg:col-span-12 pt-2 border-t border-white/[0.06] flex items-center justify-between text-[12px]">
                      <span className="text-emerald-300 font-medium">
                        {matchStatus.mode === 'road_matched'
                          ? `${matchStatus.matchedPct}% aligné route (OSRM Anti-Détour)`
                          : 'Courbe GPS lissée (Catmull-Rom)'}
                      </span>
                      {Number(matchStatus.rejectedDetours) > 0 && (
                        <span className="text-amber-300 font-medium tabular-nums">
                          {matchStatus.rejectedDetours} détour(s) bloqué(s)
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* 4 KPIs */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <KpiCard label="Distance parcourue" value={`${totalDist.toFixed(1)} km`} tone="ok" sub={`Véhicule : ${vehicleName(selectedVehId)}`} />
                  <KpiCard label="Trajets détectés" value={String(trips.length)} sub={`${totalMin} min de conduite cumulée`} />
                  <KpiCard label="Vitesse maximale" value={`${Math.round(maxSpeed)} km/h`} tone={maxSpeed > 120 ? 'danger' : 'neutral'} sub="Pic enregistré sur la période" />
                  <KpiCard
                    label="Points GPS analysés"
                    value={Number(tripsData?.points || 0).toLocaleString('fr-FR')}
                    sub="Trames télémétriques brutes"
                  />
                </div>

                {/* Trips Ledger Table */}
                <div className="bg-[#0f1724] border border-white/[0.07] rounded-xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
                    <h3 className="text-[13px] font-semibold text-white">Journal détaillé des trajets</h3>
                    <span className="text-[12px] text-slate-400 tabular-nums">{trips.length} segments</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[12.5px]">
                      <thead className="bg-white/[0.02] text-slate-400 text-[11.5px] border-b border-white/[0.06]">
                        <tr>
                          <th className="px-4 py-2.5 font-medium">#</th>
                          <th className="px-4 py-2.5 font-medium">Départ</th>
                          <th className="px-4 py-2.5 font-medium">Arrivée</th>
                          <th className="px-4 py-2.5 font-medium text-right">Durée</th>
                          <th className="px-4 py-2.5 font-medium text-right">Distance</th>
                          <th className="px-4 py-2.5 font-medium text-right">Vitesse moy. / max</th>
                          <th className="px-4 py-2.5 font-medium text-right">Carte</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.05]">
                        {trips.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                              Aucun trajet enregistré sur cette période. Essayez « 7 jours » ou un autre véhicule.
                            </td>
                          </tr>
                        ) : (
                          trips.map((t, idx) => (
                            <tr key={idx} className="hover:bg-white/[0.02]">
                              <td className="px-4 py-3 text-slate-500 tabular-nums">#{idx + 1}</td>
                              <td className="px-4 py-3 text-slate-200 tabular-nums">
                                {new Date(t.start).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                              </td>
                              <td className="px-4 py-3 text-slate-200 tabular-nums">
                                {new Date(t.end).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                              </td>
                              <td className="px-4 py-3 text-right tabular-nums text-slate-300">{t.durationMin} min</td>
                              <td className="px-4 py-3 text-right tabular-nums font-medium text-emerald-300">
                                {Number(t.distanceKm || 0).toFixed(2)} km
                              </td>
                              <td className="px-4 py-3 text-right tabular-nums text-slate-200">
                                {Math.round(t.avgSpeed || 0)} / <span className={t.maxSpeed > 120 ? 'text-rose-400 font-semibold' : ''}>{Math.round(t.maxSpeed || 0)} km/h</span>
                              </td>
                              <td className="px-4 py-3 text-right">
                                {t.from?.lat && t.from?.lng && (
                                  <button
                                    onClick={() => {
                                      onFocusCoords(t.from.lat, t.from.lng);
                                      onClose();
                                    }}
                                    className="px-2.5 py-1 rounded-md bg-white/[0.05] hover:bg-white/[0.1] text-slate-200 text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Crosshair className="w-3 h-3" />
                                    Localiser
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}

            {/* ── TAB 2: ZONES & POI ────────────────────────────────────── */}
            {activeTab === 'geofences' && (
              <>
                <div className="inline-flex p-1 rounded-lg bg-white/[0.04] border border-white/[0.07]">
                  <button
                    onClick={() => setZoneSub('geofences')}
                    className={`px-3.5 py-1.5 rounded-md text-[12px] font-medium cursor-pointer ${
                      zoneSub === 'geofences' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Zones / Géofences ({geofences.length})
                  </button>
                  <button
                    onClick={() => setZoneSub('pois')}
                    className={`px-3.5 py-1.5 rounded-md text-[12px] font-medium cursor-pointer ${
                      zoneSub === 'pois' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Points d’Intérêt POI ({pois.length})
                  </button>
                </div>

                {zoneSub === 'geofences' ? (
                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                    <div className="xl:col-span-8 bg-[#0f1724] border border-white/[0.07] rounded-xl overflow-hidden">
                      <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
                        <h3 className="text-[13px] font-semibold text-white">Géofences surveillées</h3>
                        <span className="text-[12px] text-slate-400 tabular-nums">{geofences.length} zones</span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-[12.5px]">
                          <thead className="bg-white/[0.02] text-slate-400 text-[11.5px] border-b border-white/[0.06]">
                            <tr>
                              <th className="px-4 py-2.5 font-medium">Nom</th>
                              <th className="px-4 py-2.5 font-medium">Type</th>
                              <th className="px-4 py-2.5 font-medium text-right">Rayon</th>
                              <th className="px-4 py-2.5 font-medium text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/[0.05]">
                            {geofences.length === 0 ? (
                              <tr>
                                <td colSpan={4} className="px-4 py-10 text-center text-slate-400">
                                  Aucune géofence configurée. Créez une zone de dépôt ou client à droite.
                                </td>
                              </tr>
                            ) : (
                              geofences.map((g) => {
                                const lat = g.geom?.coordinates?.[1] ?? g.latitude;
                                const lng = g.geom?.coordinates?.[0] ?? g.longitude;
                                return (
                                  <tr key={g.id} className="hover:bg-white/[0.02]">
                                    <td className="px-4 py-3 font-medium text-white flex items-center gap-2">
                                      <Shield className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                      {g.name}
                                    </td>
                                    <td className="px-4 py-3 text-slate-300">{g.type || 'circle'}</td>
                                    <td className="px-4 py-3 text-right tabular-nums text-slate-200">
                                      {g.radius ? `${Math.round(g.radius)} m` : 'Polygone'}
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                      <div className="inline-flex items-center gap-1">
                                        {lat && lng && (
                                          <button
                                            onClick={() => {
                                              onFocusCoords(Number(lat), Number(lng));
                                              onClose();
                                            }}
                                            className="px-2.5 py-1 rounded-md bg-white/[0.05] hover:bg-white/[0.1] text-slate-200 text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer"
                                          >
                                            <Crosshair className="w-3 h-3" />
                                            Carte
                                          </button>
                                        )}
                                        <button
                                          onClick={() => deleteGeofence(g.id)}
                                          className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <form onSubmit={createGeofence} className="xl:col-span-4 bg-[#0f1724] border border-white/[0.07] rounded-xl p-4 space-y-3.5">
                      <h3 className="text-[13px] font-semibold text-white">Nouvelle géofence circulaire</h3>
                      <Field label="Nom de la zone">
                        <input value={geoForm.name} onChange={(e) => setGeoForm({ ...geoForm, name: e.target.value })} placeholder="Ex: Dépôt Casablanca" className="sftm-input" />
                      </Field>
                      <div className="grid grid-cols-2 gap-3">
                        <Field label="Latitude">
                          <input value={geoForm.latitude} onChange={(e) => setGeoForm({ ...geoForm, latitude: e.target.value })} className="sftm-input tabular-nums" />
                        </Field>
                        <Field label="Longitude">
                          <input value={geoForm.longitude} onChange={(e) => setGeoForm({ ...geoForm, longitude: e.target.value })} className="sftm-input tabular-nums" />
                        </Field>
                      </div>
                      <Field label="Rayon (mètres)">
                        <input type="number" value={geoForm.radius} onChange={(e) => setGeoForm({ ...geoForm, radius: e.target.value })} className="sftm-input tabular-nums" />
                      </Field>
                      <button type="submit" className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[13px] font-medium flex items-center justify-center gap-1.5 cursor-pointer">
                        <Plus className="w-4 h-4" />
                        Créer la géofence
                      </button>
                    </form>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                    <div className="xl:col-span-8 bg-[#0f1724] border border-white/[0.07] rounded-xl overflow-hidden">
                      <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
                        <h3 className="text-[13px] font-semibold text-white">Points d’intérêt (POI)</h3>
                        <span className="text-[12px] text-slate-400 tabular-nums">{pois.length} repères</span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-[12.5px]">
                          <thead className="bg-white/[0.02] text-slate-400 text-[11.5px] border-b border-white/[0.06]">
                            <tr>
                              <th className="px-4 py-2.5 font-medium">Nom</th>
                              <th className="px-4 py-2.5 font-medium">Catégorie</th>
                              <th className="px-4 py-2.5 font-medium text-right">Coordonnées</th>
                              <th className="px-4 py-2.5 font-medium text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/[0.05]">
                            {pois.length === 0 ? (
                              <tr>
                                <td colSpan={4} className="px-4 py-10 text-center text-slate-400">
                                  Aucun point d’intérêt enregistré.
                                </td>
                              </tr>
                            ) : (
                              pois.map((p) => (
                                <tr key={p.id} className="hover:bg-white/[0.02]">
                                  <td className="px-4 py-3 font-medium text-white">
                                    {p.name}
                                    {p.description && <span className="block text-[11px] text-slate-500">{p.description}</span>}
                                  </td>
                                  <td className="px-4 py-3 text-slate-300">{p.category || 'other'}</td>
                                  <td className="px-4 py-3 text-right font-mono text-[11.5px] text-slate-400">
                                    {Number(p.latitude).toFixed(4)}, {Number(p.longitude).toFixed(4)}
                                  </td>
                                  <td className="px-4 py-3 text-right">
                                    <div className="inline-flex items-center gap-1">
                                      <button
                                        onClick={() => {
                                          onFocusCoords(Number(p.latitude), Number(p.longitude));
                                          onClose();
                                        }}
                                        className="px-2.5 py-1 rounded-md bg-white/[0.05] hover:bg-white/[0.1] text-slate-200 text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer"
                                      >
                                        <Crosshair className="w-3 h-3" />
                                        Carte
                                      </button>
                                      <button
                                        onClick={() => deletePoi(p.id)}
                                        className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <form onSubmit={createPoi} className="xl:col-span-4 bg-[#0f1724] border border-white/[0.07] rounded-xl p-4 space-y-3.5">
                      <h3 className="text-[13px] font-semibold text-white">Nouveau point d’intérêt (POI)</h3>
                      <Field label="Nom du repère">
                        <input value={poiForm.name} onChange={(e) => setPoiForm({ ...poiForm, name: e.target.value })} placeholder="Ex: Entrepôt Tit Mellil" className="sftm-input" />
                      </Field>
                      <Field label="Catégorie">
                        <select value={poiForm.category} onChange={(e) => setPoiForm({ ...poiForm, category: e.target.value })} className="sftm-input">
                          {POI_CATEGORIES.map((c) => (
                            <option key={c.id} value={c.id} className="bg-[#0f1724]">{c.label}</option>
                          ))}
                        </select>
                      </Field>
                      <div className="grid grid-cols-2 gap-3">
                        <Field label="Latitude">
                          <input value={poiForm.latitude} onChange={(e) => setPoiForm({ ...poiForm, latitude: e.target.value })} className="sftm-input tabular-nums" />
                        </Field>
                        <Field label="Longitude">
                          <input value={poiForm.longitude} onChange={(e) => setPoiForm({ ...poiForm, longitude: e.target.value })} className="sftm-input tabular-nums" />
                        </Field>
                      </div>
                      <Field label="Description (optionnel)">
                        <input value={poiForm.description} onChange={(e) => setPoiForm({ ...poiForm, description: e.target.value })} placeholder="Quai de chargement, horaires..." className="sftm-input" />
                      </Field>
                      <button type="submit" className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[13px] font-medium flex items-center justify-center gap-1.5 cursor-pointer">
                        <Plus className="w-4 h-4" />
                        Enregistrer le POI
                      </button>
                    </form>
                  </div>
                )}
              </>
            )}

            {/* ── TAB 3: STUDIO TRACEUR 3D & PRÉCISION ─────────────────── */}
            {activeTab === 'traceur' && (
              <SftmIntelPanel
                apiUrl={apiUrl}
                vehiclesList={vehiclesList}
                onFocusCoords={(lat, lng) => {
                  onFocusCoords(lat, lng);
                  onClose();
                }}
                forcedSub="traceur"
                onTraceurUpdated={onTraceurUpdated}
              />
            )}
          </main>
        </div>
      </div>

      <style jsx>{`
        .sftm-input {
          width: 100%;
          background: rgba(255, 255, 255, 0.035);
          border: 1px solid rgba(255, 255, 255, 0.09);
          border-radius: 0.5rem;
          padding: 0.5rem 0.7rem;
          font-size: 12.5px;
          color: #f1f5f9;
          outline: none;
        }
        .sftm-input:focus {
          border-color: rgba(16, 185, 129, 0.55);
        }
      `}</style>
    </div>
  );
}

function KpiCard({ label, value, sub, tone = 'neutral' }: { label: string; value: string; sub: string; tone?: 'neutral' | 'ok' | 'warn' | 'danger' }) {
  const c = tone === 'danger' ? 'text-rose-400' : tone === 'warn' ? 'text-amber-300' : tone === 'ok' ? 'text-emerald-400' : 'text-white';
  return (
    <div className="bg-[#0f1724] border border-white/[0.07] rounded-xl p-4">
      <p className="text-[12px] text-slate-400">{label}</p>
      <p className={`text-[22px] font-semibold tracking-tight tabular-nums mt-1 ${c}`}>{value}</p>
      <p className="text-[11.5px] text-slate-500 mt-1 truncate">{sub}</p>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-[11.5px] text-slate-400 font-medium">{label}</span>
      {children}
    </label>
  );
}
