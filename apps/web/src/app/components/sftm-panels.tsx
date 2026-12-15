'use client';

import React, { useEffect, useState } from 'react';
import {
  Plus,
  Trash2,
  CheckCircle2,
  Download,
  Truck,
  Cpu,
  Users,
  Link2,
  Fuel,
  Wrench,
  FileBarChart2,
  Settings,
  ShieldAlert,
  Bell,
  MapPin,
  Loader2,
  Server,
} from 'lucide-react';

interface PanelProps {
  tab: string;
  apiUrl: string;
  vehiclesList: any[];
  alerts: any[];
  geofences: any[];
  onRefreshAll: () => void;
  onOpenWizard: () => void;
  onStartDrawGeofence: (name: string, radius: number) => void;
  drawingGeofence: boolean;
  onCancelDrawGeofence: () => void;
  onSelectVehicleForMap: (vehicleId: string) => void;
}

export function SftmModulePanel({
  tab,
  apiUrl,
  vehiclesList,
  alerts,
  geofences,
  onRefreshAll,
  onOpenWizard,
  onStartDrawGeofence,
  drawingGeofence,
  onCancelDrawGeofence,
  onSelectVehicleForMap,
}: PanelProps) {
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<any[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Forms state
  const [vForm, setVForm] = useState({ name: '', license_plate: '', type: 'car', fuel_capacity: '60' });
  const [dForm, setDForm] = useState({ license_number: '', phone: '', status: 'available' });
  const [aForm, setAForm] = useState({ vehicle_id: '', driver_id: '' });
  const [fForm, setFForm] = useState({ vehicle_id: '', amount_liters: '', cost: '', odometer: '' });
  const [mForm, setMForm] = useState({ vehicle_id: '', description: '', scheduled_at: '', cost: '' });
  const [gForm, setGForm] = useState({ name: '', radius: '500' });
  const [tenantSettings, setTenantSettings] = useState<any>(null);
  const [reportType, setReportType] = useState<'vehicles' | 'alerts' | 'fuel' | 'maintenance'>('vehicles');

  const [driversCache, setDriversCache] = useState<any[]>([]);

  const authHeaders = () => ({
    'Content-Type': 'application/json',
    Authorization: `Bearer ${typeof window !== 'undefined' ? localStorage.getItem('access_token') : ''}`,
  });

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3500);
  };

  useEffect(() => {
    setShowForm(false);
    setFeedback(null);
    loadTabData();
  }, [tab]);

  const loadTabData = async () => {
    const endpointMap: Record<string, string> = {
      vehicles: '/api/v1/vehicles',
      devices: '/api/v1/gps-devices',
      drivers: '/api/v1/drivers',
      assignments: '/api/v1/assignments',
      fuel: '/api/v1/fuel',
      maintenance: '/api/v1/maintenance',
      settings: '/api/v1/tenants/settings',
    };

    const endpoint = endpointMap[tab];
    if (!endpoint) return;

    setLoading(true);
    try {
      const res = await fetch(`${apiUrl}${endpoint}`, { headers: authHeaders() });
      if (res.ok) {
        const data = await res.json();
        if (tab === 'settings') {
          setTenantSettings(data);
        } else {
          setItems(Array.isArray(data) ? data : []);
        }
      }
      if (tab === 'assignments') {
        const dr = await fetch(`${apiUrl}/api/v1/drivers`, { headers: authHeaders() });
        if (dr.ok) setDriversCache(await dr.json());
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (endpoint: string, id: string) => {
    try {
      const res = await fetch(`${apiUrl}${endpoint}/${id}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      if (res.ok) {
        showToast('Élément supprimé.');
        loadTabData();
        onRefreshAll();
      }
    } catch {}
  };

  const handleResolveAlert = async (id: string) => {
    try {
      const res = await fetch(`${apiUrl}/api/v1/alerts/${id}/resolve`, {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({ notes: 'Résolu depuis SFTMGPS Console' }),
      });
      if (res.ok) {
        showToast('Alerte marquée comme résolue.');
        onRefreshAll();
      }
    } catch {}
  };

  const handleCreateVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`${apiUrl}/api/v1/vehicles`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        name: vForm.name,
        license_plate: vForm.license_plate,
        type: vForm.type,
        status: 'active',
        fuel_capacity: parseFloat(vForm.fuel_capacity) || 60,
      }),
    });
    if (res.ok) {
      setVForm({ name: '', license_plate: '', type: 'car', fuel_capacity: '60' });
      setShowForm(false);
      showToast('Véhicule ajouté avec succès.');
      loadTabData();
      onRefreshAll();
    }
  };

  const handleCreateDriver = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`${apiUrl}/api/v1/drivers`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(dForm),
    });
    if (res.ok) {
      setDForm({ license_number: '', phone: '', status: 'available' });
      setShowForm(false);
      showToast('Chauffeur enregistré.');
      loadTabData();
    }
  };

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aForm.vehicle_id || !aForm.driver_id) return;
    const res = await fetch(`${apiUrl}/api/v1/assignments`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(aForm),
    });
    if (res.ok) {
      setAForm({ vehicle_id: '', driver_id: '' });
      setShowForm(false);
      showToast('Affectation créée.');
      loadTabData();
    }
  };

  const handleReleaseAssignment = async (id: string) => {
    const res = await fetch(`${apiUrl}/api/v1/assignments/${id}/release`, {
      method: 'PUT',
      headers: authHeaders(),
    });
    if (res.ok) {
      showToast('Affectation clôturée.');
      loadTabData();
    }
  };

  const handleCreateFuel = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`${apiUrl}/api/v1/fuel`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        vehicle_id: fForm.vehicle_id,
        amount_liters: parseFloat(fForm.amount_liters),
        cost: fForm.cost ? parseFloat(fForm.cost) : undefined,
        odometer: fForm.odometer ? parseFloat(fForm.odometer) : undefined,
        timestamp: new Date().toISOString(),
      }),
    });
    if (res.ok) {
      setFForm({ vehicle_id: '', amount_liters: '', cost: '', odometer: '' });
      setShowForm(false);
      showToast('Plein de carburant enregistré.');
      loadTabData();
    }
  };

  const handleCreateMaintenance = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`${apiUrl}/api/v1/maintenance`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        vehicle_id: mForm.vehicle_id,
        description: mForm.description,
        scheduled_at: mForm.scheduled_at ? new Date(mForm.scheduled_at).toISOString() : new Date().toISOString(),
        cost: mForm.cost ? parseFloat(mForm.cost) : undefined,
        status: 'scheduled',
      }),
    });
    if (res.ok) {
      setMForm({ vehicle_id: '', description: '', scheduled_at: '', cost: '' });
      setShowForm(false);
      showToast('Maintenance planifiée.');
      loadTabData();
    }
  };

  const handleExportCsv = async () => {
    let rows: any[] = [];
    if (reportType === 'vehicles') rows = vehiclesList;
    else if (reportType === 'alerts') rows = alerts;
    else {
      const res = await fetch(`${apiUrl}/api/v1/${reportType}`, { headers: authHeaders() });
      if (res.ok) rows = await res.json();
    }
    if (!rows || rows.length === 0) {
      showToast('Aucune donnée à exporter.');
      return;
    }
    const keys = Object.keys(rows[0]);
    const csv = [
      keys.join(','),
      ...rows.map((r) => keys.map((k) => JSON.stringify(r[k] ?? '')).join(',')),
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sftmgps-${reportType}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Rapport ${reportType.toUpperCase()} téléchargé !`);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {feedback && (
        <div className="mx-3 mt-3 px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* ─── EVENTS / ALERTS ─────────────────────────────────────────────── */}
      {tab === 'events' && (
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {alerts.length === 0 ? (
            <div className="text-center py-12 text-slate-500 text-xs space-y-2">
              <Bell className="w-8 h-8 mx-auto text-slate-600" />
              <p>Aucun événement récent détecté.</p>
            </div>
          ) : (
            alerts.map((alert: any) => (
              <div
                key={alert.id}
                className="p-3 bg-slate-950/70 border border-slate-800/80 rounded-2xl space-y-2 hover:border-slate-700 transition-all"
              >
                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
                    <Bell className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] font-bold text-cyan-400 uppercase">
                        {alert.vehicles?.name || 'Véhicule'}
                      </span>
                      <span className="text-[10px] text-slate-500">
                        {new Date(alert.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className="text-xs text-slate-200 font-medium mt-0.5">{alert.message}</p>
                  </div>
                </div>
                {!alert.resolved && (
                  <button
                    onClick={() => handleResolveAlert(alert.id)}
                    className="w-full py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 text-[11px] font-bold transition-all cursor-pointer"
                  >
                    Marquer comme résolu
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* ─── GEOFENCES ───────────────────────────────────────────────────── */}
      {tab === 'geofences' && (
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          <div className="p-3 bg-slate-950/70 border border-slate-800 rounded-2xl space-y-2.5">
            <p className="text-[11px] font-bold text-cyan-400 flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4" /> Créer une Zone Circulaire
            </p>
            <input
              type="text"
              placeholder="Nom de la zone (ex: Dépôt Casa)"
              value={gForm.name}
              onChange={(e) => setGForm({ ...gForm, name: e.target.value })}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
            />
            <div className="flex items-center gap-2">
              <input
                type="number"
                placeholder="Rayon (m)"
                value={gForm.radius}
                onChange={(e) => setGForm({ ...gForm, radius: e.target.value })}
                className="w-28 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
              {!drawingGeofence ? (
                <button
                  onClick={() => {
                    if (!gForm.name.trim()) return showToast('Saisissez un nom de zone.');
                    onStartDrawGeofence(gForm.name, parseFloat(gForm.radius) || 500);
                  }}
                  className="flex-1 bg-cyan-600 hover:bg-cyan-500 text-white font-bold py-2 rounded-xl text-xs transition-all cursor-pointer"
                >
                  Placer sur la carte
                </button>
              ) : (
                <button
                  onClick={onCancelDrawGeofence}
                  className="flex-1 bg-rose-600 hover:bg-rose-500 text-white font-bold py-2 rounded-xl text-xs transition-all cursor-pointer"
                >
                  Annuler placement
                </button>
              )}
            </div>
            {drawingGeofence && (
              <p className="text-[11px] text-amber-300 animate-pulse">
                Cliquez n&apos;importe où sur la carte pour placer la zone !
              </p>
            )}
          </div>

          {geofences.length === 0 ? (
            <div className="text-center py-8 text-slate-500 text-xs">
              <MapPin className="w-7 h-7 mx-auto mb-2 opacity-40" />
              Aucune zone configurée.
            </div>
          ) : (
            geofences.map((g) => (
              <div
                key={g.id}
                className="p-3 bg-slate-950/60 border border-slate-800 rounded-2xl flex items-center justify-between"
              >
                <div>
                  <p className="text-xs font-bold text-slate-100">{g.name}</p>
                  <p className="text-[10px] text-cyan-400 uppercase">
                    {g.type} {g.radius_meters ? `• ${g.radius_meters} m` : ''}
                  </p>
                </div>
                <button
                  onClick={() => handleDelete('/api/v1/geofences', g.id)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* ─── VEHICLES ────────────────────────────────────────────────────── */}
      {tab === 'vehicles' && (
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          <button
            onClick={() => setShowForm(!showForm)}
            className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Nouveau Véhicule
          </button>

          {showForm && (
            <form onSubmit={handleCreateVehicle} className="p-3 bg-slate-950 border border-slate-800 rounded-2xl space-y-2 text-xs">
              <input
                required
                placeholder="Nom du véhicule"
                value={vForm.name}
                onChange={(e) => setVForm({ ...vForm, name: e.target.value })}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
              />
              <input
                required
                placeholder="Plaque d'immatriculation"
                value={vForm.license_plate}
                onChange={(e) => setVForm({ ...vForm, license_plate: e.target.value })}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={vForm.type}
                  onChange={(e) => setVForm({ ...vForm, type: e.target.value })}
                  className="bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-slate-100"
                >
                  <option value="car">Voiture</option>
                  <option value="truck">Camion</option>
                  <option value="van">Utilitaire</option>
                  <option value="motorcycle">Moto</option>
                </select>
                <input
                  type="number"
                  placeholder="Réservoir (L)"
                  value={vForm.fuel_capacity}
                  onChange={(e) => setVForm({ ...vForm, fuel_capacity: e.target.value })}
                  className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
                />
              </div>
              <button type="submit" className="w-full py-2 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">
                Enregistrer
              </button>
            </form>
          )}

          {loading ? (
            <Loader2 className="w-6 h-6 animate-spin mx-auto text-emerald-400 my-6" />
          ) : (
            items.map((v) => (
              <div
                key={v.id}
                onClick={() => onSelectVehicleForMap(v.id)}
                className="p-3 bg-slate-950/60 border border-slate-800 rounded-2xl flex items-center justify-between hover:border-emerald-500/40 cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Truck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-100 truncate">{v.name}</p>
                    <p className="text-[10px] text-slate-400">{v.license_plate} • {v.type}</p>
                  </div>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDelete('/api/v1/vehicles', v.id);
                  }}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* ─── GPS DEVICES ─────────────────────────────────────────────────── */}
      {tab === 'devices' && (
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          <button
            onClick={onOpenWizard}
            className="w-full py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-cyan-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Configurer Nouveau Boîtier
          </button>

          <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 text-[11px] space-y-1.5">
            <p className="font-bold text-cyan-400 flex items-center gap-1.5">
              <Server className="w-3.5 h-3.5" /> Serveur Contabo SFTMGPS
            </p>
            <p className="text-slate-300 font-mono">IP: <strong className="text-emerald-400">212.56.41.133</strong></p>
            <p className="text-slate-400 font-mono text-[10px]">
              TK103: 5001 • GT06: 5002 • Queclink: 5004 • Teltonika: 5027
            </p>
          </div>

          {loading ? (
            <Loader2 className="w-6 h-6 animate-spin mx-auto text-emerald-400 my-6" />
          ) : (
            items.map((d) => (
              <div key={d.id} className="p-3 bg-slate-950/60 border border-slate-800 rounded-2xl flex items-center justify-between">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Cpu className="w-4 h-4 text-cyan-400 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold font-mono text-slate-100 truncate">{d.imei}</p>
                    <p className="text-[10px] text-slate-400 uppercase">{d.model || 'GPS'} • {d.status}</p>
                  </div>
                </div>
                <button
                  onClick={() => handleDelete('/api/v1/gps-devices', d.id)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* ─── DRIVERS ─────────────────────────────────────────────────────── */}
      {tab === 'drivers' && (
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          <button
            onClick={() => setShowForm(!showForm)}
            className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Ajouter Chauffeur
          </button>

          {showForm && (
            <form onSubmit={handleCreateDriver} className="p-3 bg-slate-950 border border-slate-800 rounded-2xl space-y-2 text-xs">
              <input
                required
                placeholder="Numéro de permis"
                value={dForm.license_number}
                onChange={(e) => setDForm({ ...dForm, license_number: e.target.value })}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
              />
              <input
                placeholder="Téléphone"
                value={dForm.phone}
                onChange={(e) => setDForm({ ...dForm, phone: e.target.value })}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
              />
              <button type="submit" className="w-full py-2 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">
                Enregistrer
              </button>
            </form>
          )}

          {loading ? (
            <Loader2 className="w-6 h-6 animate-spin mx-auto text-emerald-400 my-6" />
          ) : (
            items.map((dr) => (
              <div key={dr.id} className="p-3 bg-slate-950/60 border border-slate-800 rounded-2xl flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Users className="w-4 h-4 text-emerald-400" />
                  <div>
                    <p className="text-xs font-bold text-slate-100">Permis: {dr.license_number}</p>
                    <p className="text-[10px] text-slate-400">{dr.phone || 'Sans téléphone'} • {dr.status}</p>
                  </div>
                </div>
                <button
                  onClick={() => handleDelete('/api/v1/drivers', dr.id)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* ─── ASSIGNMENTS ─────────────────────────────────────────────────── */}
      {tab === 'assignments' && (
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          <button
            onClick={() => setShowForm(!showForm)}
            className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Nouvelle Affectation
          </button>

          {showForm && (
            <form onSubmit={handleCreateAssignment} className="p-3 bg-slate-950 border border-slate-800 rounded-2xl space-y-2 text-xs">
              <select
                required
                value={aForm.vehicle_id}
                onChange={(e) => setAForm({ ...aForm, vehicle_id: e.target.value })}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-slate-100"
              >
                <option value="">-- Véhicule --</option>
                {vehiclesList.map((v) => (
                  <option key={v.vehicleId} value={v.vehicleId}>{v.name}</option>
                ))}
              </select>
              <select
                required
                value={aForm.driver_id}
                onChange={(e) => setAForm({ ...aForm, driver_id: e.target.value })}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-slate-100"
              >
                <option value="">-- Chauffeur --</option>
                {driversCache.map((d) => (
                  <option key={d.id} value={d.id}>{d.license_number}</option>
                ))}
              </select>
              <button type="submit" className="w-full py-2 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">
                Affecter
              </button>
            </form>
          )}

          {loading ? (
            <Loader2 className="w-6 h-6 animate-spin mx-auto text-emerald-400 my-6" />
          ) : (
            items.map((a) => (
              <div key={a.id} className="p-3 bg-slate-950/60 border border-slate-800 rounded-2xl space-y-2">
                <div className="flex items-center gap-2">
                  <Link2 className="w-4 h-4 text-cyan-400" />
                  <p className="text-xs font-bold text-slate-100">
                    {a.vehicles?.name || 'Véhicule'} → {a.drivers?.license_number || 'Chauffeur'}
                  </p>
                </div>
                <button
                  onClick={() => handleReleaseAssignment(a.id)}
                  className="w-full py-1 rounded-lg bg-slate-800 hover:bg-rose-950/50 text-slate-300 hover:text-rose-400 text-[11px] font-bold cursor-pointer"
                >
                  Clôturer l&apos;affectation
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* ─── FUEL ────────────────────────────────────────────────────────── */}
      {tab === 'fuel' && (
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          <button
            onClick={() => setShowForm(!showForm)}
            className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Enregistrer Carburant
          </button>

          {showForm && (
            <form onSubmit={handleCreateFuel} className="p-3 bg-slate-950 border border-slate-800 rounded-2xl space-y-2 text-xs">
              <select
                required
                value={fForm.vehicle_id}
                onChange={(e) => setFForm({ ...fForm, vehicle_id: e.target.value })}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-slate-100"
              >
                <option value="">-- Véhicule --</option>
                {vehiclesList.map((v) => (
                  <option key={v.vehicleId} value={v.vehicleId}>{v.name}</option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  type="number"
                  step="0.1"
                  placeholder="Litres"
                  value={fForm.amount_liters}
                  onChange={(e) => setFForm({ ...fForm, amount_liters: e.target.value })}
                  className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
                />
                <input
                  type="number"
                  step="0.1"
                  placeholder="Coût (MAD)"
                  value={fForm.cost}
                  onChange={(e) => setFForm({ ...fForm, cost: e.target.value })}
                  className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
                />
              </div>
              <button type="submit" className="w-full py-2 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">
                Enregistrer
              </button>
            </form>
          )}

          {loading ? (
            <Loader2 className="w-6 h-6 animate-spin mx-auto text-emerald-400 my-6" />
          ) : (
            items.map((f) => (
              <div key={f.id} className="p-3 bg-slate-950/60 border border-slate-800 rounded-2xl flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Fuel className="w-4 h-4 text-amber-400" />
                  <div>
                    <p className="text-xs font-bold text-slate-100">
                      {f.vehicles?.name || 'Véhicule'} • {f.amount_liters} L
                    </p>
                    <p className="text-[10px] text-slate-400">{f.cost || 0} MAD</p>
                  </div>
                </div>
                <button
                  onClick={() => handleDelete('/api/v1/fuel', f.id)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* ─── MAINTENANCE ─────────────────────────────────────────────────── */}
      {tab === 'maintenance' && (
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          <button
            onClick={() => setShowForm(!showForm)}
            className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Planifier Maintenance
          </button>

          {showForm && (
            <form onSubmit={handleCreateMaintenance} className="p-3 bg-slate-950 border border-slate-800 rounded-2xl space-y-2 text-xs">
              <select
                required
                value={mForm.vehicle_id}
                onChange={(e) => setMForm({ ...mForm, vehicle_id: e.target.value })}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-slate-100"
              >
                <option value="">-- Véhicule --</option>
                {vehiclesList.map((v) => (
                  <option key={v.vehicleId} value={v.vehicleId}>{v.name}</option>
                ))}
              </select>
              <input
                required
                placeholder="Description (ex: Vidange + Filtres)"
                value={mForm.description}
                onChange={(e) => setMForm({ ...mForm, description: e.target.value })}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={mForm.scheduled_at}
                  onChange={(e) => setMForm({ ...mForm, scheduled_at: e.target.value })}
                  className="bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-slate-100"
                />
                <input
                  type="number"
                  placeholder="Coût (MAD)"
                  value={mForm.cost}
                  onChange={(e) => setMForm({ ...mForm, cost: e.target.value })}
                  className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
                />
              </div>
              <button type="submit" className="w-full py-2 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">
                Enregistrer
              </button>
            </form>
          )}

          {loading ? (
            <Loader2 className="w-6 h-6 animate-spin mx-auto text-emerald-400 my-6" />
          ) : (
            items.map((m) => (
              <div key={m.id} className="p-3 bg-slate-950/60 border border-slate-800 rounded-2xl flex items-center justify-between">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Wrench className="w-4 h-4 text-cyan-400 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-100 truncate">{m.description}</p>
                    <p className="text-[10px] text-slate-400">
                      {m.vehicles?.name || 'Véhicule'} • {m.cost || 0} MAD
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => handleDelete('/api/v1/maintenance', m.id)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* ─── REPORTS (EXPORT CSV) ────────────────────────────────────────── */}
      {tab === 'reports' && (
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <div className="p-4 bg-slate-950/70 border border-slate-800 rounded-2xl space-y-3 text-xs">
            <h4 className="font-bold text-slate-100 flex items-center gap-2">
              <FileBarChart2 className="w-4 h-4 text-emerald-400" /> Générateur de Rapports SFTMGPS
            </h4>
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value as any)}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
            >
              <option value="vehicles">Flotte & Véhicules</option>
              <option value="alerts">Alertes & Événements</option>
              <option value="fuel">Consommation Carburant</option>
              <option value="maintenance">Coûts de Maintenance</option>
            </select>
            <button
              onClick={handleExportCsv}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" /> Télécharger Rapport CSV
            </button>
          </div>
        </div>
      )}

      {/* ─── SETTINGS ────────────────────────────────────────────────────── */}
      {tab === 'settings' && (
        <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
          {loading ? (
            <Loader2 className="w-6 h-6 animate-spin mx-auto text-emerald-400 my-6" />
          ) : tenantSettings ? (
            <div className="p-4 bg-slate-950/70 border border-slate-800 rounded-2xl space-y-2.5">
              <div className="flex items-center gap-2 text-emerald-400 font-bold">
                <Settings className="w-4 h-4" /> Espace Entreprise Contabo
              </div>
              <div>
                <span className="text-slate-500 text-[10px] uppercase">Société</span>
                <p className="text-sm font-bold text-slate-100">{tenantSettings.name}</p>
              </div>
              <div>
                <span className="text-slate-500 text-[10px] uppercase">Sous-domaine</span>
                <p className="font-mono text-cyan-400">{tenantSettings.subdomain}</p>
              </div>
              <div>
                <span className="text-slate-500 text-[10px] uppercase">Base de données</span>
                <p className="text-emerald-400 font-semibold">PostgreSQL + PostGIS (Contabo Local)</p>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
