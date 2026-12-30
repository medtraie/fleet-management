'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Droplets,
  ShieldAlert,
  Fuel,
  Receipt,
  Printer,
  RefreshCw,
  X,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  SlidersHorizontal,
  TrendingUp,
} from 'lucide-react';

export type FuelCenterTab = 'estimation' | 'audit' | 'refills' | 'pnl';

interface SftmFuelCenterProps {
  apiUrl: string;
  vehiclesList: { vehicleId: string; name: string; license_plate?: string }[];
  initialTab?: FuelCenterTab;
  onClose: () => void;
}

const EXPENSE_CATEGORIES = [
  { id: 'toll', label: 'Péage Jawaz' },
  { id: 'fuel', label: 'Carburant station' },
  { id: 'maintenance', label: 'Entretien / Pièces' },
  { id: 'insurance', label: 'Assurance / Vignette' },
  { id: 'driver', label: 'Frais chauffeur' },
  { id: 'other', label: 'Autre dépense' },
];

export function SftmFuelCenter({
  apiUrl,
  vehiclesList,
  initialTab = 'estimation',
  onClose,
}: SftmFuelCenterProps) {
  const [activeTab, setActiveTab] = useState<FuelCenterTab>(initialTab);
  const [days, setDays] = useState<number>(7);
  const [loading, setLoading] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);

  // 1. Estimation state
  const [estData, setEstData] = useState<any>(null);
  const [selectedVehId, setSelectedVehId] = useState<string>('');
  const [estForm, setEstForm] = useState({
    measure_unit: 'L/100km',
    liters_per_100: '14.00',
    cost_per_liter: '15.00',
    tank_capacity: '60',
  });
  const [simKm, setSimKm] = useState<string>('100');

  // 2. Audit vol & ralenti state
  const [auditData, setAuditData] = useState<any>(null);

  // 3. Pleins & Dépenses TCO state
  const [fuelLogs, setFuelLogs] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [refillSub, setRefillSub] = useState<'fuel' | 'expenses'>('fuel');
  const [refillForm, setRefillForm] = useState({
    vehicle_id: '',
    amount_liters: '',
    cost: '',
    odometer: '',
  });
  const [expenseForm, setExpenseForm] = useState({
    vehicle_id: '',
    category: 'toll',
    amount: '',
    description: '',
  });

  // 4. P&L Jawaz state
  const [pnlData, setPnlData] = useState<any>({ trips: [], totals: { revenue: 0, jawaz: 0, netProfit: 0, marginPct: 0 } });
  const [pnlSearch, setPnlSearch] = useState<string>('');
  const [pnlForm, setPnlForm] = useState({
    title: '',
    vehicle_id: '',
    distance_km: '340',
    revenue_mad: '3500',
    fuel_l_per_100: '14',
    diesel_price_mad: '15',
    highway_class: '2',
    driver_allowance_mad: '300',
    other_costs_mad: '150',
  });

  const say = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  }, []);

  const authHeaders = useCallback(() => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : '';
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token || ''}`,
    };
  }, []);

  const loadAll = useCallback(
    async (overrideVehId?: string) => {
      setLoading(true);
      try {
        const h = authHeaders();
        const vid = overrideVehId !== undefined ? overrideVehId : selectedVehId;
        const estUrl = `${apiUrl}/api/v1/fleet-intel/fuel-estimation?days=${days}${vid ? `&vehicle_id=${vid}` : ''}`;

        const [rEst, rAudit, rFuel, rExp, rPnl] = await Promise.all([
          fetch(estUrl, { headers: h }).catch(() => null),
          fetch(`${apiUrl}/api/v1/fleet-intel/ai-fuel-audit?days=${days}`, { headers: h }).catch(() => null),
          fetch(`${apiUrl}/api/v1/fuel`, { headers: h }).catch(() => null),
          fetch(`${apiUrl}/api/v1/fleet-tools/expenses`, { headers: h }).catch(() => null),
          fetch(`${apiUrl}/api/v1/fleet-intel/trip-pnl`, { headers: h }).catch(() => null),
        ]);

        if (rEst?.ok) {
          const d = await rEst.json();
          setEstData(d);
          const sel = d?.selected || d?.fleet?.[0];
          if (sel) {
            if (!vid) setSelectedVehId(sel.vehicle_id);
            setEstForm({
              measure_unit: sel.measure_unit || 'L/100km',
              liters_per_100: Number(sel.liters_per_100 ?? 14).toFixed(2),
              cost_per_liter: Number(sel.cost_per_liter ?? 15).toFixed(2),
              tank_capacity: String(sel.tank_capacity ?? 60),
            });
          }
        }
        if (rAudit?.ok) setAuditData(await rAudit.json());
        if (rFuel?.ok) {
          const rows = await rFuel.json();
          setFuelLogs(Array.isArray(rows) ? rows : []);
        }
        if (rExp?.ok) {
          const rows = await rExp.json();
          setExpenses(Array.isArray(rows) ? rows : []);
        }
        if (rPnl?.ok) setPnlData(await rPnl.json());
      } finally {
        setLoading(false);
      }
    },
    [apiUrl, authHeaders, days, selectedVehId],
  );

  useEffect(() => {
    loadAll();
  }, [days]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const selectFleetVehicle = async (vid: string) => {
    setSelectedVehId(vid);
    const fleet: any[] = estData?.fleet || [];
    const found = fleet.find((f) => f.vehicle_id === vid);
    if (found) {
      setEstForm({
        measure_unit: found.measure_unit || 'L/100km',
        liters_per_100: Number(found.liters_per_100 ?? 14).toFixed(2),
        cost_per_liter: Number(found.cost_per_liter ?? 15).toFixed(2),
        tank_capacity: String(found.tank_capacity ?? 60),
      });
    }
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/fuel-estimation?days=${days}&vehicle_id=${vid}`, {
      headers: authHeaders(),
    });
    if (r.ok) setEstData(await r.json());
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVehId) return;
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/fuel-estimation/profile`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({
        vehicle_id: selectedVehId,
        measure_unit: estForm.measure_unit,
        liters_per_100: Number(estForm.liters_per_100),
        cost_per_liter: Number(estForm.cost_per_liter),
        tank_capacity: Number(estForm.tank_capacity || 60),
      }),
    });
    if (r.ok) {
      say('Paramètres enregistrés et estimation recalculée.');
      loadAll(selectedVehId);
    }
  };

  const createRefill = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await fetch(`${apiUrl}/api/v1/fuel`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        vehicle_id: refillForm.vehicle_id,
        amount_liters: parseFloat(refillForm.amount_liters),
        cost: refillForm.cost ? parseFloat(refillForm.cost) : undefined,
        odometer: refillForm.odometer ? parseFloat(refillForm.odometer) : undefined,
        timestamp: new Date().toISOString(),
      }),
    });
    if (r.ok) {
      setRefillForm({ vehicle_id: refillForm.vehicle_id, amount_liters: '', cost: '', odometer: '' });
      say('Plein enregistré dans le journal.');
      loadAll();
    }
  };

  const createExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await fetch(`${apiUrl}/api/v1/fleet-tools/expenses`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        ...expenseForm,
        amount: parseFloat(expenseForm.amount),
      }),
    });
    if (r.ok) {
      setExpenseForm({ vehicle_id: expenseForm.vehicle_id, category: 'toll', amount: '', description: '' });
      say('Dépense TCO enregistrée.');
      loadAll();
    }
  };

  const createPnlTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/trip-pnl`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(pnlForm),
    });
    if (r.ok) {
      setPnlForm((prev) => ({ ...prev, title: '' }));
      say('Trajet P&L Jawaz calculé et enregistré.');
      loadAll();
    }
  };

  const deleteRow = async (url: string, msg: string) => {
    const r = await fetch(url, { method: 'DELETE', headers: authHeaders() });
    if (r.ok) {
      say(msg);
      loadAll();
    }
  };

  // Derived values
  const fleet: any[] = estData?.fleet || [];
  const sel = estData?.selected || fleet[0] || null;
  const totals = estData?.totals || { distanceKm: 0, estimatedLiters: 0, estimatedCostMad: 0, idleWasteLiters: 0 };
  const maxFleetCost = Math.max(1, ...fleet.map((f) => Number(f.estimated_cost_mad || 0)));

  const simVal = Math.max(0, Number(simKm || 0));
  const rate = Math.max(0.01, Number(estForm.liters_per_100 || 14));
  const unitPrice = Math.max(0, Number(estForm.cost_per_liter || 15));
  const simLiters =
    estForm.measure_unit === 'km/L'
      ? simVal / rate
      : estForm.measure_unit === 'L/h'
        ? simVal * rate
        : (simVal / 100) * rate;
  const simCost = simLiters * unitPrice;

  const totalRefillCost = fuelLogs.reduce((s, r) => s + Number(r.cost || 0), 0);
  const totalRefillLiters = fuelLogs.reduce((s, r) => s + Number(r.amount_liters || 0), 0);
  const totalExpensesMad = expenses.reduce((s, r) => s + Number(r.amount || 0), 0);

  const pnlTrips: any[] = (pnlData?.trips || []).filter((t: any) => {
    const q = pnlSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      String(t.title || '').toLowerCase().includes(q) ||
      String(t.vehicle_name || '').toLowerCase().includes(q)
    );
  });

  const exportFuelPdf = () => {
    const w = window.open('', '_blank', 'width=960,height=900');
    if (!w) return;
    const rows = fleet
      .map(
        (f, i) => `<tr style="background:${i % 2 === 0 ? '#fff' : '#f8fafc'}">
          <td><strong>${f.vehicle_name}</strong><br/><small style="color:#64748b">${f.license_plate || '—'}</small></td>
          <td>${Number(f.liters_per_100).toFixed(2)} ${f.measure_unit}</td>
          <td style="text-align:right">${Number(f.cost_per_liter).toFixed(2)} MAD</td>
          <td style="text-align:right">${f.distance_km} km</td>
          <td style="text-align:right">${Number(f.driving_liters ?? f.estimated_liters).toFixed(2)} L</td>
          <td style="text-align:right;color:#b45309">${f.idle_waste_liters} L</td>
          <td style="text-align:right;font-weight:700">${f.estimated_liters} L</td>
          <td style="text-align:right;font-weight:700;color:#047857">${Number(f.estimated_cost_mad).toLocaleString()} MAD</td>
        </tr>`,
      )
      .join('');
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"/><title>Rapport Carburant — SFTMGPS</title>
      <style>body{font-family:Inter,system-ui,sans-serif;padding:28px;color:#0f172a}h1{font-size:20px;margin:0 0 4px}p{color:#475569;font-size:12px;margin:0 0 18px}table{width:100%;border-collapse:collapse;font-size:12px}th{background:#0f172a;color:#fff;text-align:left;padding:9px 8px}td{padding:8px;border-bottom:1px solid #e2e8f0}tfoot td{background:#ecfdf5;font-weight:700;border-top:2px solid #10b981}</style></head><body>
      <h1>SFTMGPS — Rapport Carburant et Coûts (${days} derniers jours)</h1>
      <p>Généré le ${new Date().toLocaleString('fr-FR')} • Flotte de ${fleet.length} véhicules</p>
      <table><thead><tr><th>Véhicule</th><th>Tarif</th><th style="text-align:right">Prix/L</th><th style="text-align:right">Distance</th><th style="text-align:right">Conso. Estimée</th><th style="text-align:right">Ralenti</th><th style="text-align:right">Total Litres</th><th style="text-align:right">Coût Total</th></tr></thead>
      <tbody>${rows}</tbody>
      <tfoot><tr><td colspan="3">Total Flotte</td><td style="text-align:right">${totals.distanceKm} km</td><td></td><td style="text-align:right">${totals.idleWasteLiters} L</td><td style="text-align:right">${totals.estimatedLiters} L</td><td style="text-align:right">${Number(totals.estimatedCostMad).toLocaleString()} MAD</td></tr></tfoot>
      </table><script>setTimeout(()=>window.print(),300);</script></body></html>`);
    w.document.close();
  };

  const navItems: { id: FuelCenterTab; label: string; desc: string; icon: React.ComponentType<{ className?: string }>; badge?: string }[] = [
    { id: 'estimation', label: 'Estimation & Coûts', desc: 'Consommation GPS et tarifs', icon: Droplets },
    {
      id: 'audit',
      label: 'Audit Vol & Ralenti',
      desc: 'Anomalies et gaspillage',
      icon: ShieldAlert,
      badge: auditData?.totalTheftEvents > 0 ? String(auditData.totalTheftEvents) : undefined,
    },
    {
      id: 'refills',
      label: 'Pleins & Frais TCO',
      desc: 'Journal carburant et dépenses',
      icon: Fuel,
      badge: fuelLogs.length + expenses.length > 0 ? String(fuelLogs.length + expenses.length) : undefined,
    },
    {
      id: 'pnl',
      label: 'Rentabilité Jawaz',
      desc: 'Marges trajets et péages',
      icon: Receipt,
      badge: pnlData?.trips?.length > 0 ? String(pnlData.trips.length) : undefined,
    },
  ];

  return (
    <div className="fixed inset-0 z-[1250] bg-slate-950/80 flex items-center justify-center p-2.5 sm:p-5">
      <div className="w-full h-full max-w-[1380px] bg-[#0c1018] border border-white/[0.09] rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-100">
        {/* Top Executive Header */}
        <header className="h-14 px-5 border-b border-white/[0.08] bg-[#101623] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-emerald-600/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
              <Droplets className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-semibold text-white truncate">Carburant et rentabilité flotte</h1>
              <p className="text-[11px] text-slate-400 truncate hidden sm:block">
                Suivi de consommation GPS, contrôle du ralenti, journal des pleins et marges Jawaz
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <select
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="h-8 px-2.5 rounded-lg bg-[#0c1018] border border-white/[0.1] text-xs text-slate-200 outline-none cursor-pointer"
            >
              <option value={1}>Aujourd&apos;hui (24h)</option>
              <option value={7}>7 derniers jours</option>
              <option value={30}>30 derniers jours</option>
            </select>

            <button
              type="button"
              onClick={exportFuelPdf}
              className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Exporter PDF</span>
            </button>

            <button
              type="button"
              onClick={() => loadAll()}
              disabled={loading}
              className="h-8 w-8 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-slate-300 flex items-center justify-center cursor-pointer transition-colors"
              title="Actualiser"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>

            <button
              type="button"
              onClick={onClose}
              className="h-8 w-8 rounded-lg hover:bg-white/[0.08] text-slate-400 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
              title="Fermer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Body: Left Navigation Rail + Main Ledger Workbench */}
        <div className="flex-1 flex min-h-0 flex-col md:flex-row">
          {/* Left Rail */}
          <aside className="md:w-[232px] border-b md:border-b-0 md:border-r border-white/[0.08] bg-[#0f1420] p-3 flex md:flex-col gap-1.5 overflow-x-auto md:overflow-y-auto shrink-0">
            <div className="flex md:flex-col gap-1 w-full">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`px-3 py-2.5 rounded-xl text-left flex items-center gap-2.5 transition-colors cursor-pointer shrink-0 md:w-full ${
                      active
                        ? 'bg-emerald-500/15 border border-emerald-500/35 text-white'
                        : 'border border-transparent text-slate-400 hover:text-slate-100 hover:bg-white/[0.04]'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-emerald-400' : 'text-slate-400'}`} />
                    <div className="min-w-0 flex-1">
                      <span className="block text-xs font-medium leading-tight truncate">{item.label}</span>
                      <span className="hidden md:block text-[11px] text-slate-500 truncate mt-0.5">{item.desc}</span>
                    </div>
                    {item.badge && (
                      <span className="px-1.5 py-0.5 rounded-md bg-white/[0.08] text-[11px] text-slate-200 tabular-nums">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Quiet Fleet Ledger Totals pinned at bottom of rail */}
            <div className="hidden md:block mt-auto pt-3 border-t border-white/[0.08] space-y-2.5 px-1">
              <p className="text-[11px] text-slate-500 font-medium">Synthèse période ({days}j)</p>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between items-baseline">
                  <span className="text-slate-400">Distance</span>
                  <span className="font-mono tabular-nums text-slate-200">{totals.distanceKm} km</span>
                </div>
                <div className="flex justify-between items-baseline">
                  <span className="text-slate-400">Volume estimé</span>
                  <span className="font-mono tabular-nums text-amber-300">{totals.estimatedLiters} L</span>
                </div>
                <div className="flex justify-between items-baseline">
                  <span className="text-slate-400">Coût diesel</span>
                  <span className="font-mono tabular-nums text-emerald-400 font-medium">
                    {Number(totals.estimatedCostMad).toLocaleString()} MAD
                  </span>
                </div>
                <div className="flex justify-between items-baseline">
                  <span className="text-slate-400">Gaspillage ralenti</span>
                  <span className="font-mono tabular-nums text-rose-400">{totals.idleWasteLiters} L</span>
                </div>
              </div>
            </div>
          </aside>

          {/* Main Workbench */}
          <main className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 bg-[#0c1018]">
            {toast && (
              <div className="px-3.5 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-200 text-xs font-medium flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                {toast}
              </div>
            )}

            {/* ══════════ TAB 1: ESTIMATION & COÛTS ══════════ */}
            {activeTab === 'estimation' && (
              <div className="space-y-5">
                {/* Ledger KPI Row */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="p-4 rounded-xl bg-[#121826] border border-white/[0.08]">
                    <span className="text-xs text-slate-400 block">Distance parcourue</span>
                    <strong className="text-xl font-semibold text-white tabular-nums mt-1 block">
                      {sel ? `${sel.distance_km} km` : `${totals.distanceKm} km`}
                    </strong>
                    <span className="text-[11px] text-slate-500 mt-0.5 block">
                      {sel ? sel.vehicle_name : `${fleet.length} véhicules`}
                    </span>
                  </div>
                  <div className="p-4 rounded-xl bg-[#121826] border border-white/[0.08]">
                    <span className="text-xs text-slate-400 block">Consommation estimée (route)</span>
                    <strong className="text-xl font-semibold text-emerald-400 tabular-nums mt-1 block">
                      {sel ? `${Number(sel.driving_liters ?? sel.estimated_liters).toFixed(2)} L` : `${totals.estimatedLiters} L`}
                    </strong>
                    <span className="text-[11px] text-slate-500 mt-0.5 block">
                      {sel
                        ? `${Math.round(Number(sel.driving_liters ?? sel.estimated_liters) * Number(sel.cost_per_liter ?? 15)).toLocaleString()} MAD • ${Number(sel.liters_per_100).toFixed(2)} ${sel.measure_unit}`
                        : 'Calcul GPS réel'}
                    </span>
                  </div>
                  <div className="p-4 rounded-xl bg-[#121826] border border-white/[0.08]">
                    <span className="text-xs text-slate-400 block">Total avec ralenti</span>
                    <strong className="text-xl font-semibold text-amber-300 tabular-nums mt-1 block">
                      {sel ? `${sel.estimated_liters} L` : `${totals.estimatedLiters} L`}
                    </strong>
                    <span className="text-[11px] text-slate-500 mt-0.5 block">
                      {sel ? `${Number(sel.estimated_cost_mad).toLocaleString()} MAD • ${sel.cost_per_km_mad} DH/km` : '—'}
                    </span>
                  </div>
                  <div className="p-4 rounded-xl bg-[#121826] border border-white/[0.08]">
                    <span className="text-xs text-slate-400 block">Perte au ralenti moteur</span>
                    <strong className="text-xl font-semibold text-rose-400 tabular-nums mt-1 block">
                      {sel ? `${sel.idle_waste_liters} L` : `${totals.idleWasteLiters} L`}
                    </strong>
                    <span className="text-[11px] text-slate-500 mt-0.5 block">
                      {sel
                        ? `${sel.idle_min} min • ${Math.round(sel.idle_waste_liters * sel.cost_per_liter).toLocaleString()} MAD gaspillés`
                        : 'Cumul flotte'}
                    </span>
                  </div>
                </div>

                {/* Split: Ledger Table (Left 7 cols) + Calibration & Simulator (Right 5 cols) */}
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                  {/* Fleet Consumption Ledger Table */}
                  <div className="xl:col-span-7 rounded-xl bg-[#121826] border border-white/[0.08] overflow-hidden">
                    <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between">
                      <div>
                        <h2 className="text-sm font-semibold text-white">Répartition par véhicule</h2>
                        <p className="text-[11px] text-slate-400">Cliquez sur une ligne pour calibrer son tarif</p>
                      </div>
                      <span className="text-xs font-mono tabular-nums text-emerald-400">
                        {Number(totals.estimatedCostMad).toLocaleString()} MAD
                      </span>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-xs border-collapse">
                        <thead>
                          <tr className="bg-[#0f1522] text-slate-400 border-b border-white/[0.08]">
                            <th className="text-left font-medium px-4 py-2.5">Véhicule</th>
                            <th className="text-right font-medium px-3 py-2.5">Distance</th>
                            <th className="text-right font-medium px-3 py-2.5">Route</th>
                            <th className="text-right font-medium px-3 py-2.5">Ralenti</th>
                            <th className="text-right font-medium px-4 py-2.5">Coût total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.06]">
                          {fleet.map((f) => {
                            const isSel = f.vehicle_id === selectedVehId;
                            const pct = Math.max(4, Math.round((Number(f.estimated_cost_mad || 0) / maxFleetCost) * 100));
                            return (
                              <tr
                                key={f.vehicle_id}
                                onClick={() => selectFleetVehicle(f.vehicle_id)}
                                className={`cursor-pointer transition-colors ${
                                  isSel ? 'bg-emerald-500/10' : 'hover:bg-white/[0.03]'
                                }`}
                              >
                                <td className="px-4 py-3">
                                  <div className="font-medium text-white flex items-center gap-2">
                                    {isSel && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />}
                                    <span>{f.vehicle_name}</span>
                                  </div>
                                  <div className="mt-1.5 h-1 w-28 rounded-full bg-white/[0.06] overflow-hidden">
                                    <div className="h-full bg-emerald-500/80 rounded-full" style={{ width: `${pct}%` }} />
                                  </div>
                                </td>
                                <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-300">
                                  {f.distance_km} km
                                </td>
                                <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-200">
                                  {Number(f.driving_liters ?? f.estimated_liters).toFixed(1)} L
                                </td>
                                <td className="px-3 py-3 text-right font-mono tabular-nums text-amber-300">
                                  {f.idle_waste_liters} L
                                </td>
                                <td className="px-4 py-3 text-right font-mono tabular-nums">
                                  <span className="text-emerald-400 font-medium block">
                                    {Number(f.estimated_cost_mad).toLocaleString()} MAD
                                  </span>
                                  <span className="text-[11px] text-slate-500">
                                    {Number(f.liters_per_100).toFixed(1)} {f.measure_unit}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                          {fleet.length === 0 && (
                            <tr>
                              <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                                Aucune donnée GPS disponible pour cette période.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Right Inspector: Tariff Calibration + Quick Simulator */}
                  <div className="xl:col-span-5 space-y-4">
                    <form
                      onSubmit={saveProfile}
                      className="p-4 rounded-xl bg-[#121826] border border-white/[0.08] space-y-3.5 text-xs"
                    >
                      <div className="flex items-center justify-between pb-2.5 border-b border-white/[0.08]">
                        <div className="flex items-center gap-2">
                          <SlidersHorizontal className="w-4 h-4 text-emerald-400" />
                          <h3 className="font-semibold text-white">Calibration véhicule</h3>
                        </div>
                        <select
                          value={selectedVehId}
                          onChange={(e) => selectFleetVehicle(e.target.value)}
                          className="h-7 px-2 rounded-lg bg-[#0c1018] border border-white/[0.1] text-xs text-slate-200 outline-none max-w-[170px]"
                        >
                          {fleet.map((f) => (
                            <option key={f.vehicle_id} value={f.vehicle_id}>
                              {f.vehicle_name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="text-[11px] text-slate-400 block mb-1">Unité de mesure</label>
                        <select
                          value={estForm.measure_unit}
                          onChange={(e) => setEstForm({ ...estForm, measure_unit: e.target.value })}
                          className="w-full h-9 px-3 rounded-lg bg-[#0c1018] border border-white/[0.1] text-slate-100 outline-none focus:border-emerald-500/60"
                        >
                          <option value="L/100km">L/100km (Litres pour 100 kilomètres)</option>
                          <option value="km/L">km/L (Kilomètres par litre)</option>
                          <option value="L/h">L/h (Litres par heure moteur)</option>
                        </select>
                      </div>

                      <div className="grid grid-cols-3 gap-2.5">
                        <div>
                          <label className="text-[11px] text-slate-400 block mb-1">
                            {estForm.measure_unit === 'km/L' ? 'km / L' : estForm.measure_unit === 'L/h' ? 'L / heure' : 'L / 100km'}
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            required
                            value={estForm.liters_per_100}
                            onChange={(e) => setEstForm({ ...estForm, liters_per_100: e.target.value })}
                            className="w-full h-9 px-2.5 rounded-lg bg-[#0c1018] border border-white/[0.1] text-slate-100 font-mono tabular-nums outline-none focus:border-emerald-500/60"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] text-slate-400 block mb-1">Prix / L (MAD)</label>
                          <input
                            type="number"
                            step="0.01"
                            required
                            value={estForm.cost_per_liter}
                            onChange={(e) => setEstForm({ ...estForm, cost_per_liter: e.target.value })}
                            className="w-full h-9 px-2.5 rounded-lg bg-[#0c1018] border border-white/[0.1] text-slate-100 font-mono tabular-nums outline-none focus:border-emerald-500/60"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] text-slate-400 block mb-1">Réservoir (L)</label>
                          <input
                            type="number"
                            value={estForm.tank_capacity}
                            onChange={(e) => setEstForm({ ...estForm, tank_capacity: e.target.value })}
                            className="w-full h-9 px-2.5 rounded-lg bg-[#0c1018] border border-white/[0.1] text-slate-100 font-mono tabular-nums outline-none focus:border-emerald-500/60"
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        className="w-full h-9 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium cursor-pointer transition-colors"
                      >
                        Enregistrer et recalculer
                      </button>
                    </form>

                    {/* Compact Trip Cost Simulator */}
                    <div className="p-4 rounded-xl bg-[#121826] border border-white/[0.08] space-y-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-white">Simulateur de trajet</span>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={0}
                            value={simKm}
                            onChange={(e) => setSimKm(e.target.value)}
                            className="w-20 h-8 px-2 rounded-lg bg-[#0c1018] border border-white/[0.1] text-right font-mono tabular-nums text-white outline-none"
                          />
                          <span className="text-slate-400">{estForm.measure_unit === 'L/h' ? 'h' : 'km'}</span>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="p-3 rounded-lg bg-[#0c1018] border border-white/[0.06]">
                          <span className="text-[11px] text-slate-400 block">Volume estimé</span>
                          <strong className="text-base font-semibold text-amber-300 font-mono tabular-nums">
                            {simLiters.toFixed(2)} L
                          </strong>
                        </div>
                        <div className="p-3 rounded-lg bg-[#0c1018] border border-white/[0.06]">
                          <span className="text-[11px] text-slate-400 block">Budget estimé</span>
                          <strong className="text-base font-semibold text-emerald-400 font-mono tabular-nums">
                            {simCost.toFixed(2)} MAD
                          </strong>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ══════════ TAB 2: AUDIT VOL & RALENTI ══════════ */}
            {activeTab === 'audit' && (
              <div className="space-y-5">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="p-4 rounded-xl bg-[#121826] border border-white/[0.08]">
                    <span className="text-xs text-slate-400 block">Chutes suspectes détectées</span>
                    <strong className="text-xl font-semibold text-rose-400 tabular-nums mt-1 block">
                      {auditData?.totalTheftEvents ?? 0}
                    </strong>
                    <span className="text-[11px] text-slate-500">Sur {days} derniers jours</span>
                  </div>
                  <div className="p-4 rounded-xl bg-[#121826] border border-white/[0.08]">
                    <span className="text-xs text-slate-400 block">Temps de ralenti cumulé</span>
                    <strong className="text-xl font-semibold text-amber-300 tabular-nums mt-1 block">
                      {Math.floor((auditData?.totalIdleMinutes || 0) / 60)}h {(auditData?.totalIdleMinutes || 0) % 60}m
                    </strong>
                    <span className="text-[11px] text-slate-500">Moteur allumé à l&apos;arrêt</span>
                  </div>
                  <div className="p-4 rounded-xl bg-[#121826] border border-white/[0.08]">
                    <span className="text-xs text-slate-400 block">Carburant gaspillé</span>
                    <strong className="text-xl font-semibold text-white tabular-nums mt-1 block">
                      {auditData?.totalWastedLiters ?? 0} L
                    </strong>
                    <span className="text-[11px] text-slate-500">Ralenti + anomalies</span>
                  </div>
                  <div className="p-4 rounded-xl bg-[#121826] border border-white/[0.08]">
                    <span className="text-xs text-slate-400 block">Impact financier</span>
                    <strong className="text-xl font-semibold text-rose-400 tabular-nums mt-1 block">
                      {Number(auditData?.totalWastedMad || 0).toLocaleString()} MAD
                    </strong>
                    <span className="text-[11px] text-slate-500">Économie récupérable</span>
                  </div>
                </div>

                <div className="rounded-xl bg-[#121826] border border-white/[0.08] overflow-hidden">
                  <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-white">Contrôle par véhicule</h2>
                    <span className="text-xs text-slate-400">
                      {(auditData?.vehicles || []).length} véhicules analysés
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="bg-[#0f1522] text-slate-400 border-b border-white/[0.08]">
                          <th className="text-left font-medium px-4 py-2.5">Véhicule</th>
                          <th className="text-left font-medium px-3 py-2.5">Niveau risque</th>
                          <th className="text-right font-medium px-3 py-2.5">Ralenti</th>
                          <th className="text-right font-medium px-3 py-2.5">Chutes</th>
                          <th className="text-right font-medium px-3 py-2.5">Perte</th>
                          <th className="text-left font-medium px-4 py-2.5">Action recommandée</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.06]">
                        {(auditData?.vehicles || []).map((v: any) => (
                          <tr key={v.vehicle_id} className="hover:bg-white/[0.03]">
                            <td className="px-4 py-3 font-medium text-white">
                              {v.vehicle_name}
                              <span className="block text-[11px] text-slate-500 font-normal">{v.distanceKm} km</span>
                            </td>
                            <td className="px-3 py-3">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium ${
                                  v.risk === 'high'
                                    ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                                    : v.risk === 'medium'
                                      ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                                      : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                }`}
                              >
                                {v.risk === 'high' && <AlertTriangle className="w-3 h-3" />}
                                {v.risk === 'high' ? 'Élevé' : v.risk === 'medium' ? 'Modéré' : 'Normal'}
                              </span>
                            </td>
                            <td className="px-3 py-3 text-right font-mono tabular-nums text-amber-300">
                              {v.idleMinutes} min ({v.idleWastedLiters} L)
                            </td>
                            <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-200">
                              {v.dropsCount}
                            </td>
                            <td className="px-3 py-3 text-right font-mono tabular-nums text-rose-400 font-medium">
                              -{Number(v.wastedMad || 0).toLocaleString()} MAD
                            </td>
                            <td className="px-4 py-3 text-slate-300 max-w-xs">{v.recommendation}</td>
                          </tr>
                        ))}
                        {(!auditData?.vehicles || auditData.vehicles.length === 0) && (
                          <tr>
                            <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                              Aucune anomalie de carburant détectée sur cette période.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ══════════ TAB 3: PLEINS & FRAIS TCO (2-COLUMN DESKTOP LEDGER + FORM) ══════════ */}
            {activeTab === 'refills' && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-4 rounded-xl bg-[#121826] border border-white/[0.08]">
                    <span className="text-xs text-slate-400 block">Total pleins enregistrés</span>
                    <strong className="text-xl font-semibold text-amber-300 tabular-nums mt-1 block">
                      {totalRefillCost.toLocaleString()} MAD
                    </strong>
                    <span className="text-[11px] text-slate-500">
                      {totalRefillLiters.toFixed(1)} L sur {fuelLogs.length} plein(s)
                    </span>
                  </div>
                  <div className="p-4 rounded-xl bg-[#121826] border border-white/[0.08]">
                    <span className="text-xs text-slate-400 block">Autres frais TCO</span>
                    <strong className="text-xl font-semibold text-emerald-400 tabular-nums mt-1 block">
                      {totalExpensesMad.toLocaleString()} MAD
                    </strong>
                    <span className="text-[11px] text-slate-500">{expenses.length} écriture(s)</span>
                  </div>
                  <div className="p-4 rounded-xl bg-[#121826] border border-white/[0.08]">
                    <span className="text-xs text-slate-400 block">Total dépenses flotte</span>
                    <strong className="text-xl font-semibold text-white tabular-nums mt-1 block">
                      {(totalRefillCost + totalExpensesMad).toLocaleString()} MAD
                    </strong>
                    <span className="text-[11px] text-slate-500">Carburant + péages + entretien</span>
                  </div>
                </div>

                {/* Sub-switcher + 2-column Ledger & Always-Visible Entry Form */}
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                  {/* Left 7 cols: Real Ledger Table */}
                  <div className="xl:col-span-7 rounded-xl bg-[#121826] border border-white/[0.08] overflow-hidden">
                    <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between gap-2">
                      <div className="inline-flex rounded-lg bg-[#0c1018] p-0.5 border border-white/[0.08]">
                        <button
                          type="button"
                          onClick={() => setRefillSub('fuel')}
                          className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                            refillSub === 'fuel' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          Pleins carburant ({fuelLogs.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setRefillSub('expenses')}
                          className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                            refillSub === 'expenses' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          Frais &amp; TCO ({expenses.length})
                        </button>
                      </div>
                    </div>

                    {refillSub === 'fuel' ? (
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs border-collapse">
                          <thead>
                            <tr className="bg-[#0f1522] text-slate-400 border-b border-white/[0.08]">
                              <th className="text-left font-medium px-4 py-2.5">Véhicule</th>
                              <th className="text-right font-medium px-3 py-2.5">Volume</th>
                              <th className="text-right font-medium px-3 py-2.5">Montant</th>
                              <th className="text-right font-medium px-3 py-2.5">Odomètre</th>
                              <th className="text-right font-medium px-4 py-2.5">Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/[0.06]">
                            {fuelLogs.map((f) => {
                              const veh = vehiclesList.find((v) => v.vehicleId === f.vehicle_id);
                              return (
                                <tr key={f.id} className="hover:bg-white/[0.03]">
                                  <td className="px-4 py-2.5 font-medium text-white">
                                    {veh?.name || f.vehicle_name || 'Véhicule'}
                                    <span className="block text-[11px] text-slate-500 font-normal">
                                      {f.timestamp ? new Date(f.timestamp).toLocaleDateString('fr-FR') : '—'}
                                    </span>
                                  </td>
                                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-amber-300">
                                    {Number(f.amount_liters || 0).toFixed(1)} L
                                  </td>
                                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-emerald-400 font-medium">
                                    {Number(f.cost || 0).toLocaleString()} MAD
                                  </td>
                                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-300">
                                    {f.odometer ? `${Number(f.odometer).toLocaleString()} km` : '—'}
                                  </td>
                                  <td className="px-4 py-2.5 text-right">
                                    <button
                                      type="button"
                                      onClick={() => deleteRow(`${apiUrl}/api/v1/fuel/${f.id}`, 'Plein supprimé.')}
                                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                            {fuelLogs.length === 0 && (
                              <tr>
                                <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                                  Aucun plein enregistré. Utilisez le formulaire à droite pour ajouter un plein.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs border-collapse">
                          <thead>
                            <tr className="bg-[#0f1522] text-slate-400 border-b border-white/[0.08]">
                              <th className="text-left font-medium px-4 py-2.5">Catégorie &amp; Note</th>
                              <th className="text-left font-medium px-3 py-2.5">Véhicule</th>
                              <th className="text-right font-medium px-3 py-2.5">Montant</th>
                              <th className="text-right font-medium px-4 py-2.5">Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/[0.06]">
                            {expenses.map((ex) => {
                              const veh = vehiclesList.find((v) => v.vehicleId === ex.vehicle_id);
                              const catLbl = EXPENSE_CATEGORIES.find((c) => c.id === ex.category)?.label || ex.category;
                              return (
                                <tr key={ex.id} className="hover:bg-white/[0.03]">
                                  <td className="px-4 py-2.5">
                                    <span className="font-medium text-white block">{catLbl}</span>
                                    <span className="text-[11px] text-slate-400">{ex.description || '—'}</span>
                                  </td>
                                  <td className="px-3 py-2.5 text-slate-300">{veh?.name || 'Flotte'}</td>
                                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-emerald-400 font-medium">
                                    {Number(ex.amount || 0).toLocaleString()} MAD
                                  </td>
                                  <td className="px-4 py-2.5 text-right">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        deleteRow(`${apiUrl}/api/v1/fleet-tools/expenses/${ex.id}`, 'Dépense supprimée.')
                                      }
                                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                            {expenses.length === 0 && (
                              <tr>
                                <td colSpan={4} className="px-4 py-10 text-center text-slate-500">
                                  Aucune dépense TCO enregistrée. Utilisez le formulaire à droite pour en ajouter.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* Right 5 cols: Always-Ready Compact Entry Form */}
                  <div className="xl:col-span-5">
                    {refillSub === 'fuel' ? (
                      <form
                        onSubmit={createRefill}
                        className="p-4 rounded-xl bg-[#121826] border border-white/[0.08] space-y-3 text-xs"
                      >
                        <div className="flex items-center gap-2 pb-2.5 border-b border-white/[0.08]">
                          <Plus className="w-4 h-4 text-emerald-400" />
                          <h3 className="font-semibold text-white">Enregistrer un plein</h3>
                        </div>
                        <div>
                          <label className="text-[11px] text-slate-400 block mb-1">Véhicule</label>
                          <select
                            required
                            value={refillForm.vehicle_id}
                            onChange={(e) => setRefillForm({ ...refillForm, vehicle_id: e.target.value })}
                            className="w-full h-9 px-3 rounded-lg bg-[#0c1018] border border-white/[0.1] text-slate-100 outline-none"
                          >
                            <option value="">Sélectionner un véhicule</option>
                            {vehiclesList.map((v) => (
                              <option key={v.vehicleId} value={v.vehicleId}>
                                {v.name} {v.license_plate ? `(${v.license_plate})` : ''}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <label className="text-[11px] text-slate-400 block mb-1">Volume (Litres)</label>
                            <input
                              type="number"
                              step="0.1"
                              required
                              placeholder="45.0"
                              value={refillForm.amount_liters}
                              onChange={(e) => setRefillForm({ ...refillForm, amount_liters: e.target.value })}
                              className="w-full h-9 px-3 rounded-lg bg-[#0c1018] border border-white/[0.1] text-slate-100 font-mono tabular-nums outline-none"
                            />
                          </div>
                          <div>
                            <label className="text-[11px] text-slate-400 block mb-1">Montant (MAD)</label>
                            <input
                              type="number"
                              step="0.5"
                              required
                              placeholder="675"
                              value={refillForm.cost}
                              onChange={(e) => setRefillForm({ ...refillForm, cost: e.target.value })}
                              className="w-full h-9 px-3 rounded-lg bg-[#0c1018] border border-white/[0.1] text-slate-100 font-mono tabular-nums outline-none"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="text-[11px] text-slate-400 block mb-1">Odomètre (km, optionnel)</label>
                          <input
                            type="number"
                            placeholder="142500"
                            value={refillForm.odometer}
                            onChange={(e) => setRefillForm({ ...refillForm, odometer: e.target.value })}
                            className="w-full h-9 px-3 rounded-lg bg-[#0c1018] border border-white/[0.1] text-slate-100 font-mono tabular-nums outline-none"
                          />
                        </div>
                        <button
                          type="submit"
                          className="w-full h-9 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium cursor-pointer transition-colors"
                        >
                          Ajouter au journal
                        </button>
                      </form>
                    ) : (
                      <form
                        onSubmit={createExpense}
                        className="p-4 rounded-xl bg-[#121826] border border-white/[0.08] space-y-3 text-xs"
                      >
                        <div className="flex items-center gap-2 pb-2.5 border-b border-white/[0.08]">
                          <Plus className="w-4 h-4 text-emerald-400" />
                          <h3 className="font-semibold text-white">Enregistrer une dépense TCO</h3>
                        </div>
                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <label className="text-[11px] text-slate-400 block mb-1">Véhicule</label>
                            <select
                              value={expenseForm.vehicle_id}
                              onChange={(e) => setExpenseForm({ ...expenseForm, vehicle_id: e.target.value })}
                              className="w-full h-9 px-2.5 rounded-lg bg-[#0c1018] border border-white/[0.1] text-slate-100 outline-none"
                            >
                              <option value="">Toute la flotte</option>
                              {vehiclesList.map((v) => (
                                <option key={v.vehicleId} value={v.vehicleId}>
                                  {v.name}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="text-[11px] text-slate-400 block mb-1">Catégorie</label>
                            <select
                              value={expenseForm.category}
                              onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}
                              className="w-full h-9 px-2.5 rounded-lg bg-[#0c1018] border border-white/[0.1] text-slate-100 outline-none"
                            >
                              {EXPENSE_CATEGORIES.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                        <div>
                          <label className="text-[11px] text-slate-400 block mb-1">Montant (MAD)</label>
                          <input
                            type="number"
                            step="0.5"
                            required
                            placeholder="250"
                            value={expenseForm.amount}
                            onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
                            className="w-full h-9 px-3 rounded-lg bg-[#0c1018] border border-white/[0.1] text-slate-100 font-mono tabular-nums outline-none"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] text-slate-400 block mb-1">Description / N° facture</label>
                          <input
                            placeholder="Ex: Recharge Jawaz Autoroute A1"
                            value={expenseForm.description}
                            onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })}
                            className="w-full h-9 px-3 rounded-lg bg-[#0c1018] border border-white/[0.1] text-slate-100 outline-none"
                          />
                        </div>
                        <button
                          type="submit"
                          className="w-full h-9 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium cursor-pointer transition-colors"
                        >
                          Enregistrer la dépense
                        </button>
                      </form>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ══════════ TAB 4: P&L JAWAZ (PROFITABILITY LEDGER + CALCULATOR) ══════════ */}
            {activeTab === 'pnl' && (
              <div className="space-y-5">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="p-4 rounded-xl bg-[#121826] border border-white/[0.08]">
                    <span className="text-xs text-slate-400 block">Chiffre d&apos;affaires transport</span>
                    <strong className="text-xl font-semibold text-white tabular-nums mt-1 block">
                      {Number(pnlData?.totals?.revenue || 0).toLocaleString()} MAD
                    </strong>
                  </div>
                  <div className="p-4 rounded-xl bg-[#121826] border border-white/[0.08]">
                    <span className="text-xs text-slate-400 block">Péages Jawaz cumulés</span>
                    <strong className="text-xl font-semibold text-amber-300 tabular-nums mt-1 block">
                      {Number(pnlData?.totals?.jawaz || 0).toLocaleString()} MAD
                    </strong>
                  </div>
                  <div className="p-4 rounded-xl bg-[#121826] border border-white/[0.08]">
                    <span className="text-xs text-slate-400 block">Bénéfice net</span>
                    <strong className="text-xl font-semibold text-emerald-400 tabular-nums mt-1 block">
                      {Number(pnlData?.totals?.netProfit || 0).toLocaleString()} MAD
                    </strong>
                  </div>
                  <div className="p-4 rounded-xl bg-[#121826] border border-white/[0.08]">
                    <span className="text-xs text-slate-400 block">Marge nette moyenne</span>
                    <strong className="text-xl font-semibold text-emerald-400 tabular-nums mt-1 block">
                      {Number(pnlData?.totals?.marginPct || 0).toFixed(1)}%
                    </strong>
                  </div>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                  {/* Left 7 cols: Profitability Ledger */}
                  <div className="xl:col-span-7 rounded-xl bg-[#121826] border border-white/[0.08] overflow-hidden">
                    <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between gap-3">
                      <h2 className="text-sm font-semibold text-white">Journal de rentabilité ({pnlTrips.length})</h2>
                      <input
                        value={pnlSearch}
                        onChange={(e) => setPnlSearch(e.target.value)}
                        placeholder="Filtrer trajet ou véhicule..."
                        className="h-8 px-3 rounded-lg bg-[#0c1018] border border-white/[0.1] text-xs text-slate-200 outline-none w-52"
                      />
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs border-collapse">
                        <thead>
                          <tr className="bg-[#0f1522] text-slate-400 border-b border-white/[0.08]">
                            <th className="text-left font-medium px-4 py-2.5">Trajet</th>
                            <th className="text-right font-medium px-3 py-2.5">Facturé</th>
                            <th className="text-right font-medium px-3 py-2.5">Carburant</th>
                            <th className="text-right font-medium px-3 py-2.5">Jawaz</th>
                            <th className="text-right font-medium px-3 py-2.5">Net</th>
                            <th className="text-right font-medium px-4 py-2.5">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.06]">
                          {pnlTrips.map((t: any) => (
                            <tr key={t.id} className="hover:bg-white/[0.03]">
                              <td className="px-4 py-2.5">
                                <span className="font-medium text-white block">{t.title}</span>
                                <span className="text-[11px] text-slate-500">
                                  {t.vehicle_name || 'Véhicule'} • {t.distance_km} km
                                </span>
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-200">
                                {Number(t.revenue_mad || 0).toLocaleString()}
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-300">
                                {Number(t.fuel_cost_mad || 0).toLocaleString()}
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono tabular-nums text-amber-300">
                                {Number(t.jawaz_toll_mad || 0).toLocaleString()}
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                                <span
                                  className={`font-medium ${
                                    Number(t.net_profit_mad) >= 0 ? 'text-emerald-400' : 'text-rose-400'
                                  }`}
                                >
                                  {Number(t.net_profit_mad || 0).toLocaleString()} MAD
                                </span>
                                <span className="block text-[11px] text-slate-500">{t.margin_pct}%</span>
                              </td>
                              <td className="px-4 py-2.5 text-right">
                                <button
                                  type="button"
                                  onClick={() =>
                                    deleteRow(`${apiUrl}/api/v1/fleet-intel/trip-pnl/${t.id}`, 'Trajet P&L supprimé.')
                                  }
                                  className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                          {pnlTrips.length === 0 && (
                            <tr>
                              <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                                Aucun trajet P&amp;L enregistré. Calculez un trajet dans le formulaire à droite.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Right 5 cols: P&L Jawaz Calculator Form */}
                  <form
                    onSubmit={createPnlTrip}
                    className="xl:col-span-5 p-4 rounded-xl bg-[#121826] border border-white/[0.08] space-y-3 text-xs"
                  >
                    <div className="flex items-center gap-2 pb-2.5 border-b border-white/[0.08]">
                      <TrendingUp className="w-4 h-4 text-emerald-400" />
                      <h3 className="font-semibold text-white">Calculer un trajet P&amp;L Jawaz</h3>
                    </div>

                    <div>
                      <label className="text-[11px] text-slate-400 block mb-1">Intitulé du trajet</label>
                      <input
                        required
                        placeholder="Ex: Casablanca → Tanger Med"
                        value={pnlForm.title}
                        onChange={(e) => setPnlForm({ ...pnlForm, title: e.target.value })}
                        className="w-full h-9 px-3 rounded-lg bg-[#0c1018] border border-white/[0.1] text-slate-100 outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-[11px] text-slate-400 block mb-1">Véhicule</label>
                        <select
                          value={pnlForm.vehicle_id}
                          onChange={(e) => setPnlForm({ ...pnlForm, vehicle_id: e.target.value })}
                          className="w-full h-9 px-2.5 rounded-lg bg-[#0c1018] border border-white/[0.1] text-slate-100 outline-none"
                        >
                          <option value="">Sélectionner</option>
                          {vehiclesList.map((v) => (
                            <option key={v.vehicleId} value={v.vehicleId}>
                              {v.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] text-slate-400 block mb-1">Classe Autoroute</label>
                        <select
                          value={pnlForm.highway_class}
                          onChange={(e) => setPnlForm({ ...pnlForm, highway_class: e.target.value })}
                          className="w-full h-9 px-2.5 rounded-lg bg-[#0c1018] border border-white/[0.1] text-slate-100 outline-none"
                        >
                          <option value="1">Classe 1 (Léger)</option>
                          <option value="2">Classe 2 (Camion 2 essieux)</option>
                          <option value="3">Classe 3 (Poids lourd 3+)</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-[11px] text-slate-400 block mb-1">Distance (km)</label>
                        <input
                          type="number"
                          required
                          value={pnlForm.distance_km}
                          onChange={(e) => setPnlForm({ ...pnlForm, distance_km: e.target.value })}
                          className="w-full h-9 px-3 rounded-lg bg-[#0c1018] border border-white/[0.1] text-slate-100 font-mono tabular-nums outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-slate-400 block mb-1">Montant facturé (MAD)</label>
                        <input
                          type="number"
                          required
                          value={pnlForm.revenue_mad}
                          onChange={(e) => setPnlForm({ ...pnlForm, revenue_mad: e.target.value })}
                          className="w-full h-9 px-3 rounded-lg bg-[#0c1018] border border-white/[0.1] text-slate-100 font-mono tabular-nums outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-[11px] text-slate-400 block mb-1">Conso (L/100km)</label>
                        <input
                          type="number"
                          step="0.1"
                          value={pnlForm.fuel_l_per_100}
                          onChange={(e) => setPnlForm({ ...pnlForm, fuel_l_per_100: e.target.value })}
                          className="w-full h-9 px-3 rounded-lg bg-[#0c1018] border border-white/[0.1] text-slate-100 font-mono tabular-nums outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-slate-400 block mb-1">Prix gasoil (MAD/L)</label>
                        <input
                          type="number"
                          step="0.1"
                          value={pnlForm.diesel_price_mad}
                          onChange={(e) => setPnlForm({ ...pnlForm, diesel_price_mad: e.target.value })}
                          className="w-full h-9 px-3 rounded-lg bg-[#0c1018] border border-white/[0.1] text-slate-100 font-mono tabular-nums outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-[11px] text-slate-400 block mb-1">Indemnité chauffeur</label>
                        <input
                          type="number"
                          value={pnlForm.driver_allowance_mad}
                          onChange={(e) => setPnlForm({ ...pnlForm, driver_allowance_mad: e.target.value })}
                          className="w-full h-9 px-3 rounded-lg bg-[#0c1018] border border-white/[0.1] text-slate-100 font-mono tabular-nums outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-slate-400 block mb-1">Autres frais (MAD)</label>
                        <input
                          type="number"
                          value={pnlForm.other_costs_mad}
                          onChange={(e) => setPnlForm({ ...pnlForm, other_costs_mad: e.target.value })}
                          className="w-full h-9 px-3 rounded-lg bg-[#0c1018] border border-white/[0.1] text-slate-100 font-mono tabular-nums outline-none"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full h-9 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium cursor-pointer transition-colors"
                    >
                      Calculer et enregistrer le trajet
                    </button>
                  </form>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
