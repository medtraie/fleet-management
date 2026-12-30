'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  ShieldCheck,
  Clock,
  Leaf,
  BookOpen,
  ThermometerSnowflake,
  Printer,
  RefreshCw,
  X,
  Plus,
  Trash2,
  Save,
  AlertTriangle,
} from 'lucide-react';

export type AnalyticsCenterTab = 'safety' | 'hos' | 'carbon' | 'logbook' | 'cold_chain';

interface SftmAnalyticsCenterProps {
  apiUrl: string;
  vehiclesList: { vehicleId: string; name: string; license_plate?: string }[];
  initialTab?: AnalyticsCenterTab;
  onClose: () => void;
}

export function SftmAnalyticsCenter({
  apiUrl,
  vehiclesList,
  initialTab = 'safety',
  onClose,
}: SftmAnalyticsCenterProps) {
  const [activeTab, setActiveTab] = useState<AnalyticsCenterTab>(initialTab);
  const [days, setDays] = useState<number>(7);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // 1. Safety scores
  const [safetyRows, setSafetyRows] = useState<any[]>([]);
  // 2. HOS / Driving hours
  const [hosRows, setHosRows] = useState<any[]>([]);
  // 3. Carbon / Sustainability
  const [carbonData, setCarbonData] = useState<any>(null);
  // 4. Logbook
  const [logbook, setLogbook] = useState<any[]>([]);
  const [logForm, setLogForm] = useState({
    vehicle_id: '',
    category: 'business',
    distance_km: '',
    purpose: '',
    trip_date: new Date().toISOString().slice(0, 10),
  });
  // 5. Cold Chain
  const [coldVehId, setColdVehId] = useState<string>('');
  const [coldData, setColdData] = useState<any>(null);
  const [coldCfg, setColdCfg] = useState({
    enabled: true,
    minTempC: '-20',
    maxTempC: '4',
    alertDelayMin: '5',
    notifyWhatsapp: true,
    notifyEmail: false,
  });

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3400);
  };

  const authHeaders = useCallback(() => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') || localStorage.getItem('token') || '' : '';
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
    if (vehiclesList.length > 0) {
      const firstId = vehiclesList[0].vehicleId;
      setLogForm((f) => (f.vehicle_id ? f : { ...f, vehicle_id: firstId }));
      setColdVehId((prev) => prev || firstId);
    }
  }, [vehiclesList]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const loadSafety = useCallback(async () => {
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/safety-scores?days=${days}`, { headers: authHeaders() });
    if (r.ok) {
      const d = await r.json();
      setSafetyRows(Array.isArray(d) ? d : []);
    }
  }, [apiUrl, authHeaders, days]);

  const loadHos = useCallback(async () => {
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/driving-hours?days=${days}`, { headers: authHeaders() });
    if (r.ok) {
      const d = await r.json();
      setHosRows(Array.isArray(d) ? d : []);
    }
  }, [apiUrl, authHeaders, days]);

  const loadCarbon = useCallback(async () => {
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/sustainability?days=${days}`, { headers: authHeaders() });
    if (r.ok) {
      setCarbonData(await r.json());
    }
  }, [apiUrl, authHeaders, days]);

  const loadLogbook = useCallback(async () => {
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/logbook`, { headers: authHeaders() });
    if (r.ok) {
      const d = await r.json();
      setLogbook(Array.isArray(d) ? d : []);
    }
  }, [apiUrl, authHeaders]);

  const loadColdChain = useCallback(async () => {
    const hours = days === 1 ? 24 : days === 7 ? 168 : 168;
    const q = new URLSearchParams({ hours: String(hours) });
    if (coldVehId) q.set('vehicle_id', coldVehId);
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/cold-chain?${q.toString()}`, { headers: authHeaders() });
    if (r.ok) {
      const d = await r.json();
      setColdData(d);
      if (d?.config) {
        setColdCfg({
          enabled: d.config.enabled !== false,
          minTempC: String(d.config.minTempC ?? -20),
          maxTempC: String(d.config.maxTempC ?? 4),
          alertDelayMin: String(d.config.alertDelayMin ?? 5),
          notifyWhatsapp: d.config.notifyWhatsapp !== false,
          notifyEmail: Boolean(d.config.notifyEmail),
        });
      }
    }
  }, [apiUrl, authHeaders, days, coldVehId]);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([loadSafety(), loadHos(), loadCarbon(), loadLogbook(), loadColdChain()]);
    } finally {
      setLoading(false);
    }
  }, [loadSafety, loadHos, loadCarbon, loadLogbook, loadColdChain]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  // ── Actions ───────────────────────────────────────────────────────────────
  const createLogEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!logForm.vehicle_id || !logForm.distance_km) return showToast('Véhicule et distance requis.');
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/logbook`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        vehicle_id: logForm.vehicle_id,
        category: logForm.category,
        distance_km: Number(logForm.distance_km) || 0,
        purpose: logForm.purpose.trim() || (logForm.category === 'business' ? 'Déplacement professionnel' : 'Usage privé'),
        trip_date: logForm.trip_date,
      }),
    });
    if (r.ok) {
      showToast('Trajet ajouté au carnet fiscal.');
      setLogForm((f) => ({ ...f, distance_km: '', purpose: '' }));
      await loadLogbook();
    } else {
      showToast('Erreur lors de l’ajout au carnet fiscal.');
    }
  };

  const deleteLogEntry = async (id: string) => {
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/logbook/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (r.ok) {
      showToast('Entrée supprimée.');
      await loadLogbook();
    }
  };

  const saveColdConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/cold-chain/config`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({
        enabled: coldCfg.enabled,
        minTempC: Number(coldCfg.minTempC),
        maxTempC: Number(coldCfg.maxTempC),
        alertDelayMin: Number(coldCfg.alertDelayMin) || 5,
        notifyWhatsapp: coldCfg.notifyWhatsapp,
        notifyEmail: coldCfg.notifyEmail,
      }),
    });
    if (r.ok) {
      showToast('Seuils chaîne du froid enregistrés.');
      await loadColdChain();
    } else {
      showToast('Erreur lors de la sauvegarde des seuils.');
    }
  };

  const exportPdf = () => {
    const w = window.open('', '_blank', 'width=1024,height=780');
    if (!w) return;
    const sRows = safetyRows
      .map(
        (s) =>
          `<tr><td>${s.name}</td><td style="text-align:right"><strong>${s.safetyScore}/100 (${s.grade})</strong></td><td style="text-align:right">${s.harshBraking ?? 0}</td><td style="text-align:right">${s.rapidAccel ?? 0}</td><td style="text-align:right">${s.overspeedEvents ?? 0}</td></tr>`,
      )
      .join('');
    const cList = Array.isArray(carbonData?.vehicles) ? carbonData.vehicles : [];
    const cRows = cList
      .map(
        (c: any) =>
          `<tr><td>${c.name}</td><td style="text-align:right">${Number(c.distanceKm || 0).toFixed(1)} km</td><td style="text-align:right">${Number(c.fuelLiters || 0).toFixed(1)} L</td><td style="text-align:right">${Number(c.co2Kg || 0).toFixed(1)} kg</td></tr>`,
      )
      .join('');
    w.document.write(`<!doctype html><html><head><title>SFTMGPS — Rapport Analyse Flotte</title>
      <style>body{font-family:Inter,system-ui,sans-serif;color:#0f172a;padding:28px;font-size:12px}h1{font-size:20px;margin:0 0 4px}h2{font-size:14px;margin:22px 0 8px;border-bottom:1px solid #cbd5e1;padding-bottom:4px}table{width:100%;border-collapse:collapse}th,td{padding:7px 8px;border-bottom:1px solid #e2e8f0;text-align:left}th{background:#f8fafc;font-weight:600}</style>
      </head><body>
      <h1>SFTMGPS — Rapport Analytique Flotte (${days} jours)</h1>
      <p style="color:#64748b">Généré le ${new Date().toLocaleString('fr-FR')}</p>
      <h2>Safety & Éco-Conduite</h2>
      <table><thead><tr><th>Véhicule</th><th style="text-align:right">Score</th><th style="text-align:right">Freinages</th><th style="text-align:right">Accélérations</th><th style="text-align:right">Survitesse</th></tr></thead><tbody>${sRows || '<tr><td colspan="5">Aucune donnée</td></tr>'}</tbody></table>
      <h2>Empreinte Carbone CO₂</h2>
      <table><thead><tr><th>Véhicule</th><th style="text-align:right">Distance</th><th style="text-align:right">Carburant</th><th style="text-align:right">CO₂</th></tr></thead><tbody>${cRows || '<tr><td colspan="4">Aucune donnée</td></tr>'}</tbody></table>
      <script>window.onload=()=>window.print()</script></body></html>`);
    w.document.close();
  };

  // ── Computed Metrics ──────────────────────────────────────────────────────
  const avgSafety = safetyRows.length
    ? Math.round(safetyRows.reduce((s, r) => s + Number(r.safetyScore || 0), 0) / safetyRows.length)
    : 0;
  const totalHarsh = safetyRows.reduce((s, r) => s + Number(r.harshBraking || 0), 0);
  const totalAccel = safetyRows.reduce((s, r) => s + Number(r.rapidAccel || 0), 0);
  const totalOverspeed = safetyRows.reduce((s, r) => s + Number(r.overspeedEvents || 0), 0);

  const totalDriveHrs = hosRows.reduce((s, r) => s + Number(r.drivingHours || 0), 0);
  const totalIdleMin = hosRows.reduce((s, r) => s + Number(r.idleMinutes || 0), 0);

  const carbonVehicles: any[] = Array.isArray(carbonData?.vehicles) ? carbonData.vehicles : [];
  const totalKm = carbonVehicles.reduce((s, v) => s + Number(v.distanceKm || 0), 0);
  const totalCo2 = carbonVehicles.reduce((s, v) => s + Number(v.co2Kg || 0), 0);
  const totalFuelL = carbonVehicles.reduce((s, v) => s + Number(v.fuelLiters || 0), 0);
  const maxCo2 = Math.max(1, ...carbonVehicles.map((v) => Number(v.co2Kg || 0)));

  const proKm = logbook.filter((l) => l.category === 'business').reduce((s, l) => s + Number(l.distance_km || 0), 0);
  const privKm = logbook.filter((l) => l.category !== 'business').reduce((s, l) => s + Number(l.distance_km || 0), 0);

  const navItems: { id: AnalyticsCenterTab; label: string; desc: string; icon: any }[] = [
    { id: 'safety', label: 'Safety & Éco-Conduite', desc: 'Score conduite, freinages, RAG', icon: ShieldCheck },
    { id: 'hos', label: 'Chrono & Temps HOS', desc: 'Heures conduite & ralenti', icon: Clock },
    { id: 'carbon', label: 'Empreinte Carbone CO₂', desc: 'Émissions & bilan écologique', icon: Leaf },
    { id: 'logbook', label: 'Carnet Fiscal', desc: 'Ventilation pro / privé', icon: BookOpen },
    { id: 'cold_chain', label: 'Chaîne du Froid', desc: 'Courbe °C & alertes frigo', icon: ThermometerSnowflake },
  ];

  // Cold-chain SVG path builder
  const coldPoints: { time: string; tempC: number; breach: boolean }[] = Array.isArray(coldData?.points)
    ? coldData.points
    : [];
  const minBound = Math.min(Number(coldCfg.minTempC) - 4, ...(coldPoints.map((p) => p.tempC)));
  const maxBound = Math.max(Number(coldCfg.maxTempC) + 4, ...(coldPoints.map((p) => p.tempC)));
  const span = Math.max(1, maxBound - minBound);
  const mapY = (t: number) => 170 - ((t - minBound) / span) * 145;

  return (
    <div className="fixed inset-0 z-[1400] flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 md:p-6">
      <div className="w-full max-w-[1380px] h-[90vh] bg-[#0b111b] border border-white/[0.08] rounded-2xl shadow-2xl flex overflow-hidden text-slate-100">
        {/* ─── LEFT RAIL ────────────────────────────────────────────────── */}
        <aside className="w-[232px] shrink-0 bg-[#080d15] border-r border-white/[0.07] flex flex-col justify-between p-4">
          <div className="space-y-5">
            <div className="px-2 pt-1">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                  <BarChart3 className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-[14px] font-semibold text-white leading-tight">Analyse & Froid</h2>
                  <p className="text-[11px] text-slate-400">Performance, CO₂ & °C</p>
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
                      <span className="text-[13px] font-medium block truncate">{item.label}</span>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">{item.desc}</p>
                    </div>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.06] space-y-2 text-[12px]">
            <div className="flex items-center justify-between text-slate-400">
              <span>Score sécurité</span>
              <span className="font-semibold text-white tabular-nums">{avgSafety}/100</span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>Distance ({days}j)</span>
              <span className="font-semibold text-slate-100 tabular-nums">{totalKm.toFixed(0)} km</span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>CO₂ émis</span>
              <span className="font-semibold text-emerald-400 tabular-nums">{totalCo2.toFixed(0)} kg</span>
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
              <div className="inline-flex p-0.5 rounded-lg bg-white/[0.04] border border-white/[0.07] text-[11.5px]">
                {[1, 7, 30].map((d) => (
                  <button
                    key={d}
                    onClick={() => setDays(d)}
                    className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                      days === d ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {d === 1 ? '24h' : `${d}j`}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              {toast && (
                <span className="px-3 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[12px] font-medium">
                  {toast}
                </span>
              )}
              <button
                onClick={exportPdf}
                className="px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-[12px] font-medium text-slate-200 flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Exporter PDF
              </button>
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
            {/* ── TAB 1: SAFETY & ÉCO-CONDUITE ──────────────────────────── */}
            {activeTab === 'safety' && (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <KpiCard
                    label="Score moyen flotte"
                    value={`${avgSafety} / 100`}
                    tone={avgSafety >= 75 ? 'ok' : avgSafety >= 50 ? 'warn' : 'danger'}
                    sub={`Période : ${days} derniers jours`}
                  />
                  <KpiCard label="Freinages brusques" value={String(totalHarsh)} tone={totalHarsh > 20 ? 'warn' : 'neutral'} sub="Événements détectés" />
                  <KpiCard label="Accélérations vives" value={String(totalAccel)} sub="Sollicitations moteur" />
                  <KpiCard label="Excès de vitesse" value={String(totalOverspeed)} tone={totalOverspeed > 0 ? 'danger' : 'ok'} sub="Dépassements enregistrés" />
                </div>

                <div className="bg-[#0f1724] border border-white/[0.07] rounded-xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
                    <h3 className="text-[13px] font-semibold text-white">Classement sécurité & conduite par véhicule</h3>
                    <span className="text-[12px] text-slate-400 tabular-nums">{safetyRows.length} véhicules</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[12.5px]">
                      <thead className="bg-white/[0.02] text-slate-400 text-[11.5px] border-b border-white/[0.06]">
                        <tr>
                          <th className="px-4 py-2.5 font-medium">Véhicule</th>
                          <th className="px-4 py-2.5 font-medium">Score / 100</th>
                          <th className="px-4 py-2.5 font-medium text-right">Freinages</th>
                          <th className="px-4 py-2.5 font-medium text-right">Accélérations</th>
                          <th className="px-4 py-2.5 font-medium text-right">Survitesse</th>
                          <th className="px-4 py-2.5 font-medium">Recommandation</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.05]">
                        {safetyRows.map((s) => {
                          const score = Number(s.safetyScore || 0);
                          return (
                            <tr key={s.vehicleId} className="hover:bg-white/[0.02]">
                              <td className="px-4 py-3 font-medium text-white">
                                {s.name}
                                <span className="block text-[11px] text-slate-500">{s.licensePlate || '—'}</span>
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-2.5">
                                  <span
                                    className={`px-2 py-0.5 rounded-md text-[11.5px] font-semibold tabular-nums ${
                                      score >= 75
                                        ? 'bg-emerald-500/15 text-emerald-300'
                                        : score >= 50
                                          ? 'bg-amber-500/15 text-amber-300'
                                          : 'bg-rose-500/15 text-rose-300'
                                    }`}
                                  >
                                    {score} ({s.grade || '—'})
                                  </span>
                                  <div className="w-24 h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
                                    <div
                                      className={`h-full rounded-full ${score >= 75 ? 'bg-emerald-500' : score >= 50 ? 'bg-amber-400' : 'bg-rose-500'}`}
                                      style={{ width: `${Math.max(4, Math.min(100, score))}%` }}
                                    />
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-3 text-right tabular-nums text-slate-200">{s.harshBraking ?? 0}</td>
                              <td className="px-4 py-3 text-right tabular-nums text-slate-200">{s.rapidAccel ?? 0}</td>
                              <td className="px-4 py-3 text-right tabular-nums text-slate-200">{s.overspeedEvents ?? 0}</td>
                              <td className="px-4 py-3 text-[12px] text-slate-400">
                                {s.coachingTip || (score < 60 ? 'Anticiper le freinage pour réduire l’usure' : 'Conduite souple et conforme')}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}

            {/* ── TAB 2: CHRONO / HOS ───────────────────────────────────── */}
            {activeTab === 'hos' && (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <KpiCard label="Heures de conduite" value={`${totalDriveHrs.toFixed(1)} h`} sub={`Cumul flotte (${days}j)`} />
                  <KpiCard label="Temps au ralenti" value={`${(totalIdleMin / 60).toFixed(1)} h`} tone="warn" sub={`${totalIdleMin} minutes moteur tournant`} />
                  <KpiCard label="Véhicules analysés" value={String(hosRows.length)} sub="Suivi temps réglementaire" />
                  <KpiCard
                    label="Alertes dépassement"
                    value={String(hosRows.filter((h) => h.limitExceeded).length)}
                    tone={hosRows.some((h) => h.limitExceeded) ? 'danger' : 'ok'}
                    sub="Seuil légal 9h / jour"
                  />
                </div>

                <div className="bg-[#0f1724] border border-white/[0.07] rounded-xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-white/[0.06]">
                    <h3 className="text-[13px] font-semibold text-white">Temps de conduite & ralenti par véhicule</h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[12.5px]">
                      <thead className="bg-white/[0.02] text-slate-400 text-[11.5px] border-b border-white/[0.06]">
                        <tr>
                          <th className="px-4 py-2.5 font-medium">Véhicule</th>
                          <th className="px-4 py-2.5 font-medium text-right">Conduite (h)</th>
                          <th className="px-4 py-2.5 font-medium text-right">Ralenti (min)</th>
                          <th className="px-4 py-2.5 font-medium">Conformité HOS</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.05]">
                        {hosRows.map((h) => (
                          <tr key={h.vehicleId} className="hover:bg-white/[0.02]">
                            <td className="px-4 py-3 font-medium text-white">
                              {h.name}
                              <span className="block text-[11px] text-slate-500">{h.licensePlate || '—'}</span>
                            </td>
                            <td className="px-4 py-3 text-right tabular-nums text-slate-100 font-medium">
                              {Number(h.drivingHours || 0).toFixed(1)} h
                            </td>
                            <td className="px-4 py-3 text-right tabular-nums text-amber-300">
                              {Number(h.idleMinutes || 0).toLocaleString('fr-FR')} min
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
                                  h.limitExceeded
                                    ? 'bg-rose-500/15 text-rose-300'
                                    : 'bg-emerald-500/15 text-emerald-300'
                                }`}
                              >
                                {h.limitExceeded ? 'Dépassement détecté' : 'Conforme'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}

            {/* ── TAB 3: CARBONE CO₂ ────────────────────────────────────── */}
            {activeTab === 'carbon' && (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <KpiCard label="Distance parcourue" value={`${totalKm.toFixed(1)} km`} sub={`Période ${days} jours`} />
                  <KpiCard label="Carburant estimé" value={`${totalFuelL.toFixed(1)} L`} sub="Consommation calculée" />
                  <KpiCard label="Émissions CO₂" value={`${totalCo2.toFixed(1)} kg`} tone="warn" sub="Facteur gasoil 2.68 kg/L" />
                  <KpiCard label="Compensation arbres" value={`${Math.max(1, Math.ceil(totalCo2 / 21))} arbres`} tone="ok" sub="Équivalent absorption annuelle" />
                </div>

                <div className="bg-[#0f1724] border border-white/[0.07] rounded-xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-white/[0.06]">
                    <h3 className="text-[13px] font-semibold text-white">Bilan carbone par véhicule</h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[12.5px]">
                      <thead className="bg-white/[0.02] text-slate-400 text-[11.5px] border-b border-white/[0.06]">
                        <tr>
                          <th className="px-4 py-2.5 font-medium">Véhicule</th>
                          <th className="px-4 py-2.5 font-medium text-right">Distance</th>
                          <th className="px-4 py-2.5 font-medium text-right">Carburant</th>
                          <th className="px-4 py-2.5 font-medium text-right">CO₂ émis</th>
                          <th className="px-4 py-2.5 font-medium">Part relative</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.05]">
                        {carbonVehicles.map((v) => {
                          const co2 = Number(v.co2Kg || 0);
                          return (
                            <tr key={v.vehicleId} className="hover:bg-white/[0.02]">
                              <td className="px-4 py-3 font-medium text-white">
                                {v.name}
                                <span className="block text-[11px] text-slate-500">{v.licensePlate || '—'}</span>
                              </td>
                              <td className="px-4 py-3 text-right tabular-nums text-slate-200">{Number(v.distanceKm || 0).toFixed(1)} km</td>
                              <td className="px-4 py-3 text-right tabular-nums text-slate-200">{Number(v.fuelLiters || 0).toFixed(1)} L</td>
                              <td className="px-4 py-3 text-right tabular-nums font-medium text-amber-300">{co2.toFixed(1)} kg</td>
                              <td className="px-4 py-3 w-44">
                                <div className="w-full h-2 rounded-full bg-white/[0.07] overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-emerald-500"
                                    style={{ width: `${Math.max(4, Math.round((co2 / maxCo2) * 100))}%` }}
                                  />
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}

            {/* ── TAB 4: CARNET FISCAL ──────────────────────────────────── */}
            {activeTab === 'logbook' && (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <KpiCard label="Entrées carnet" value={String(logbook.length)} sub="Trajets qualifiés" />
                  <KpiCard label="Kilomètres Pro" value={`${proKm.toFixed(1)} km`} tone="ok" sub="Déductible fiscalement" />
                  <KpiCard label="Kilomètres Privé" value={`${privKm.toFixed(1)} km`} sub="Usage personnel" />
                  <KpiCard
                    label="Part professionnelle"
                    value={`${proKm + privKm > 0 ? Math.round((proKm / (proKm + privKm)) * 100) : 0}%`}
                    sub="Ratio pro / total"
                  />
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                  <div className="xl:col-span-8 bg-[#0f1724] border border-white/[0.07] rounded-xl overflow-hidden">
                    <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
                      <h3 className="text-[13px] font-semibold text-white">Journal fiscal des déplacements</h3>
                      <span className="text-[12px] text-slate-400 tabular-nums">{logbook.length} lignes</span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-[12.5px]">
                        <thead className="bg-white/[0.02] text-slate-400 text-[11.5px] border-b border-white/[0.06]">
                          <tr>
                            <th className="px-4 py-2.5 font-medium">Date</th>
                            <th className="px-4 py-2.5 font-medium">Véhicule</th>
                            <th className="px-4 py-2.5 font-medium">Catégorie</th>
                            <th className="px-4 py-2.5 font-medium">Motif</th>
                            <th className="px-4 py-2.5 font-medium text-right">Distance</th>
                            <th className="px-4 py-2.5 font-medium text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.05]">
                          {logbook.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                                Aucun trajet enregistré dans le carnet fiscal. Ajoutez une entrée à droite.
                              </td>
                            </tr>
                          ) : (
                            logbook.map((l) => (
                              <tr key={l.id} className="hover:bg-white/[0.02]">
                                <td className="px-4 py-3 text-slate-400 tabular-nums">
                                  {String(l.trip_date || l.created_at || '').slice(0, 10)}
                                </td>
                                <td className="px-4 py-3 font-medium text-white">{vehicleName(l.vehicle_id)}</td>
                                <td className="px-4 py-3">
                                  <span
                                    className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
                                      l.category === 'business'
                                        ? 'bg-emerald-500/15 text-emerald-300'
                                        : 'bg-white/[0.07] text-slate-300'
                                    }`}
                                  >
                                    {l.category === 'business' ? 'Professionnel' : 'Privé'}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-slate-300">{l.purpose || '—'}</td>
                                <td className="px-4 py-3 text-right tabular-nums text-white font-medium">
                                  {Number(l.distance_km || 0).toFixed(1)} km
                                </td>
                                <td className="px-4 py-3 text-right">
                                  <button
                                    onClick={() => deleteLogEntry(l.id)}
                                    className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <form onSubmit={createLogEntry} className="xl:col-span-4 bg-[#0f1724] border border-white/[0.07] rounded-xl p-4 space-y-3.5">
                    <h3 className="text-[13px] font-semibold text-white">Qualifier un déplacement</h3>
                    <Field label="Véhicule">
                      <select
                        value={logForm.vehicle_id}
                        onChange={(e) => setLogForm({ ...logForm, vehicle_id: e.target.value })}
                        className="sftm-input"
                      >
                        {vehiclesList.map((v) => (
                          <option key={v.vehicleId} value={v.vehicleId} className="bg-[#0f1724]">
                            {v.name}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Catégorie">
                        <select
                          value={logForm.category}
                          onChange={(e) => setLogForm({ ...logForm, category: e.target.value })}
                          className="sftm-input"
                        >
                          <option value="business" className="bg-[#0f1724]">Professionnel</option>
                          <option value="private" className="bg-[#0f1724]">Privé</option>
                        </select>
                      </Field>
                      <Field label="Distance (km)">
                        <input
                          type="number"
                          step="0.1"
                          value={logForm.distance_km}
                          onChange={(e) => setLogForm({ ...logForm, distance_km: e.target.value })}
                          placeholder="45.0"
                          className="sftm-input tabular-nums"
                        />
                      </Field>
                    </div>
                    <Field label="Date">
                      <input
                        type="date"
                        value={logForm.trip_date}
                        onChange={(e) => setLogForm({ ...logForm, trip_date: e.target.value })}
                        className="sftm-input"
                      />
                    </Field>
                    <Field label="Motif / Client visité">
                      <input
                        value={logForm.purpose}
                        onChange={(e) => setLogForm({ ...logForm, purpose: e.target.value })}
                        placeholder="Livraison client Rabat..."
                        className="sftm-input"
                      />
                    </Field>
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[13px] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Enregistrer dans le carnet
                    </button>
                  </form>
                </div>
              </>
            )}

            {/* ── TAB 5: CHAÎNE DU FROID ────────────────────────────────── */}
            {activeTab === 'cold_chain' && (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <KpiCard
                    label="Température actuelle"
                    value={coldData?.stats?.currentTempC != null ? `${coldData.stats.currentTempC} °C` : '—'}
                    tone={coldData?.stats?.inBreachNow ? 'danger' : 'ok'}
                    sub={coldData?.stats?.inBreachNow ? 'Hors plage autorisée' : 'Dans la plage configurée'}
                  />
                  <KpiCard
                    label="Min / Max observé"
                    value={
                      coldData?.stats?.minObserved != null
                        ? `${coldData.stats.minObserved}° / ${coldData.stats.maxObserved}°`
                        : '—'
                    }
                    sub="Amplitude mesurée"
                  />
                  <KpiCard
                    label="Moyenne période"
                    value={coldData?.stats?.avgObserved != null ? `${coldData.stats.avgObserved} °C` : '—'}
                    sub={`${coldPoints.length} relevés sonde BLE/1-Wire`}
                  />
                  <KpiCard
                    label="Dépassements"
                    value={String(coldData?.stats?.breachCount ?? 0)}
                    tone={(coldData?.stats?.breachCount ?? 0) > 0 ? 'danger' : 'ok'}
                    sub={`Seuils : ${coldCfg.minTempC}°C à ${coldCfg.maxTempC}°C`}
                  />
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                  {/* Chart + Recent Alerts */}
                  <div className="xl:col-span-8 space-y-4">
                    <div className="bg-[#0f1724] border border-white/[0.07] rounded-xl p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-[13px] font-semibold text-white">Courbe thermique en temps réel</h3>
                        <select
                          value={coldVehId}
                          onChange={(e) => setColdVehId(e.target.value)}
                          className="bg-white/[0.04] border border-white/[0.09] rounded-lg px-3 py-1.5 text-[12px] text-slate-100 outline-none"
                        >
                          {vehiclesList.map((v) => (
                            <option key={v.vehicleId} value={v.vehicleId} className="bg-[#0f1724]">
                              {v.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      {coldPoints.length > 1 ? (
                        <svg viewBox="0 0 680 190" className="w-full h-48 bg-[#080d15] rounded-lg border border-white/[0.05]">
                          {/* Safe corridor */}
                          <rect
                            x="0"
                            y={mapY(Number(coldCfg.maxTempC))}
                            width="680"
                            height={Math.max(4, mapY(Number(coldCfg.minTempC)) - mapY(Number(coldCfg.maxTempC)))}
                            fill="rgba(16,185,129,0.10)"
                          />
                          <line
                            x1="0"
                            x2="680"
                            y1={mapY(Number(coldCfg.maxTempC))}
                            y2={mapY(Number(coldCfg.maxTempC))}
                            stroke="rgba(244,63,94,0.6)"
                            strokeDasharray="4 4"
                          />
                          <polyline
                            fill="none"
                            stroke="#10b981"
                            strokeWidth="2"
                            points={coldPoints
                              .map((p, i) => {
                                const x = (i / Math.max(1, coldPoints.length - 1)) * 660 + 10;
                                return `${x.toFixed(1)},${mapY(p.tempC).toFixed(1)}`;
                              })
                              .join(' ')}
                          />
                        </svg>
                      ) : (
                        <div className="h-44 rounded-lg bg-[#080d15] border border-white/[0.05] flex flex-col items-center justify-center text-slate-400 text-[12.5px] px-6 text-center">
                          <ThermometerSnowflake className="w-6 h-6 text-slate-500 mb-2" />
                          Aucune trame sonde température reçue sur ce véhicule pour la période sélectionnée.
                          <span className="text-[11.5px] text-slate-500 mt-1">
                            Branchez une sonde BLE / 1-Wire (attributs temp, temperature, temp1, ble_temp) sur le boîtier GPS.
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="bg-[#0f1724] border border-white/[0.07] rounded-xl overflow-hidden">
                      <div className="px-4 py-3 border-b border-white/[0.06]">
                        <h3 className="text-[13px] font-semibold text-white">Dernières alertes rupture chaîne du froid</h3>
                      </div>
                      <div className="divide-y divide-white/[0.05]">
                        {!coldData?.recentAlerts?.length ? (
                          <div className="px-4 py-6 text-center text-[12.5px] text-slate-400">
                            Aucune rupture thermique enregistrée.
                          </div>
                        ) : (
                          coldData.recentAlerts.map((a: any) => (
                            <div key={a.id} className="px-4 py-3 flex items-center justify-between gap-3 text-[12.5px]">
                              <div className="flex items-center gap-2 text-rose-300">
                                <AlertTriangle className="w-4 h-4 shrink-0" />
                                <span>{a.message}</span>
                              </div>
                              <span className="text-[11.5px] text-slate-500 tabular-nums shrink-0">
                                {String(a.created_at || '').slice(0, 16).replace('T', ' ')}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right config form */}
                  <form onSubmit={saveColdConfig} className="xl:col-span-4 bg-[#0f1724] border border-white/[0.07] rounded-xl p-4 space-y-3.5">
                    <h3 className="text-[13px] font-semibold text-white">Seuils & alertes chaîne du froid</h3>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Temp. Min (°C)">
                        <input
                          type="number"
                          step="0.5"
                          value={coldCfg.minTempC}
                          onChange={(e) => setColdCfg({ ...coldCfg, minTempC: e.target.value })}
                          className="sftm-input tabular-nums"
                        />
                      </Field>
                      <Field label="Temp. Max (°C)">
                        <input
                          type="number"
                          step="0.5"
                          value={coldCfg.maxTempC}
                          onChange={(e) => setColdCfg({ ...coldCfg, maxTempC: e.target.value })}
                          className="sftm-input tabular-nums"
                        />
                      </Field>
                    </div>
                    <Field label="Délai avant alerte (minutes)">
                      <input
                        type="number"
                        value={coldCfg.alertDelayMin}
                        onChange={(e) => setColdCfg({ ...coldCfg, alertDelayMin: e.target.value })}
                        className="sftm-input tabular-nums"
                      />
                    </Field>
                    <label className="flex items-center justify-between py-1.5 text-[12.5px] text-slate-300 cursor-pointer">
                      <span>Surveillance active</span>
                      <input
                        type="checkbox"
                        checked={coldCfg.enabled}
                        onChange={(e) => setColdCfg({ ...coldCfg, enabled: e.target.checked })}
                        className="accent-emerald-500 w-4 h-4"
                      />
                    </label>
                    <label className="flex items-center justify-between py-1.5 text-[12.5px] text-slate-300 cursor-pointer">
                      <span>Alerte WhatsApp immédiate</span>
                      <input
                        type="checkbox"
                        checked={coldCfg.notifyWhatsapp}
                        onChange={(e) => setColdCfg({ ...coldCfg, notifyWhatsapp: e.target.checked })}
                        className="accent-emerald-500 w-4 h-4"
                      />
                    </label>
                    <label className="flex items-center justify-between py-1.5 text-[12.5px] text-slate-300 cursor-pointer">
                      <span>Alerte Email</span>
                      <input
                        type="checkbox"
                        checked={coldCfg.notifyEmail}
                        onChange={(e) => setColdCfg({ ...coldCfg, notifyEmail: e.target.checked })}
                        className="accent-emerald-500 w-4 h-4"
                      />
                    </label>
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[13px] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-4 h-4" />
                      Enregistrer les seuils
                    </button>
                  </form>
                </div>
              </>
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

function KpiCard({
  label,
  value,
  sub,
  tone = 'neutral',
}: {
  label: string;
  value: string;
  sub: string;
  tone?: 'neutral' | 'ok' | 'warn' | 'danger';
}) {
  const valueColor =
    tone === 'danger'
      ? 'text-rose-400'
      : tone === 'warn'
        ? 'text-amber-300'
        : tone === 'ok'
          ? 'text-emerald-400'
          : 'text-white';
  return (
    <div className="bg-[#0f1724] border border-white/[0.07] rounded-xl p-4">
      <p className="text-[12px] text-slate-400">{label}</p>
      <p className={`text-[22px] font-semibold tracking-tight tabular-nums mt-1 ${valueColor}`}>{value}</p>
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
