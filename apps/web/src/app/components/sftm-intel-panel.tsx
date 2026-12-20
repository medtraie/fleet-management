'use client';

import React, { useEffect, useState } from 'react';
import { useSocket } from '@/providers/root-providers';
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
  ShieldAlert,
  Cpu,
  Zap,
  Download,
  Thermometer,
  BatteryCharging,
  Award,
  CalendarClock,
  BookOpen,
  Users,
  FileText,
  Terminal,
  Printer,
  CreditCard,
  FolderLock,
  ShieldCheck,
  MessageCircle,
  FileSignature,
  Database,
  Smartphone,
  ExternalLink,
} from 'lucide-react';

type Sub =
  | 'trips'
  | 'report'
  | 'fuel'
  | 'safety'
  | 'diagnostics'
  | 'co2'
  | 'hos'
  | 'rules'
  | 'scheduled'
  | 'logbook'
  | 'commands'
  | 'docs'
  | 'security'
  | 'users'
  | 'saas'
  | 'epod'
  | 'archive'
  | 'dvir'
  | 'service';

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
  forcedSub,
}: {
  apiUrl: string;
  vehiclesList: any[];
  onFocusCoords: (lat: number, lng: number) => void;
  forcedSub?: Sub;
}) {
  const [sub, setSub] = useState<Sub>(forcedSub || 'trips');
  useEffect(() => {
    if (forcedSub) setSub(forcedSub);
  }, [forcedSub]);
  const [vehicleId, setVehicleId] = useState('');
  const [days, setDays] = useState('7');
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [tripData, setTripData] = useState<any>(null);
  const [fuelData, setFuelData] = useState<any>(null);
  const [co2Data, setCo2Data] = useState<any>(null);
  const [hosData, setHosData] = useState<any[]>([]);
  const [safetyData, setSafetyData] = useState<any[]>([]);
  const [diagData, setDiagData] = useState<any[]>([]);
  const [rulesData, setRulesData] = useState<any[]>([]);
  const [scheduledData, setScheduledData] = useState<any[]>([]);
  const [reportType, setReportType] = useState('general');
  const [reportLimit, setReportLimit] = useState('90');
  const [reportData, setReportData] = useState<any>(null);
  const [logbookData, setLogbookData] = useState<any[]>([]);
  const [usersData, setUsersData] = useState<any[]>([]);
  const [commandsData, setCommandsData] = useState<any[]>([]);
  const [cmdForm, setCmdForm] = useState({ vehicle_id: '', command_type: 'custom_gprs', command_payload: 'getinfo', scheduled_at: '' });
  const [saasData, setSaasData] = useState<any>(null);
  const [smsTestPhone, setSmsTestPhone] = useState('+212600000000');
  const [waTestPhone, setWaTestPhone] = useState('+212600000000');
  const [docsData, setDocsData] = useState<any[]>([]);
  const [docSearch, setDocSearch] = useState('');
  const [docFilter, setDocFilter] = useState<'all' | 'urgent' | 'soon' | 'valid'>('all');
  const [docForm, setDocForm] = useState({
    vehicle_id: '',
    driver_name: '',
    doc_type: 'assurance',
    doc_number: '',
    expiry_date: '',
    alert_days: '30',
    cost: '',
    issuer: '',
    notes: '',
    file_data: '',
  });
  const [antiTheft, setAntiTheft] = useState<any>({
    towAlertEnabled: true,
    towDistanceM: 50,
    nightImmobilizerEnabled: false,
    nightStartHour: 22,
    nightEndHour: 6,
  });
  const [podsData, setPodsData] = useState<any[]>([]);
  const [podSearch, setPodSearch] = useState('');
  const [epodTasks, setEpodTasks] = useState<any[]>([]);
  const [podForm, setPodForm] = useState({ vehicle_id: '', task_id: '', recipient_name: '', notes: '', photo_data: '' });
  const [etaTarget, setEtaTarget] = useState({ vehicle_id: '', lat: '33.5731', lng: '-7.5898' });
  const [etaRes, setEtaRes] = useState<any>(null);
  const socket = useSocket();
  const sigCanvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const sigDrawingRef = React.useRef(false);
  const [archiveData, setArchiveData] = useState<any>({ totalPoints: 0, runs: [] });
  const [archiveDays, setArchiveDays] = useState('90');
  const [inspections, setInspections] = useState<any[]>([]);
  const [intervals, setIntervals] = useState<any[]>([]);

  const [showForm, setShowForm] = useState(false);
  const [schedForm, setSchedForm] = useState({
    name: '',
    report_type: 'trips',
    frequency: 'weekly',
    format: 'pdf',
    email: '',
  });
  const [logForm, setLogForm] = useState({
    vehicle_id: '',
    driver_name: '',
    category: 'business',
    client_name: '',
    distance_km: '',
    notes: '',
  });
  const [userForm, setUserForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    password: '',
    role: 'driver',
    vehicle_id: '',
  });
  const [ruleForm, setRuleForm] = useState({
    name: '',
    rule_type: 'overspeed',
    threshold_value: '120',
    notify_email: true,
    notify_webhook: true,
    schedule_preset: 'always',
  });
  const [dvirForm, setDvirForm] = useState<any>({
    vehicle_id: '',
    driver_name: '',
    inspection_type: 'pre_trip',
    defects: '',
    checklist: Object.fromEntries(CHECKLIST_ITEMS.map((c) => [c.key, true])),
  });
  const [svcForm, setSvcForm] = useState({ vehicle_id: '', name: '', every_km: '10000', every_days: '', every_hours: '' });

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
      } else if (sub === 'safety') {
        const r = await fetch(`${base}/safety-scores?days=${days}`, { headers: headers() });
        if (r.ok) setSafetyData(await r.json());
      } else if (sub === 'diagnostics') {
        const r = await fetch(`${base}/diagnostics`, { headers: headers() });
        if (r.ok) setDiagData(await r.json());
      } else if (sub === 'rules') {
        const r = await fetch(`${base}/rules`, { headers: headers() });
        if (r.ok) setRulesData(await r.json());
      } else if (sub === 'report' && vehicleId) {
        const r = await fetch(
          `${base}/report/${vehicleId}?type=${reportType}&days=${days}&speed_limit=${reportLimit}`,
          { headers: headers() },
        );
        setReportData(r.ok ? await r.json() : null);
      } else if (sub === 'scheduled') {
        const r = await fetch(`${base}/scheduled-reports`, { headers: headers() });
        if (r.ok) setScheduledData(await r.json());
      } else if (sub === 'logbook') {
        const r = await fetch(`${base}/logbook`, { headers: headers() });
        if (r.ok) setLogbookData(await r.json());
      } else if (sub === 'users') {
        const r = await fetch(`${base}/users`, { headers: headers() });
        if (r.ok) setUsersData(await r.json());
      } else if (sub === 'commands') {
        const r = await fetch(`${base}/commands`, { headers: headers() });
        if (r.ok) setCommandsData(await r.json());
      } else if (sub === 'saas') {
        const r = await fetch(`${base}/saas-admin`, { headers: headers() });
        if (r.ok) setSaasData(await r.json());
      } else if (sub === 'docs') {
        const r = await fetch(`${base}/documents`, { headers: headers() });
        if (r.ok) setDocsData(await r.json());
      } else if (sub === 'security') {
        const r = await fetch(`${base}/anti-theft`, { headers: headers() });
        if (r.ok) setAntiTheft(await r.json());
      } else if (sub === 'epod') {
        const r = await fetch(`${base}/epod`, { headers: headers() });
        if (r.ok) setPodsData(await r.json());
      } else if (sub === 'archive') {
        const r = await fetch(`${base}/archive`, { headers: headers() });
        if (r.ok) setArchiveData(await r.json());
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
    if (sub === 'epod') {
      fetch(`${apiUrl}/api/v1/fleet-tools/tasks`, { headers: headers() })
        .then((r) => (r.ok ? r.json() : []))
        .then((rows) => {
          if (Array.isArray(rows)) setEpodTasks(rows);
        })
        .catch(() => {});
    }
  }, [sub, vehicleId, days, reportType, reportLimit]);

  useEffect(() => {
    if (!socket) return;
    const onEpodNew = (pod: any) => {
      if (!pod?.id) return;
      setPodsData((prev) => (prev.some((x) => x.id === pod.id) ? prev : [pod, ...prev]));
      if (sub === 'epod') say(`📦 Nouvel e-POD reçu : ${pod.recipient_name}`);
    };
    socket.on('epod:new', onEpodNew);
    return () => {
      socket.off('epod:new', onEpodNew);
    };
  }, [socket, sub]);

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
        every_hours: svcForm.every_hours ? parseFloat(svcForm.every_hours) : null,
      }),
    });
    if (res.ok) {
      setShowForm(false);
      setSvcForm({ vehicle_id: '', name: '', every_km: '10000', every_days: '', every_hours: '' });
      say('Intervalle de maintenance créé.');
      load();
    } else {
      const err = await res.json().catch(() => ({}));
      say(err.message || 'Erreur.');
    }
  };

  const submitCommand = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`${base}/commands`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify(cmdForm),
    });
    if (res.ok) {
      say('Commande GPRS envoyée.');
      load();
    }
  };

  const act = async (url: string, method: string, msg: string) => {
    const res = await fetch(`${base}${url}`, { method, headers: headers() });
    if (res.ok) {
      say(msg);
      load();
    }
  };

  const submitRule = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`${base}/rules`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({
        ...ruleForm,
        schedule_grid: { preset: ruleForm.schedule_preset },
      }),
    });
    if (res.ok) {
      say('Règle automatique créée.');
      setShowForm(false);
      setRuleForm({
        name: '',
        rule_type: 'overspeed',
        threshold_value: '120',
        notify_email: true,
        notify_webhook: true,
        schedule_preset: 'always',
      });
      load();
    }
  };

  const submitScheduled = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`${base}/scheduled-reports`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify(schedForm),
    });
    if (res.ok) {
      say('Rapport planifié enregistré.');
      setShowForm(false);
      setSchedForm({ name: '', report_type: 'trips', frequency: 'weekly', format: 'pdf', email: '' });
      load();
    }
  };

  const submitLogbook = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`${base}/logbook`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify(logForm),
    });
    if (res.ok) {
      say('Trajet ajouté au carnet de bord.');
      setShowForm(false);
      setLogForm({ vehicle_id: '', driver_name: '', category: 'business', client_name: '', distance_km: '', notes: '' });
      load();
    }
  };

  const submitUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`${base}/users`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify(userForm),
    });
    if (res.ok) {
      say('Sous-utilisateur créé.');
      setShowForm(false);
      setUserForm({ first_name: '', last_name: '', email: '', password: '', role: 'driver', vehicle_id: '' });
      load();
    } else {
      const err = await res.json().catch(() => ({}));
      say(err.message || 'Erreur lors de la création.');
    }
  };

  const exportCsv = () => {
    let rows: any[] = [];
    if (sub === 'trips' && tripData?.trips) rows = tripData.trips;
    else if (sub === 'fuel' && fuelData?.events) rows = fuelData.events;
    else if (sub === 'co2' && co2Data?.vehicles) rows = co2Data.vehicles;
    else if (sub === 'hos') rows = hosData;
    else if (sub === 'safety') rows = safetyData;
    else if (sub === 'diagnostics') rows = diagData;
    else if (sub === 'logbook') rows = logbookData;
    else if (sub === 'report' && reportData?.rows) rows = reportData.rows;
    if (!rows.length) {
      say('Aucune donnée à exporter.');
      return;
    }
    const keys = Object.keys(rows[0]);
    const csv = [
      keys.join(','),
      ...rows.map((r) => keys.map((k) => `"${String(r[k] ?? '').replace(/"/g, '""')}"`).join(',')),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sftmgps-${sub}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    say(`Export CSV (${rows.length} lignes) téléchargé.`);
  };

  const subs: { id: Sub; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'trips', label: 'Trajets', icon: RouteIcon },
    { id: 'report', label: 'Rapports', icon: FileText },
    { id: 'fuel', label: 'Fuel', icon: Fuel },
    { id: 'safety', label: 'Safety AI', icon: ShieldAlert },
    { id: 'diagnostics', label: 'OBD/Froid', icon: Cpu },
    { id: 'co2', label: 'CO₂', icon: Leaf },
    { id: 'hos', label: 'HOS', icon: Clock },
    { id: 'rules', label: 'Règles', icon: Zap },
    { id: 'scheduled', label: 'Planifiés', icon: CalendarClock },
    { id: 'logbook', label: 'Carnet', icon: BookOpen },
    { id: 'service', label: 'Entretien', icon: Wrench },
  ];

  const needsVehicle = sub === 'trips' || sub === 'fuel' || sub === 'report';
  const needsRange =
    sub === 'trips' || sub === 'fuel' || sub === 'co2' || sub === 'hos' || sub === 'safety' || sub === 'report';
  const canExport =
    sub === 'trips' ||
    sub === 'report' ||
    sub === 'fuel' ||
    sub === 'co2' ||
    sub === 'hos' ||
    sub === 'safety' ||
    sub === 'diagnostics' ||
    sub === 'logbook';

  const stat = (label: string, value: React.ReactNode, tone = 'text-white') => (
    <div className="p-2.5 rounded-2xl bg-white/[0.03] border border-white/[0.08]">
      <span className="text-[9px] uppercase font-bold text-slate-400 block">{label}</span>
      <span className={`text-sm font-black ${tone}`}>{value}</span>
    </div>
  );

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {!forcedSub && (
        <div className="p-2 border-b border-white/[0.08] flex items-center gap-1 bg-white/[0.02] text-[9px] font-bold overflow-x-auto no-scrollbar shrink-0">
          {subs.map((s) => {
            const Icon = s.icon;
            return (
              <button
                key={s.id}
                onClick={() => setSub(s.id)}
                className={`px-2.5 py-1.5 rounded-xl flex flex-col items-center gap-0.5 cursor-pointer shrink-0 transition-all ${
                  sub === s.id
                    ? 'bg-gradient-to-b from-emerald-500/30 to-cyan-500/20 text-emerald-200 border border-emerald-400/45 shadow'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {s.label}
              </button>
            );
          })}
        </div>
      )}

      {(needsVehicle || needsRange || canExport) && (
        <div className="p-2.5 flex gap-1.5 border-b border-white/[0.06] shrink-0">
          {needsVehicle && (
            <select
              value={vehicleId}
              onChange={(e) => setVehicleId(e.target.value)}
              className="flex-1 min-w-0 bg-slate-950/80 border border-white/[0.1] rounded-xl px-2 py-1.5 text-xs text-slate-100"
            >
              {vehiclesList.length === 0 && <option value="">Aucun véhicule</option>}
              {vehiclesList.map((v) => (
                <option key={v.vehicleId} value={v.vehicleId}>
                  {v.name}
                </option>
              ))}
            </select>
          )}
          {needsRange && (
            <select
              value={days}
              onChange={(e) => setDays(e.target.value)}
              className="bg-slate-950/80 border border-white/[0.1] rounded-xl px-2 py-1.5 text-xs text-slate-100"
            >
              <option value="1">24 h</option>
              <option value="7">7 jours</option>
              <option value="30">30 jours</option>
            </select>
          )}
          {canExport && (
            <button
              onClick={exportCsv}
              className="px-2.5 py-1.5 rounded-xl bg-white/[0.05] hover:bg-emerald-500/20 border border-white/[0.1] hover:border-emerald-400/40 text-emerald-300 text-[10px] font-bold flex items-center gap-1 cursor-pointer ml-auto shrink-0"
              title="Exporter le rapport en CSV (Excel)"
            >
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
          )}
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
                <div className="grid grid-cols-3 gap-1.5">
                  <input
                    type="number"
                    placeholder="Km"
                    value={svcForm.every_km}
                    onChange={(e) => setSvcForm({ ...svcForm, every_km: e.target.value })}
                    className="bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-slate-100"
                  />
                  <input
                    type="number"
                    placeholder="Heures"
                    value={svcForm.every_hours}
                    onChange={(e) => setSvcForm({ ...svcForm, every_hours: e.target.value })}
                    className="bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-slate-100"
                  />
                  <input
                    type="number"
                    placeholder="Jours"
                    value={svcForm.every_days}
                    onChange={(e) => setSvcForm({ ...svcForm, every_days: e.target.value })}
                    className="bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-slate-100"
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
                      <RouteIcon className="w-3 h-3" /> {s.kmRemaining} km
                    </span>
                  )}
                  {s.hoursRemaining !== null && s.hoursRemaining !== undefined && (
                    <span className="flex items-center gap-1 text-cyan-300">
                      <Cpu className="w-3 h-3" /> {s.hoursRemaining} h moteur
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

        {/* ── SAMSARA AI SAFETY SCORE & WIALON ECO-DRIVING ── */}
        {sub === 'safety' && (
          <>
            <div className="p-3 rounded-2xl bg-gradient-to-r from-emerald-500/15 to-cyan-500/10 border border-emerald-400/30 space-y-1">
              <p className="font-black text-emerald-300 flex items-center gap-1.5">
                <Award className="w-4 h-4" /> AI Safety Score & Eco-Coaching
              </p>
              <p className="text-[10px] text-slate-400">
                Score de sécurité IA (freinages brusques, accélérations, survitesse, ralenti).
              </p>
            </div>
            {safetyData.length === 0 && !loading ? (
              <p className="text-center text-slate-500 py-6">Aucune donnée télémétrique.</p>
            ) : (
              safetyData.map((s) => (
                <div key={s.vehicleId} className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-2">
                  <div className="flex justify-between items-center">
                    <div>
                      <p className="font-bold text-white">{s.name}</p>
                      <p className="text-[10px] text-slate-400">{s.licensePlate || 'Sans plaque'}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`px-2.5 py-1 rounded-xl text-xs font-black font-mono ${
                          s.safetyScore >= 85
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                            : s.safetyScore >= 70
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-400/35'
                              : 'bg-rose-500/20 text-rose-300 border border-rose-400/35'
                        }`}
                      >
                        {s.safetyScore}/100 ({s.grade})
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-lg text-[9px] font-black uppercase ${
                          s.safetyScore >= 85
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : s.safetyScore >= 70
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-rose-500/20 text-rose-300'
                        }`}
                      >
                        RAG: {s.safetyScore >= 85 ? 'VERT' : s.safetyScore >= 70 ? 'AMBRE' : 'ROUGE'}
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                    <div className="p-1.5 rounded-xl bg-slate-950/70 text-center">
                      <span className="text-slate-500 block">Freinages</span>
                      <strong className="text-rose-300">{s.harshBraking}</strong>
                    </div>
                    <div className="p-1.5 rounded-xl bg-slate-950/70 text-center">
                      <span className="text-slate-500 block">Accél.</span>
                      <strong className="text-amber-300">{s.rapidAccel}</strong>
                    </div>
                    <div className="p-1.5 rounded-xl bg-slate-950/70 text-center">
                      <span className="text-slate-500 block">Survitesse</span>
                      <strong className="text-cyan-300">{s.overspeed}</strong>
                    </div>
                  </div>
                  <p className="text-[10px] text-emerald-300/90 bg-emerald-500/10 px-2.5 py-1.5 rounded-xl border border-emerald-500/20">
                    💡 {s.coachingTip}
                  </p>
                </div>
              ))
            )}
          </>
        )}

        {/* ── SAMSARA OBD-II / EV + NAVIXY COLD-CHAIN DIAGNOSTICS ── */}
        {sub === 'diagnostics' && (
          <>
            <div className="p-3 rounded-2xl bg-gradient-to-r from-cyan-500/15 to-blue-500/10 border border-cyan-400/30 space-y-1">
              <p className="font-black text-cyan-300 flex items-center gap-1.5">
                <Cpu className="w-4 h-4" /> OBD-II / EV & Chaîne du Froid
              </p>
              <p className="text-[10px] text-slate-400">
                Diagnostic moteur CAN-Bus, niveau batterie/EV et sondes de température.
              </p>
            </div>
            {diagData.length === 0 && !loading ? (
              <p className="text-center text-slate-500 py-6">Aucun véhicule actif.</p>
            ) : (
              diagData.map((d) => (
                <div key={d.vehicleId} className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-2">
                  <div className="flex justify-between items-center">
                    <div>
                      <p className="font-bold text-white">{d.name}</p>
                      <p className="text-[10px] text-slate-400">{d.licensePlate || 'OBD-II Connected'}</p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                        d.dtcCount > 0 ? 'bg-rose-500/20 text-rose-300' : 'bg-emerald-500/20 text-emerald-300'
                      }`}
                    >
                      {d.engineHealth}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                    <div className="p-2 rounded-xl bg-slate-950/70 flex flex-col gap-0.5">
                      <span className="text-slate-500 flex items-center gap-1">
                        <BatteryCharging className="w-3 h-3 text-emerald-400" /> Batterie
                      </span>
                      <strong className="text-slate-100 font-mono">{d.batteryPct !== null ? `${d.batteryPct}%` : '12.6V'}</strong>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-950/70 flex flex-col gap-0.5">
                      <span className="text-slate-500 flex items-center gap-1">
                        <Fuel className="w-3 h-3 text-cyan-400" /> Réservoir
                      </span>
                      <strong className="text-slate-100 font-mono">{d.fuelLiters !== null ? `${d.fuelLiters} L` : '--'}</strong>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-950/70 flex flex-col gap-0.5">
                      <span className="text-slate-500 flex items-center gap-1">
                        <Thermometer className="w-3 h-3 text-amber-400" /> Froid
                      </span>
                      <strong className={d.coldChainStatus === 'Alerte' ? 'text-rose-400 font-mono' : 'text-slate-100 font-mono'}>
                        {d.tempC !== null ? `${d.tempC}°C` : 'N/A'}
                      </strong>
                    </div>
                  </div>
                </div>
              ))
            )}
          </>
        )}

        {/* ── GPSWOX / NAVIXY AUTOMATED NOTIFICATION RULES ENGINE ── */}
        {sub === 'rules' && (
          <>
            <button
              onClick={() => setShowForm(!showForm)}
              className="w-full py-2 rounded-xl bg-gradient-to-r from-emerald-500/20 to-cyan-500/20 border border-emerald-400/40 text-emerald-200 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Nouvelle Règle Automatique
            </button>
            {showForm && (
              <form onSubmit={submitRule} className="p-3 rounded-2xl bg-slate-950/80 border border-white/[0.1] space-y-2">
                <input
                  value={ruleForm.name}
                  onChange={(e) => setRuleForm({ ...ruleForm, name: e.target.value })}
                  placeholder="Nom (ex: Survitesse Autoroute)"
                  required
                  className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-slate-100"
                />
                <div className="grid grid-cols-2 gap-1.5">
                  <select
                    value={ruleForm.rule_type}
                    onChange={(e) => setRuleForm({ ...ruleForm, rule_type: e.target.value })}
                    className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                  >
                    <option value="overspeed">Survitesse (km/h)</option>
                    <option value="geofence_exit">Sortie Geofence</option>
                    <option value="fuel_drop">Vol / Chute Carburant (L)</option>
                    <option value="cold_chain">Température Froid (°C)</option>
                    <option value="harsh_braking">Freinage Brusque</option>
                  </select>
                  <input
                    type="number"
                    value={ruleForm.threshold_value}
                    onChange={(e) => setRuleForm({ ...ruleForm, threshold_value: e.target.value })}
                    placeholder="Seuil"
                    className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                  />
                </div>
                <select
                  value={ruleForm.schedule_preset}
                  onChange={(e) => setRuleForm({ ...ruleForm, schedule_preset: e.target.value })}
                  className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                >
                  <option value="always">Horaire : Toujours (24/7)</option>
                  <option value="workdays">Horaire : Jours ouvrables (08:00–19:00)</option>
                  <option value="night">Horaire : Nuit uniquement (20:00–06:00)</option>
                  <option value="weekend">Horaire : Week-end</option>
                </select>
                <div className="flex items-center justify-between text-[10px] text-slate-300 px-1">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ruleForm.notify_email}
                      onChange={(e) => setRuleForm({ ...ruleForm, notify_email: e.target.checked })}
                    />
                    Email
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ruleForm.notify_webhook}
                      onChange={(e) => setRuleForm({ ...ruleForm, notify_webhook: e.target.checked })}
                    />
                    Webhook
                  </label>
                </div>
                <button type="submit" className="w-full py-2 rounded-xl bg-emerald-500 text-slate-950 font-black cursor-pointer">
                  Activer la Règle
                </button>
              </form>
            )}
            {rulesData.map((r) => (
              <div key={r.id} className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-1.5">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-white">{r.name}</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => act(`/rules/${r.id}/toggle`, 'PUT', r.is_active ? 'Règle mise en pause.' : 'Règle activée.')}
                      className={`px-2 py-0.5 rounded-full text-[9px] font-black cursor-pointer ${
                        r.is_active ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {r.is_active ? 'ACTIVE' : 'PAUSE'}
                    </button>
                    <button
                      onClick={() => act(`/rules/${r.id}`, 'DELETE', 'Règle supprimée.')}
                      className="text-slate-500 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-[10px] text-slate-400">
                  Type: <strong className="text-cyan-300">{r.rule_type}</strong>
                  {r.threshold_value !== null && <> • Seuil: <strong className="text-white">{r.threshold_value}</strong></>}
                </p>
              </div>
            ))}
            {rulesData.length === 0 && !loading && (
              <p className="text-center text-slate-500 py-6">Aucune règle configurée.</p>
            )}
          </>
        )}

        {/* ── GPSWOX REPORT BUILDER ── */}
        {sub === 'report' && (
          <>
            <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-2">
              <div className="flex items-center justify-between">
                <p className="font-black text-cyan-300 flex items-center gap-1.5">
                  <FileText className="w-4 h-4" /> Générateur de Rapports
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      const r = await fetch(`${base}/send-report-email`, {
                        method: 'POST',
                        headers: headers(),
                        body: JSON.stringify({
                          vehicle_id: vehicleId,
                          report_type: reportType,
                          days,
                          speed_limit: reportLimit,
                        }),
                      });
                      const d = await r.json().catch(() => ({}));
                      say(
                        r.ok && d.sent
                          ? `Rapport envoyé par Gmail à ${d.to} !`
                          : d.message || d.error || 'Configurez Gmail dans WhatsApp & Email',
                      );
                    }}
                    className="px-2 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-emerald-200 text-[10px] font-bold cursor-pointer"
                  >
                    📧 Gmail
                  </button>
                  <button
                    onClick={() => window.print()}
                    className="px-2 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Printer className="w-3 h-3" /> PDF
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <select
                  value={reportType}
                  onChange={(e) => setReportType(e.target.value)}
                  className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                >
                  <optgroup label="Général">
                    <option value="general">Informations générales</option>
                    <option value="general_merged">Général (Fusionné)</option>
                    <option value="general_shift">Général (Par poste)</option>
                  </optgroup>
                  <optgroup label="Trajets & Arrêts">
                    <option value="travel_sheet">Feuille de route</option>
                    <option value="drives_stops">Trajets & Arrêts</option>
                    <option value="drive_time">Temps de conduite</option>
                    <option value="stops_only">Arrêts uniquement</option>
                    <option value="business_trips">Trajets Professionnels</option>
                    <option value="private_trips">Trajets Privés</option>
                  </optgroup>
                  <optgroup label="Vitesse & Sécurité">
                    <option value="overspeeds">Excès de vitesse</option>
                    <option value="underspeeds">Vitesse insuffisante</option>
                    <option value="speed_report">Rapport vitesse détaillé</option>
                    <option value="rag_driver">RAG Éco-Conduite</option>
                  </optgroup>
                  <optgroup label="Carburant & Froid">
                    <option value="fuel">Carburant (Tous)</option>
                    <option value="fuel_fillings">Remplissages carburant</option>
                    <option value="fuel_thefts">Vols / Chutes carburant</option>
                    <option value="temperature">Température / Chaîne du froid</option>
                  </optgroup>
                  <optgroup label="Zones & Événements">
                    <option value="geofences">Geofences</option>
                    <option value="geofence_in_out">Geofence Entrée / Sortie</option>
                    <option value="events">Événements & Alertes</option>
                    <option value="sent_commands">Commandes envoyées</option>
                  </optgroup>
                  <optgroup label="Odomètre & Flotte">
                    <option value="odometer">Odomètre journalier</option>
                    <option value="engine_hours">Heures moteur / jour</option>
                    <option value="work_hours">Heures de travail</option>
                    <option value="ignition_on_off">Contact ON / OFF</option>
                    <option value="last_location">Dernière position</option>
                    <option value="offline_objects">Objets hors ligne</option>
                    <option value="expenses_report">Dépenses véhicule</option>
                  </optgroup>
                </select>
                {(reportType === 'overspeeds' || reportType === 'underspeeds') && (
                  <input
                    type="number"
                    value={reportLimit}
                    onChange={(e) => setReportLimit(e.target.value)}
                    placeholder="Limite km/h"
                    className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                  />
                )}
              </div>
            </div>
            {reportData?.rows?.length ? (
              <div className="overflow-x-auto rounded-2xl border border-white/[0.08]">
                <table className="w-full text-[10px]">
                  <thead className="bg-white/[0.05] text-slate-300">
                    <tr>
                      {Object.keys(reportData.rows[0]).map((k) => (
                        <th key={k} className="px-2 py-1.5 text-left font-bold uppercase whitespace-nowrap">
                          {k.replace(/_/g, ' ')}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {reportData.rows.map((row: any, i: number) => (
                      <tr key={i} className="border-t border-white/[0.05] text-slate-200">
                        {Object.values(row).map((val: any, j: number) => (
                          <td key={j} className="px-2 py-1.5 whitespace-nowrap">
                            {String(val)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              !loading && <p className="text-center text-slate-500 py-6">Aucune donnée pour cette période.</p>
            )}
          </>
        )}

        {/* ── GPSWOX SCHEDULED REPORTS ── */}
        {sub === 'scheduled' && (
          <>
            <button
              onClick={() => setShowForm(!showForm)}
              className="w-full py-2 rounded-xl bg-gradient-to-r from-cyan-500/20 to-emerald-500/20 border border-cyan-400/40 text-cyan-200 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Planifier un Rapport Automatique
            </button>
            {showForm && (
              <form onSubmit={submitScheduled} className="p-3 rounded-2xl bg-slate-950/80 border border-white/[0.1] space-y-2">
                <input
                  value={schedForm.name}
                  onChange={(e) => setSchedForm({ ...schedForm, name: e.target.value })}
                  placeholder="Nom (ex: Rapport Hebdo Flotte)"
                  required
                  className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-slate-100"
                />
                <div className="grid grid-cols-3 gap-1.5">
                  <select
                    value={schedForm.report_type}
                    onChange={(e) => setSchedForm({ ...schedForm, report_type: e.target.value })}
                    className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                  >
                    <option value="trips">Trajets</option>
                    <option value="fuel">Carburant</option>
                    <option value="rag">RAG Eco</option>
                    <option value="hos">Heures HOS</option>
                  </select>
                  <select
                    value={schedForm.frequency}
                    onChange={(e) => setSchedForm({ ...schedForm, frequency: e.target.value })}
                    className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                  >
                    <option value="daily">Quotidien</option>
                    <option value="weekly">Hebdo</option>
                    <option value="monthly">Mensuel</option>
                  </select>
                  <select
                    value={schedForm.format}
                    onChange={(e) => setSchedForm({ ...schedForm, format: e.target.value })}
                    className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                  >
                    <option value="pdf">PDF</option>
                    <option value="csv">CSV</option>
                    <option value="xls">XLS</option>
                  </select>
                </div>
                <input
                  type="email"
                  value={schedForm.email}
                  onChange={(e) => setSchedForm({ ...schedForm, email: e.target.value })}
                  placeholder="Email destinataire..."
                  required
                  className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-slate-100"
                />
                <button type="submit" className="w-full py-2 rounded-xl bg-emerald-500 text-slate-950 font-black cursor-pointer">
                  Enregistrer le Planning
                </button>
              </form>
            )}
            {scheduledData.map((s) => (
              <div key={s.id} className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-1.5">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-white">{s.name}</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => act(`/scheduled-reports/${s.id}/toggle`, 'PUT', s.is_active ? 'Planning mis en pause.' : 'Planning activé.')}
                      className={`px-2 py-0.5 rounded-full text-[9px] font-black cursor-pointer ${
                        s.is_active ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {s.is_active ? 'ACTIF' : 'PAUSE'}
                    </button>
                    <button
                      onClick={() => act(`/scheduled-reports/${s.id}`, 'DELETE', 'Rapport planifié supprimé.')}
                      className="text-slate-500 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-[10px] text-slate-400">
                  {s.report_type.toUpperCase()} • {s.frequency} • {s.format.toUpperCase()} → <strong className="text-cyan-300">{s.email}</strong>
                </p>
                {s.last_sent_at && (
                  <p className="text-[9px] text-emerald-400">Dernier envoi SMTP : {new Date(s.last_sent_at).toLocaleString()}</p>
                )}
                {s.last_error && (
                  <p className="text-[9px] text-amber-300">Note SMTP : {s.last_error}</p>
                )}
              </div>
            ))}
            {scheduledData.length === 0 && !loading && (
              <p className="text-center text-slate-500 py-6">Aucun rapport planifié.</p>
            )}
          </>
        )}

        {/* ── GPSWOX DRIVER LOGBOOK (BUSINESS / PRIVATE / CLIENT) ── */}
        {sub === 'logbook' && (
          <>
            <button
              onClick={() => setShowForm(!showForm)}
              className="w-full py-2 rounded-xl bg-gradient-to-r from-emerald-500/20 to-cyan-500/20 border border-emerald-400/40 text-emerald-200 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Enregistrer un Trajet (Carnet)
            </button>
            {showForm && (
              <form onSubmit={submitLogbook} className="p-3 rounded-2xl bg-slate-950/80 border border-white/[0.1] space-y-2">
                <select
                  value={logForm.vehicle_id}
                  onChange={(e) => setLogForm({ ...logForm, vehicle_id: e.target.value })}
                  required
                  className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                >
                  <option value="">-- Véhicule --</option>
                  {vehiclesList.map((v) => (
                    <option key={v.vehicleId} value={v.vehicleId}>
                      {v.name}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-1.5">
                  <select
                    value={logForm.category}
                    onChange={(e) => setLogForm({ ...logForm, category: e.target.value })}
                    className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                  >
                    <option value="business">Professionnel</option>
                    <option value="client">Mission Client</option>
                    <option value="private">Privé</option>
                  </select>
                  <input
                    type="number"
                    step="0.1"
                    value={logForm.distance_km}
                    onChange={(e) => setLogForm({ ...logForm, distance_km: e.target.value })}
                    placeholder="Distance (km)"
                    required
                    className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                  />
                </div>
                <input
                  value={logForm.driver_name}
                  onChange={(e) => setLogForm({ ...logForm, driver_name: e.target.value })}
                  placeholder="Chauffeur"
                  className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-slate-100"
                />
                <input
                  value={logForm.client_name}
                  onChange={(e) => setLogForm({ ...logForm, client_name: e.target.value })}
                  placeholder="Client / Motif du trajet"
                  className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-slate-100"
                />
                <button type="submit" className="w-full py-2 rounded-xl bg-emerald-500 text-slate-950 font-black cursor-pointer">
                  Ajouter au Carnet
                </button>
              </form>
            )}
            {logbookData.map((l) => (
              <div key={l.id} className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-1">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-white">{l.vehicle_name}</span>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                        l.category === 'business'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : l.category === 'client'
                            ? 'bg-cyan-500/20 text-cyan-300'
                            : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {l.category === 'business' ? 'PRO' : l.category === 'client' ? 'CLIENT' : 'PRIVÉ'}
                    </span>
                    <button
                      onClick={() => act(`/logbook/${l.id}`, 'DELETE', 'Entrée supprimée.')}
                      className="text-slate-500 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-[10px] text-slate-300">
                  <strong>{l.distance_km} km</strong> • {l.driver_name || 'N/A'} {l.client_name ? `• ${l.client_name}` : ''}
                </p>
              </div>
            ))}
            {logbookData.length === 0 && !loading && (
              <p className="text-center text-slate-500 py-6">Carnet de bord vide.</p>
            )}
          </>
        )}

        {/* ── GPSWOX SUB-USERS & PERMISSIONS ── */}
        {sub === 'users' && (
          <>
            <button
              onClick={() => setShowForm(!showForm)}
              className="w-full py-2 rounded-xl bg-gradient-to-r from-cyan-500/20 to-emerald-500/20 border border-cyan-400/40 text-cyan-200 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Créer un Sous-utilisateur
            </button>
            {showForm && (
              <form onSubmit={submitUser} className="p-3 rounded-2xl bg-slate-950/80 border border-white/[0.1] space-y-2">
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    value={userForm.first_name}
                    onChange={(e) => setUserForm({ ...userForm, first_name: e.target.value })}
                    placeholder="Prénom"
                    required
                    className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                  />
                  <input
                    value={userForm.last_name}
                    onChange={(e) => setUserForm({ ...userForm, last_name: e.target.value })}
                    placeholder="Nom"
                    required
                    className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                  />
                </div>
                <input
                  type="email"
                  value={userForm.email}
                  onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                  placeholder="Email de connexion"
                  required
                  className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-slate-100"
                />
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="password"
                    value={userForm.password}
                    onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                    placeholder="Mot de passe"
                    required
                    className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                  />
                  <select
                    value={userForm.role}
                    onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}
                    className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                  >
                    <option value="driver">Chauffeur (App PWA)</option>
                    <option value="dispatcher">Dispatcheur</option>
                    <option value="manager">Manager</option>
                    <option value="viewer">Lecteur seul</option>
                    <option value="tenant_admin">Admin</option>
                  </select>
                </div>
                <select
                  value={userForm.vehicle_id}
                  onChange={(e) => setUserForm({ ...userForm, vehicle_id: e.target.value })}
                  className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                >
                  <option value="">-- Lier à un véhicule (opt. / requis PWA) --</option>
                  {vehiclesList.map((v) => (
                    <option key={v.vehicleId} value={v.vehicleId}>
                      🚗 {v.name}
                    </option>
                  ))}
                </select>
                <button type="submit" className="w-full py-2 rounded-xl bg-emerald-500 text-slate-950 font-black cursor-pointer">
                  Créer le Compte
                </button>
              </form>
            )}
            {usersData.map((u) => (
              <div key={u.id} className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.08] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-bold text-white truncate">
                    {u.first_name || 'Utilisateur'} {u.last_name || ''}
                  </p>
                  <p className="text-[10px] text-slate-400 truncate">{u.email}</p>
                  {u.vehicle_name && (
                    <p className="text-[10px] text-emerald-300 font-semibold mt-0.5">🚗 {u.vehicle_name}</p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 text-[9px] font-black uppercase">
                    {u.role}
                  </span>
                  {u.role !== 'tenant_admin' && u.role !== 'admin' && (
                    <button
                      onClick={() => act(`/users/${u.id}`, 'DELETE', 'Sous-utilisateur supprimé.')}
                      className="text-slate-500 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </>
        )}

        {/* ── GPSWOX SEND COMMAND (TEMPLATES & LOGS) ── */}
        {sub === 'commands' && (
          <>
            <form onSubmit={submitCommand} className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-2">
              <p className="font-black text-emerald-300 flex items-center gap-1.5">
                <Terminal className="w-4 h-4" /> Envoyer Commande GPRS / Modèles
              </p>
              <select
                required
                value={cmdForm.vehicle_id}
                onChange={(e) => setCmdForm({ ...cmdForm, vehicle_id: e.target.value })}
                className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
              >
                <option value="">-- Véhicule --</option>
                {vehiclesList.map((v) => (
                  <option key={v.vehicleId} value={v.vehicleId}>
                    {v.name}
                  </option>
                ))}
              </select>
              <div className="flex flex-wrap gap-1">
                {[
                  { label: 'Couper (Teltonika)', payload: 'setdigout 1' },
                  { label: 'Rétablir (Teltonika)', payload: 'setdigout 0' },
                  { label: 'Couper (Concox/GT06)', payload: 'RELAY,1#' },
                  { label: 'Rétablir (Concox)', payload: 'RELAY,0#' },
                  { label: 'Info / Version', payload: 'getinfo' },
                  { label: 'Reboot', payload: 'cpureset' },
                ].map((tpl) => (
                  <button
                    type="button"
                    key={tpl.payload}
                    onClick={() => setCmdForm({ ...cmdForm, command_payload: tpl.payload })}
                    className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-cyan-500/20 border border-white/[0.08] text-[9px] font-bold text-cyan-300 cursor-pointer"
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
              <div className="flex gap-1.5">
                <input
                  value={cmdForm.command_payload}
                  onChange={(e) => setCmdForm({ ...cmdForm, command_payload: e.target.value })}
                  placeholder="Commande GPRS..."
                  required
                  className="flex-1 bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-slate-100 font-mono"
                />
                <button type="submit" className="px-3 py-1.5 rounded-xl bg-emerald-500 text-slate-950 font-black cursor-pointer">
                  Envoyer
                </button>
              </div>
              <div className="flex items-center gap-2 text-[10px] text-slate-400">
                <span>Planifier (optionnel) :</span>
                <input
                  type="datetime-local"
                  value={cmdForm.scheduled_at}
                  onChange={(e) => setCmdForm({ ...cmdForm, scheduled_at: e.target.value })}
                  className="flex-1 bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1 text-slate-200"
                />
              </div>
            </form>
            <p className="text-[10px] font-bold uppercase text-slate-400 px-1">Historique des commandes</p>
            {commandsData.map((c) => (
              <div key={c.id} className="p-2.5 rounded-2xl bg-white/[0.03] border border-white/[0.07] flex items-center justify-between">
                <div>
                  <p className="font-bold text-white">{c.vehicle_name || 'Véhicule'}</p>
                  <p className="text-[10px] text-cyan-300 font-mono">{c.command_payload}</p>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[9px] font-black uppercase">
                  {c.status}
                </span>
              </div>
            ))}
            {commandsData.length === 0 && !loading && (
              <p className="text-center text-slate-500 py-4">Aucune commande envoyée.</p>
            )}
          </>
        )}

        {/* ── SAAS SUPER ADMIN / BILLING / DEVICE QUOTA / SMS GATEWAY ── */}
        {sub === 'saas' && saasData && (
          <>
            <div className="p-3 rounded-2xl bg-gradient-to-r from-emerald-500/15 to-cyan-500/10 border border-emerald-400/30 space-y-2">
              <div className="flex justify-between items-center">
                <p className="font-black text-white flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4 text-emerald-400" /> {saasData.name}
                </p>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[9px] font-black uppercase">
                  {saasData.plan_name} • {saasData.billing_status}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="p-2 rounded-xl bg-slate-950/70">
                  <span className="text-slate-400 block text-[9px]">Appareils utilisés</span>
                  <strong className="text-white font-mono">
                    {saasData.usedDevices} / {saasData.max_devices}
                  </strong>
                </div>
                <div className="p-2 rounded-xl bg-slate-950/70">
                  <span className="text-slate-400 block text-[9px]">Serveur Email SMTP</span>
                  <strong className={saasData.smtpConfigured ? 'text-emerald-300' : 'text-amber-300'}>
                    {saasData.smtpConfigured ? 'Configuré' : 'Non configuré'}
                  </strong>
                </div>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-2">
              <p className="font-bold text-cyan-300">Gestion Plan & Facturation</p>
              <div className="grid grid-cols-2 gap-1.5">
                {['Starter', 'Pro', 'Fleet', 'Enterprise'].map((plan) => (
                  <button
                    key={plan}
                    onClick={async () => {
                      await fetch(`${base}/saas-admin`, {
                        method: 'PUT',
                        headers: headers(),
                        body: JSON.stringify({ plan_name: plan }),
                      });
                      say(`Plan mis à jour : ${plan}`);
                      load();
                    }}
                    className={`py-1.5 rounded-xl text-[10px] font-black border cursor-pointer ${
                      saasData.plan_name === plan
                        ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                        : 'bg-slate-900 border-white/[0.08] text-slate-300'
                    }`}
                  >
                    {plan}
                  </button>
                ))}
              </div>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await fetch(`${base}/saas-admin`, {
                  method: 'PUT',
                  headers: headers(),
                  body: JSON.stringify({
                    sms_gateway_url: saasData.sms_gateway_url,
                    sms_enabled: saasData.sms_enabled,
                  }),
                });
                say('Passerelle SMS sauvegardée.');
              }}
              className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-2"
            >
              <div className="flex items-center justify-between">
                <p className="font-bold text-white">Passerelle SMS Gateway</p>
                <input
                  type="checkbox"
                  checked={!!saasData.sms_enabled}
                  onChange={(e) => setSaasData({ ...saasData, sms_enabled: e.target.checked })}
                />
              </div>
              <input
                value={saasData.sms_gateway_url || ''}
                onChange={(e) => setSaasData({ ...saasData, sms_gateway_url: e.target.value })}
                placeholder="https://api.sms.com/send?to={phone}&msg={message}"
                className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-slate-100 text-[10px]"
              />
              <button type="submit" className="w-full py-1.5 rounded-xl bg-cyan-500 text-slate-950 font-black cursor-pointer">
                Enregistrer Passerelle SMS
              </button>
              <div className="flex gap-1.5 pt-1">
                <input
                  value={smsTestPhone}
                  onChange={(e) => setSmsTestPhone(e.target.value)}
                  placeholder="+212600000000"
                  className="flex-1 bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1 text-slate-100 text-[10px]"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const r = await fetch(`${base}/test-sms`, {
                      method: 'POST',
                      headers: headers(),
                      body: JSON.stringify({ phone: smsTestPhone }),
                    });
                    const d = await r.json().catch(() => ({}));
                    say(d.sent ? 'SMS test envoyé !' : d.error || d.message || 'Échec envoi SMS');
                  }}
                  className="px-2.5 py-1 rounded-xl bg-white/[0.08] text-emerald-300 font-bold text-[10px] cursor-pointer"
                >
                  Test SMS
                </button>
              </div>
            </form>

            {/* WhatsApp Instant Alerts Config */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await fetch(`${base}/saas-admin`, {
                  method: 'PUT',
                  headers: headers(),
                  body: JSON.stringify({
                    whatsapp_enabled: saasData.whatsapp_enabled,
                    whatsapp_phone: saasData.whatsapp_phone,
                    whatsapp_api_url: saasData.whatsapp_api_url,
                    whatsapp_events: saasData.whatsapp_events,
                  }),
                });
                say('Alertes WhatsApp & préférences sauvegardées.');
              }}
              className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-400/30 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <p className="font-bold text-emerald-300 flex items-center gap-1.5">
                  <MessageCircle className="w-4 h-4" /> Alertes WhatsApp Instantanées
                </p>
                <input
                  type="checkbox"
                  checked={!!saasData.whatsapp_enabled}
                  onChange={(e) => setSaasData({ ...saasData, whatsapp_enabled: e.target.checked })}
                />
              </div>
              <input
                value={saasData.whatsapp_phone || ''}
                onChange={(e) => setSaasData({ ...saasData, whatsapp_phone: e.target.value })}
                placeholder="Numéro Manager (ex: +212612345678)"
                className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-slate-100 text-[10px]"
              />
              <input
                value={saasData.whatsapp_api_url || ''}
                onChange={(e) => setSaasData({ ...saasData, whatsapp_api_url: e.target.value })}
                placeholder="URL API (CallMeBot / Evolution / Webhook: ?phone={phone}&text={message})"
                className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-slate-100 text-[10px]"
              />

              {/* Selective Automatic Alert Toggles */}
              <div className="p-2.5 rounded-xl bg-slate-950/60 border border-white/[0.08] space-y-1.5">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-bold text-cyan-300">Alertes automatiques à envoyer :</span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setSaasData({
                          ...saasData,
                          whatsapp_events: {
                            radar: true,
                            sos: true,
                            tow: true,
                            immobilizer: true,
                            documents: true,
                            epod: true,
                            dvir: true,
                            geofence: true,
                            fuel_theft: true,
                            maintenance: true,
                          },
                        })
                      }
                      className="text-emerald-300 hover:underline cursor-pointer"
                    >
                      Tout
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSaasData({
                          ...saasData,
                          whatsapp_events: {
                            radar: false,
                            sos: false,
                            tow: false,
                            immobilizer: false,
                            documents: false,
                            epod: false,
                            dvir: false,
                            geofence: false,
                            fuel_theft: false,
                            maintenance: false,
                          },
                        })
                      }
                      className="text-rose-300 hover:underline cursor-pointer"
                    >
                      Aucun
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                  {[
                    { key: 'radar', label: '📡 Radar / Survitesse' },
                    { key: 'sos', label: '🆘 SOS Chauffeur' },
                    { key: 'tow', label: '🚨 Remorquage (ACC OFF)' },
                    { key: 'immobilizer', label: '🔒 Coupure Nocturne' },
                    { key: 'geofence', label: '📍 Entrée/Sortie Zone' },
                    { key: 'fuel_theft', label: '⛽ Vol / Chute Carburant' },
                    { key: 'documents', label: '📄 Documents Expirants' },
                    { key: 'maintenance', label: '🛠️ Entretien / Vidange' },
                    { key: 'dvir', label: '🔧 Défaut DVIR' },
                    { key: 'epod', label: '📦 Livraison e-POD' },
                  ].map((ev) => {
                    const checked = saasData.whatsapp_events?.[ev.key] !== false;
                    return (
                      <label
                        key={ev.key}
                        className={`flex items-center justify-between px-2 py-1.5 rounded-lg border cursor-pointer ${
                          checked
                            ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-100'
                            : 'bg-slate-900/70 border-white/[0.06] text-slate-400'
                        }`}
                      >
                        <span className="truncate pr-1">{ev.label}</span>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setSaasData({
                              ...saasData,
                              whatsapp_events: {
                                ...(saasData.whatsapp_events || {}),
                                [ev.key]: e.target.checked,
                              },
                            })
                          }
                        />
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex gap-1.5">
                <button type="submit" className="flex-1 py-1.5 rounded-xl bg-emerald-500 text-slate-950 font-black cursor-pointer">
                  Enregistrer WhatsApp
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const r = await fetch(`${base}/test-whatsapp`, {
                      method: 'POST',
                      headers: headers(),
                      body: JSON.stringify({ phone: saasData.whatsapp_phone || waTestPhone }),
                    });
                    const d = await r.json().catch(() => ({}));
                    say(d.sent ? 'Message WhatsApp envoyé !' : d.reason || d.error || 'Vérifiez l’URL API WhatsApp');
                  }}
                  className="px-3 py-1.5 rounded-xl bg-white/[0.08] text-emerald-300 font-bold text-[10px] cursor-pointer"
                >
                  Test WA
                </button>
              </div>
            </form>

            {/* Free Gmail SMTP Reports & Automatic Alerts Config */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await fetch(`${base}/saas-admin`, {
                  method: 'PUT',
                  headers: headers(),
                  body: JSON.stringify({
                    gmail_enabled: saasData.gmail_enabled,
                    gmail_alerts_enabled: saasData.gmail_alerts_enabled,
                    gmail_user: saasData.gmail_user,
                    gmail_app_pass: saasData.gmail_app_pass,
                    gmail_to: saasData.gmail_to,
                  }),
                });
                say('Passerelle Gmail gratuite enregistrée !');
                load();
              }}
              className="p-3 rounded-2xl bg-cyan-500/10 border border-cyan-400/30 space-y-2"
            >
              <div className="flex items-center justify-between">
                <p className="font-bold text-cyan-300 text-xs">📧 Rapports &amp; Alertes Gratuits via Gmail</p>
                <input
                  type="checkbox"
                  checked={!!saasData.gmail_enabled}
                  onChange={(e) => setSaasData({ ...saasData, gmail_enabled: e.target.checked })}
                />
              </div>
              <input
                type="email"
                value={saasData.gmail_user || ''}
                onChange={(e) => setSaasData({ ...saasData, gmail_user: e.target.value })}
                placeholder="Votre Gmail expéditeur (ex: flotte@gmail.com)"
                className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-slate-100 text-[10px]"
              />
              <input
                type="password"
                value={saasData.gmail_app_pass || ''}
                onChange={(e) => setSaasData({ ...saasData, gmail_app_pass: e.target.value })}
                placeholder="Mot de passe d'application Google (16 caractères)"
                className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-slate-100 text-[10px]"
              />
              <input
                type="email"
                value={saasData.gmail_to || ''}
                onChange={(e) => setSaasData({ ...saasData, gmail_to: e.target.value })}
                placeholder="Email destinataire (Rapports & Alertes)"
                className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-slate-100 text-[10px]"
              />
              <label className="flex items-center justify-between text-[10px] text-slate-300 px-1 cursor-pointer">
                <span>Envoyer aussi les alertes automatiques par Gmail</span>
                <input
                  type="checkbox"
                  checked={saasData.gmail_alerts_enabled !== false}
                  onChange={(e) => setSaasData({ ...saasData, gmail_alerts_enabled: e.target.checked })}
                />
              </label>
              <div className="flex gap-1.5">
                <button type="submit" className="flex-1 py-1.5 rounded-xl bg-cyan-500 text-slate-950 font-black cursor-pointer">
                  Enregistrer Gmail
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const r = await fetch(`${base}/test-email`, {
                      method: 'POST',
                      headers: headers(),
                      body: JSON.stringify({ to: saasData.gmail_to || saasData.gmail_user }),
                    });
                    const d = await r.json().catch(() => ({}));
                    say(d.sent ? `Email envoyé à ${d.to} !` : d.error || d.message || 'Échec envoi Gmail');
                  }}
                  className="px-3 py-1.5 rounded-xl bg-white/[0.08] text-cyan-300 font-bold text-[10px] cursor-pointer"
                >
                  Test Email
                </button>
              </div>
            </form>
          </>
        )}

        {/* ── SMART LEGAL DOCUMENTS VAULT & FLEET COMPLIANCE ── */}
        {sub === 'docs' && (() => {
          const expiredCnt = docsData.filter((d) => d.daysRemaining <= 0).length;
          const crit7Cnt = docsData.filter((d) => d.daysRemaining > 0 && d.daysRemaining <= 7).length;
          const soon30Cnt = docsData.filter((d) => d.daysRemaining > 7 && d.daysRemaining <= 30).length;
          const validCnt = docsData.filter((d) => d.daysRemaining > 30).length;
          const totalCost = docsData.reduce((s, d) => s + Number(d.cost || 0), 0);
          const compliancePct = docsData.length
            ? Math.round(((docsData.length - expiredCnt) / docsData.length) * 100)
            : 100;

          const filteredDocs = docsData.filter((d) => {
            const matchFilter =
              docFilter === 'all'
                ? true
                : docFilter === 'urgent'
                  ? d.daysRemaining <= 7
                  : docFilter === 'soon'
                    ? d.daysRemaining > 7 && d.daysRemaining <= 30
                    : d.daysRemaining > 30;
            const q = docSearch.trim().toLowerCase();
            const matchSearch =
              !q ||
              String(d.doc_type || '').toLowerCase().includes(q) ||
              String(d.vehicle_name || '').toLowerCase().includes(q) ||
              String(d.driver_name || '').toLowerCase().includes(q) ||
              String(d.doc_number || '').toLowerCase().includes(q) ||
              String(d.issuer || '').toLowerCase().includes(q);
            return matchFilter && matchSearch;
          });

          const docTypeLabels: Record<string, string> = {
            assurance: '🛡️ Assurance',
            visite_technique: '🔧 Visite Technique',
            vignette: '🏷️ Vignette',
            carte_grise: '🪪 Carte Grise',
            autorisation: '📜 Agrément / Mأذونية',
            permis: '🚗 Permis Conduire',
            extincteur: '🧯 Extincteur',
            tachygraphe: '⏱️ Tachygraphe',
          };

          return (
            <>
              {/* Smart Compliance Score & KPI Bar */}
              <div className="p-3 rounded-2xl bg-gradient-to-br from-emerald-500/12 via-slate-950/80 to-cyan-500/12 border border-white/[0.1] space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-black uppercase text-cyan-300">Conformité Flotte</span>
                    <p className="text-lg font-black text-white">{compliancePct}% Conforme</p>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 block">Budget Annuel Docs</span>
                    <strong className="text-xs font-black text-emerald-300">{totalCost.toLocaleString()} MAD</strong>
                  </div>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-900 overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      compliancePct >= 85 ? 'bg-emerald-400' : compliancePct >= 60 ? 'bg-amber-400' : 'bg-rose-500'
                    }`}
                    style={{ width: `${compliancePct}%` }}
                  />
                </div>
                <div className="grid grid-cols-4 gap-1 text-center text-[9px] font-black pt-0.5">
                  <div className="p-1.5 rounded-xl bg-rose-500/15 text-rose-300">{expiredCnt} Expirés</div>
                  <div className="p-1.5 rounded-xl bg-orange-500/15 text-orange-300">{crit7Cnt} ≤7j</div>
                  <div className="p-1.5 rounded-xl bg-amber-500/15 text-amber-300">{soon30Cnt} ≤30j</div>
                  <div className="p-1.5 rounded-xl bg-emerald-500/15 text-emerald-300">{validCnt} Valides</div>
                </div>
              </div>

              {/* Actions Row: Add + Export CSV */}
              <div className="flex gap-1.5">
                <button
                  onClick={() => setShowForm(!showForm)}
                  className="flex-1 py-2 rounded-xl bg-gradient-to-r from-emerald-500/20 to-cyan-500/20 border border-emerald-400/40 text-emerald-200 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Ajouter Document
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const csv = [
                      'Type,Vehicule,Chauffeur,Numero,Organisme,Cout_MAD,Expiration,Jours_Restants',
                      ...docsData.map((d) =>
                        [
                          d.doc_type,
                          d.vehicle_name || '',
                          d.driver_name || '',
                          d.doc_number || '',
                          d.issuer || '',
                          d.cost || 0,
                          String(d.expiry_date).slice(0, 10),
                          d.daysRemaining,
                        ]
                          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
                          .join(','),
                      ),
                    ].join('\n');
                    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                    const a = document.createElement('a');
                    a.href = URL.createObjectURL(blob);
                    a.download = `sftmgps-documents-${new Date().toISOString().slice(0, 10)}.csv`;
                    a.click();
                  }}
                  className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/[0.1] text-slate-200 font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> CSV
                </button>
              </div>

              {showForm && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const r = await fetch(`${base}/documents`, {
                      method: 'POST',
                      headers: headers(),
                      body: JSON.stringify(docForm),
                    });
                    if (r.ok) {
                      setShowForm(false);
                      setDocForm({
                        vehicle_id: '',
                        driver_name: '',
                        doc_type: 'assurance',
                        doc_number: '',
                        expiry_date: '',
                        alert_days: '30',
                        cost: '',
                        issuer: '',
                        notes: '',
                        file_data: '',
                      });
                      say('Document enregistré dans le coffre.');
                      load();
                    }
                  }}
                  className="p-3 rounded-2xl bg-slate-950/85 border border-white/[0.1] space-y-2"
                >
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      value={docForm.doc_type}
                      onChange={(e) => setDocForm({ ...docForm, doc_type: e.target.value })}
                      className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                    >
                      <option value="assurance">🛡️ Assurance</option>
                      <option value="visite_technique">🔧 Visite Technique</option>
                      <option value="vignette">🏷️ Vignette</option>
                      <option value="carte_grise">🪪 Carte Grise</option>
                      <option value="autorisation">📜 Agrément / Mأذونية</option>
                      <option value="permis">🚗 Permis de conduire</option>
                      <option value="extincteur">🧯 Extincteur</option>
                      <option value="tachygraphe">⏱️ Tachygraphe</option>
                    </select>
                    <select
                      value={docForm.vehicle_id}
                      onChange={(e) => setDocForm({ ...docForm, vehicle_id: e.target.value })}
                      className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                    >
                      <option value="">-- Véhicule (opt.) --</option>
                      {vehiclesList.map((v) => (
                        <option key={v.vehicleId} value={v.vehicleId}>
                          {v.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      value={docForm.doc_number}
                      onChange={(e) => setDocForm({ ...docForm, doc_number: e.target.value })}
                      placeholder="N° Police / Document"
                      className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                    />
                    <input
                      type="date"
                      required
                      value={docForm.expiry_date}
                      onChange={(e) => setDocForm({ ...docForm, expiry_date: e.target.value })}
                      className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      value={docForm.issuer}
                      onChange={(e) => setDocForm({ ...docForm, issuer: e.target.value })}
                      placeholder="Organisme (AXA, Dekra...)"
                      className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                    />
                    <input
                      type="number"
                      step="0.01"
                      value={docForm.cost}
                      onChange={(e) => setDocForm({ ...docForm, cost: e.target.value })}
                      placeholder="Coût (MAD)"
                      className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      value={docForm.driver_name}
                      onChange={(e) => setDocForm({ ...docForm, driver_name: e.target.value })}
                      placeholder="Chauffeur (si Permis)"
                      className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                    />
                    <select
                      value={docForm.alert_days}
                      onChange={(e) => setDocForm({ ...docForm, alert_days: e.target.value })}
                      className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                    >
                      <option value="7">Alerte 7j avant</option>
                      <option value="15">Alerte 15j avant</option>
                      <option value="30">Alerte 30j avant</option>
                      <option value="60">Alerte 60j avant</option>
                    </select>
                  </div>
                  <input
                    value={docForm.notes}
                    onChange={(e) => setDocForm({ ...docForm, notes: e.target.value })}
                    placeholder="Notes (optionnel)"
                    className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-slate-100"
                  />
                  <label className="block text-[10px] text-cyan-300 font-bold cursor-pointer">
                    📎 Joindre Scan / Photo du document (optionnel) :
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          const raw = String(reader.result || '');
                          const img = new Image();
                          img.onload = () => {
                            const maxW = 1024;
                            const scale = img.width > maxW ? maxW / img.width : 1;
                            const c = document.createElement('canvas');
                            c.width = Math.round(img.width * scale);
                            c.height = Math.round(img.height * scale);
                            const ctx = c.getContext('2d');
                            if (ctx) {
                              ctx.drawImage(img, 0, 0, c.width, c.height);
                              setDocForm((prev) => ({ ...prev, file_data: c.toDataURL('image/jpeg', 0.72) }));
                            } else {
                              setDocForm((prev) => ({ ...prev, file_data: raw }));
                            }
                          };
                          img.src = raw;
                        };
                        reader.readAsDataURL(f);
                      }}
                      className="mt-1 block w-full text-[10px] text-slate-400"
                    />
                  </label>
                  <button type="submit" className="w-full py-2 rounded-xl bg-emerald-500 text-slate-950 font-black cursor-pointer">
                    Enregistrer Document
                  </button>
                </form>
              )}

              {/* Search & Filter Bar */}
              <div className="space-y-1.5">
                <input
                  value={docSearch}
                  onChange={(e) => setDocSearch(e.target.value)}
                  placeholder="🔍 Rechercher (Véhicule, N° police, AXA, Dekra...)"
                  className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-slate-100 text-[11px]"
                />
                <div className="grid grid-cols-4 gap-1 text-[10px] font-bold">
                  {[
                    { id: 'all' as const, lbl: 'Tous' },
                    { id: 'urgent' as const, lbl: '🔴 Urgents' },
                    { id: 'soon' as const, lbl: '🟡 ≤30j' },
                    { id: 'valid' as const, lbl: '🟢 Valides' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setDocFilter(f.id)}
                      className={`py-1 rounded-lg cursor-pointer ${
                        docFilter === f.id ? 'bg-cyan-600 text-white' : 'bg-slate-900 text-slate-400'
                      }`}
                    >
                      {f.lbl}
                    </button>
                  ))}
                </div>
              </div>

              {filteredDocs.map((d) => (
                <div
                  key={d.id}
                  className={`p-3 rounded-2xl border space-y-2 ${
                    d.status === 'expired' || d.status === 'critical_7d'
                      ? 'bg-rose-500/12 border-rose-400/45'
                      : d.status === 'warning_15d' || d.status === 'soon_30d'
                        ? 'bg-amber-500/12 border-amber-400/40'
                        : 'bg-white/[0.03] border-white/[0.08]'
                  }`}
                >
                  <div className="flex justify-between items-center gap-2">
                    <span className="font-black text-white text-xs">
                      {docTypeLabels[d.doc_type] || d.doc_type.replace('_', ' ')}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9px] font-black ${
                          d.daysRemaining <= 0
                            ? 'bg-rose-500 text-white'
                            : d.daysRemaining <= 7
                              ? 'bg-rose-500/25 text-rose-300'
                              : d.daysRemaining <= 30
                                ? 'bg-amber-500/25 text-amber-300'
                                : 'bg-emerald-500/20 text-emerald-300'
                        }`}
                      >
                        {d.daysRemaining <= 0 ? `Expiré (${d.daysRemaining}j)` : `${d.daysRemaining}j restants`}
                      </span>
                      <button
                        onClick={() => act(`/documents/${d.id}`, 'DELETE', 'Document supprimé.')}
                        className="text-slate-500 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-[10px] text-slate-300">
                    {d.vehicle_name || d.driver_name || 'Flotte'}
                    {d.issuer ? ` • ${d.issuer}` : ''}
                    {d.doc_number ? ` • N° ${d.doc_number}` : ''}
                    {Number(d.cost) > 0 ? ` • ${Number(d.cost).toLocaleString()} MAD` : ''}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    Expiration : <strong className="text-slate-200">{String(d.expiry_date).slice(0, 10)}</strong>
                    {d.notes ? ` • ${d.notes}` : ''}
                  </p>
                  {d.file_data && (
                    <img
                      src={d.file_data}
                      alt="Scan document"
                      className="w-full h-24 object-cover rounded-xl border border-white/[0.1]"
                    />
                  )}
                  <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() => act(`/documents/${d.id}/renew`, 'PUT', 'Document renouvelé (+1 an) !')}
                      className="py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-emerald-200 text-[10px] font-bold cursor-pointer"
                    >
                      🔄 Renouveler (+1 an)
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const r = await fetch(`${base}/documents/${d.id}/remind`, {
                          method: 'POST',
                          headers: headers(),
                        });
                        const res = await r.json().catch(() => ({}));
                        say(res.sent ? 'Rappel WhatsApp/Email envoyé !' : res.detail?.reason || 'Rappel enregistré');
                      }}
                      className="py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-cyan-200 text-[10px] font-bold cursor-pointer"
                    >
                      📲 Rappel Maintenant
                    </button>
                  </div>
                </div>
              ))}
              {filteredDocs.length === 0 && !loading && (
                <p className="text-center text-slate-500 py-6">Aucun document trouvé.</p>
              )}
            </>
          );
        })()}

        {/* ── ADVANCED ANTI-THEFT (TOW ALERT & NIGHT AUTO-IMMOBILIZER) ── */}
        {sub === 'security' && (
          <>
            <div className="p-3 rounded-2xl bg-gradient-to-r from-rose-500/15 to-amber-500/10 border border-rose-400/35 space-y-1">
              <p className="font-black text-rose-300 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" /> Protection Anti-Vol Avancée
              </p>
              <p className="text-[10px] text-slate-300">
                Détection de remorquage (ACC OFF &gt; 50m) et coupure moteur nocturne sécurisée (à 0 km/h).
              </p>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await fetch(`${base}/anti-theft`, {
                  method: 'PUT',
                  headers: headers(),
                  body: JSON.stringify(antiTheft),
                });
                say('Configuration Anti-Vol enregistrée.');
              }}
              className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-3"
            >
              <label className="flex items-center justify-between cursor-pointer">
                <span className="font-bold text-white">Alerte Remorquage (Tow Alert)</span>
                <input
                  type="checkbox"
                  checked={!!antiTheft.towAlertEnabled}
                  onChange={(e) => setAntiTheft({ ...antiTheft, towAlertEnabled: e.target.checked })}
                />
              </label>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-400">Seuil déplacement (ACC OFF)</span>
                <input
                  type="number"
                  value={antiTheft.towDistanceM}
                  onChange={(e) => setAntiTheft({ ...antiTheft, towDistanceM: Number(e.target.value) })}
                  className="w-20 bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1 text-right text-slate-100 font-mono"
                />
              </div>

              <div className="h-px bg-white/[0.08]" />

              <label className="flex items-center justify-between cursor-pointer">
                <span className="font-bold text-white">Coupure Nocturne Automatique (0 km/h)</span>
                <input
                  type="checkbox"
                  checked={!!antiTheft.nightImmobilizerEnabled}
                  onChange={(e) => setAntiTheft({ ...antiTheft, nightImmobilizerEnabled: e.target.checked })}
                />
              </label>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div>
                  <span className="text-slate-400 block text-[9px]">Début (heure)</span>
                  <input
                    type="number"
                    min="0"
                    max="23"
                    value={antiTheft.nightStartHour}
                    onChange={(e) => setAntiTheft({ ...antiTheft, nightStartHour: Number(e.target.value) })}
                    className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1 text-slate-100 font-mono"
                  />
                </div>
                <div>
                  <span className="text-slate-400 block text-[9px]">Fin (heure)</span>
                  <input
                    type="number"
                    min="0"
                    max="23"
                    value={antiTheft.nightEndHour}
                    onChange={(e) => setAntiTheft({ ...antiTheft, nightEndHour: Number(e.target.value) })}
                    className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1 text-slate-100 font-mono"
                  />
                </div>
              </div>

              <button type="submit" className="w-full py-2 rounded-xl bg-emerald-500 text-slate-950 font-black cursor-pointer">
                Sauvegarder Protection
              </button>
              <button
                type="button"
                onClick={async () => {
                  const r = await fetch(`${base}/anti-theft/check`, { method: 'POST', headers: headers() });
                  const d = await r.json().catch(() => ({}));
                  say(`Scan terminé : ${d.checked || 0} véhicule(s), ${d.events?.length || 0} alerte(s).`);
                }}
                className="w-full py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-cyan-300 font-bold cursor-pointer"
              >
                Lancer Vérification Anti-Vol
              </button>
            </form>
          </>
        )}

        {/* ── LIVE ETA & DIGITAL PROOF OF DELIVERY (e-POD) ── */}
        {sub === 'epod' && (
          <>
            {/* Live ETA Calculator */}
            <div className="p-3 rounded-2xl bg-gradient-to-r from-cyan-500/15 to-emerald-500/10 border border-cyan-400/30 space-y-2">
              <p className="font-black text-cyan-300 flex items-center gap-1.5">
                <Clock className="w-4 h-4" /> Calculateur ETA Temps Réel
              </p>
              {epodTasks.filter((t) => t.status !== 'completed' && t.vehicle_id && t.delivery_lat && t.delivery_lng).length > 0 && (
                <select
                  defaultValue=""
                  onChange={(e) => {
                    const t = epodTasks.find((x) => x.id === e.target.value);
                    if (t) {
                      setEtaTarget({
                        vehicle_id: t.vehicle_id,
                        lat: String(t.delivery_lat),
                        lng: String(t.delivery_lng),
                      });
                    }
                  }}
                  className="w-full bg-slate-900 border border-emerald-400/30 rounded-xl px-2 py-1.5 text-emerald-200 text-[11px]"
                >
                  <option value="">📦 Pré-remplir depuis une Mission active...</option>
                  {epodTasks
                    .filter((t) => t.status !== 'completed' && t.vehicle_id && t.delivery_lat && t.delivery_lng)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title} ({t.vehicle_name || 'Véhicule'})
                      </option>
                    ))}
                </select>
              )}
              <select
                value={etaTarget.vehicle_id}
                onChange={(e) => setEtaTarget({ ...etaTarget, vehicle_id: e.target.value })}
                className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
              >
                <option value="">-- Véhicule en route --</option>
                {vehiclesList.map((v) => (
                  <option key={v.vehicleId} value={v.vehicleId}>
                    {v.name}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  value={etaTarget.lat}
                  onChange={(e) => setEtaTarget({ ...etaTarget, lat: e.target.value })}
                  placeholder="Lat destination"
                  className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1 text-slate-100 font-mono text-[10px]"
                />
                <input
                  value={etaTarget.lng}
                  onChange={(e) => setEtaTarget({ ...etaTarget, lng: e.target.value })}
                  placeholder="Lng destination"
                  className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1 text-slate-100 font-mono text-[10px]"
                />
              </div>
              <button
                type="button"
                onClick={async () => {
                  if (!etaTarget.vehicle_id) return;
                  const r = await fetch(
                    `${base}/eta/${etaTarget.vehicle_id}?lat=${etaTarget.lat}&lng=${etaTarget.lng}`,
                    { headers: headers() },
                  );
                  if (r.ok) setEtaRes(await r.json());
                }}
                className="w-full py-1.5 rounded-xl bg-cyan-500 text-slate-950 font-black cursor-pointer"
              >
                Calculer Temps Restant (ETA)
              </button>
              {etaRes?.available && (
                <div className="p-2.5 rounded-xl bg-slate-950/80 border border-white/[0.08] space-y-1.5 text-[11px]">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-300">
                      Distance : <strong className="text-white">{etaRes.distanceKm} km</strong> • {etaRes.currentSpeed} km/h
                    </span>
                    <span className="text-emerald-300 font-black">ETA : ~{etaRes.etaMinutes} min</span>
                  </div>
                  {etaRes.arrivalTimeIso && (
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="text-cyan-300">
                        Arrivée estimée :{' '}
                        <strong>
                          {new Date(etaRes.arrivalTimeIso).toLocaleTimeString('fr-FR', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const hhmm = new Date(etaRes.arrivalTimeIso).toLocaleTimeString('fr-FR', {
                            hour: '2-digit',
                            minute: '2-digit',
                          });
                          navigator.clipboard?.writeText(
                            `🚚 SFTMGPS ETA : ${etaRes.vehicleName || 'Votre chauffeur'} arrive dans ~${etaRes.etaMinutes} min (${etaRes.distanceKm} km) vers ${hhmm}.`,
                          );
                          say('Message ETA client copié !');
                        }}
                        className="px-2 py-0.5 rounded-lg bg-white/[0.08] text-slate-200 font-bold cursor-pointer"
                      >
                        📋 Copier ETA
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Digital Signature + Photo e-POD Form */}
            <button
              onClick={() => setShowForm(!showForm)}
              className="w-full py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Nouvel e-POD (Signature + Photo)
            </button>

            {showForm && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const sig = sigCanvasRef.current ? sigCanvasRef.current.toDataURL('image/png') : '';
                  const v = vehiclesList.find((x) => x.vehicleId === podForm.vehicle_id);
                  const r = await fetch(`${base}/epod`, {
                    method: 'POST',
                    headers: headers(),
                    body: JSON.stringify({
                      ...podForm,
                      signature_data: sig,
                      latitude: v?.latitude,
                      longitude: v?.longitude,
                    }),
                  });
                  if (r.ok) {
                    setShowForm(false);
                    setPodForm({ vehicle_id: '', task_id: '', recipient_name: '', notes: '', photo_data: '' });
                    say('Preuve de livraison e-POD enregistrée !');
                    load();
                  }
                }}
                className="p-3 rounded-2xl bg-slate-950/85 border border-white/[0.1] space-y-2"
              >
                <select
                  value={podForm.vehicle_id}
                  onChange={(e) => setPodForm({ ...podForm, vehicle_id: e.target.value })}
                  className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                >
                  <option value="">-- Véhicule --</option>
                  {vehiclesList.map((v) => (
                    <option key={v.vehicleId} value={v.vehicleId}>
                      {v.name}
                    </option>
                  ))}
                </select>
                {epodTasks.filter((t) => t.status !== 'completed').length > 0 && (
                  <select
                    value={podForm.task_id}
                    onChange={(e) => setPodForm({ ...podForm, task_id: e.target.value })}
                    className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                  >
                    <option value="">-- Lier à une mission (optionnel) --</option>
                    {epodTasks
                      .filter((t) => t.status !== 'completed')
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title}
                        </option>
                      ))}
                  </select>
                )}
                <input
                  required
                  value={podForm.recipient_name}
                  onChange={(e) => setPodForm({ ...podForm, recipient_name: e.target.value })}
                  placeholder="Nom du destinataire"
                  className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-slate-100"
                />
                <input
                  value={podForm.notes}
                  onChange={(e) => setPodForm({ ...podForm, notes: e.target.value })}
                  placeholder="Commentaire / N° BL"
                  className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-slate-100"
                />
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] text-slate-400">
                    <span>Signature du destinataire :</span>
                    <button
                      type="button"
                      onClick={() => {
                        const c = sigCanvasRef.current;
                        if (c) c.getContext('2d')?.clearRect(0, 0, c.width, c.height);
                      }}
                      className="text-rose-300 cursor-pointer"
                    >
                      Effacer
                    </button>
                  </div>
                  <canvas
                    ref={sigCanvasRef}
                    width={280}
                    height={90}
                    onPointerDown={(e) => {
                      sigDrawingRef.current = true;
                      const c = sigCanvasRef.current;
                      const ctx = c?.getContext('2d');
                      if (c && ctx) {
                        const rect = c.getBoundingClientRect();
                        ctx.strokeStyle = '#34d399';
                        ctx.lineWidth = 2.2;
                        ctx.beginPath();
                        ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
                      }
                    }}
                    onPointerMove={(e) => {
                      if (!sigDrawingRef.current) return;
                      const c = sigCanvasRef.current;
                      const ctx = c?.getContext('2d');
                      if (c && ctx) {
                        const rect = c.getBoundingClientRect();
                        ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
                        ctx.stroke();
                      }
                    }}
                    onPointerUp={() => {
                      sigDrawingRef.current = false;
                    }}
                    className="w-full h-[90px] bg-slate-900 border border-white/[0.15] rounded-xl touch-none cursor-crosshair"
                  />
                </div>
                <label className="block text-[10px] text-slate-300">
                  Photo livraison (optionnel) :
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        const raw = String(reader.result || '');
                        const img = new Image();
                        img.onload = () => {
                          const maxW = 1024;
                          const scale = img.width > maxW ? maxW / img.width : 1;
                          const c = document.createElement('canvas');
                          c.width = Math.round(img.width * scale);
                          c.height = Math.round(img.height * scale);
                          const ctx = c.getContext('2d');
                          if (ctx) {
                            ctx.drawImage(img, 0, 0, c.width, c.height);
                            setPodForm((prev) => ({ ...prev, photo_data: c.toDataURL('image/jpeg', 0.72) }));
                          } else {
                            setPodForm((prev) => ({ ...prev, photo_data: raw }));
                          }
                        };
                        img.src = raw;
                      };
                      reader.readAsDataURL(f);
                    }}
                    className="mt-1 block w-full text-[10px] text-slate-400"
                  />
                </label>
                <button type="submit" className="w-full py-2 rounded-xl bg-emerald-500 text-slate-950 font-black cursor-pointer">
                  Valider e-POD
                </button>
              </form>
            )}

            <input
              value={podSearch}
              onChange={(e) => setPodSearch(e.target.value)}
              placeholder="🔍 Filtrer e-POD par destinataire ou véhicule..."
              className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-slate-100 text-[11px]"
            />

            {podsData
              .filter(
                (p) =>
                  !podSearch.trim() ||
                  String(p.recipient_name || '').toLowerCase().includes(podSearch.toLowerCase()) ||
                  String(p.vehicle_name || '').toLowerCase().includes(podSearch.toLowerCase()),
              )
              .map((p) => (
                <div key={p.id} className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-white flex items-center gap-1.5">
                      <FileSignature className="w-3.5 h-3.5 text-emerald-400" /> {p.recipient_name}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        title="Imprimer Bon de Livraison e-POD"
                        onClick={() => {
                          const w = window.open('', '_blank', 'width=680,height=800');
                          if (!w) return;
                          w.document.write(`
                            <html><head><title>Bon e-POD - ${p.recipient_name}</title>
                            <style>body{font-family:Arial,sans-serif;padding:28px;color:#0f172a}h1{font-size:20px;margin:0 0 8px}img{max-width:100%;border:1px solid #cbd5e1;border-radius:8px;margin-top:8px}.meta{color:#475569;font-size:13px;margin-bottom:16px}</style>
                            </head><body>
                            <h1>SFTMGPS — Preuve Électronique de Livraison (e-POD)</h1>
                            <div class="meta">
                              <div><strong>Destinataire :</strong> ${p.recipient_name}</div>
                              <div><strong>Véhicule :</strong> ${p.vehicle_name || '-'}</div>
                              <div><strong>Date / Heure :</strong> ${new Date(p.delivered_at).toLocaleString('fr-FR')}</div>
                              ${p.latitude ? `<div><strong>Position GPS :</strong> ${p.latitude}, ${p.longitude}</div>` : ''}
                              ${p.notes ? `<div><strong>Notes :</strong> ${p.notes}</div>` : ''}
                            </div>
                            ${p.signature_data ? `<div><strong>Signature :</strong><br/><img src="${p.signature_data}" style="max-height:140px;background:#0f172a"/></div>` : ''}
                            ${p.photo_data ? `<div style="margin-top:14px"><strong>Photo :</strong><br/><img src="${p.photo_data}" style="max-height:320px"/></div>` : ''}
                            <script>setTimeout(()=>window.print(),300);</script>
                            </body></html>
                          `);
                          w.document.close();
                        }}
                        className="text-cyan-300 hover:text-cyan-200 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => act(`/epod/${p.id}`, 'DELETE', 'e-POD supprimé.')}
                        className="text-slate-500 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    {p.vehicle_name || 'Livraison'} • {new Date(p.delivered_at).toLocaleString('fr-FR')}
                  </p>
                  {p.notes && <p className="text-[10px] text-slate-300">📝 {p.notes}</p>}
                  {p.latitude && p.longitude && (
                    <a
                      href={`https://www.google.com/maps?q=${p.latitude},${p.longitude}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[10px] text-cyan-300 hover:underline"
                    >
                      📍 {Number(p.latitude).toFixed(4)}, {Number(p.longitude).toFixed(4)}
                    </a>
                  )}
                  {p.signature_data && (
                    <img src={p.signature_data} alt="Signature" className="h-12 bg-slate-950/80 rounded-lg border border-white/[0.08] p-1" />
                  )}
                  {p.photo_data && (
                    <img src={p.photo_data} alt="Photo livraison" className="w-full h-24 object-cover rounded-xl border border-white/[0.08]" />
                  )}
                </div>
              ))}
          </>
        )}

        {/* ── DRIVER PWA & CLOUD ROUTE ARCHIVE ── */}
        {sub === 'archive' && (
          <>
            <div className="p-3.5 rounded-2xl bg-gradient-to-r from-emerald-500/15 to-cyan-500/10 border border-emerald-400/35 space-y-2.5">
              <p className="font-black text-emerald-300 flex items-center gap-1.5">
                <Smartphone className="w-4 h-4" /> Application Chauffeur Mobile (PWA)
              </p>
              <p className="text-[10px] text-slate-300 leading-relaxed">
                1. Créez le compte du chauffeur (<span className="text-emerald-300 font-bold">Email + Mdps + Véhicule</span>) dans <span className="text-cyan-300 font-bold">Analyse → Accès</span>.
                <br />
                2. Partagez le lien <span className="font-mono text-white">/driver</span> au chauffeur pour qu’il l’installe et se connecte.
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                <a
                  href="/driver"
                  target="_blank"
                  rel="noreferrer"
                  className="py-2 rounded-xl bg-emerald-500 text-slate-950 font-black flex items-center justify-center gap-1.5 text-xs"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Ouvrir /driver
                </a>
                <button
                  type="button"
                  onClick={() => {
                    const url = typeof window !== 'undefined' ? `${window.location.origin}/driver` : '/driver';
                    navigator.clipboard?.writeText(url);
                    say('Lien /driver copié ! Envoyez-le au chauffeur.');
                  }}
                  className="py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.12] text-slate-100 font-bold text-xs cursor-pointer"
                >
                  📋 Copier Lien
                </button>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-2.5">
              <p className="font-black text-cyan-300 flex items-center gap-1.5">
                <Database className="w-4 h-4" /> Archive Cloud PostgreSQL
              </p>
              <div className="p-2.5 rounded-xl bg-slate-950/75 flex justify-between text-xs">
                <span className="text-slate-400">Points GPS stockés :</span>
                <strong className="text-white font-mono">{archiveData.totalPoints?.toLocaleString()}</strong>
              </div>
              <div className="flex gap-1.5">
                <select
                  value={archiveDays}
                  onChange={(e) => setArchiveDays(e.target.value)}
                  className="flex-1 bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                >
                  <option value="30">Plus de 30 jours</option>
                  <option value="90">Plus de 90 jours</option>
                  <option value="180">Plus de 180 jours</option>
                  <option value="365">Plus de 1 an</option>
                </select>
                <button
                  onClick={async () => {
                    const r = await fetch(`${base}/archive`, {
                      method: 'POST',
                      headers: headers(),
                      body: JSON.stringify({ older_than_days: Number(archiveDays) }),
                    });
                    const d = await r.json().catch(() => ({}));
                    say(`Archive terminée : ${d.deletedPoints || 0} points nettoyés.`);
                    load();
                  }}
                  className="px-3 py-1.5 rounded-xl bg-cyan-500 text-slate-950 font-black cursor-pointer"
                >
                  Compresser
                </button>
              </div>
            </div>

            {archiveData.runs?.map((r: any) => (
              <div key={r.id} className="p-2.5 rounded-2xl bg-white/[0.03] border border-white/[0.07] flex justify-between text-[10px]">
                <span className="text-slate-300">&gt; {r.older_than_days} jours</span>
                <strong className="text-emerald-300">{r.deleted_points} pts archivés</strong>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
