'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  SlidersHorizontal,
  Radar,
  ShieldAlert,
  Terminal,
  RefreshCw,
  X,
  Plus,
  Trash2,
  CheckCircle2,
  CheckCheck,
  Send,
  Save,
  Search,
  PowerOff,
  Power,
  AlertTriangle,
} from 'lucide-react';

export type AlertsSecurityTab = 'events' | 'rules' | 'radar' | 'security' | 'commands';

interface SftmAlertsSecurityCenterProps {
  apiUrl: string;
  vehiclesList: { vehicleId: string; name: string; license_plate?: string }[];
  initialTab?: AlertsSecurityTab;
  onClose: () => void;
  onAlertsChanged?: () => void;
}

const RULE_TYPES = [
  { id: 'overspeed', label: 'Excès de vitesse (km/h)' },
  { id: 'idle', label: 'Ralenti excessif (min)' },
  { id: 'geofence_exit', label: 'Sortie de zone' },
  { id: 'power_cut', label: 'Coupure batterie / alimentation' },
  { id: 'tow', label: 'Mouvement moteur coupé (Remorquage)' },
  { id: 'harsh_braking', label: 'Freinage brusque' },
];

export function SftmAlertsSecurityCenter({
  apiUrl,
  vehiclesList,
  initialTab = 'events',
  onClose,
  onAlertsChanged,
}: SftmAlertsSecurityCenterProps) {
  const [activeTab, setActiveTab] = useState<AlertsSecurityTab>(initialTab);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // 1. Live Alerts
  const [alerts, setAlerts] = useState<any[]>([]);
  const [alertFilter, setAlertFilter] = useState<'all' | 'open' | 'resolved'>('open');

  // 2. Alert Rules
  const [rules, setRules] = useState<any[]>([]);
  const [ruleForm, setRuleForm] = useState({
    name: '',
    type: 'overspeed',
    threshold: '110',
    vehicle_id: '',
    notify_whatsapp: true,
    notify_email: false,
  });

  // 3. Radars
  const [radars, setRadars] = useState<any[]>([]);
  const [radarAlerts, setRadarAlerts] = useState<any[]>([]);
  const [radarSearch, setRadarSearch] = useState('');
  const [radarForm, setRadarForm] = useState({
    name: '',
    latitude: '33.5731',
    longitude: '-7.5898',
    speed_limit: '80',
    radar_type: 'speed',
  });

  // 4. Anti-theft & Jamming
  const [antiTheft, setAntiTheft] = useState({
    towAlertEnabled: true,
    towDistanceM: 50,
    nightImmobilizerEnabled: false,
    nightStartHour: 22,
    nightEndHour: 6,
    jammingTamperEnabled: true,
    autoEngineCutOnTamper: false,
  });

  // 5. TCP Commands
  const [commands, setCommands] = useState<any[]>([]);
  const [cmdForm, setCmdForm] = useState({
    vehicle_id: '',
    command_type: 'position_now',
    custom_payload: '',
  });
  const [confirmCut, setConfirmCut] = useState(false);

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
      if (!id) return 'Toute la flotte';
      const v = vehiclesList.find((x) => x.vehicleId === id);
      return v ? v.name : id.slice(0, 8);
    },
    [vehiclesList],
  );

  useEffect(() => {
    if (vehiclesList.length > 0) {
      setCmdForm((f) => (f.vehicle_id ? f : { ...f, vehicle_id: vehiclesList[0].vehicleId }));
    }
  }, [vehiclesList]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const loadAlerts = useCallback(async () => {
    const r = await fetch(`${apiUrl}/api/v1/alerts`, { headers: authHeaders() });
    if (r.ok) {
      const d = await r.json();
      setAlerts(Array.isArray(d) ? d : []);
    }
  }, [apiUrl, authHeaders]);

  const loadRules = useCallback(async () => {
    const r = await fetch(`${apiUrl}/api/v1/fleet-tools/alert-rules`, { headers: authHeaders() });
    if (r.ok) {
      const d = await r.json();
      setRules(Array.isArray(d) ? d : []);
    }
  }, [apiUrl, authHeaders]);

  const loadRadars = useCallback(async () => {
    const [rr, ra] = await Promise.all([
      fetch(`${apiUrl}/api/v1/fleet-intel/radars`, { headers: authHeaders() }),
      fetch(`${apiUrl}/api/v1/fleet-intel/radar-alerts`, { headers: authHeaders() }),
    ]);
    if (rr.ok) {
      const d = await rr.json();
      setRadars(Array.isArray(d) ? d : []);
    }
    if (ra.ok) {
      const d = await ra.json();
      setRadarAlerts(Array.isArray(d) ? d : []);
    }
  }, [apiUrl, authHeaders]);

  const loadAntiTheft = useCallback(async () => {
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/anti-theft`, { headers: authHeaders() });
    if (r.ok) {
      const d = await r.json();
      if (d && typeof d === 'object') {
        setAntiTheft((prev) => ({ ...prev, ...d }));
      }
    }
  }, [apiUrl, authHeaders]);

  const loadCommands = useCallback(async () => {
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/commands`, { headers: authHeaders() });
    if (r.ok) {
      const d = await r.json();
      setCommands(Array.isArray(d) ? d : []);
    }
  }, [apiUrl, authHeaders]);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([loadAlerts(), loadRules(), loadRadars(), loadAntiTheft(), loadCommands()]);
    } finally {
      setLoading(false);
    }
  }, [loadAlerts, loadRules, loadRadars, loadAntiTheft, loadCommands]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  // ── Actions ───────────────────────────────────────────────────────────────
  const resolveAlert = async (id: string) => {
    const r = await fetch(`${apiUrl}/api/v1/alerts/${id}/resolve`, { method: 'PUT', headers: authHeaders() });
    if (r.ok) {
      showToast('Alerte marquée comme résolue.');
      await loadAlerts();
      onAlertsChanged?.();
    }
  };

  const resolveAllAlerts = async () => {
    const r = await fetch(`${apiUrl}/api/v1/alerts/resolve-all`, { method: 'PUT', headers: authHeaders() });
    if (r.ok) {
      showToast('Toutes les alertes ont été résolues.');
      await loadAlerts();
      onAlertsChanged?.();
    }
  };

  const deleteAlert = async (id: string) => {
    const r = await fetch(`${apiUrl}/api/v1/alerts/${id}`, { method: 'DELETE', headers: authHeaders() });
    if (r.ok) {
      showToast('Alerte supprimée.');
      await loadAlerts();
      onAlertsChanged?.();
    }
  };

  const createRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleForm.name.trim()) return showToast('Nom de règle requis.');
    const r = await fetch(`${apiUrl}/api/v1/fleet-tools/alert-rules`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        name: ruleForm.name.trim(),
        type: ruleForm.type,
        threshold: Number(ruleForm.threshold) || 0,
        vehicle_id: ruleForm.vehicle_id || null,
        notify_whatsapp: ruleForm.notify_whatsapp,
        notify_email: ruleForm.notify_email,
      }),
    });
    if (r.ok) {
      showToast('Règle d’alerte activée.');
      setRuleForm((f) => ({ ...f, name: '' }));
      await loadRules();
    } else {
      showToast('Erreur lors de la création de la règle.');
    }
  };

  const toggleRule = async (id: string) => {
    const r = await fetch(`${apiUrl}/api/v1/fleet-tools/alert-rules/${id}/toggle`, {
      method: 'PUT',
      headers: authHeaders(),
    });
    if (r.ok) {
      showToast('Statut de la règle mis à jour.');
      await loadRules();
    }
  };

  const deleteRule = async (id: string) => {
    const r = await fetch(`${apiUrl}/api/v1/fleet-tools/alert-rules/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (r.ok) {
      showToast('Règle supprimée.');
      await loadRules();
    }
  };

  const createRadar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!radarForm.name.trim()) return showToast('Nom du radar requis.');
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/radars`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        name: radarForm.name.trim(),
        latitude: Number(radarForm.latitude),
        longitude: Number(radarForm.longitude),
        speed_limit: Number(radarForm.speed_limit) || 80,
        radar_type: radarForm.radar_type,
      }),
    });
    if (r.ok) {
      showToast('Radar personnalisé ajouté.');
      setRadarForm((f) => ({ ...f, name: '' }));
      await loadRadars();
    }
  };

  const saveAntiTheft = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/anti-theft`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify(antiTheft),
    });
    if (r.ok) {
      showToast('Politique anti-vol & anti-brouillage enregistrée.');
    } else {
      showToast('Erreur lors de la sauvegarde.');
    }
  };

  const runAntiTheftCheck = async () => {
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/anti-theft/check`, {
      method: 'POST',
      headers: authHeaders(),
    });
    if (r.ok) {
      showToast('Scan anti-vol & intégrité batterie exécuté.');
      await loadAlerts();
    }
  };

  const sendCommand = async (type: string, customPayload?: string) => {
    if (!cmdForm.vehicle_id) return showToast('Sélectionnez un véhicule.');
    if (type === 'engine_stop' && !confirmCut) {
      setConfirmCut(true);
      return;
    }
    setConfirmCut(false);
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/commands`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        vehicle_id: cmdForm.vehicle_id,
        command_type: type,
        command: customPayload || type,
      }),
    });
    if (r.ok) {
      showToast(`Commande « ${type} » mise en file TCP/GPRS.`);
      setCmdForm((f) => ({ ...f, custom_payload: '' }));
      await loadCommands();
    } else {
      showToast('Erreur lors de l’envoi de la commande.');
    }
  };

  const openAlerts = alerts.filter((a) => !a.is_resolved && a.status !== 'resolved');
  const resolvedAlerts = alerts.filter((a) => a.is_resolved || a.status === 'resolved');
  const displayedAlerts = alertFilter === 'open' ? openAlerts : alertFilter === 'resolved' ? resolvedAlerts : alerts;

  const filteredRadars = radars
    .filter((r) => !radarSearch.trim() || `${r.name} ${r.speed_limit}`.toLowerCase().includes(radarSearch.toLowerCase()))
    .slice(0, 60);

  const navItems: { id: AlertsSecurityTab; label: string; desc: string; icon: any; badge?: number }[] = [
    { id: 'events', label: 'Alertes Live', desc: 'Incidents & résolutions', icon: Bell, badge: openAlerts.length || undefined },
    { id: 'rules', label: 'Règles d’alerte', desc: 'Seuils auto & notifications', icon: SlidersHorizontal, badge: rules.filter((r) => r.is_active !== false).length || undefined },
    { id: 'radar', label: 'Radars Fixes', desc: 'Base Maroc & alertes vitesse', icon: Radar, badge: radars.length || undefined },
    { id: 'security', label: 'Anti-Vol & Jamming', desc: 'Remorquage, nuit, brouillage', icon: ShieldAlert },
    { id: 'commands', label: 'Commandes TCP', desc: 'Relais moteur & GPRS live', icon: Terminal, badge: commands.length || undefined },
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
                  <ShieldAlert className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-[14px] font-semibold text-white leading-tight">Alertes & Sécurité</h2>
                  <p className="text-[11px] text-slate-400">Règles, radars & TCP</p>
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
                            {item.badge > 999 ? '999+' : item.badge}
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
              <span>Alertes ouvertes</span>
              <span className={`font-semibold tabular-nums ${openAlerts.length > 0 ? 'text-amber-300' : 'text-emerald-400'}`}>
                {openAlerts.length}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>Règles actives</span>
              <span className="font-semibold text-white tabular-nums">{rules.filter((r) => r.is_active !== false).length}</span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>Radars Maroc</span>
              <span className="font-semibold text-slate-100 tabular-nums">{radars.length.toLocaleString('fr-FR')}</span>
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
            {/* ── TAB 1: ALERTES LIVE ───────────────────────────────────── */}
            {activeTab === 'events' && (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <KpiCard label="Total alertes" value={String(alerts.length)} sub="Journal enregistré" />
                  <KpiCard label="En cours / Non résolues" value={String(openAlerts.length)} tone={openAlerts.length > 0 ? 'warn' : 'ok'} sub="À traiter" />
                  <KpiCard label="Résolues" value={String(resolvedAlerts.length)} tone="ok" sub="Acquittées par l’équipe" />
                  <KpiCard label="Règles actives" value={String(rules.filter((r) => r.is_active !== false).length)} sub="Surveillance automatique" />
                </div>

                <div className="bg-[#0f1724] border border-white/[0.07] rounded-xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-white/[0.06] flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex p-0.5 rounded-lg bg-white/[0.04] border border-white/[0.07] text-[12px]">
                      {[
                        { id: 'open', label: `Non résolues (${openAlerts.length})` },
                        { id: 'resolved', label: `Résolues (${resolvedAlerts.length})` },
                        { id: 'all', label: `Toutes (${alerts.length})` },
                      ].map((f) => (
                        <button
                          key={f.id}
                          onClick={() => setAlertFilter(f.id as any)}
                          className={`px-3 py-1 rounded-md font-medium cursor-pointer ${
                            alertFilter === f.id ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                    {openAlerts.length > 0 && (
                      <button
                        onClick={resolveAllAlerts}
                        className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        Tout marquer comme résolu
                      </button>
                    )}
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[12.5px]">
                      <thead className="bg-white/[0.02] text-slate-400 text-[11.5px] border-b border-white/[0.06]">
                        <tr>
                          <th className="px-4 py-2.5 font-medium">Date</th>
                          <th className="px-4 py-2.5 font-medium">Véhicule</th>
                          <th className="px-4 py-2.5 font-medium">Type & Détail</th>
                          <th className="px-4 py-2.5 font-medium">Statut</th>
                          <th className="px-4 py-2.5 font-medium text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.05]">
                        {displayedAlerts.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                              Aucune alerte dans cette vue.
                            </td>
                          </tr>
                        ) : (
                          displayedAlerts.slice(0, 100).map((a) => {
                            const isRes = a.is_resolved || a.status === 'resolved';
                            return (
                              <tr key={a.id} className="hover:bg-white/[0.02]">
                                <td className="px-4 py-3 text-slate-400 tabular-nums whitespace-nowrap">
                                  {String(a.created_at || a.timestamp || '').slice(0, 16).replace('T', ' ')}
                                </td>
                                <td className="px-4 py-3 font-medium text-white">
                                  {a.vehicle_name || vehicleName(a.vehicle_id)}
                                </td>
                                <td className="px-4 py-3">
                                  <span className="text-slate-100 font-medium">{a.type || 'Alerte'}</span>
                                  {a.message && <div className="text-[11.5px] text-slate-400">{a.message}</div>}
                                </td>
                                <td className="px-4 py-3">
                                  <span
                                    className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
                                      isRes ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'
                                    }`}
                                  >
                                    {isRes ? 'Résolue' : 'Active'}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-right">
                                  <div className="inline-flex items-center gap-1">
                                    {!isRes && (
                                      <button
                                        onClick={() => resolveAlert(a.id)}
                                        className="px-2 py-1 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                                      >
                                        <CheckCircle2 className="w-3 h-3" />
                                        Résoudre
                                      </button>
                                    )}
                                    <button
                                      onClick={() => deleteAlert(a.id)}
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
              </>
            )}

            {/* ── TAB 2: RÈGLES D’ALERTE ────────────────────────────────── */}
            {activeTab === 'rules' && (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                <div className="xl:col-span-8 bg-[#0f1724] border border-white/[0.07] rounded-xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
                    <h3 className="text-[13px] font-semibold text-white">Règles de surveillance configurées</h3>
                    <span className="text-[12px] text-slate-400 tabular-nums">{rules.length} règles</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[12.5px]">
                      <thead className="bg-white/[0.02] text-slate-400 text-[11.5px] border-b border-white/[0.06]">
                        <tr>
                          <th className="px-4 py-2.5 font-medium">Règle</th>
                          <th className="px-4 py-2.5 font-medium">Type</th>
                          <th className="px-4 py-2.5 font-medium text-right">Seuil</th>
                          <th className="px-4 py-2.5 font-medium">État</th>
                          <th className="px-4 py-2.5 font-medium text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.05]">
                        {rules.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                              Aucune règle active. Créez une règle de vitesse ou de zone à droite.
                            </td>
                          </tr>
                        ) : (
                          rules.map((r) => (
                            <tr key={r.id} className="hover:bg-white/[0.02]">
                              <td className="px-4 py-3 font-medium text-white">{r.name}</td>
                              <td className="px-4 py-3 text-slate-300">{r.type}</td>
                              <td className="px-4 py-3 text-right tabular-nums text-slate-200">{r.threshold ?? '—'}</td>
                              <td className="px-4 py-3">
                                <button
                                  onClick={() => toggleRule(r.id)}
                                  className={`px-2.5 py-0.5 rounded-md text-[11px] font-medium cursor-pointer ${
                                    r.is_active !== false
                                      ? 'bg-emerald-500/15 text-emerald-300'
                                      : 'bg-white/[0.07] text-slate-400'
                                  }`}
                                >
                                  {r.is_active !== false ? 'Active' : 'En pause'}
                                </button>
                              </td>
                              <td className="px-4 py-3 text-right">
                                <button
                                  onClick={() => deleteRule(r.id)}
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

                <form onSubmit={createRule} className="xl:col-span-4 bg-[#0f1724] border border-white/[0.07] rounded-xl p-4 space-y-3.5">
                  <h3 className="text-[13px] font-semibold text-white">Nouvelle règle automatique</h3>
                  <Field label="Nom de la règle">
                    <input
                      value={ruleForm.name}
                      onChange={(e) => setRuleForm({ ...ruleForm, name: e.target.value })}
                      placeholder="Ex: Limite autoroute 120 km/h"
                      className="sftm-input"
                    />
                  </Field>
                  <Field label="Condition de déclenchement">
                    <select
                      value={ruleForm.type}
                      onChange={(e) => setRuleForm({ ...ruleForm, type: e.target.value })}
                      className="sftm-input"
                    >
                      {RULE_TYPES.map((t) => (
                        <option key={t.id} value={t.id} className="bg-[#0f1724]">
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Seuil numérique">
                      <input
                        type="number"
                        value={ruleForm.threshold}
                        onChange={(e) => setRuleForm({ ...ruleForm, threshold: e.target.value })}
                        className="sftm-input tabular-nums"
                      />
                    </Field>
                    <Field label="Périmètre">
                      <select
                        value={ruleForm.vehicle_id}
                        onChange={(e) => setRuleForm({ ...ruleForm, vehicle_id: e.target.value })}
                        className="sftm-input"
                      >
                        <option value="" className="bg-[#0f1724]">Toute la flotte</option>
                        {vehiclesList.map((v) => (
                          <option key={v.vehicleId} value={v.vehicleId} className="bg-[#0f1724]">
                            {v.name}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[13px] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Activer la règle
                  </button>
                </form>
              </div>
            )}

            {/* ── TAB 3: RADARS FIXES ───────────────────────────────────── */}
            {activeTab === 'radar' && (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                <div className="xl:col-span-8 bg-[#0f1724] border border-white/[0.07] rounded-xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-white/[0.06] flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-[13px] font-semibold text-white">
                      Base radars fixes Maroc ({radars.length.toLocaleString('fr-FR')})
                    </h3>
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        value={radarSearch}
                        onChange={(e) => setRadarSearch(e.target.value)}
                        placeholder="Filtrer par ville ou vitesse..."
                        className="pl-8 pr-3 py-1 rounded-lg bg-white/[0.04] border border-white/[0.08] text-[12px] text-white outline-none"
                      />
                    </div>
                  </div>
                  <div className="overflow-x-auto max-h-[58vh]">
                    <table className="w-full text-left text-[12.5px]">
                      <thead className="bg-white/[0.02] text-slate-400 text-[11.5px] border-b border-white/[0.06] sticky top-0 bg-[#0f1724]">
                        <tr>
                          <th className="px-4 py-2.5 font-medium">Radar</th>
                          <th className="px-4 py-2.5 font-medium text-right">Limite</th>
                          <th className="px-4 py-2.5 font-medium text-right">Coordonnées</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.05]">
                        {filteredRadars.map((r) => (
                          <tr key={r.id} className="hover:bg-white/[0.02]">
                            <td className="px-4 py-2.5 text-white font-medium">{r.name}</td>
                            <td className="px-4 py-2.5 text-right tabular-nums">
                              <span className="px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-300 text-[11.5px] font-semibold">
                                {r.speed_limit || 80} km/h
                              </span>
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono text-[11.5px] text-slate-400">
                              {Number(r.latitude).toFixed(4)}, {Number(r.longitude).toFixed(4)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <form onSubmit={createRadar} className="xl:col-span-4 bg-[#0f1724] border border-white/[0.07] rounded-xl p-4 space-y-3.5">
                  <h3 className="text-[13px] font-semibold text-white">Ajouter un radar personnalisé</h3>
                  <Field label="Libellé / Axe routier">
                    <input
                      value={radarForm.name}
                      onChange={(e) => setRadarForm({ ...radarForm, name: e.target.value })}
                      placeholder="Ex: Entrée Mohammedia 80 km/h"
                      className="sftm-input"
                    />
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Latitude">
                      <input
                        value={radarForm.latitude}
                        onChange={(e) => setRadarForm({ ...radarForm, latitude: e.target.value })}
                        className="sftm-input tabular-nums"
                      />
                    </Field>
                    <Field label="Longitude">
                      <input
                        value={radarForm.longitude}
                        onChange={(e) => setRadarForm({ ...radarForm, longitude: e.target.value })}
                        className="sftm-input tabular-nums"
                      />
                    </Field>
                  </div>
                  <Field label="Vitesse limite (km/h)">
                    <input
                      type="number"
                      value={radarForm.speed_limit}
                      onChange={(e) => setRadarForm({ ...radarForm, speed_limit: e.target.value })}
                      className="sftm-input tabular-nums"
                    />
                  </Field>
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[13px] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Ajouter le radar
                  </button>
                  {radarAlerts.length > 0 && (
                    <div className="pt-3 border-t border-white/[0.06] text-[12px] text-amber-300">
                      {radarAlerts.length} alerte(s) radar enregistrée(s).
                    </div>
                  )}
                </form>
              </div>
            )}

            {/* ── TAB 4: ANTI-VOL & JAMMING ─────────────────────────────── */}
            {activeTab === 'security' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <form onSubmit={saveAntiTheft} className="lg:col-span-7 bg-[#0f1724] border border-white/[0.07] rounded-xl p-5 space-y-4">
                  <h3 className="text-[14px] font-semibold text-white">Protection anti-vol, brouillage GSM & coupure batterie</h3>

                  <ToggleRow
                    label="Alerte remorquage (déplacement contact coupé)"
                    checked={antiTheft.towAlertEnabled}
                    onChange={(v) => setAntiTheft({ ...antiTheft, towAlertEnabled: v })}
                  />
                  <Field label="Seuil de déplacement remorquage (mètres)">
                    <input
                      type="number"
                      value={antiTheft.towDistanceM}
                      onChange={(e) => setAntiTheft({ ...antiTheft, towDistanceM: Number(e.target.value) })}
                      className="sftm-input tabular-nums"
                    />
                  </Field>

                  <ToggleRow
                    label="Détection brouillage GPS/GSM & coupure alimentation"
                    checked={antiTheft.jammingTamperEnabled}
                    onChange={(v) => setAntiTheft({ ...antiTheft, jammingTamperEnabled: v })}
                  />
                  <ToggleRow
                    label="Immobilisation automatique en cas de sabotage / coupure"
                    checked={antiTheft.autoEngineCutOnTamper}
                    onChange={(v) => setAntiTheft({ ...antiTheft, autoEngineCutOnTamper: v })}
                  />

                  <ToggleRow
                    label="Couvre-feu nocturne (alerte sortie hors horaires)"
                    checked={antiTheft.nightImmobilizerEnabled}
                    onChange={(v) => setAntiTheft({ ...antiTheft, nightImmobilizerEnabled: v })}
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Début couvre-feu (heure)">
                      <input
                        type="number"
                        min={0}
                        max={23}
                        value={antiTheft.nightStartHour}
                        onChange={(e) => setAntiTheft({ ...antiTheft, nightStartHour: Number(e.target.value) })}
                        className="sftm-input tabular-nums"
                      />
                    </Field>
                    <Field label="Fin couvre-feu (heure)">
                      <input
                        type="number"
                        min={0}
                        max={23}
                        value={antiTheft.nightEndHour}
                        onChange={(e) => setAntiTheft({ ...antiTheft, nightEndHour: Number(e.target.value) })}
                        className="sftm-input tabular-nums"
                      />
                    </Field>
                  </div>

                  <div className="flex flex-wrap gap-2.5 pt-2">
                    <button
                      type="submit"
                      className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-4 h-4" />
                      Enregistrer la politique
                    </button>
                    <button
                      type="button"
                      onClick={runAntiTheftCheck}
                      className="px-4 py-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-slate-200 text-[13px] font-medium cursor-pointer"
                    >
                      Lancer une vérification immédiate
                    </button>
                  </div>
                </form>

                <div className="lg:col-span-5 bg-[#0f1724] border border-white/[0.07] rounded-xl p-5 space-y-3 text-[12.5px] text-slate-300">
                  <h4 className="text-[13.5px] font-semibold text-white">Couverture matérielle active</h4>
                  <p>• Détection de débranchement batterie véhicule (Power Cut) en temps réel sur Teltonika, Coban, Concox, Queclink, Ruptela.</p>
                  <p>• Surveillance des chutes brusques du signal GSM (tentative de brouilleur GPS/GSM).</p>
                  <p>• Alertes transmises instantanément dans le centre d’alertes et vers WhatsApp si configuré.</p>
                </div>
              </div>
            )}

            {/* ── TAB 5: COMMANDES TCP / GPRS ───────────────────────────── */}
            {activeTab === 'commands' && (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                <div className="xl:col-span-7 bg-[#0f1724] border border-white/[0.07] rounded-xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
                    <h3 className="text-[13px] font-semibold text-white">Historique des commandes TCP / GPRS</h3>
                    <span className="text-[12px] text-slate-400 tabular-nums">{commands.length} ordres</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[12.5px]">
                      <thead className="bg-white/[0.02] text-slate-400 text-[11.5px] border-b border-white/[0.06]">
                        <tr>
                          <th className="px-4 py-2.5 font-medium">Date</th>
                          <th className="px-4 py-2.5 font-medium">Véhicule</th>
                          <th className="px-4 py-2.5 font-medium">Commande</th>
                          <th className="px-4 py-2.5 font-medium">Statut</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.05]">
                        {commands.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="px-4 py-10 text-center text-slate-400">
                              Aucune commande TCP envoyée récemment.
                            </td>
                          </tr>
                        ) : (
                          commands.map((c) => (
                            <tr key={c.id} className="hover:bg-white/[0.02]">
                              <td className="px-4 py-3 text-slate-400 tabular-nums">
                                {String(c.created_at || '').slice(0, 16).replace('T', ' ')}
                              </td>
                              <td className="px-4 py-3 font-medium text-white">{vehicleName(c.vehicle_id)}</td>
                              <td className="px-4 py-3 font-mono text-slate-200">{c.command_type || c.command}</td>
                              <td className="px-4 py-3">
                                <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 text-[11px] font-medium">
                                  {c.status || 'sent'}
                                </span>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="xl:col-span-5 bg-[#0f1724] border border-white/[0.07] rounded-xl p-4 space-y-4">
                  <h3 className="text-[13px] font-semibold text-white">Console de pilotage boîtier GPS</h3>
                  <Field label="Véhicule cible">
                    <select
                      value={cmdForm.vehicle_id}
                      onChange={(e) => {
                        setCmdForm({ ...cmdForm, vehicle_id: e.target.value });
                        setConfirmCut(false);
                      }}
                      className="sftm-input"
                    >
                      {vehiclesList.map((v) => (
                        <option key={v.vehicleId} value={v.vehicleId} className="bg-[#0f1724]">
                          {v.name}
                        </option>
                      ))}
                    </select>
                  </Field>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => sendCommand('engine_stop')}
                      className="py-2.5 px-3 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-200 text-[12.5px] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <PowerOff className="w-4 h-4" />
                      {confirmCut ? 'Confirmer coupure !' : 'Couper moteur'}
                    </button>
                    <button
                      type="button"
                      onClick={() => sendCommand('engine_resume')}
                      className="py-2.5 px-3 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-200 text-[12.5px] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Power className="w-4 h-4" />
                      Rétablir moteur
                    </button>
                    <button
                      type="button"
                      onClick={() => sendCommand('position_now')}
                      className="py-2 px-3 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-slate-200 text-[12px] font-medium cursor-pointer"
                    >
                      Position immédiate
                    </button>
                    <button
                      type="button"
                      onClick={() => sendCommand('reboot')}
                      className="py-2 px-3 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-slate-200 text-[12px] font-medium cursor-pointer"
                    >
                      Redémarrer boîtier
                    </button>
                  </div>

                  {confirmCut && (
                    <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-[12px] text-rose-200 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>Sécurité : cliquez une seconde fois sur « Confirmer coupure ! » pour immobiliser le véhicule sélectionné.</span>
                    </div>
                  )}

                  <div className="pt-3 border-t border-white/[0.06] space-y-2.5">
                    <Field label="Commande brute TCP / GPRS personnalisée">
                      <input
                        value={cmdForm.custom_payload}
                        onChange={(e) => setCmdForm({ ...cmdForm, custom_payload: e.target.value })}
                        placeholder="Ex: getstatus / setdigout 1"
                        className="sftm-input font-mono"
                      />
                    </Field>
                    <button
                      type="button"
                      onClick={() => cmdForm.custom_payload.trim() && sendCommand('custom', cmdForm.custom_payload.trim())}
                      className="w-full py-2 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] border border-white/[0.1] text-white text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Envoyer commande personnalisée
                    </button>
                  </div>
                </div>
              </div>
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

function ToggleRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center justify-between py-2 px-3 rounded-lg bg-white/[0.025] border border-white/[0.06] text-[12.5px] text-slate-200 cursor-pointer">
      <span>{label}</span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="accent-emerald-500 w-4 h-4" />
    </label>
  );
}
