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
  Navigation,
} from 'lucide-react';
import {
  TRACEUR_ICON_CATALOG,
  TRACEUR_COLORS,
  DEFAULT_TRACEUR_PROFILE,
  renderTopDownVehicleSvg,
  TraceurIconType,
  TraceurProfile,
} from '../../lib/traceur-icons';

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
  | 'service'
  | 'revision'
  | 'activation'
  | 'ai_fuel'
  | 'trip_pnl'
  | 'cold_chain'
  | 'carburant'
  | 'traceur';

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
  onTraceurUpdated,
}: {
  apiUrl: string;
  vehiclesList: any[];
  onFocusCoords: (lat: number, lng: number) => void;
  forcedSub?: Sub;
  onTraceurUpdated?: (profiles: Record<string, any>) => void;
}) {
  const [sub, setSub] = useState<Sub>(forcedSub || 'safety');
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
  const [coldChainData, setColdChainData] = useState<any>(null);
  const [coldChainCfg, setColdChainCfg] = useState({ enabled: true, minTempC: -20, maxTempC: 8, alertDelayMin: 5 });
  const [coldVehicleId, setColdVehicleId] = useState('');
  const [coldHours, setColdHours] = useState(24);
  const [pnlSearch, setPnlSearch] = useState('');
  const [portalsList, setPortalsList] = useState<any[]>([]);
  const [portalClientName, setPortalClientName] = useState('');
  const [webhookCfg, setWebhookCfg] = useState({
    enabled: false,
    url: '',
    secret: '',
    events: ['epod_signed', 'mission_updated', 'power_cut', 'jamming_alert'],
  });
  const [revisionsData, setRevisionsData] = useState<any[]>([]);
  const [revFilter, setRevFilter] = useState<'all' | 'urgent'>('all');
  const [revForm, setRevForm] = useState({
    vehicle_id: '',
    name: '',
    expiration_by: 'odometer' as 'odometer' | 'engine_hours' | 'days',
    interval_value: '10000',
    reminder_left: '500',
    auto_renew: true,
    current_odometer: '',
    current_engine_hours: '',
    description: '',
    notify_email: '',
    notify_whatsapp: true,
  });
  const [fuelEstData, setFuelEstData] = useState<any>(null);
  const [fuelEstDays, setFuelEstDays] = useState(7);
  const [simDistanceKm, setSimDistanceKm] = useState('100');
  const [reportFrom, setReportFrom] = useState(() => new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10));
  const [reportTo, setReportTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [traceurProfiles, setTraceurProfiles] = useState<Record<string, TraceurProfile>>({});
  const [traceurVehId, setTraceurVehId] = useState('');
  const [traceurForm, setTraceurForm] = useState<TraceurProfile>(DEFAULT_TRACEUR_PROFILE);
  const [previewHeading, setPreviewHeading] = useState(45);
  const [fuelEstForm, setFuelEstForm] = useState({
    vehicle_id: '',
    measure_unit: 'L/100km' as 'L/100km' | 'km/L' | 'L/h',
    liters_per_100: '14.00',
    cost_per_liter: '15.00',
    tank_capacity: '60',
  });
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
    vehicle_id: '',
    notify_email: true,
    notify_webhook: true,
    notify_whatsapp: true,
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
  const [serviceSub, setServiceSub] = useState<'intervals' | 'interventions'>('intervals');
  const [maintLogs, setMaintLogs] = useState<any[]>([]);
  const [maintFilter, setMaintFilter] = useState<'all' | 'scheduled' | 'in_progress' | 'completed'>('all');
  const [maintForm, setMaintForm] = useState({
    vehicle_id: '',
    description: '',
    cost: '',
    scheduled_at: new Date().toISOString().slice(0, 16),
    status: 'scheduled',
  });
  const [activationBrand, setActivationBrand] = useState('coban');
  const [activationSearch, setActivationSearch] = useState('');
  const [universalProtocols, setUniversalProtocols] = useState<{
    total: number;
    portRange?: string;
    serverIp?: string;
    protocols: { protocol: string; customPort: number; legacyPort: number }[];
  } | null>(null);
  const [universalProtoQuery, setUniversalProtoQuery] = useState('');

  useEffect(() => {
    if (sub !== 'activation' || universalProtocols !== null) return;
    fetch(`${apiUrl}/api/v1/telemetry/protocol-ports`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && Array.isArray(d.protocols)) setUniversalProtocols(d);
      })
      .catch(() => {});
  }, [sub, apiUrl, universalProtocols]);
  const [activationApn, setActivationApn] = useState('internet.iam.ma');
  const [activationPass, setActivationPass] = useState('123456');
  const [activationSimPhone, setActivationSimPhone] = useState('');
  const [activationInterval, setActivationInterval] = useState('20');
  const [activationChecked, setActivationChecked] = useState<Record<string, boolean>>({});
  const [sendingBatchSms, setSendingBatchSms] = useState(false);
  const [aiFuelData, setAiFuelData] = useState<any>(null);
  const [tripPnlData, setTripPnlData] = useState<any>({ totalRevenue: 0, totalNetProfit: 0, totalJawaz: 0, avgMarginPct: 0, trips: [] });
  const [pnlForm, setPnlForm] = useState({
    vehicle_id: '',
    title: '',
    distance_km: '220',
    revenue_mad: '3500',
    consumption_l100: '18',
    driver_allowance_mad: '250',
    include_jawaz: true,
  });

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
        const rangeDays =
          reportFrom && reportTo
            ? Math.max(1, Math.min(90, Math.ceil((new Date(reportTo).getTime() - new Date(reportFrom).getTime()) / 86400000) + 1))
            : Number(days) || 7;
        const r = await fetch(
          `${base}/report/${vehicleId}?type=${reportType}&days=${rangeDays}&speed_limit=${reportLimit}`,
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
        const [r, rp] = await Promise.all([
          fetch(`${base}/epod`, { headers: headers() }),
          fetch(`${base}/portals`, { headers: headers() }),
        ]);
        if (r.ok) setPodsData(await r.json());
        if (rp.ok) {
          const pj = await rp.json();
          setPortalsList(pj.portals || []);
          if (pj.webhook) setWebhookCfg(pj.webhook);
        }
      } else if (sub === 'archive') {
        const r = await fetch(`${base}/archive`, { headers: headers() });
        if (r.ok) setArchiveData(await r.json());
      } else if (sub === 'dvir') {
        const r = await fetch(`${base}/inspections`, { headers: headers() });
        if (r.ok) setInspections(await r.json());
      } else if (sub === 'service') {
        const [r1, r2] = await Promise.all([
          fetch(`${base}/service-intervals`, { headers: headers() }),
          fetch(`${apiUrl}/api/v1/maintenance`, { headers: headers() }),
        ]);
        if (r1.ok) setIntervals(await r1.json());
        if (r2.ok) setMaintLogs(await r2.json());
      } else if (sub === 'revision') {
        const r = await fetch(`${base}/revisions`, { headers: headers() });
        if (r.ok) setRevisionsData(await r.json());
      } else if (sub === 'ai_fuel') {
        const r = await fetch(`${base}/ai-fuel-audit?days=${days}`, { headers: headers() });
        if (r.ok) setAiFuelData(await r.json());
      } else if (sub === 'trip_pnl') {
        const r = await fetch(`${base}/trip-pnl`, { headers: headers() });
        if (r.ok) setTripPnlData(await r.json());
      } else if (sub === 'carburant') {
        const q = new URLSearchParams({ days: String(fuelEstDays) });
        if (fuelEstForm.vehicle_id) q.set('vehicle_id', fuelEstForm.vehicle_id);
        const r = await fetch(`${base}/fuel-estimation?${q.toString()}`, { headers: headers() });
        if (r.ok) {
          const j = await r.json();
          setFuelEstData(j);
          if (j.selected) {
            setFuelEstForm({
              vehicle_id: j.selected.vehicle_id,
              measure_unit: j.selected.measure_unit || 'L/100km',
              liters_per_100: Number(j.selected.liters_per_100 ?? 14).toFixed(2),
              cost_per_liter: Number(j.selected.cost_per_liter ?? 15).toFixed(2),
              tank_capacity: String(j.selected.tank_capacity ?? 60),
            });
          }
        }
      } else if (sub === 'traceur') {
        const r = await fetch(`${base}/traceur`, { headers: headers() });
        if (r.ok) {
          const j = await r.json();
          const profs = j.profiles || {};
          setTraceurProfiles(profs);
          const firstVid = traceurVehId || j.vehicles?.[0]?.id || vehiclesList[0]?.vehicleId || '';
          if (firstVid) {
            setTraceurVehId(firstVid);
            setTraceurForm({ ...DEFAULT_TRACEUR_PROFILE, ...(profs[firstVid] || {}) });
          }
        }
      } else if (sub === 'cold_chain') {
        const q = new URLSearchParams({ hours: String(coldHours) });
        if (coldVehicleId) q.set('vehicle_id', coldVehicleId);
        const r = await fetch(`${base}/cold-chain?${q.toString()}`, { headers: headers() });
        if (r.ok) {
          const j = await r.json();
          setColdChainData(j);
          if (j.config) setColdChainCfg(j.config);
          if (!coldVehicleId && j.selectedVehicleId) setColdVehicleId(j.selectedVehicleId);
        }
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
      if (sub === 'epod') say(` Nouvel e-POD reçu : ${pod.recipient_name}`);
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
    try {
      const res = await fetch(`${base}/rules`, {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify({
          ...ruleForm,
          schedule_grid: { preset: ruleForm.schedule_preset },
        }),
      });
      if (res.ok) {
        say('Règle automatique activée et enregistrée !');
        setShowForm(false);
        setRuleForm({
          name: '',
          rule_type: 'overspeed',
          threshold_value: '120',
          vehicle_id: '',
          notify_email: true,
          notify_webhook: true,
          notify_whatsapp: true,
          schedule_preset: 'always',
        });
        load();
      } else {
        const err = await res.json().catch(() => ({}));
        const msg = Array.isArray(err?.message) ? err.message.join(', ') : err?.message || `Erreur HTTP ${res.status}`;
        say(` ${msg}`);
      }
    } catch {
      say(' Impossible de joindre le serveur pour enregistrer la règle.');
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

  // Clean, zero-duplicate Intelligence pillars (Trajets, Rapports, Carburant, Diagnostic & Règles have dedicated hubs!)
  const subs: { id: Sub; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'safety', label: 'Safety & Eco IA', icon: ShieldAlert },
    { id: 'hos', label: 'Chrono / HOS', icon: Clock },
    { id: 'co2', label: 'Carbone CO₂', icon: Leaf },
    { id: 'logbook', label: 'Carnet Fiscal', icon: BookOpen },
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
      <span className="text-[11px] uppercase font-bold text-slate-400 block">{label}</span>
      <span className={`text-sm font-semibold ${tone}`}>{value}</span>
    </div>
  );

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {!forcedSub && (
        <div className="p-2 border-b border-white/[0.08] grid grid-cols-4 gap-1 bg-white/[0.02] text-[11px] font-bold shrink-0">
          {subs.map((s) => {
            const Icon = s.icon;
            return (
              <button
                key={s.id}
                onClick={() => setSub(s.id)}
                className={`px-2.5 py-1.5 rounded-xl flex flex-col items-center gap-0.5 cursor-pointer shrink-0 transition-all ${
                  sub === s.id
                    ? 'bg-emerald-500/15 text-emerald-200 border border-emerald-400/45 shadow'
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
              className="px-2.5 py-1.5 rounded-xl bg-white/[0.05] hover:bg-emerald-500/20 border border-white/[0.1] hover:border-emerald-400/40 text-emerald-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer ml-auto shrink-0"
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

      <div className="flex-1 overflow-y-auto p-4 lg:p-5 space-y-4 text-xs">
        {loading && <Loader2 className="w-5 h-5 animate-spin mx-auto text-emerald-400" />}

        {/* ── TRIPS & STOPS ── */}
        {sub === 'trips' && tripData && (
          <>
            <div className="grid grid-cols-3 gap-2">
              {stat('Trajets', tripData.summary.tripCount, 'text-emerald-400')}
              {stat('Distance', `${tripData.summary.totalKm} km`, 'text-emerald-400')}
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
                <p className="text-[11px] text-slate-500 font-mono">
                  {fmtTime(t.start)} → {fmtTime(t.end)}
                </p>
                <p className="text-[11px] text-slate-400">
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
                <span className="text-[11px] text-slate-500">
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
              {stat('L / 100 km', fuelData.summary.lPer100 ?? '--', 'text-emerald-400')}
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
                <span className="text-[11px] text-slate-500">{fmtTime(e.ts)}</span>
              </div>
            ))}
          </>
        )}

        {/* ── CO2 SUSTAINABILITY ── */}
        {sub === 'co2' && co2Data && (
          <>
            <div className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-between">
              <div>
                <span className="text-[11px] uppercase font-bold text-slate-400 block">Empreinte totale</span>
                <span className="text-xl font-semibold text-emerald-300">{co2Data.totalCo2Kg} kg CO₂</span>
              </div>
              <div className="text-right text-[11px] text-slate-400">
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
                <p className="text-[11px] text-slate-400">
                  {v.distanceKm} km • {v.fuelLiters} L • ralenti {v.idleMinutes} min ({v.idleLiters} L gaspillés)
                </p>
              </div>
            ))}
            <p className="text-[11px] text-slate-600 text-center">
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
                    <p className="text-[11px] text-slate-500">
                      {i.inspection_type === 'pre_trip' ? 'Avant départ' : 'Après trajet'} • {i.driver_name || '—'} •{' '}
                      {new Date(i.created_at).toLocaleString()}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase ${
                      i.status === 'ok'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : i.status === 'resolved'
                          ? 'bg-emerald-500/20 text-emerald-400'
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

        {/* ── SMART ENTRETIEN (INTERVALS + INTERVENTIONS & ATELIER) ── */}
        {sub === 'service' && (() => {
          const overdueCnt = intervals.filter((x) => x.status === 'overdue').length;
          const soonCnt = intervals.filter((x) => x.status === 'soon').length;
          const totalMaintCost = maintLogs.reduce((s, m) => s + Number(m.cost || 0), 0);

          const filteredLogs = maintLogs.filter((m) =>
            maintFilter === 'all' ? true : m.status === maintFilter,
          );

          return (
            <>
              {/* Maintenance KPI Strip */}
              <div className="p-3 rounded-2xl bg-[#111827] border border-white/[0.1] space-y-2">
                <div className="grid grid-cols-4 gap-1 text-center text-[11px] font-semibold">
                  <div className="p-1.5 rounded-xl bg-white/[0.05] text-slate-200">
                    <span className="text-xs block text-white">{intervals.length}</span>
                    Intervalles
                  </div>
                  <div className="p-1.5 rounded-xl bg-rose-500/15 text-rose-300">
                    <span className="text-xs block">{overdueCnt}</span>
                    En retard
                  </div>
                  <div className="p-1.5 rounded-xl bg-amber-500/15 text-amber-300">
                    <span className="text-xs block">{soonCnt}</span>
                    Bientôt
                  </div>
                  <div className="p-1.5 rounded-xl bg-emerald-500/15 text-emerald-300">
                    <span className="text-xs block">{totalMaintCost.toLocaleString()}</span>
                    MAD Atelier
                  </div>
                </div>
              </div>

              {/* Sub-tabs: Intervalles vs Interventions */}
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-950/80 border border-white/[0.08] text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => {
                    setServiceSub('intervals');
                    setShowForm(false);
                  }}
                  className={`py-1.5 rounded-lg cursor-pointer ${
                    serviceSub === 'intervals' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400'
                  }`}
                >
                   Intervalles ({intervals.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setServiceSub('interventions');
                    setShowForm(false);
                  }}
                  className={`py-1.5 rounded-lg cursor-pointer ${
                    serviceSub === 'interventions' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400'
                  }`}
                >
                   Interventions ({maintLogs.length})
                </button>
              </div>

              {serviceSub === 'intervals' && (
                <>
                  <button
                    onClick={() => setShowForm(!showForm)}
                    className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Nouvel intervalle préventif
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

                      {/* Quick Preventive Templates */}
                      <div className="flex flex-wrap gap-1">
                        {[
                          { name: 'Vidange Huile & Filtres', km: '10000', days: '180' },
                          { name: 'Plaquettes & Freins', km: '30000', days: '365' },
                          { name: 'Courroie Distribution', km: '80000', days: '1095' },
                          { name: 'Pneumatiques', km: '50000', days: '730' },
                          { name: 'Batterie & Alternateur', km: '', days: '365' },
                          { name: 'Clim / Groupe Frigo', km: '', days: '180' },
                        ].map((tpl) => (
                          <button
                            key={tpl.name}
                            type="button"
                            onClick={() =>
                              setSvcForm({
                                ...svcForm,
                                name: tpl.name,
                                every_km: tpl.km,
                                every_days: tpl.days,
                              })
                            }
                            className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-emerald-500/20 border border-white/[0.08] text-[11px] font-bold text-emerald-300 cursor-pointer"
                          >
                            {tpl.name}
                          </button>
                        ))}
                      </div>

                      <input
                        required
                        placeholder="Nom de l'entretien (ex: Vidange moteur)"
                        value={svcForm.name}
                        onChange={(e) => setSvcForm({ ...svcForm, name: e.target.value })}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
                      />
                      <div className="grid grid-cols-3 gap-1.5">
                        <input
                          type="number"
                          placeholder="Tous les Km"
                          value={svcForm.every_km}
                          onChange={(e) => setSvcForm({ ...svcForm, every_km: e.target.value })}
                          className="bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-slate-100"
                        />
                        <input
                          type="number"
                          placeholder="Heures moteur"
                          value={svcForm.every_hours}
                          onChange={(e) => setSvcForm({ ...svcForm, every_hours: e.target.value })}
                          className="bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-slate-100"
                        />
                        <input
                          type="number"
                          placeholder="Tous les Jours"
                          value={svcForm.every_days}
                          onChange={(e) => setSvcForm({ ...svcForm, every_days: e.target.value })}
                          className="bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-slate-100"
                        />
                      </div>
                      <button type="submit" className="w-full py-2 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">
                        Créer Intervalle
                      </button>
                    </form>
                  )}

                  {intervals.map((s) => {
                    const pct =
                      s.every_km && s.kmRemaining !== null
                        ? Math.max(0, Math.min(100, Math.round((s.kmRemaining / s.every_km) * 100)))
                        : s.status === 'overdue'
                          ? 0
                          : s.status === 'soon'
                            ? 20
                            : 85;
                    return (
                      <div
                        key={s.id}
                        className={`p-3 rounded-2xl border space-y-2 ${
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
                            <p className="text-[11px] text-slate-400">
                              {s.vehicle_name} • odomètre {s.currentOdometer} km
                            </p>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase ${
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
                        <div className="h-1.5 w-full rounded-full bg-slate-900 overflow-hidden">
                          <div
                            className={`h-full ${
                              s.status === 'overdue'
                                ? 'bg-rose-500'
                                : s.status === 'soon'
                                  ? 'bg-amber-400'
                                  : 'bg-emerald-400'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <p className="text-[11px] text-slate-300 flex flex-wrap items-center gap-3">
                          {s.kmRemaining !== null && (
                            <span className="flex items-center gap-1">
                              <RouteIcon className="w-3 h-3" /> {s.kmRemaining} km
                            </span>
                          )}
                          {s.hoursRemaining !== null && s.hoursRemaining !== undefined && (
                            <span className="flex items-center gap-1 text-emerald-400">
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
                            className="flex-1 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold cursor-pointer"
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
                    );
                  })}
                  {intervals.length === 0 && !loading && (
                    <p className="text-center text-slate-500 py-6">Aucun intervalle défini.</p>
                  )}
                </>
              )}

              {serviceSub === 'interventions' && (
                <>
                  <button
                    onClick={() => setShowForm(!showForm)}
                    className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-cyan-500 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Enregistrer une Intervention Atelier
                  </button>

                  {showForm && (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const r = await fetch(`${apiUrl}/api/v1/maintenance`, {
                          method: 'POST',
                          headers: headers(),
                          body: JSON.stringify({
                            vehicle_id: maintForm.vehicle_id,
                            description: maintForm.description,
                            cost: maintForm.cost ? Number(maintForm.cost) : 0,
                            scheduled_at: new Date(maintForm.scheduled_at).toISOString(),
                            status: maintForm.status,
                          }),
                        });
                        if (r.ok) {
                          setShowForm(false);
                          setMaintForm({
                            vehicle_id: '',
                            description: '',
                            cost: '',
                            scheduled_at: new Date().toISOString().slice(0, 16),
                            status: 'scheduled',
                          });
                          say('Intervention enregistrée !');
                          load();
                        }
                      }}
                      className="p-3 rounded-2xl bg-slate-950 border border-slate-800 space-y-2"
                    >
                      <select
                        required
                        value={maintForm.vehicle_id}
                        onChange={(e) => setMaintForm({ ...maintForm, vehicle_id: e.target.value })}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-slate-100"
                      >
                        <option value="">-- Véhicule --</option>
                        {vehiclesList.map((v) => (
                          <option key={v.vehicleId} value={v.vehicleId}>
                            {v.name}
                          </option>
                        ))}
                      </select>
                      <div className="flex flex-wrap gap-1">
                        {['Vidange complète', 'Changement pneus', 'Plaquettes freins', 'Diagnostic moteur', 'Réparation carrosserie'].map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => setMaintForm({ ...maintForm, description: d })}
                            className="px-2 py-0.5 rounded-lg bg-slate-900 border border-white/[0.08] text-[11px] font-bold text-emerald-400 cursor-pointer"
                          >
                            {d}
                          </button>
                        ))}
                      </div>
                      <input
                        required
                        placeholder="Nature de l'intervention (ex: Changement embrayage)"
                        value={maintForm.description}
                        onChange={(e) => setMaintForm({ ...maintForm, description: e.target.value })}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
                      />
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="number"
                          step="0.01"
                          placeholder="Coût (MAD)"
                          value={maintForm.cost}
                          onChange={(e) => setMaintForm({ ...maintForm, cost: e.target.value })}
                          className="bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5 text-slate-100"
                        />
                        <select
                          value={maintForm.status}
                          onChange={(e) => setMaintForm({ ...maintForm, status: e.target.value })}
                          className="bg-slate-900 border border-slate-800 rounded-xl px-2 py-1.5 text-slate-100"
                        >
                          <option value="scheduled">Planifiée</option>
                          <option value="in_progress">En atelier</option>
                          <option value="completed">Terminée</option>
                        </select>
                      </div>
                      <input
                        type="datetime-local"
                        required
                        value={maintForm.scheduled_at}
                        onChange={(e) => setMaintForm({ ...maintForm, scheduled_at: e.target.value })}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5 text-slate-100"
                      />
                      <button type="submit" className="w-full py-2 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">
                        Enregistrer Intervention
                      </button>
                    </form>
                  )}

                  <div className="grid grid-cols-4 gap-1 text-[11px] font-bold">
                    {[
                      { id: 'all' as const, lbl: 'Toutes' },
                      { id: 'scheduled' as const, lbl: 'Planifiées' },
                      { id: 'in_progress' as const, lbl: 'Atelier' },
                      { id: 'completed' as const, lbl: 'Terminées' },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setMaintFilter(f.id)}
                        className={`py-1 rounded-lg cursor-pointer ${
                          maintFilter === f.id ? 'bg-emerald-600 text-white' : 'bg-slate-900 text-slate-400'
                        }`}
                      >
                        {f.lbl}
                      </button>
                    ))}
                  </div>

                  {filteredLogs.map((m) => (
                    <div key={m.id} className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-2">
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <p className="font-bold text-white">{m.description}</p>
                          <p className="text-[11px] text-emerald-400">
                            {m.vehicles?.name || 'Véhicule'} • {Number(m.cost || 0).toLocaleString()} MAD
                          </p>
                        </div>
                        <button
                          onClick={async () => {
                            await fetch(`${apiUrl}/api/v1/maintenance/${m.id}`, {
                              method: 'DELETE',
                              headers: headers(),
                            });
                            say('Intervention supprimée.');
                            load();
                          }}
                          className="text-slate-500 hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-[11px] text-slate-400">
                         {new Date(m.scheduled_at).toLocaleString('fr-FR')}
                      </p>
                      <div className="grid grid-cols-3 gap-1">
                        {[
                          { id: 'scheduled', lbl: 'Planifiée' },
                          { id: 'in_progress', lbl: 'En atelier' },
                          { id: 'completed', lbl: 'Terminée ' },
                        ].map((st) => (
                          <button
                            key={st.id}
                            type="button"
                            onClick={async () => {
                              await fetch(`${apiUrl}/api/v1/maintenance/${m.id}`, {
                                method: 'PUT',
                                headers: headers(),
                                body: JSON.stringify({
                                  status: st.id,
                                  completed_at: st.id === 'completed' ? new Date().toISOString() : null,
                                }),
                              });
                              load();
                            }}
                            className={`py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                              m.status === st.id ? 'bg-emerald-500 text-slate-950' : 'bg-slate-900 text-slate-400'
                            }`}
                          >
                            {st.lbl}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                  {filteredLogs.length === 0 && !loading && (
                    <p className="text-center text-slate-500 py-6">Aucune intervention enregistrée.</p>
                  )}
                </>
              )}
            </>
          );
        })()}

        {/* ── GPSWOX+ RÉVISION SYSTEM (ODOMÈTRE / HEURES MOTEUR / JOURNÉES) ── */}
        {sub === 'revision' && (() => {
          const totalRev = revisionsData.length;
          const expCnt = revisionsData.filter((r) => r.status === 'expired').length;
          const remCnt = revisionsData.filter((r) => r.status === 'reminder').length;
          const okCnt = revisionsData.filter((r) => r.status === 'ok').length;
          const visibleRevs =
            revFilter === 'urgent'
              ? revisionsData.filter((r) => r.status === 'expired' || r.status === 'reminder')
              : revisionsData;

          const exportRevisionsPdf = () => {
            const w = window.open('', '_blank', 'width=860,height=900');
            if (!w) return;
            const rowsHtml = visibleRevs
              .map(
                (r) => `<tr>
                  <td><strong>${r.name}</strong><br/><small style="color:#64748b">${r.vehicle_name || '-'}</small></td>
                  <td>${r.expiration_by === 'odometer' ? 'Odomètre' : r.expiration_by === 'engine_hours' ? 'Heures moteur' : 'Journées'}</td>
                  <td>${r.interval_value} ${r.unit}</td>
                  <td style="font-weight:800;color:${r.status === 'expired' ? '#be123c' : r.status === 'reminder' ? '#b45309' : '#047857'}">${r.remaining} ${r.unit}</td>
                  <td>${r.auto_renew ? 'Oui' : 'Non'}</td>
                  <td>${r.description || '-'}</td>
                </tr>`,
              )
              .join('');
            w.document.write(`<!doctype html><html><head><meta charset="utf-8"/><title>Carnet Révisions SFTMGPS</title>
              <style>body{font-family:Inter,Arial,sans-serif;padding:28px;color:#0f172a}.hdr{border-bottom:3px solid #10b981;padding-bottom:12px;margin-bottom:16px}table{width:100%;border-collapse:collapse;font-size:12px}th{background:#0f172a;color:#fff;padding:8px;text-align:left}td{padding:8px;border-bottom:1px solid #e2e8f0}</style></head><body>
              <div class="hdr"><h2>SFTMGPS • Carnet de Révisions Flotte</h2><p>Généré le ${new Date().toLocaleString('fr-FR')}</p></div>
              <table><thead><tr><th>Révision / Véhicule</th><th>Mode</th><th>Intervalle</th><th>Restant</th><th>Auto-Renouv.</th><th>Description</th></tr></thead>
              <tbody>${rowsHtml || '<tr><td colspan="6">Aucune révision</td></tr>'}</tbody></table>
              <script>setTimeout(()=>window.print(),300);</script></body></html>`);
            w.document.close();
          };

          return (
            <div className="space-y-3">
              {/* KPI Summary */}
              <div className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-widest text-emerald-300">
                      Suivi des Révisions
                    </span>
                    <h4 className="text-xs font-semibold text-white">Révisions &amp; Rappels Automatiques</h4>
                  </div>
                  <button
                    type="button"
                    onClick={exportRevisionsPdf}
                    className="px-2.5 py-1 rounded-xl bg-white/10 hover:bg-emerald-500 hover:text-slate-950 text-emerald-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Printer className="w-3 h-3" /> PDF
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-1.5 text-center text-[11px]">
                  <div className="p-1.5 rounded-xl bg-slate-950/80">
                    <span className="text-slate-400 block text-[11px]">Total</span>
                    <strong className="text-white">{totalRev}</strong>
                  </div>
                  <div className="p-1.5 rounded-xl bg-slate-950/80">
                    <span className="text-slate-400 block text-[11px]">À jour</span>
                    <strong className="text-emerald-300">{okCnt}</strong>
                  </div>
                  <div className="p-1.5 rounded-xl bg-slate-950/80">
                    <span className="text-slate-400 block text-[11px]">Rappel</span>
                    <strong className="text-amber-300">{remCnt}</strong>
                  </div>
                  <div className="p-1.5 rounded-xl bg-slate-950/80">
                    <span className="text-slate-400 block text-[11px]">Expirées</span>
                    <strong className="text-rose-400">{expCnt}</strong>
                  </div>
                </div>
              </div>

              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setRevFilter(revFilter === 'all' ? 'urgent' : 'all')}
                  className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/[0.1] text-[11px] font-bold text-slate-200 cursor-pointer"
                >
                  {revFilter === 'all' ? 'Voir Urgentes' : 'Voir Toutes'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowForm(!showForm)}
                  className="flex-1 py-2 rounded-xl bg-rose-600 text-white font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Ajouter une révision
                </button>
              </div>

              {showForm && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const r = await fetch(`${base}/revisions`, {
                      method: 'POST',
                      headers: headers(),
                      body: JSON.stringify(revForm),
                    });
                    if (r.ok) {
                      setShowForm(false);
                      setRevForm({ ...revForm, name: '', description: '' });
                      say('Révision enregistrée !');
                      load();
                    }
                  }}
                  className="p-3 rounded-2xl bg-slate-950/95 border border-rose-400/30 space-y-2 text-[11px]"
                >
                  <div className="flex flex-wrap gap-1">
                    {['Vidange Moteur', 'Filtres', 'Plaquettes Freins', 'Courroie', 'Pneus'].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setRevForm({ ...revForm, name: preset })}
                        className="px-2 py-0.5 rounded-lg bg-white/[0.07] hover:bg-emerald-500/25 text-[11px] text-slate-200 cursor-pointer"
                      >
                        + {preset}
                      </button>
                    ))}
                  </div>

                  <select
                    required
                    value={revForm.vehicle_id}
                    onChange={async (e) => {
                      const vid = e.target.value;
                      setRevForm((prev) => ({ ...prev, vehicle_id: vid }));
                      if (vid) {
                        const rc = await fetch(`${base}/revisions/counters/${vid}`, { headers: headers() }).catch(() => null);
                        if (rc && rc.ok) {
                          const c = await rc.json();
                          setRevForm((prev) => ({
                            ...prev,
                            vehicle_id: vid,
                            current_odometer: String(c.odometer ?? 0),
                            current_engine_hours: String(c.engineHours ?? 0),
                          }));
                        }
                      }
                    }}
                    className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-slate-100"
                  >
                    <option value="">-- Sélectionner Véhicule --</option>
                    {vehiclesList.map((v) => (
                      <option key={v.vehicleId} value={v.vehicleId}>
                        {v.name}
                      </option>
                    ))}
                  </select>

                  <div>
                    <label className="text-[11px] text-slate-400 block mb-0.5">Nom :</label>
                    <input
                      required
                      value={revForm.name}
                      onChange={(e) => setRevForm({ ...revForm, name: e.target.value })}
                      placeholder="Ex: Vidange 10 000 km"
                      className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-slate-100"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <div>
                      <label className="text-[11px] text-slate-400 block mb-0.5">Expiration par :</label>
                      <select
                        value={revForm.expiration_by}
                        onChange={(e) => {
                          const mode = e.target.value as 'odometer' | 'engine_hours' | 'days';
                          setRevForm({
                            ...revForm,
                            expiration_by: mode,
                            interval_value: mode === 'odometer' ? '10000' : mode === 'engine_hours' ? '250' : '90',
                            reminder_left: mode === 'odometer' ? '500' : mode === 'engine_hours' ? '20' : '15',
                          });
                        }}
                        className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                      >
                        <option value="odometer">Odomètre (km)</option>
                        <option value="engine_hours">Heures moteur (h)</option>
                        <option value="days">Journées (j)</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-400 block mb-0.5">
                        Intervalle ({revForm.expiration_by === 'odometer' ? 'km' : revForm.expiration_by === 'engine_hours' ? 'h' : 'j'}) :
                      </label>
                      <input
                        type="number"
                        required
                        min={1}
                        value={revForm.interval_value}
                        onChange={(e) => setRevForm({ ...revForm, interval_value: e.target.value })}
                        className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] text-slate-400 block mb-0.5">
                      Créer un rappel lorsqu&apos;il reste ({revForm.expiration_by === 'odometer' ? 'km' : revForm.expiration_by === 'engine_hours' ? 'h' : 'jours'}) :
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={revForm.reminder_left}
                      onChange={(e) => setRevForm({ ...revForm, reminder_left: e.target.value })}
                      className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-slate-100"
                    />
                  </div>

                  <label className="flex items-center gap-2 text-slate-200 cursor-pointer py-0.5">
                    <input
                      type="checkbox"
                      checked={revForm.auto_renew}
                      onChange={(e) => setRevForm({ ...revForm, auto_renew: e.target.checked })}
                    />
                    <span>Renouveler après l&apos;expiration</span>
                  </label>

                  <div className="grid grid-cols-2 gap-1.5">
                    <div>
                      <label className="text-[11px] text-slate-400 block mb-0.5">Odomètre :</label>
                      <input
                        type="number"
                        value={revForm.current_odometer}
                        onChange={(e) => setRevForm({ ...revForm, current_odometer: e.target.value })}
                        placeholder="0"
                        className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100 font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-400 block mb-0.5">Heures moteur actuels :</label>
                      <input
                        type="number"
                        step="0.1"
                        value={revForm.current_engine_hours}
                        onChange={(e) => setRevForm({ ...revForm, current_engine_hours: e.target.value })}
                        placeholder="0"
                        className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100 font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] text-slate-400 block mb-0.5">Description :</label>
                    <input
                      value={revForm.description}
                      onChange={(e) => setRevForm({ ...revForm, description: e.target.value })}
                      placeholder="Ex: Huile 5W30 + Filtre à huile"
                      className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-slate-100"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 items-end">
                    <div>
                      <label className="text-[11px] text-slate-400 block mb-0.5">E-mail :</label>
                      <input
                        type="email"
                        value={revForm.notify_email}
                        onChange={(e) => setRevForm({ ...revForm, notify_email: e.target.value })}
                        placeholder="atelier@flotte.ma"
                        className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                      />
                    </div>
                    <label className="flex items-center justify-between px-2 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-400/25 text-[11px] text-emerald-200 cursor-pointer">
                      <span>WhatsApp Auto</span>
                      <input
                        type="checkbox"
                        checked={revForm.notify_whatsapp}
                        onChange={(e) => setRevForm({ ...revForm, notify_whatsapp: e.target.checked })}
                      />
                    </label>
                  </div>

                  <div className="flex gap-1.5 pt-1">
                    <button type="submit" className="flex-1 py-2 rounded-xl bg-rose-500 text-white font-semibold cursor-pointer">
                      Enregistrer
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowForm(false)}
                      className="px-3 py-2 rounded-xl bg-white/10 text-slate-300 font-bold cursor-pointer"
                    >
                      Annuler
                    </button>
                  </div>
                </form>
              )}

              {visibleRevs.length === 0 ? (
                <div className="p-6 text-center rounded-2xl bg-white/[0.02] border border-white/[0.06] text-xs text-slate-400">
                  Aucune révision configurée. Cliquez sur <strong>Ajouter une révision</strong>.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {visibleRevs.map((r: any) => (
                  <div
                    key={r.id}
                    className={`p-3 rounded-2xl border space-y-2 ${
                      r.status === 'expired'
                        ? 'bg-rose-500/10 border-rose-400/35'
                        : r.status === 'reminder'
                          ? 'bg-amber-500/10 border-amber-400/35'
                          : 'bg-white/[0.03] border-white/[0.09]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-bold text-white truncate">{r.name}</p>
                        <p className="text-[11px] text-emerald-400">
                          {r.vehicle_name} • {r.expiration_by === 'odometer' ? 'Odomètre' : r.expiration_by === 'engine_hours' ? 'Heures moteur' : 'Journées'} ({r.interval_value} {r.unit})
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${
                          r.status === 'expired'
                            ? 'bg-rose-500/25 text-rose-200'
                            : r.status === 'reminder'
                              ? 'bg-amber-500/25 text-amber-200'
                              : 'bg-emerald-500/20 text-emerald-300'
                        }`}
                      >
                        {r.remaining <= 0 ? `Expirée (${r.remaining} ${r.unit})` : `Reste ${r.remaining} ${r.unit}`}
                      </span>
                    </div>

                    <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden border border-white/[0.06]">
                      <div
                        className={`h-full rounded-full transition-all ${
                          r.status === 'expired' ? 'bg-rose-500' : r.status === 'reminder' ? 'bg-amber-400' : 'bg-emerald-400'
                        }`}
                        style={{ width: `${r.progressPct}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>
                        Actuel: {r.expiration_by === 'engine_hours' ? `${r.liveEngineHours} h` : `${r.liveOdometer} km`}
                        {r.auto_renew ? ' • Auto-Renouv.' : ''}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => act(`/revisions/${r.id}/renew`, 'PUT', 'Révision renouvelée !')}
                          className="px-2 py-0.5 rounded-lg bg-emerald-500/20 text-emerald-200 font-bold cursor-pointer"
                        >
                          Renouveler
                        </button>
                        <button
                          type="button"
                          onClick={() => act(`/revisions/${r.id}`, 'DELETE', 'Révision supprimée.')}
                          className="text-slate-500 hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
                </div>
              )}
            </div>
          );
        })()}

        {/* ── GPS DEVICE ACTIVATION, PROTOCOLS & COMMAND TEMPLATES ── */}
        {sub === 'activation' && (() => {
          const serverIp = '212.56.41.133';
          const serverPort = '5001';
          const pass = activationPass || '123456';
          const apn = activationApn || 'internet.iam.ma';

          const protocols: Record<
            string,
            {
              brand: string;
              models: string;
              protocol: string;
              port: string;
              commands: { cmd: string; desc: string }[];
            }
          > = {
            coban: {
              brand: 'Coban',
              models: '303F, GPS10X Series (103A/B), GPS30X Series (303G/H)',
              protocol: 'H02 / TK103 (ASCII)',
              port: '5001',
              commands: [
                { cmd: `reset${pass}`, desc: 'Réinitialise le boîtier GPS aux paramètres d’usine (Redémarrage).' },
                { cmd: `begin${pass}`, desc: 'Initialise et active le boîtier avec le mot de passe par défaut.' },
                { cmd: `timezone${pass} 0`, desc: 'Règle le fuseau horaire du tracker sur UTC+0 (Heure Maroc / GMT).' },
                { cmd: `apn${pass} ${apn}`, desc: 'Configure l’APN internet de la carte SIM (IAM / Orange / Inwi).' },
                { cmd: `adminip${pass} ${serverIp} ${serverPort}`, desc: 'Pointe le boîtier vers le serveur Contabo SFTMGPS (IP + Port 5001).' },
                { cmd: `gprs${pass}`, desc: 'Bascule le tracker du mode SMS vers le mode GPRS (Temps Réel Internet).' },
                { cmd: `fix030s***n${pass}`, desc: 'Envoie la position GPS toutes les 30 secondes en continu.' },
                { cmd: `stop${pass}`, desc: 'Coupe le relais moteur / pompe à carburant (Immobilisation).' },
                { cmd: `resume${pass}`, desc: 'Rétablit le circuit moteur pour autoriser le démarrage.' },
              ],
            },
            concox: {
              brand: 'Concox / Jimi IoT',
              models: 'GT06N, WeTrack2, ET200, JM-VL03, AT4, CRX1',
              protocol: 'GT06 (Binary 0x78 0x78)',
              port: '5001',
              commands: [
                { cmd: `FACTORY#`, desc: 'Restaure les réglages d’usine du boîtier Concox.' },
                { cmd: `APN,${apn}#`, desc: 'Configure l’APN GPRS de votre opérateur SIM.' },
                { cmd: `SERVER,0,${serverIp},${serverPort},0#`, desc: 'Connecte le boîtier à l’IP SFTMGPS et au port TCP 5001.' },
                { cmd: `GMT,E,0,0#`, desc: 'Synchronise l’horloge interne sur UTC+0.' },
                { cmd: `TIMER,15#`, desc: 'Intervalle d’envoi GPS : toutes les 15 secondes quand le contact est ON.' },
                { cmd: `RELAY,1#`, desc: 'Coupe le moteur à distance via le relais de sécurité.' },
                { cmd: `RELAY,0#`, desc: 'Rétablit l’alimentation moteur à distance.' },
                { cmd: `STATUS#`, desc: 'Demande l’état complet (GSM, GPS, Batterie, ACC, Relais).' },
              ],
            },
            teltonika: {
              brand: 'Teltonika Telematics',
              models: 'FMB920, FMB120, FMC130, FMM130, FMB003, FMB640',
              protocol: 'Teltonika Codec 8 / 8 Extended / Codec 12',
              port: '5001',
              commands: [
                { cmd: ` setparam 2001:${apn}`, desc: 'Configure l’APN SIM (Note : 2 espaces au début si sans login SMS).' },
                { cmd: ` setparam 2004:${serverIp}`, desc: 'Définit l’IP du serveur SFTMGPS (212.56.41.133).' },
                { cmd: ` setparam 2005:${serverPort}`, desc: 'Définit le port TCP du serveur SFTMGPS (5001).' },
                { cmd: ` setparam 2006:0`, desc: 'Sélectionne le protocole TCP (0 = TCP, 1 = UDP).' },
                { cmd: ` getinfo`, desc: 'Retourne les infos système (IMEI, Firmware, GPS Fix, GPRS).' },
                { cmd: ` setdigout 1`, desc: 'Active la sortie digitale DOUT1 (Coupure moteur).' },
                { cmd: ` setdigout 0`, desc: 'Désactive DOUT1 (Rétablissement moteur).' },
                { cmd: ` cpureset`, desc: 'Redémarre le processeur du boîtier Teltonika.' },
              ],
            },
            sinotrack: {
              brand: 'Sinotrack',
              models: 'ST-901, ST-901L, ST-902, ST-906, ST-907',
              protocol: 'H02 / GT06 (Auto-détecté)',
              port: '5001',
              commands: [
                { cmd: `RESET`, desc: 'Réinitialisation usine du tracker Sinotrack (mot de passe 0000).' },
                { cmd: `8030000 ${apn}`, desc: 'Configure l’APN de la carte SIM (mot de passe 0000).' },
                { cmd: `8040000 ${serverIp} ${serverPort}`, desc: 'Pointe le boîtier vers le serveur SFTMGPS (212.56.41.133:5001).' },
                { cmd: `7100000`, desc: 'Bascule le tracker en mode GPRS permanent.' },
                { cmd: `8050000 15`, desc: 'Envoie la position toutes les 15 secondes en mouvement.' },
                { cmd: `9400000`, desc: 'Coupe l’alimentation moteur (modèles avec relais).' },
                { cmd: `9410000`, desc: 'Rétablit l’alimentation moteur.' },
                { cmd: `RCONF`, desc: 'Affiche toute la configuration actuelle par SMS.' },
              ],
            },
            queclink: {
              brand: 'Queclink',
              models: 'GV500, GV300, GL300, GV55, GV75',
              protocol: 'Queclink +RESP:GT (ASCII)',
              port: '5001',
              commands: [
                { cmd: `AT+GTBSI=gv500,${apn},,,0,,,,FFFF$`, desc: 'Configure l’APN GPRS de la carte SIM.' },
                { cmd: `AT+GTSRI=gv500,3,,1,${serverIp},${serverPort},,0,0,,,FFFF$`, desc: 'Configure l’IP et le port 5001 du serveur SFTMGPS en TCP.' },
                { cmd: `AT+GTFRI=gv500,1,1,,,0000,0000,30,30,30,30,FFFF$`, desc: 'Fréquence d’envoi GPS toutes les 30 secondes.' },
                { cmd: `AT+GTOUT=gv500,1,,,0,0,0,0,0,0,0,FFFF$`, desc: 'Active la sortie relais (Coupure moteur).' },
                { cmd: `AT+GTOUT=gv500,0,,,0,0,0,0,0,0,0,FFFF$`, desc: 'Désactive la sortie relais (Rétablissement moteur).' },
              ],
            },
            suntech: {
              brand: 'Suntech',
              models: 'ST310U, ST300, SA200, ST4310, ST4300',
              protocol: 'Suntech ASCII (SA200/ST300)',
              port: '5001',
              commands: [
                { cmd: `SA200CMD;0000000000;02;Enable1`, desc: 'Active la sortie 1 (Immobilisation moteur).' },
                { cmd: `SA200CMD;0000000000;02;Disable1`, desc: 'Désactive la sortie 1 (Rétablissement moteur).' },
                { cmd: `SA200NTW;0000000000;02;1;${apn};;;${serverIp};${serverPort};;;;`, desc: 'Configure l’APN, l’IP SFTMGPS et le port 5001.' },
                { cmd: `SA200CMD;0000000000;02;Reboot`, desc: 'Redémarre le boîtier Suntech.' },
              ],
            },
            meitrack: {
              brand: 'Meitrack',
              models: 'MVT380, T366, T1, T333, MT90',
              protocol: 'Meitrack $$ (ASCII)',
              port: '5001',
              commands: [
                { cmd: `0000,A21,1,${serverIp},${serverPort},${apn},,`, desc: 'Configure serveur TCP (212.56.41.133:5001) et APN SIM.' },
                { cmd: `0000,A12,2,0`, desc: 'Active l’intervalle d’envoi GPRS automatique (toutes les 20s).' },
                { cmd: `0000,C01,0,12222`, desc: 'Active la sortie 1 (Coupure moteur sécurisée).' },
                { cmd: `0000,C01,0,02222`, desc: 'Désactive la sortie 1 (Rétablissement moteur).' },
                { cmd: `0000,F11`, desc: 'Redémarre le boîtier Meitrack.' },
              ],
            },
            tkstar: {
              brand: 'TKSTAR / Watch / Wonlex',
              models: 'TK905, TK915, TK906, Wonlex Q50',
              protocol: 'Watch [3G*/SG*] / H02',
              port: '5001',
              commands: [
                { cmd: `apn${pass} ${apn}`, desc: 'Configure l’APN SIM sur TKSTAR.' },
                { cmd: `adminip${pass} ${serverIp} ${serverPort}`, desc: 'Connecte le boîtier à 212.56.41.133:5001.' },
                { cmd: `gprs${pass}`, desc: 'Active le mode de suivi GPRS.' },
                { cmd: `pw,123456,ip,${serverIp},${serverPort}#`, desc: 'Format alternatif pour montres/traceurs Watch [3G*].' },
                { cmd: `pw,123456,upload,30#`, desc: 'Règle l’envoi toutes les 30 secondes.' },
              ],
            },
            wanway: {
              brand: 'Wanway / EV02',
              models: 'S20, G19, EV02, GS10',
              protocol: 'GT06 Binary',
              port: '5001',
              commands: [
                { cmd: `SERVER,0,${serverIp},${serverPort},0#`, desc: 'Configure le serveur Contabo SFTMGPS.' },
                { cmd: `APN,${apn}#`, desc: 'Configure l’APN SIM.' },
                { cmd: `TIMER,20,300#`, desc: 'Envoi toutes les 20s en marche, 300s à l’arrêt.' },
                { cmd: `RELAY,1#`, desc: 'Coupure moteur à distance.' },
                { cmd: `RELAY,0#`, desc: 'Rétablissement moteur.' },
              ],
            },
            ruptela: {
              brand: 'Ruptela (Poids Lourds / CANBUS)',
              models: 'FM-Eco4, FM-Pro4, FM-Tco4, Trace5',
              protocol: 'Ruptela Binary + CANBUS',
              port: '5001',
              commands: [
                { cmd: `${pass} setcfg 100 ${serverIp}:${serverPort}`, desc: 'Configure l’adresse IP et le port du serveur.' },
                { cmd: `${pass} setcfg 10 ${apn}`, desc: 'Configure l’APN opérateur SIM.' },
                { cmd: `${pass} getstatus`, desc: 'Vérifie le statut GSM, GPS et CANBUS.' },
                { cmd: `${pass} setio 1,1`, desc: 'Active la sortie 1 (Immobilisation).' },
                { cmd: `${pass} reset`, desc: 'Redémarre le boîtier Ruptela.' },
              ],
            },
            jt808: {
              brand: 'JT/T 808 & Dashcam 4G',
              models: 'Jimi JC400, JC450, Howen, Streamax MDVR',
              protocol: 'JT/T 808 Binary + JT1078 Vidéo',
              port: '5001',
              commands: [
                { cmd: `SERVER,0,${serverIp},${serverPort},0#`, desc: 'Pointe la caméra/boîtier JT808 vers 212.56.41.133:5001.' },
                { cmd: `APN,${apn}#`, desc: 'Configure l’APN 4G de la SIM.' },
                { cmd: `RTMP,ON,rtsp://${serverIp}:8554/cam1#`, desc: 'Active le flux vidéo RTSP vers MediaMTX.' },
              ],
            },
            xexun: {
              brand: 'Xexun / TK102-2',
              models: 'TK102-2, XT009, TK201',
              protocol: 'Xexun NMEA $GPRMC',
              port: '5001',
              commands: [
                { cmd: `adminip${pass} ${serverIp} ${serverPort}`, desc: 'Connecte le tracker au serveur SFTMGPS.' },
                { cmd: `apn${pass} ${apn}`, desc: 'Configure l’APN.' },
                { cmd: `gprs${pass}`, desc: 'Bascule en mode GPRS.' },
                { cmd: `fix030s***n${pass}`, desc: 'Envoi continu toutes les 30 secondes.' },
              ],
            },
            osmand: {
              brand: 'OsmAnd / Traccar Client',
              models: 'Smartphone Android / iOS',
              protocol: 'OsmAnd HTTP',
              port: '6012 (ou 5001)',
              commands: [
                { cmd: `http://${serverIp}:6012/?id=IMEI_MOBILE`, desc: 'URL Serveur (Port dédié 6012) pour Traccar Client / OsmAnd.' },
              ],
            },
            wialon_ips: {
              brand: 'Wialon IPS v2.0 (Universel)',
              models: '500+ modèles (Navtelecom, Arnavi, BCE, Omnicomm)',
              protocol: 'Wialon IPS v2.0 ASCII (#L#/#D#) + Multi-Capteurs',
              port: '6013 (ou 5001)',
              commands: [
                { cmd: `SERVER ${serverIp}:6013`, desc: 'Port dédié Wialon IPS v2.0 (Carburant LLS, Temp, OBD, iButton).' },
                { cmd: `APN ${apn}`, desc: 'Configure l’APN SIM opérateur.' },
              ],
            },
            galileosky: {
              brand: 'GalileoSky (Poids Lourds / CANBUS)',
              models: 'GalileoSky 7x, Base Block, Pro, 10x',
              protocol: 'GalileoSky Binary TLV + J1939 + LLS',
              port: '6014 (ou 5001)',
              commands: [
                { cmd: `Serverip 0,${serverIp},6014`, desc: 'Connecte GalileoSky au port dédié 6014 (CANBUS, LLS, iButton).' },
                { cmd: `APN ${apn}`, desc: 'Configure l’APN SIM.' },
                { cmd: `Reset`, desc: 'Redémarre le boîtier GalileoSky.' },
              ],
            },
            eelink: {
              brand: 'Eelink (Chaîne Froid & Flotte)',
              models: 'TK119, GPT12, K9, GPT45',
              protocol: 'Eelink Binary 0x67 0x67 + Température',
              port: '6015 (ou 5001)',
              commands: [
                { cmd: `SERVER,${serverIp},6015#`, desc: 'Pointe le boîtier Eelink vers le port dédié 6015.' },
                { cmd: `APN,${apn}#`, desc: 'Configure l’APN opérateur.' },
                { cmd: `TIMER,20#`, desc: 'Intervalle d’envoi GPS 20 secondes.' },
              ],
            },
            topflytech: {
              brand: 'Topflytech (BLE Temp & Carburant)',
              models: 'TLW1, TLD1, TLP1, TLD2-D (OBD)',
              protocol: 'Topflytech Binary 0x25/0x27 + Capteurs BLE',
              port: '6016 (ou 5001)',
              commands: [
                { cmd: `IP,0000,${serverIp},6016#`, desc: 'Configure l’IP et le port dédié 6016 Topflytech.' },
                { cmd: `APN,0000,${apn}#`, desc: 'Configure l’APN SIM.' },
                { cmd: `TIMER,0000,20:300:0:0#`, desc: 'Envoi 20s en marche / 300s à l’arrêt.' },
              ],
            },
            calamp: {
              brand: 'CalAmp (Enterprise / OBD-II)',
              models: 'LMU-2600, LMU-3030, LMU-4200, TTU',
              protocol: 'CalAmp LMDirect Binary 0x83',
              port: '6017 (ou 5001)',
              commands: [
                { cmd: `!RP,2319,0,${serverIp}`, desc: 'Configure l’adresse IP du serveur CalAmp.' },
                { cmd: `!RP,769,0,6017`, desc: 'Configure le port dédié 6017.' },
                { cmd: `!RP,2306,0,${apn}`, desc: 'Configure l’APN opérateur.' },
              ],
            },
            atrack: {
              brand: 'Atrack (OBD-II & CANBUS)',
              models: 'AK7V, AX11, AL11, AS11',
              protocol: 'Atrack ASCII @P + OBD-II',
              port: '6018 (ou 5001)',
              commands: [
                { cmd: `AT$GPRS=1,"${apn}","","","${serverIp}",6018,1,3,30,1,0`, desc: 'Configure APN et port dédié 6018 Atrack.' },
                { cmd: `AT$TRAC=1,20,0,0,0,0,0`, desc: 'Envoi GPS toutes les 20 secondes.' },
              ],
            },
            gosafe: {
              brand: 'Gosafe (OBD & Carburant)',
              models: 'G1C, G6S, G797, G3S',
              protocol: 'Gosafe ASCII *GS',
              port: '6019 (ou 5001)',
              commands: [
                { cmd: `*GS02,35418804,SVR:${serverIp};6019;1#`, desc: 'Connecte Gosafe au port dédié 6019.' },
                { cmd: `*GS02,35418804,APN:${apn};;#`, desc: 'Configure l’APN SIM.' },
              ],
            },
            startek: {
              brand: 'Startek (Maroc / Europe)',
              models: 'VT200, VT900, VT100L, VT1000',
              protocol: 'Startek ASCII && + Carburant/Temp/RFID',
              port: '6020 (ou 5001)',
              commands: [
                { cmd: `0000,101,${serverIp},6020`, desc: 'Pointe Startek vers le port dédié 6020.' },
                { cmd: `0000,102,${apn},,`, desc: 'Configure l’APN SIM.' },
                { cmd: `0000,105,20`, desc: 'Intervalle d’envoi GPS 20 secondes.' },
              ],
            },
            fifotrack: {
              brand: 'Fifotrack (Afrique du Nord / Fuel)',
              models: 'A300, A500, S20, Q2',
              protocol: 'Fifotrack ASCII $$ A00 + Ultrason/Temp/RFID',
              port: '6021 (ou 5001)',
              commands: [
                { cmd: `000000,B01,${serverIp},6021`, desc: 'Configure le serveur et le port dédié 6021.' },
                { cmd: `000000,B02,${apn},,`, desc: 'Configure l’APN SIM.' },
                { cmd: `000000,B03,20`, desc: 'Envoi continu toutes les 20s.' },
              ],
            },
            totem: {
              brand: 'TotemTech (AT07 / AT09)',
              models: 'AT07, AT09, AT05',
              protocol: 'TotemTech ASCII $$ |AA|',
              port: '6022 (ou 5001)',
              commands: [
                { cmd: `*000000,011,${apn},,,${serverIp},6022#`, desc: 'Configure APN et port dédié 6022 TotemTech.' },
                { cmd: `*000000,018,20,300#`, desc: 'Envoi 20s en marche / 300s à l’arrêt.' },
              ],
            },
          };

          const cur = protocols[activationBrand] || protocols.coban;
          const filteredBrands = Object.entries(protocols).filter(([k, info]) => {
            const q = activationSearch.trim().toLowerCase();
            if (!q) return true;
            return (
              k.toLowerCase().includes(q) ||
              info.brand.toLowerCase().includes(q) ||
              info.protocol.toLowerCase().includes(q) ||
              info.models.toLowerCase().includes(q)
            );
          });
          const doneCount = cur.commands.filter((_, i) => activationChecked[`${activationBrand}_${i}`]).length;
          const progressPct = cur.commands.length ? Math.round((doneCount / cur.commands.length) * 100) : 0;

          const sendAllSmsSequence = async () => {
            if (!activationSimPhone.trim()) return say('Saisissez d’abord le numéro SIM du boîtier.');
            setSendingBatchSms(true);
            let okCount = 0;
            try {
              for (let i = 0; i < cur.commands.length; i++) {
                const c = cur.commands[i];
                const r = await fetch(`${base}/test-sms`, {
                  method: 'POST',
                  headers: headers(),
                  body: JSON.stringify({ phone: activationSimPhone.trim(), message: c.cmd }),
                });
                const d = await r.json().catch(() => ({}));
                if (r.ok && d.sent) {
                  okCount++;
                  setActivationChecked((prev) => ({ ...prev, [`${activationBrand}_${i}`]: true }));
                }
                if (i < cur.commands.length - 1) {
                  await new Promise((res) => setTimeout(res, 1200));
                }
              }
              say(`Séquence terminée : ${okCount}/${cur.commands.length} SMS envoyés !`);
            } finally {
              setSendingBatchSms(false);
            }
          };

          const printActivationSheet = () => {
            const w = window.open('', '_blank', 'width=820,height=740');
            if (!w) return;
            w.document.write(`<!doctype html><html><head><meta charset="utf-8"/><title>Fiche Activation ${cur.brand} • SFTMGPS</title>
              <style>
                body{font-family:Inter,Arial,sans-serif;padding:24px;color:#0f172a}
                .hdr{background:#0f172a;color:#fff;padding:16px 20px;border-radius:12px;margin-bottom:16px}
                .hdr h1{margin:0;font-size:18px}
                .hdr p{margin:4px 0 0;font-size:11px;color:#94a3b8}
                table{width:100%;border-collapse:collapse;font-size:11px}
                th{background:#f1f5f9;text-align:left;padding:8px;border:1px solid #cbd5e1}
                td{padding:8px;border:1px solid #cbd5e1}
                code{font-family:monospace;font-weight:700;color:#0e7490}
              </style></head><body>
              <div class="hdr">
                <h1>SFTMGPS • Fiche d'Activation SMS — ${cur.brand}</h1>
                <p>Serveur : ${serverIp}:${serverPort} • Protocole : ${cur.protocol} • APN : ${apn} • Intervalle : ${activationInterval}s</p>
              </div>
              <p style="font-size:11px"><strong>Modèles compatibles :</strong> ${cur.models}</p>
              <table>
                <thead><tr><th>#</th><th>Commande SMS à envoyer</th><th>Explication</th></tr></thead>
                <tbody>${cur.commands.map((c, i) => `<tr><td>${i + 1}</td><td><code>${c.cmd}</code></td><td>${c.desc}</td></tr>`).join('')}</tbody>
              </table>
              <script>setTimeout(()=>window.print(),300);</script></body></html>`);
            w.document.close();
          };

          return (
            <div className="space-y-4">
              {/* Top Server & Port Architecture Strip */}
              <div className="p-4 rounded-2xl bg-[#111827] border border-emerald-500/30 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                    <span className="text-xs font-semibold text-white">Serveur GPS SFTMGPS (Contabo)</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 text-[11px] font-medium">
                      {universalProtocols?.total || 268} Protocoles Actifs
                    </span>
                  </div>
                  <p className="text-xs font-mono text-slate-300">
                    IP : <strong className="text-white">{serverIp}</strong> • Port Universel :{' '}
                    <strong className="text-emerald-400">{serverPort}</strong> • Ports Dédiés :{' '}
                    <strong className="text-slate-200">6001–6022</strong> &amp;{' '}
                    <strong className="text-slate-200">{universalProtocols?.portRange || '7001–7269'}</strong>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(`${serverIp}:${cur.port.split(' ')[0] || serverPort}`);
                      say(`Serveur copié : ${serverIp}:${cur.port.split(' ')[0] || serverPort}`);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-slate-200 text-xs font-medium cursor-pointer"
                  >
                    Copier IP:Port
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const msg =
                        `*Activation GPS SFTMGPS — ${cur.brand}*\n` +
                        `Serveur: ${serverIp} | Port: ${cur.port}\n` +
                        `APN: ${apn}\n\n` +
                        cur.commands.map((c, i) => `${i + 1}. ${c.cmd}`).join('\n');
                      window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-xs font-medium cursor-pointer"
                  >
                    Partager WhatsApp
                  </button>
                  <button
                    type="button"
                    onClick={printActivationSheet}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    Fiche PDF
                  </button>
                </div>
              </div>

              {/* Wide 2-Column Provisioning Studio */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                {/* LEFT COLUMN: Brands + 268 Universal Custom Port Directory */}
                <div className="lg:col-span-5 space-y-4">
                  {/* Manufacturer Selector */}
                  <div className="p-3.5 rounded-2xl bg-[#111827] border border-white/[0.08] space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-white">
                        Modèles SMS Préconfigurés ({filteredBrands.length}/{Object.keys(protocols).length})
                      </label>
                    </div>
                    <input
                      value={activationSearch}
                      onChange={(e) => setActivationSearch(e.target.value)}
                      placeholder="Rechercher fabricant (Teltonika, Concox, Ruptela, GalileoSky...)"
                      className="w-full bg-slate-950 border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-emerald-500/50"
                    />
                    <div className="grid grid-cols-2 gap-1.5 max-h-60 overflow-y-auto pr-1">
                      {filteredBrands.map(([k, info]) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setActivationBrand(k)}
                          className={`p-2.5 rounded-xl border text-left cursor-pointer transition-colors ${
                            activationBrand === k
                              ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-200'
                              : 'bg-slate-950/60 border-white/[0.08] text-slate-300 hover:border-white/20'
                          }`}
                        >
                          <span className="block font-semibold text-xs truncate">{info.brand}</span>
                          <span className="text-[11px] text-slate-400 truncate block">Port {info.port}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 268 Universal Protocol & Custom Port Directory */}
                  <div className="p-3.5 rounded-2xl bg-[#111827] border border-white/[0.08] space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-white">
                          Annuaire Universel ({universalProtocols?.total || 268} Protocoles)
                        </p>
                        <p className="text-[11px] text-slate-400">
                          Ports personnalisés SFTMGPS ({universalProtocols?.portRange || '7001-7269'})
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 text-[11px] font-medium">
                        Actif
                      </span>
                    </div>

                    <input
                      value={universalProtoQuery}
                      onChange={(e) => setUniversalProtoQuery(e.target.value)}
                      placeholder="Rechercher parmi les 268 protocoles ou port (ex: 7225, navtelecom...)"
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/[0.1] text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-emerald-500/50"
                    />

                    <div className="max-h-56 overflow-y-auto space-y-1 pr-1">
                      {(universalProtocols?.protocols || [])
                        .filter((p) => {
                          const q = universalProtoQuery.trim().toLowerCase();
                          if (!q) return true;
                          return (
                            p.protocol.toLowerCase().includes(q) ||
                            String(p.customPort).includes(q)
                          );
                        })
                        .slice(0, 80)
                        .map((p) => (
                          <div
                            key={p.protocol}
                            className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-950/70 border border-white/[0.06] text-[11px]"
                          >
                            <span className="font-medium text-slate-200 uppercase">{p.protocol}</span>
                            <div className="flex items-center gap-2">
                              <code className="font-mono text-emerald-300">
                                {serverIp}:{p.customPort}
                              </code>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard?.writeText(`${serverIp}:${p.customPort}`);
                                  say(`Copié : ${serverIp}:${p.customPort} (${p.protocol})`);
                                }}
                                className="px-2 py-0.5 rounded bg-white/[0.07] hover:bg-white/[0.14] text-slate-200 cursor-pointer"
                              >
                                Copier
                              </button>
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                </div>

                {/* RIGHT COLUMN: SIM Config + Interactive SMS Command Sequence */}
                <div className="lg:col-span-7 space-y-4">
                  {/* Selected Hardware Profile & SIM APN Config */}
                  <div className="p-4 rounded-2xl bg-[#111827] border border-white/[0.08] space-y-3 text-xs">
                    <div className="flex flex-wrap items-start justify-between gap-2 pb-2.5 border-b border-white/[0.08]">
                      <div>
                        <h3 className="text-sm font-semibold text-white">{cur.brand}</h3>
                        <p className="text-[11px] text-slate-400 mt-0.5">{cur.models}</p>
                      </div>
                      <div className="text-right">
                        <span className="inline-block px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-mono text-[11px] font-semibold">
                          Port : {cur.port}
                        </span>
                        <p className="text-[11px] text-slate-400 mt-0.5">{cur.protocol}</p>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <span className="text-[11px] text-slate-400 font-medium block">Opérateur SIM Maroc (APN)</span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {[
                          { lbl: 'Maroc Telecom', apn: 'internet.iam.ma' },
                          { lbl: 'Orange', apn: 'internet.orange.ma' },
                          { lbl: 'Inwi', apn: 'www.inwi.ma' },
                        ].map((op) => (
                          <button
                            key={op.apn}
                            type="button"
                            onClick={() => setActivationApn(op.apn)}
                            className={`py-1.5 px-2 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                              activationApn === op.apn
                                ? 'bg-emerald-600/20 border-emerald-500/50 text-emerald-200'
                                : 'bg-slate-950 border-white/[0.08] text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {op.lbl}
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <input
                          value={activationApn}
                          onChange={(e) => setActivationApn(e.target.value)}
                          placeholder="APN"
                          className="bg-slate-950 border border-white/[0.1] rounded-xl px-2.5 py-2 text-xs text-slate-100 font-mono"
                        />
                        <input
                          value={activationPass}
                          onChange={(e) => setActivationPass(e.target.value)}
                          placeholder="Mot de passe (123456)"
                          className="bg-slate-950 border border-white/[0.1] rounded-xl px-2.5 py-2 text-xs text-slate-100 font-mono"
                        />
                        <select
                          value={activationInterval}
                          onChange={(e) => setActivationInterval(e.target.value)}
                          className="bg-slate-950 border border-white/[0.1] rounded-xl px-2.5 py-2 text-xs text-emerald-300 font-medium"
                          title="Intervalle d'envoi GPS"
                        >
                          <option value="10">Intervalle : 10s</option>
                          <option value="20">Intervalle : 20s</option>
                          <option value="30">Intervalle : 30s</option>
                          <option value="60">Intervalle : 60s</option>
                        </select>
                      </div>

                      <div className="flex gap-2">
                        <input
                          value={activationSimPhone}
                          onChange={(e) => setActivationSimPhone(e.target.value)}
                          placeholder="N° SIM du boîtier (ex: +2126XXXXXXXX)"
                          className="flex-1 bg-slate-950 border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-slate-100 font-mono"
                        />
                        {activationSimPhone.trim() && (
                          <button
                            type="button"
                            disabled={sendingBatchSms}
                            onClick={sendAllSmsSequence}
                            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer shrink-0 disabled:opacity-50"
                          >
                            {sendingBatchSms ? 'Envoi...' : 'Envoyer toute la séquence'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Activation Progress & Command List */}
                  <div className="p-4 rounded-2xl bg-[#111827] border border-white/[0.08] space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-white">
                        Séquence SMS d&apos;activation ({doneCount}/{cur.commands.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(cur.commands.map((c) => c.cmd).join('\n'));
                          say('Toutes les commandes copiées !');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/35 text-emerald-300 text-[11px] font-medium cursor-pointer"
                      >
                        Tout copier
                      </button>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 transition-all duration-300"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>

                    <div className="space-y-2">
                      {cur.commands.map((item, idx) => {
                        const key = `${activationBrand}_${idx}`;
                        const checked = !!activationChecked[key];
                        const cleanPhone = activationSimPhone.trim().replace(/\s+/g, '');
                        return (
                          <div
                            key={idx}
                            className={`p-3 rounded-xl border space-y-1.5 transition-colors ${
                              checked
                                ? 'bg-emerald-500/10 border-emerald-500/35'
                                : 'bg-slate-950/75 border-white/[0.08]'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-start gap-2 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    setActivationChecked((prev) => ({ ...prev, [key]: !prev[key] }))
                                  }
                                  className="mt-0.5 accent-emerald-500 cursor-pointer shrink-0"
                                  title="Marquer comme envoyée"
                                />
                                <div className="min-w-0">
                                  <span className="text-[11px] font-semibold text-slate-500 mr-1.5">#{idx + 1}</span>
                                  <code className="text-xs font-mono text-emerald-300 break-all select-all">
                                    {item.cmd}
                                  </code>
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard?.writeText(item.cmd);
                                    setActivationChecked((prev) => ({ ...prev, [key]: true }));
                                    say(`Commande #${idx + 1} copiée !`);
                                  }}
                                  className="px-2 py-1 rounded-lg bg-white/[0.07] hover:bg-white/[0.14] text-slate-200 text-[11px] font-medium cursor-pointer"
                                >
                                  Copier
                                </button>
                                <a
                                  href={`sms:${cleanPhone}?body=${encodeURIComponent(item.cmd)}`}
                                  onClick={() => setActivationChecked((prev) => ({ ...prev, [key]: true }))}
                                  className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-medium"
                                >
                                  SMS
                                </a>
                                {cleanPhone && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const r = await fetch(`${base}/test-sms`, {
                                        method: 'POST',
                                        headers: headers(),
                                        body: JSON.stringify({
                                          phone: cleanPhone,
                                          message: item.cmd,
                                        }),
                                      });
                                      const d = await r.json().catch(() => ({}));
                                      if (r.ok && d.sent) {
                                        setActivationChecked((prev) => ({ ...prev, [key]: true }));
                                        say(`SMS #${idx + 1} envoyé au boîtier !`);
                                      } else {
                                        say(d.detail || d.error || 'SMS échoué');
                                      }
                                    }}
                                    className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-medium cursor-pointer"
                                  >
                                    Envoyer
                                  </button>
                                )}
                              </div>
                            </div>
                            <p className="text-[11px] text-slate-400 leading-relaxed pl-5">{item.desc}</p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* ── HOS / TACHOGRAPH DRIVING HOURS ── */}
        {sub === 'hos' && (
          <>
            <div className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 space-y-1">
              <p className="font-semibold text-emerald-400 flex items-center gap-1.5">
                <Clock className="w-4 h-4" /> Heures de Conduite & Conformité (HOS)
              </p>
              <p className="text-[11px] text-slate-400">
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
                      <p className="text-[11px] text-slate-500">{h.licensePlate}</p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase ${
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
                  <p className="text-[11px] text-slate-400">
                    Conduite : <strong className="text-slate-200">{h.drivingMinutes} min</strong> • Ralenti :{' '}
                    <strong className="text-amber-300">{h.idleMinutes} min</strong>
                  </p>
                </div>
              ))
            )}
          </>
        )}

        {/* ── SAMSARA AI SAFETY SCORE & WIALON ECO-DRIVING ── */}
        {sub === 'safety' && (() => {
          const avgScore = safetyData.length
            ? Math.round(safetyData.reduce((acc, s) => acc + Number(s.safetyScore || 0), 0) / safetyData.length)
            : 100;
          return (
          <>
            <div className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-between gap-2">
              <div>
                <p className="font-semibold text-emerald-300 flex items-center gap-1.5">
                  <Award className="w-4 h-4" /> AI Safety Score &amp; Eco-Coaching
                </p>
                <p className="text-[11px] text-slate-400">
                  Freinages brusques, accélérations, survitesse &amp; ralenti.
                </p>
              </div>
              <div className="px-2.5 py-1 rounded-xl bg-slate-950/80 border border-emerald-400/30 text-center shrink-0">
                <span className="text-[11px] text-slate-400 block uppercase">Moy. Flotte</span>
                <strong className="text-xs font-semibold text-emerald-300">{avgScore}/100</strong>
              </div>
            </div>
            {safetyData.length === 0 && !loading ? (
              <p className="text-center text-slate-500 py-6">Aucune donnée télémétrique.</p>
            ) : (
              safetyData.map((s) => (
                <div key={s.vehicleId} className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-2">
                  <div className="flex justify-between items-center">
                    <div>
                      <p className="font-bold text-white">{s.name}</p>
                      <p className="text-[11px] text-slate-400">{s.licensePlate || 'Sans plaque'}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`px-2.5 py-1 rounded-xl text-xs font-semibold font-mono ${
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
                        className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold uppercase ${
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
                  <div className="grid grid-cols-3 gap-1.5 text-[11px]">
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
                      <strong className="text-emerald-400">{s.overspeed}</strong>
                    </div>
                  </div>
                  <p className="text-[11px] text-emerald-300/90 bg-emerald-500/10 px-2.5 py-1.5 rounded-xl border border-emerald-500/20">
                     {s.coachingTip}
                  </p>
                </div>
              ))
            )}
          </>
          );
        })()}

        {/* ── SAMSARA OBD-II / EV + NAVIXY COLD-CHAIN DIAGNOSTICS ── */}
        {sub === 'diagnostics' && (
          <>
            <div className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 space-y-1">
              <p className="font-semibold text-emerald-400 flex items-center gap-1.5">
                <Cpu className="w-4 h-4" /> OBD-II / EV & Chaîne du Froid
              </p>
              <p className="text-[11px] text-slate-400">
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
                      <p className="text-[11px] text-slate-400">{d.licensePlate || 'OBD-II Connected'}</p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase ${
                        d.dtcCount > 0 ? 'bg-rose-500/20 text-rose-300' : 'bg-emerald-500/20 text-emerald-300'
                      }`}
                    >
                      {d.engineHealth}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                    <div className="p-2 rounded-xl bg-slate-950/70 flex flex-col gap-0.5">
                      <span className="text-slate-500 flex items-center gap-1">
                        <BatteryCharging className="w-3 h-3 text-emerald-400" /> Batterie
                      </span>
                      <strong className="text-slate-100 font-mono">{d.batteryPct !== null ? `${d.batteryPct}%` : '12.6V'}</strong>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-950/70 flex flex-col gap-0.5">
                      <span className="text-slate-500 flex items-center gap-1">
                        <Fuel className="w-3 h-3 text-emerald-400" /> Réservoir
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

        {/* ── GPSWOX / NAVIXY AUTOMATED NOTIFICATION RULES ENGINE () ── */}
        {sub === 'rules' && (() => {
          const activeCnt = rulesData.filter((r) => r.is_active).length;
          const pausedCnt = rulesData.length - activeCnt;
          const ruleLabels: Record<string, string> = {
            overspeed: 'Survitesse (km/h)',
            geofence_exit: 'Sortie Geofence',
            fuel_drop: 'Vol / Chute Carburant (L)',
            cold_chain: 'Température Froid (°C)',
            harsh_braking: 'Freinage Brusque',
            idle_time: 'Ralenti Excessif (min)',
            offline_minutes: 'Hors-Ligne (min)',
          };
          return (
          <>
            <div className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 grid grid-cols-3 gap-1.5 text-center text-[11px]">
              <div className="p-1.5 rounded-xl bg-slate-950/80">
                <span className="text-slate-400 block text-[11px]">Total Règles</span>
                <strong className="text-white">{rulesData.length}</strong>
              </div>
              <div className="p-1.5 rounded-xl bg-slate-950/80">
                <span className="text-slate-400 block text-[11px]">Actives</span>
                <strong className="text-emerald-300">{activeCnt}</strong>
              </div>
              <div className="p-1.5 rounded-xl bg-slate-950/80">
                <span className="text-slate-400 block text-[11px]">En pause</span>
                <strong className="text-amber-300">{pausedCnt}</strong>
              </div>
            </div>

            <button
              onClick={() => setShowForm(!showForm)}
              className="w-full py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Nouvelle Règle Automatique
            </button>
            {showForm && (
              <form onSubmit={submitRule} className="p-3 rounded-2xl bg-slate-950/90 border border-emerald-400/25 space-y-2">
                <div className="flex flex-wrap gap-1">
                  {[
                    { name: 'Survitesse Autoroute', rule_type: 'overspeed', threshold_value: '120' },
                    { name: 'Ralenti Excessif', rule_type: 'idle_time', threshold_value: '15' },
                    { name: 'Chute Carburant', rule_type: 'fuel_drop', threshold_value: '10' },
                    { name: 'Véhicule Hors-Ligne', rule_type: 'offline_minutes', threshold_value: '30' },
                  ].map((p) => (
                    <button
                      key={p.name}
                      type="button"
                      onClick={() => setRuleForm({ ...ruleForm, ...p })}
                      className="px-2 py-0.5 rounded-lg bg-white/[0.06] hover:bg-emerald-500/20 text-[11px] text-slate-200 cursor-pointer"
                    >
                      + {p.name}
                    </button>
                  ))}
                </div>
                <input
                  value={ruleForm.name}
                  onChange={(e) => setRuleForm({ ...ruleForm, name: e.target.value })}
                  placeholder="Nom (ex: Survitesse Autoroute)"
                  required
                  className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-slate-100"
                />
                <select
                  value={ruleForm.vehicle_id}
                  onChange={(e) => setRuleForm({ ...ruleForm, vehicle_id: e.target.value })}
                  className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                >
                  <option value="">Toute la flotte</option>
                  {vehiclesList.map((v) => (
                    <option key={v.vehicleId} value={v.vehicleId}>
                      {v.name}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-1.5">
                  <select
                    value={ruleForm.rule_type}
                    onChange={(e) => setRuleForm({ ...ruleForm, rule_type: e.target.value })}
                    className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                  >
                    <option value="overspeed">Survitesse (km/h)</option>
                    <option value="idle_time">Ralenti Excessif (min)</option>
                    <option value="offline_minutes">Hors-Ligne (min)</option>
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
                <div className="flex items-center justify-between text-[11px] text-slate-300 px-1">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ruleForm.notify_whatsapp}
                      onChange={(e) => setRuleForm({ ...ruleForm, notify_whatsapp: e.target.checked })}
                    />
                    WhatsApp
                  </label>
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
                <button type="submit" className="w-full py-2 rounded-xl bg-emerald-500 text-slate-950 font-semibold cursor-pointer">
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
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold cursor-pointer ${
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
                <p className="text-[11px] text-slate-400">
                  <strong className="text-emerald-400">{ruleLabels[r.rule_type] || r.rule_type}</strong>
                  {r.threshold_value !== null && <> • Seuil: <strong className="text-white">{r.threshold_value}</strong></>}
                  {' '}• <span className="text-slate-300">{r.vehicle_name || 'Toute la flotte'}</span>
                </p>
                <div className="flex gap-1 text-[11px] text-slate-400">
                  {r.notify_whatsapp !== false && <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300">WhatsApp</span>}
                  {r.notify_email && <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400">Email</span>}
                  {r.notify_webhook && <span className="px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-300">Webhook</span>}
                  <span className="px-1.5 py-0.5 rounded bg-white/[0.05] text-slate-300">
                    {r.schedule_grid?.preset === 'workdays'
                      ? '08h–19h'
                      : r.schedule_grid?.preset === 'night'
                        ? 'Nuit'
                        : r.schedule_grid?.preset === 'weekend'
                          ? 'Week-end'
                          : '24/7'}
                  </span>
                </div>
              </div>
            ))}
            {rulesData.length === 0 && !loading && (
              <p className="text-center text-slate-500 py-6">Aucune règle configurée.</p>
            )}
          </>
          );
        })()}

        {/* ── GPSWOX REPORT BUILDER (PRO PDF + CHARTS + VEHICLE/DATE PICKER) ── */}
        {sub === 'report' && (() => {
          const rows: any[] = reportData?.rows || [];
          const cols = rows.length ? Object.keys(rows[0]) : [];
          const numericCols = cols.filter((c) => rows.some((r) => typeof r[c] === 'number' || (!Number.isNaN(Number(r[c])) && r[c] !== '' && r[c] !== null && !String(c).includes('id') && !String(c).includes('lat') && !String(c).includes('lng'))));
          const chartCol = numericCols[0] || null;
          const labelCol = cols.find((c) => !numericCols.includes(c)) || cols[0] || null;
          const vehName = vehiclesList.find((v) => v.vehicleId === vehicleId)?.name || 'Flotte';

          const exportReportPdf = () => {
            const w = window.open('', '_blank', 'width=940,height=960');
            if (!w) return;
            const maxVal = chartCol ? Math.max(1, ...rows.map((r) => Math.abs(Number(r[chartCol] || 0)))) : 1;
            const chartRows = rows.slice(0, 10);
            const barsSvg = chartCol
              ? chartRows
                  .map((r, idx) => {
                    const y = idx * 24 + 8;
                    const val = Number(r[chartCol] || 0);
                    const bw = Math.max(4, Math.round((Math.abs(val) / maxVal) * 260));
                    const lbl = String((labelCol ? r[labelCol] : `Ligne ${idx + 1}`) || `#${idx + 1}`).slice(0, 20);
                    return `<text x="4" y="${y + 12}" font-size="10" fill="#334155" font-weight="700">${lbl}</text>
                            <rect x="145" y="${y + 2}" width="${bw}" height="13" rx="4" fill="#0ea5e9"/>
                            <text x="${151 + bw}" y="${y + 12}" font-size="10" fill="#0f172a" font-weight="800">${val}</text>`;
                  })
                  .join('')
              : '';

            const kpiCards = [
              `<div class="kpi"><label>Enregistrements</label><strong>${rows.length}</strong></div>`,
              ...numericCols.slice(0, 3).map((nc) => {
                const sum = Math.round(rows.reduce((s, r) => s + (Number(r[nc]) || 0), 0) * 100) / 100;
                return `<div class="kpi" style="border-left-color:#0284c7"><label>Total ${nc.replace(/_/g, ' ')}</label><strong>${sum.toLocaleString()}</strong></div>`;
              }),
            ].join('');

            const theadHtml = cols.map((k) => `<th>${k.replace(/_/g, ' ')}</th>`).join('');
            const tbodyHtml = rows
              .map(
                (row, i) =>
                  `<tr style="background:${i % 2 === 0 ? '#ffffff' : '#f8fafc'}">${cols
                    .map((k) => `<td>${row[k] ?? '-'}</td>`)
                    .join('')}</tr>`,
              )
              .join('');

            w.document.write(`<!doctype html><html><head><meta charset="utf-8"/><title>Rapport ${reportType} • SFTMGPS</title>
              <style>
                *{box-sizing:border-box}
                body{font-family:Inter,system-ui,Arial,sans-serif;padding:28px;color:#0f172a;background:#fff;margin:0}
                .banner{background:linear-gradient(135deg,#0f172a,#0e7490);color:#fff;padding:20px 24px;border-radius:14px;display:flex;justify-content:space-between;align-items:center;margin-bottom:18px;flex-wrap:wrap;gap:12px}
                .banner h1{margin:0;font-size:19px}
                .banner p{margin:4px 0 0;font-size:11px;color:#cffafe}
                .meta{text-align:right;font-size:11px;color:#e2e8f0}
                .kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin-bottom:18px}
                .kpi{padding:12px 14px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;border-left:4px solid #10b981}
                .kpi label{display:block;font-size:9px;text-transform:uppercase;color:#64748b;font-weight:700;margin-bottom:4px}
                .kpi strong{font-size:16px;color:#0f172a}
                .box{border:1px solid #e2e8f0;border-radius:12px;padding:14px;margin-bottom:18px;background:#fff}
                .box h3{margin:0 0 10px;font-size:11px;text-transform:uppercase;color:#0f172a;letter-spacing:.5px}
                .tbl-wrap{width:100%;overflow-x:auto}
                table{width:100%;border-collapse:collapse;font-size:11px}
                th{background:#0f172a;color:#fff;padding:9px 8px;text-align:left;font-size:9px;text-transform:uppercase;white-space:nowrap}
                td{padding:8px;border-bottom:1px solid #e2e8f0}
                .ftr{margin-top:24px;display:flex;justify-content:space-between;font-size:10px;color:#64748b;border-top:1px dashed #cbd5e1;padding-top:12px}
              </style></head><body>
              <div class="banner">
                <div>
                  <h1>SFTMGPS • Rapport ${reportType.replace(/_/g, ' ').toUpperCase()}</h1>
                  <p>Véhicule : <strong>${vehName}</strong> • Période : ${reportFrom} → ${reportTo}</p>
                </div>
                <div class="meta">
                  <div><strong>Réf :</strong> RPT-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}</div>
                  <div><strong>Généré le :</strong> ${new Date().toLocaleString('fr-FR')}</div>
                </div>
              </div>
              <div class="kpis">${kpiCards}</div>
              ${chartCol && rows.length > 0 ? `<div class="box"><h3>Graphique : ${chartCol.replace(/_/g, ' ')}</h3><svg width="100%" height="${chartRows.length * 24 + 14}" viewBox="0 0 500 ${chartRows.length * 24 + 14}">${barsSvg}</svg></div>` : ''}
              <div class="tbl-wrap">
                <table>
                  <thead><tr>${theadHtml}</tr></thead>
                  <tbody>${tbodyHtml || '<tr><td colspan="10" style="text-align:center">Aucune donnée pour cette période</td></tr>'}</tbody>
                </table>
              </div>
              <div class="ftr">
                <div>SFTMGPS Télématique Flotte • Rapport télémétrique officiel</div>
                <div>Visa Direction : _______________________</div>
              </div>
              <script>setTimeout(()=>window.print(),300);</script></body></html>`);
            w.document.close();
          };

          return (
          <>
            <div className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-500/25 space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="font-semibold text-emerald-400 flex items-center gap-1.5">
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
                    className="px-2 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-emerald-200 text-[11px] font-bold cursor-pointer"
                  >
                     Gmail
                  </button>
                  <button
                    type="button"
                    onClick={exportReportPdf}
                    className="px-2.5 py-1 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Printer className="w-3 h-3" /> PDF Pro
                  </button>
                </div>
              </div>

              {/* Vehicle + Date Range Selectors */}
              <div className="grid grid-cols-1 gap-1.5 text-[11px]">
                <select
                  value={vehicleId}
                  onChange={(e) => setVehicleId(e.target.value)}
                  className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-slate-100"
                >
                  {vehiclesList.length === 0 && <option value="">-- Aucun véhicule --</option>}
                  {vehiclesList.map((v) => (
                    <option key={v.vehicleId} value={v.vehicleId}>
                       {v.name}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-0.5">Du :</label>
                    <input
                      type="date"
                      value={reportFrom}
                      onChange={(e) => setReportFrom(e.target.value)}
                      className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1 text-[11px] text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-0.5">Au :</label>
                    <input
                      type="date"
                      value={reportTo}
                      onChange={(e) => setReportTo(e.target.value)}
                      className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1 text-[11px] text-slate-100"
                    />
                  </div>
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
                {(reportType === 'overspeeds' || reportType === 'underspeeds') ? (
                  <input
                    type="number"
                    value={reportLimit}
                    onChange={(e) => setReportLimit(e.target.value)}
                    placeholder="Limite km/h"
                    className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={load}
                    className="rounded-xl bg-emerald-600 text-slate-950 font-semibold text-[11px] cursor-pointer"
                  >
                    Générer Rapport
                  </button>
                )}
              </div>
            </div>

            {/* Inline Chart Preview */}
            {chartCol && rows.length > 0 && (
              <div className="p-2.5 rounded-2xl bg-slate-950/90 border border-white/[0.08] space-y-1.5">
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span className="font-bold text-emerald-400 uppercase">Aperçu Graphique • {chartCol.replace(/_/g, ' ')}</span>
                  <span>{rows.length} lignes</span>
                </div>
                <div className="space-y-1">
                  {rows.slice(0, 5).map((r, idx) => {
                    const maxV = Math.max(1, ...rows.map((x) => Math.abs(Number(x[chartCol] || 0))));
                    const pct = Math.min(100, Math.max(4, Math.round((Math.abs(Number(r[chartCol] || 0)) / maxV) * 100)));
                    return (
                      <div key={idx} className="flex items-center gap-2 text-[11px]">
                        <span className="w-20 truncate text-slate-300">{String((labelCol ? r[labelCol] : `#${idx + 1}`) || `#${idx + 1}`)}</span>
                        <div className="flex-1 h-2 bg-slate-900 rounded-full overflow-hidden">
                          <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="w-12 text-right font-mono text-white font-bold">{r[chartCol]}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {rows.length ? (
              <div className="overflow-x-auto rounded-2xl border border-white/[0.08]">
                <table className="w-full text-[11px]">
                  <thead className="bg-white/[0.05] text-slate-300">
                    <tr>
                      {cols.map((k) => (
                        <th key={k} className="px-2 py-1.5 text-left font-bold uppercase whitespace-nowrap">
                          {k.replace(/_/g, ' ')}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row: any, i: number) => (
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
          );
        })()}

        {/* ── GPSWOX SCHEDULED REPORTS ── */}
        {sub === 'scheduled' && (
          <>
            <button
              onClick={() => setShowForm(!showForm)}
              className="w-full py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-slate-200 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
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
                <button type="submit" className="w-full py-2 rounded-xl bg-emerald-500 text-slate-950 font-semibold cursor-pointer">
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
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold cursor-pointer ${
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
                <p className="text-[11px] text-slate-400">
                  {s.report_type.toUpperCase()} • {s.frequency} • {s.format.toUpperCase()} → <strong className="text-emerald-400">{s.email}</strong>
                </p>
                {s.last_sent_at && (
                  <p className="text-[11px] text-emerald-400">Dernier envoi SMTP : {new Date(s.last_sent_at).toLocaleString()}</p>
                )}
                {s.last_error && (
                  <p className="text-[11px] text-amber-300">Note SMTP : {s.last_error}</p>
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
              className="w-full py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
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
                <button type="submit" className="w-full py-2 rounded-xl bg-emerald-500 text-slate-950 font-semibold cursor-pointer">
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
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase ${
                        l.category === 'business'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : l.category === 'client'
                            ? 'bg-emerald-500/20 text-emerald-400'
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
                <p className="text-[11px] text-slate-300">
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
              className="w-full py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-slate-200 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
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
                       {v.name}
                    </option>
                  ))}
                </select>
                <button type="submit" className="w-full py-2 rounded-xl bg-emerald-500 text-slate-950 font-semibold cursor-pointer">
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
                  <p className="text-[11px] text-slate-400 truncate">{u.email}</p>
                  {u.vehicle_name && (
                    <p className="text-[11px] text-emerald-300 font-semibold mt-0.5"> {u.vehicle_name}</p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[11px] font-semibold uppercase">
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
              <p className="font-semibold text-emerald-300 flex items-center gap-1.5">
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
                    className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-emerald-500/20 border border-white/[0.08] text-[11px] font-bold text-emerald-400 cursor-pointer"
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
                <button type="submit" className="px-3 py-1.5 rounded-xl bg-emerald-500 text-slate-950 font-semibold cursor-pointer">
                  Envoyer
                </button>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-slate-400">
                <span>Planifier (optionnel) :</span>
                <input
                  type="datetime-local"
                  value={cmdForm.scheduled_at}
                  onChange={(e) => setCmdForm({ ...cmdForm, scheduled_at: e.target.value })}
                  className="flex-1 bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1 text-slate-200"
                />
              </div>
            </form>
            <p className="text-[11px] font-bold uppercase text-slate-400 px-1">Historique des commandes</p>
            {commandsData.map((c) => (
              <div key={c.id} className="p-2.5 rounded-2xl bg-white/[0.03] border border-white/[0.07] flex items-center justify-between">
                <div>
                  <p className="font-bold text-white">{c.vehicle_name || 'Véhicule'}</p>
                  <p className="text-[11px] text-emerald-400 font-mono">{c.command_payload}</p>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[11px] font-semibold uppercase">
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
            <div className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 space-y-2">
              <div className="flex justify-between items-center">
                <p className="font-semibold text-white flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4 text-emerald-400" /> {saasData.name}
                </p>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[11px] font-semibold uppercase">
                  {saasData.plan_name} • {saasData.billing_status}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="p-2 rounded-xl bg-slate-950/70">
                  <span className="text-slate-400 block text-[11px]">Appareils utilisés</span>
                  <strong className="text-white font-mono">
                    {saasData.usedDevices} / {saasData.max_devices}
                  </strong>
                </div>
                <div className="p-2 rounded-xl bg-slate-950/70">
                  <span className="text-slate-400 block text-[11px]">Serveur Email SMTP</span>
                  <strong className={saasData.smtpConfigured ? 'text-emerald-300' : 'text-amber-300'}>
                    {saasData.smtpConfigured ? 'Configuré' : 'Non configuré'}
                  </strong>
                </div>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-2">
              <p className="font-bold text-emerald-400">Gestion Plan & Facturation</p>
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
                    className={`py-1.5 rounded-xl text-[11px] font-semibold border cursor-pointer ${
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
                className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-slate-100 text-[11px]"
              />
              <button type="submit" className="w-full py-1.5 rounded-xl bg-cyan-500 text-slate-950 font-semibold cursor-pointer">
                Enregistrer Passerelle SMS
              </button>
              <div className="flex gap-1.5 pt-1">
                <input
                  value={smsTestPhone}
                  onChange={(e) => setSmsTestPhone(e.target.value)}
                  placeholder="+212600000000"
                  className="flex-1 bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1 text-slate-100 text-[11px]"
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
                  className="px-2.5 py-1 rounded-xl bg-white/[0.08] text-emerald-300 font-bold text-[11px] cursor-pointer"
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
                className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-slate-100 text-[11px]"
              />
              <input
                value={saasData.whatsapp_api_url || ''}
                onChange={(e) => setSaasData({ ...saasData, whatsapp_api_url: e.target.value })}
                placeholder="URL API (CallMeBot / Evolution / Webhook: ?phone={phone}&text={message})"
                className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-slate-100 text-[11px]"
              />

              {/* Selective Automatic Alert Toggles */}
              <div className="p-2.5 rounded-xl bg-slate-950/60 border border-white/[0.08] space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-emerald-400">Alertes automatiques à envoyer :</span>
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
                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                  {[
                    { key: 'radar', label: ' Radar / Survitesse' },
                    { key: 'sos', label: '🆘 SOS Chauffeur' },
                    { key: 'tow', label: ' Remorquage (ACC OFF)' },
                    { key: 'immobilizer', label: ' Coupure Nocturne' },
                    { key: 'geofence', label: ' Entrée/Sortie Zone' },
                    { key: 'fuel_theft', label: ' Vol / Chute Carburant' },
                    { key: 'documents', label: ' Documents Expirants' },
                    { key: 'maintenance', label: ' Entretien / Vidange' },
                    { key: 'dvir', label: ' Défaut DVIR' },
                    { key: 'epod', label: ' Livraison e-POD' },
                    { key: 'cold_chain', label: ' Chaîne du Froid' },
                    { key: 'adas_dms', label: ' ADAS / DMS Fatigue' },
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
                <button type="submit" className="flex-1 py-1.5 rounded-xl bg-emerald-500 text-slate-950 font-semibold cursor-pointer">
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
                  className="px-3 py-1.5 rounded-xl bg-white/[0.08] text-emerald-300 font-bold text-[11px] cursor-pointer"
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
              className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-2"
            >
              <div className="flex items-center justify-between">
                <p className="font-bold text-emerald-400 text-xs"> Rapports &amp; Alertes Gratuits via Gmail</p>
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
                className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-slate-100 text-[11px]"
              />
              <input
                type="password"
                value={saasData.gmail_app_pass || ''}
                onChange={(e) => setSaasData({ ...saasData, gmail_app_pass: e.target.value })}
                placeholder="Mot de passe d'application Google (16 caractères)"
                className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-slate-100 text-[11px]"
              />
              <input
                type="email"
                value={saasData.gmail_to || ''}
                onChange={(e) => setSaasData({ ...saasData, gmail_to: e.target.value })}
                placeholder="Email destinataire (Rapports & Alertes)"
                className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-slate-100 text-[11px]"
              />
              <label className="flex items-center justify-between text-[11px] text-slate-300 px-1 cursor-pointer">
                <span>Envoyer aussi les alertes automatiques par Gmail</span>
                <input
                  type="checkbox"
                  checked={saasData.gmail_alerts_enabled !== false}
                  onChange={(e) => setSaasData({ ...saasData, gmail_alerts_enabled: e.target.checked })}
                />
              </label>
              <div className="flex gap-1.5">
                <button type="submit" className="flex-1 py-1.5 rounded-xl bg-cyan-500 text-slate-950 font-semibold cursor-pointer">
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
                  className="px-3 py-1.5 rounded-xl bg-white/[0.08] text-emerald-400 font-bold text-[11px] cursor-pointer"
                >
                  Test Email
                </button>
              </div>
            </form>
          </>
        )}

        {/* ── AI FUEL THEFT & IDLE AUDIT ── */}
        {sub === 'ai_fuel' && aiFuelData && (
          <div className="space-y-3">
            <div className="p-3 rounded-2xl bg-rose-600 border border-rose-400/35 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase text-amber-300">Audit IA Carburant ({aiFuelData.days}j)</span>
                <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 text-[11px] font-semibold">
                  {aiFuelData.totalTheftEvents} Vol(s) suspect(s)
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-center text-[11px]">
                <div className="p-2 rounded-xl bg-slate-950/80">
                  <span className="text-slate-400 block text-[11px]">Ralenti Total</span>
                  <strong className="text-amber-300">{Math.round(aiFuelData.totalIdleMinutes / 60)}h {aiFuelData.totalIdleMinutes % 60}m</strong>
                </div>
                <div className="p-2 rounded-xl bg-slate-950/80">
                  <span className="text-slate-400 block text-[11px]">Gaspi Estimé</span>
                  <strong className="text-white">{aiFuelData.totalWastedLiters} L</strong>
                </div>
                <div className="p-2 rounded-xl bg-slate-950/80">
                  <span className="text-slate-400 block text-[11px]">Perte Totale</span>
                  <strong className="text-rose-300">{Number(aiFuelData.totalWastedMad).toLocaleString()} MAD</strong>
                </div>
              </div>
            </div>

            {aiFuelData.vehicles?.map((v: any) => (
              <div
                key={v.vehicle_id}
                className={`p-3 rounded-2xl border space-y-1.5 ${
                  v.risk === 'high'
                    ? 'bg-rose-500/12 border-rose-400/45'
                    : v.risk === 'medium'
                      ? 'bg-amber-500/10 border-amber-400/35'
                      : 'bg-white/[0.03] border-white/[0.08]'
                }`}
              >
                <div className="flex justify-between items-center">
                  <span className="font-semibold text-white">{v.vehicle_name}</span>
                  <span className="text-xs font-semibold text-rose-300">-{v.wastedMad} MAD</span>
                </div>
                <p className="text-[11px] text-slate-400">
                  {v.distanceKm} km • Ralenti : <strong>{v.idleMinutes} min</strong> ({v.idleWastedLiters} L) • Chutes :{' '}
                  <strong className={v.dropsCount > 0 ? 'text-rose-300' : 'text-slate-200'}>{v.dropsCount}</strong>
                </p>
                <p className="text-[11px] text-slate-200 leading-relaxed">{v.recommendation}</p>
              </div>
            ))}
          </div>
        )}

        {/* ── TRIP P&L & AUTOROUTE JAWAZ CALCULATOR ( FUTURISTIC + PDF) ── */}
        {sub === 'trip_pnl' && (() => {
          const allTrips = tripPnlData.trips || [];
          const q = pnlSearch.trim().toLowerCase();
          const filteredTrips = q
            ? allTrips.filter(
                (t: any) =>
                  String(t.title || '').toLowerCase().includes(q) ||
                  String(t.vehicle_name || '').toLowerCase().includes(q),
              )
            : allTrips;

          const exportPnlPdf = (items: any[], reportTitle: string) => {
            const w = window.open('', '_blank', 'width=860,height=900');
            if (!w) return;
            const totRev = items.reduce((s, x) => s + Number(x.revenue_mad || 0), 0);
            const totFuel = items.reduce((s, x) => s + Number(x.fuel_cost_mad || 0), 0);
            const totJawaz = items.reduce((s, x) => s + Number(x.jawaz_toll_mad || 0), 0);
            const totNet = items.reduce((s, x) => s + Number(x.net_profit_mad || 0), 0);
            const totMargin = totRev > 0 ? Math.round((totNet / totRev) * 1000) / 10 : 0;
            const rowsHtml = items
              .map(
                (t) => `
                  <tr>
                    <td><strong>${t.title || '-'}</strong><br/><small style="color:#64748b">${t.vehicle_name || 'Flotte'} • ${t.distance_km || 0} km</small></td>
                    <td style="text-align:right">${Number(t.revenue_mad || 0).toLocaleString()} MAD</td>
                    <td style="text-align:right">${Number(t.fuel_cost_mad || 0).toLocaleString()} MAD</td>
                    <td style="text-align:right;color:#b45309">${Number(t.jawaz_toll_mad || 0).toLocaleString()} MAD</td>
                    <td style="text-align:right">${Math.round(Number(t.driver_allowance_mad || 0) + Number(t.maintenance_cost_mad || 0)).toLocaleString()} MAD</td>
                    <td style="text-align:right;font-weight:800;color:${Number(t.net_profit_mad) >= 0 ? '#047857' : '#be123c'}">${Number(t.net_profit_mad || 0).toLocaleString()} MAD (${t.margin_pct || 0}%)</td>
                  </tr>`,
              )
              .join('');
            w.document.write(`<!doctype html><html><head><meta charset="utf-8"/><title>${reportTitle}</title>
              <style>
                body{font-family:Inter,system-ui,Arial,sans-serif;padding:28px;color:#0f172a;background:#fff}
                .hdr{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #10b981;padding-bottom:14px;margin-bottom:18px}
                .brand{font-size:20px;font-weight:900;color:#0f172a}
                .sub{font-size:11px;color:#64748b}
                .kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:18px}
                .kpi{padding:12px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0}
                .kpi label{display:block;font-size:10px;text-transform:uppercase;color:#64748b;margin-bottom:4px}
                .kpi strong{font-size:15px}
                table{width:100%;border-collapse:collapse;font-size:12px}
                th{background:#0f172a;color:#fff;text-align:left;padding:9px 10px;font-size:11px}
                td{padding:9px 10px;border-bottom:1px solid #e2e8f0;vertical-align:top}
                .ftr{margin-top:24px;font-size:10px;color:#94a3b8;text-align:center}
              </style></head><body>
              <div class="hdr">
                <div><div class="brand">SFTMGPS • ${reportTitle}</div><div class="sub">Généré le ${new Date().toLocaleString('fr-FR')}</div></div>
                <div class="sub">Rentabilité &amp; Péages Autoroute Jawaz</div>
              </div>
              <div class="kpis">
                <div class="kpi"><label>CA Transport</label><strong>${totRev.toLocaleString()} MAD</strong></div>
                <div class="kpi"><label>Carburant</label><strong>${totFuel.toLocaleString()} MAD</strong></div>
                <div class="kpi"><label>Péage Jawaz</label><strong style="color:#b45309">${totJawaz.toLocaleString()} MAD</strong></div>
                <div class="kpi"><label>Bénéfice Net</label><strong style="color:${totNet >= 0 ? '#047857' : '#be123c'}">${totNet.toLocaleString()} MAD (${totMargin}%)</strong></div>
              </div>
              <table><thead><tr><th>Trajet / Véhicule</th><th style="text-align:right">Facturé</th><th style="text-align:right">Fuel</th><th style="text-align:right">Jawaz</th><th style="text-align:right">Frais</th><th style="text-align:right">Net &amp; Marge</th></tr></thead>
              <tbody>${rowsHtml || '<tr><td colspan="6" style="text-align:center;color:#94a3b8">Aucun trajet</td></tr>'}</tbody></table>
              <div class="ftr">SFTMGPS Télématique Flotte • Document comptable généré automatiquement</div>
              <script>setTimeout(()=>window.print(),300);</script></body></html>`);
            w.document.close();
          };

          const marginPct = Math.max(0, Math.min(100, Number(tripPnlData.avgMarginPct || 0)));

          return (
          <div className="space-y-3">
            <div className="relative overflow-hidden p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-400/35 shadow-lg space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-widest text-emerald-300">
                    FinTech Engine 
                  </span>
                  <h4 className="text-xs font-semibold text-white">Rentabilité P&amp;L &amp; Péages Jawaz</h4>
                </div>
                <button
                  type="button"
                  onClick={() => exportPnlPdf(filteredTrips, 'Rapport P&L Jawaz')}
                  className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-emerald-500 hover:text-slate-950 border border-white/15 text-emerald-200 text-[11px] font-semibold flex items-center gap-1 transition cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" /> PDF
                </button>
              </div>

              <div className="grid grid-cols-3 gap-1.5 text-center text-[11px]">
                <div className="p-2 rounded-xl bg-slate-950/85 border border-white/[0.06]">
                  <span className="text-slate-400 block text-[11px]">CA Transport</span>
                  <strong className="text-white">{Number(tripPnlData.totalRevenue).toLocaleString()} MAD</strong>
                </div>
                <div className="p-2 rounded-xl bg-slate-950/85 border border-white/[0.06]">
                  <span className="text-slate-400 block text-[11px]">Péage Jawaz</span>
                  <strong className="text-amber-300">{Number(tripPnlData.totalJawaz).toLocaleString()} MAD</strong>
                </div>
                <div className="p-2 rounded-xl bg-slate-950/85 border border-emerald-400/20">
                  <span className="text-slate-400 block text-[11px]">Bénéfice Net</span>
                  <strong className="text-emerald-300">
                    {Number(tripPnlData.totalNetProfit).toLocaleString()} MAD
                  </strong>
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-slate-300">
                  <span>Marge Nette Moyenne</span>
                  <span className="font-semibold text-emerald-300">{tripPnlData.avgMarginPct}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden border border-white/[0.06]">
                  <div
                    className="h-full rounded-full bg-emerald-600 transition-all duration-500"
                    style={{ width: `${marginPct}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="flex gap-1.5">
              <input
                value={pnlSearch}
                onChange={(e) => setPnlSearch(e.target.value)}
                placeholder="Rechercher trajet ou véhicule..."
                className="flex-1 bg-slate-900/90 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-[11px] text-slate-100 outline-none focus:border-emerald-400/50"
              />
              <button
                onClick={() => setShowForm(!showForm)}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 text-slate-950 text-[11px] font-semibold flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" /> Nouveau
              </button>
            </div>

            {showForm && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const r = await fetch(`${base}/trip-pnl`, {
                    method: 'POST',
                    headers: headers(),
                    body: JSON.stringify(pnlForm),
                  });
                  if (r.ok) {
                    setShowForm(false);
                    setPnlForm({ ...pnlForm, title: '' });
                    say('Calcul P&L enregistré !');
                    load();
                  }
                }}
                className="p-3 rounded-2xl bg-slate-950/95 border border-emerald-400/25 space-y-2 text-xs shadow-xl"
              >
                <input
                  required
                  value={pnlForm.title}
                  onChange={(e) => setPnlForm({ ...pnlForm, title: e.target.value })}
                  placeholder="Trajet (ex: Casa → Tanger Med)"
                  className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-slate-100"
                />
                <select
                  value={pnlForm.vehicle_id}
                  onChange={(e) => setPnlForm({ ...pnlForm, vehicle_id: e.target.value })}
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
                  <input
                    type="number"
                    required
                    value={pnlForm.distance_km}
                    onChange={(e) => setPnlForm({ ...pnlForm, distance_km: e.target.value })}
                    placeholder="Distance (km)"
                    className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                  />
                  <input
                    type="number"
                    required
                    value={pnlForm.revenue_mad}
                    onChange={(e) => setPnlForm({ ...pnlForm, revenue_mad: e.target.value })}
                    placeholder="Prix Facturé (MAD)"
                    className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                  />
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="number"
                    value={pnlForm.consumption_l100}
                    onChange={(e) => setPnlForm({ ...pnlForm, consumption_l100: e.target.value })}
                    placeholder="Conso (L/100km)"
                    className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                  />
                  <input
                    type="number"
                    value={pnlForm.driver_allowance_mad}
                    onChange={(e) => setPnlForm({ ...pnlForm, driver_allowance_mad: e.target.value })}
                    placeholder="Frais Chauffeur (MAD)"
                    className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                  />
                </div>
                <label className="flex items-center justify-between text-[11px] text-slate-300 px-1 cursor-pointer">
                  <span>Inclure estimation Péage Autoroute (Jawaz ~0.45 MAD/km)</span>
                  <input
                    type="checkbox"
                    checked={pnlForm.include_jawaz}
                    onChange={(e) => setPnlForm({ ...pnlForm, include_jawaz: e.target.checked })}
                  />
                </label>
                <button type="submit" className="w-full py-2 rounded-xl bg-emerald-500 text-slate-950 font-semibold cursor-pointer">
                  Calculer &amp; Enregistrer P&amp;L
                </button>
              </form>
            )}

            {filteredTrips.length === 0 ? (
              <div className="p-5 text-center rounded-2xl bg-white/[0.02] border border-white/[0.06] text-[11px] text-slate-400">
                Aucun trajet P&amp;L enregistré. Cliquez sur <strong>+ Nouveau</strong> pour simuler un trajet.
              </div>
            ) : (
              filteredTrips.map((t: any) => (
                <div
                  key={t.id}
                  className="p-3 rounded-2xl bg-[#111827] border border-white/[0.09] hover:border-emerald-500/35 transition space-y-1.5"
                >
                  <div className="flex justify-between items-start gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-white truncate">{t.title}</p>
                      <p className="text-[11px] text-emerald-400">
                        {t.vehicle_name || 'Flotte'} • {t.distance_km} km
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          t.net_profit_mad >= 0 ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                        }`}
                      >
                        {t.net_profit_mad >= 0 ? '+' : ''}
                        {t.net_profit_mad} MAD ({t.margin_pct}%)
                      </span>
                      <button
                        type="button"
                        onClick={() => exportPnlPdf([t], `Trajet ${t.title || ''}`)}
                        title="Télécharger PDF"
                        className="p-1 rounded-lg bg-white/[0.06] text-emerald-400 hover:bg-cyan-500 hover:text-slate-950 transition cursor-pointer"
                      >
                        <Printer className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => act(`/trip-pnl/${t.id}`, 'DELETE', 'Trajet P&L supprimé.')}
                        className="text-slate-500 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-4 gap-1 text-[11px] text-slate-400 pt-1 border-t border-white/[0.05]">
                    <span>Facturé: <strong className="text-slate-200">{t.revenue_mad}</strong></span>
                    <span>Fuel: <strong className="text-slate-200">{t.fuel_cost_mad}</strong></span>
                    <span>Jawaz: <strong className="text-amber-300">{t.jawaz_toll_mad}</strong></span>
                    <span>Frais: <strong className="text-slate-200">{Math.round(t.driver_allowance_mad + t.maintenance_cost_mad)}</strong></span>
                  </div>
                </div>
              ))
            )}
          </div>
          );
        })()}

        {/* ── SMART FUEL ESTIMATION & COST ENGINE (L/100km, km/L, L/h) ── */}
        {sub === 'carburant' && (() => {
          const sel = fuelEstData?.selected;
          const fleet: any[] = fuelEstData?.fleet || [];
          const totals = fuelEstData?.totals || { distanceKm: 0, estimatedLiters: 0, estimatedCostMad: 0, idleWasteLiters: 0 };

          const exportFuelEstPdf = () => {
            const w = window.open('', '_blank', 'width=920,height=960');
            if (!w) return;
            const maxCost = Math.max(1, ...fleet.map((x) => Number(x.estimated_cost_mad || 0)));
            const barsSvg = fleet
              .slice(0, 8)
              .map((f, idx) => {
                const y = idx * 24 + 8;
                const bw = Math.max(4, Math.round((Number(f.estimated_cost_mad || 0) / maxCost) * 260));
                return `<text x="4" y="${y + 12}" font-size="10" fill="#334155" font-weight="700">${String(f.vehicle_name || '').slice(0, 18)}</text>
                        <rect x="130" y="${y + 2}" width="${bw}" height="13" rx="4" fill="#10b981"/>
                        <text x="${136 + bw}" y="${y + 12}" font-size="10" fill="#0f172a" font-weight="800">${Number(f.estimated_cost_mad || 0).toLocaleString()} MAD</text>`;
              })
              .join('');
            const avgCostKm =
              totals.distanceKm > 0 ? (totals.estimatedCostMad / totals.distanceKm).toFixed(2) : '0.00';
            const totalDrivingLiters = Math.round(
              fleet.reduce((s, f) => s + Number(f.driving_liters ?? f.estimated_liters ?? 0), 0) * 100,
            ) / 100;
            const totalDrivingCost = Math.round(
              fleet.reduce(
                (s, f) => s + Number(f.driving_liters ?? f.estimated_liters ?? 0) * Number(f.cost_per_liter ?? 15),
                0,
              ) * 100,
            ) / 100;

            const rowsHtml = fleet
              .map(
                (f, i) => {
                  const drvL = Number(f.driving_liters ?? f.estimated_liters ?? 0);
                  const drvCost = Math.round(drvL * Number(f.cost_per_liter ?? 15) * 100) / 100;
                  return `<tr style="background:${i % 2 === 0 ? '#ffffff' : '#f8fafc'}">
                  <td><strong>${f.vehicle_name}</strong><br/><small style="color:#64748b">${f.license_plate || 'Sans plaque'}</small></td>
                  <td>${f.measure_unit}</td>
                  <td>${Number(f.liters_per_100).toFixed(2)}</td>
                  <td>${Number(f.cost_per_liter).toFixed(2)} MAD</td>
                  <td style="text-align:right">${f.distance_km} km</td>
                  <td style="text-align:right;font-weight:800;color:#0284c7">${drvL.toFixed(2)} L<br/><small style="color:#0369a1">${drvCost.toLocaleString()} MAD</small></td>
                  <td style="text-align:right;color:#b45309">${f.idle_waste_liters} L</td>
                  <td style="text-align:right;font-weight:800">${f.estimated_liters} L</td>
                  <td style="text-align:right;font-weight:900;color:#047857">${Number(f.estimated_cost_mad).toLocaleString()} MAD</td>
                  <td style="text-align:right">${Number(f.cost_per_km_mad || 0).toFixed(2)}</td>
                </tr>`;
                },
              )
              .join('');

            const selDrvL = sel ? Number(sel.driving_liters ?? sel.estimated_liters ?? 0) : 0;
            const selDrvCost = sel ? Math.round(selDrvL * Number(sel.cost_per_liter ?? 15) * 100) / 100 : 0;

            w.document.write(`<!doctype html><html><head><meta charset="utf-8"/><title>Rapport Carburant SFTMGPS</title>
              <style>
                *{box-sizing:border-box}
                body{font-family:Inter,system-ui,Arial,sans-serif;padding:28px;color:#0f172a;background:#fff;margin:0}
                .banner{background:linear-gradient(135deg,#0f172a,#064e3b);color:#fff;padding:20px 24px;border-radius:14px;display:flex;justify-content:space-between;align-items:center;margin-bottom:18px}
                .banner h1{margin:0;font-size:20px;letter-spacing:.3px}
                .banner p{margin:4px 0 0;font-size:11px;color:#a7f3d0}
                .meta{text-align:right;font-size:11px;color:#cbd5e1}
                .kpis{display:grid;grid-template-columns:repeat(5,1fr);gap:10px;margin-bottom:18px}
                .kpi{padding:12px 14px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;border-left:4px solid #10b981}
                .kpi label{display:block;font-size:9px;text-transform:uppercase;color:#64748b;font-weight:700;margin-bottom:4px}
                .kpi strong{font-size:15px;color:#0f172a}
                .selbox{background:#f0f9ff;border:1px solid #bae6fd;border-radius:12px;padding:14px 18px;margin-bottom:18px;display:flex;justify-content:space-between;align-items:center}
                .box{border:1px solid #e2e8f0;border-radius:12px;padding:14px;margin-bottom:18px;background:#fff}
                .box h3{margin:0 0 10px;font-size:12px;text-transform:uppercase;color:#0f172a;letter-spacing:.5px}
                table{width:100%;border-collapse:collapse;font-size:11px}
                th{background:#0f172a;color:#fff;padding:9px 8px;text-align:left;font-size:10px;text-transform:uppercase}
                td{padding:8px;border-bottom:1px solid #e2e8f0}
                tfoot td{background:#ecfdf5;font-weight:900;border-top:2px solid #10b981;color:#065f46}
                .ftr{margin-top:26px;display:flex;justify-content:space-between;font-size:10px;color:#64748b;border-top:1px dashed #cbd5e1;padding-top:12px}
              </style></head><body>
              <div class="banner">
                <div>
                  <h1>SFTMGPS • Rapport Estimation Carburant &amp; Coûts</h1>
                  <p>Analyse télémétrique GPS réelle (${fuelEstDays} derniers jours) • Consommation Estimée &amp; Ralenti</p>
                </div>
                <div class="meta">
                  <div><strong>Réf :</strong> FUEL-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}</div>
                  <div><strong>Date :</strong> ${new Date().toLocaleString('fr-FR')}</div>
                </div>
              </div>
              ${sel ? `<div class="selbox">
                <div>
                  <div style="font-size:10px;text-transform:uppercase;color:#0369a1;font-weight:800">Véhicule Analysé : ${sel.vehicle_name} (${sel.license_plate || '-'})</div>
                  <div style="font-size:12px;margin-top:4px">Distance : <strong>${sel.distance_km} km</strong> • Paramètre : <strong>${Number(sel.liters_per_100).toFixed(2)} ${sel.measure_unit}</strong> @ <strong>${Number(sel.cost_per_liter).toFixed(2)} MAD/L</strong></div>
                </div>
                <div style="text-align:right">
                  <div style="font-size:10px;text-transform:uppercase;color:#0369a1;font-weight:800">Consommation Estimée</div>
                  <div style="font-size:18px;font-weight:900;color:#0284c7">${selDrvL.toFixed(2)} L <span style="font-size:13px;color:#047857">(${selDrvCost.toLocaleString()} MAD)</span></div>
                </div>
              </div>` : ''}
              <div class="kpis">
                <div class="kpi"><label>Distance Flotte</label><strong>${Number(totals.distanceKm).toLocaleString()} km</strong></div>
                <div class="kpi" style="border-left-color:#0284c7"><label>Consommation Estimée</label><strong style="color:#0284c7">${totalDrivingLiters} L</strong></div>
                <div class="kpi" style="border-left-color:#f59e0b"><label>Carburant Total</label><strong>${Number(totals.estimatedLiters).toLocaleString()} L</strong></div>
                <div class="kpi" style="border-left-color:#059669"><label>Coût Estimé Total</label><strong style="color:#047857">${Number(totals.estimatedCostMad).toLocaleString()} MAD</strong></div>
                <div class="kpi" style="border-left-color:#6366f1"><label>Coût / km</label><strong>${avgCostKm} DH/km</strong></div>
              </div>
              ${fleet.length > 0 ? `<div class="box"><h3>Comparatif Coût Carburant par Véhicule (MAD)</h3><svg width="100%" height="${Math.min(8, fleet.length) * 24 + 14}" viewBox="0 0 480 ${Math.min(8, fleet.length) * 24 + 14}">${barsSvg}</svg></div>` : ''}
              <table>
                <thead><tr><th>Véhicule</th><th>Mesure</th><th>Taux</th><th>Prix/L</th><th style="text-align:right">Distance</th><th style="text-align:right">Consommation Estimée</th><th style="text-align:right">Ralenti</th><th style="text-align:right">Carburant Total</th><th style="text-align:right">Coût Estimé</th><th style="text-align:right">Coût/km</th></tr></thead>
                <tbody>${rowsHtml || '<tr><td colspan="10" style="text-align:center">Aucune donnée</td></tr>'}</tbody>
                <tfoot><tr><td colspan="4">TOTAL FLOTTE (${fleet.length} véhicules)</td><td style="text-align:right">${totals.distanceKm} km</td><td style="text-align:right;color:#0284c7">${totalDrivingLiters} L (${totalDrivingCost.toLocaleString()} MAD)</td><td style="text-align:right">${totals.idleWasteLiters} L</td><td style="text-align:right">${totals.estimatedLiters} L</td><td style="text-align:right">${Number(totals.estimatedCostMad).toLocaleString()} MAD</td><td style="text-align:right">${avgCostKm} DH</td></tr></tfoot>
              </table>
              <div class="ftr">
                <div>SFTMGPS Télématique Flotte • Document officiel d&apos;audit carburant</div>
                <div>Visa Responsable Flotte : _______________________</div>
              </div>
              <script>setTimeout(()=>window.print(),300);</script></body></html>`);
            w.document.close();
          };

          const simDist = Math.max(0, Number(simDistanceKm) || 0);
          const simRate = Math.max(0, Number(fuelEstForm.liters_per_100) || 0);
          const simPrice = Math.max(0, Number(fuelEstForm.cost_per_liter) || 0);
          const simLiters =
            fuelEstForm.measure_unit === 'km/L'
              ? simRate > 0
                ? simDist / simRate
                : 0
              : fuelEstForm.measure_unit === 'L/h'
                ? simRate
                : (simDist * simRate) / 100;
          const simCostMad = simLiters * simPrice;

          return (
            <div className="space-y-3">
              <div className="p-3.5 rounded-2xl bg-[#111827] border border-amber-500/35 flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-widest text-amber-300">
                    Gestion Carburant</span>
                  <h4 className="text-xs font-semibold text-white flex items-center gap-1.5">
                    <Droplets className="w-3.5 h-3.5 text-amber-300" /> Estimation Carburant &amp; Coûts
                  </h4>
                  <p className="text-[11px] text-slate-300">
                    Calcul GPS réel par véhicule ({fuelEstDays} derniers jours)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={exportFuelEstPdf}
                  className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-amber-500 hover:text-slate-950 text-amber-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Printer className="w-3.5 h-3.5" /> PDF
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                <select
                  value={fuelEstForm.vehicle_id}
                  onChange={async (e) => {
                    const vid = e.target.value;
                    const found = fleet.find((x) => x.vehicle_id === vid);
                    if (found) {
                      setFuelEstForm({
                        vehicle_id: vid,
                        measure_unit: found.measure_unit || 'L/100km',
                        liters_per_100: Number(found.liters_per_100 ?? 14).toFixed(2),
                        cost_per_liter: Number(found.cost_per_liter ?? 15).toFixed(2),
                        tank_capacity: String(found.tank_capacity ?? 60),
                      });
                    } else {
                      setFuelEstForm((p) => ({ ...p, vehicle_id: vid }));
                    }
                    const r = await fetch(`${base}/fuel-estimation?days=${fuelEstDays}&vehicle_id=${vid}`, {
                      headers: headers(),
                    });
                    if (r.ok) setFuelEstData(await r.json());
                  }}
                  className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                >
                  {fleet.length === 0 && <option value="">-- Sélectionner Véhicule --</option>}
                  {fleet.map((f) => (
                    <option key={f.vehicle_id} value={f.vehicle_id}>
                      {f.vehicle_name} {f.license_plate ? `(${f.license_plate})` : ''}
                    </option>
                  ))}
                </select>
                <select
                  value={fuelEstDays}
                  onChange={async (e) => {
                    const nd = Number(e.target.value);
                    setFuelEstDays(nd);
                    const q = new URLSearchParams({ days: String(nd) });
                    if (fuelEstForm.vehicle_id) q.set('vehicle_id', fuelEstForm.vehicle_id);
                    const r = await fetch(`${base}/fuel-estimation?${q.toString()}`, { headers: headers() });
                    if (r.ok) setFuelEstData(await r.json());
                  }}
                  className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                >
                  <option value={1}>Aujourd&apos;hui (24h)</option>
                  <option value={7}>7 derniers jours</option>
                  <option value={30}>30 derniers jours</option>
                </select>
              </div>

              {sel && (() => {
                const drvL = Number(sel.driving_liters ?? sel.estimated_liters ?? 0);
                const drvCost = Math.round(drvL * Number(sel.cost_per_liter ?? 15) * 100) / 100;
                return (
                <div className="space-y-1.5">
                  <div className="p-2.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-between">
                    <div>
                      <span className="text-[11px] uppercase font-semibold text-emerald-400 block">
                        Consommation Estimée ({sel.distance_km} km)
                      </span>
                      <span className="text-sm font-semibold text-white">
                        {drvL.toFixed(2)} L <span className="text-emerald-300">• {drvCost.toLocaleString()} MAD</span>
                      </span>
                    </div>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-950/80 text-slate-200 font-mono border border-white/[0.08]">
                      {Number(sel.liters_per_100).toFixed(2)} {sel.measure_unit}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 text-center">
                    <div className="p-2 rounded-xl bg-white/[0.04] border border-white/[0.06]">
                      <div className="text-[11px] text-slate-400">Distance</div>
                      <div className="text-xs font-semibold text-emerald-400">{sel.distance_km} km</div>
                    </div>
                    <div className="p-2 rounded-xl bg-white/[0.04] border border-white/[0.06]">
                      <div className="text-[11px] text-slate-400">Carburant</div>
                      <div className="text-xs font-semibold text-amber-300">{sel.estimated_liters} L</div>
                    </div>
                    <div className="p-2 rounded-xl bg-white/[0.04] border border-emerald-400/25">
                      <div className="text-[11px] text-slate-400">Coût Estimé</div>
                      <div className="text-xs font-semibold text-emerald-300">{sel.estimated_cost_mad} MAD</div>
                    </div>
                    <div className="p-2 rounded-xl bg-white/[0.04] border border-white/[0.06]">
                      <div className="text-[11px] text-slate-400">Coût / km</div>
                      <div className="text-xs font-semibold text-white">{sel.cost_per_km_mad} DH</div>
                    </div>
                  </div>
                </div>
                );
              })()}

              {sel && sel.idle_waste_liters > 0 && (
                <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-400/25 text-[11px] text-rose-200 flex items-center justify-between">
                  <span> Ralenti moteur ({sel.idle_min} min)</span>
                  <strong>
                    -{sel.idle_waste_liters} L ({Math.round(sel.idle_waste_liters * sel.cost_per_liter)} MAD gaspillés)
                  </strong>
                </div>
              )}

              {/* 2-Column Wide Fuel Studio: Left = Parameters & Simulator, Right = Fleet Summary Table */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div className="lg:col-span-5 space-y-4">
              {/* Fuel Profile Config Form (Mesure / L/100km / Coût par litre) */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const r = await fetch(`${base}/fuel-estimation/profile`, {
                    method: 'PUT',
                    headers: headers(),
                    body: JSON.stringify({
                      vehicle_id: fuelEstForm.vehicle_id,
                      measure_unit: fuelEstForm.measure_unit,
                      liters_per_100: Number(fuelEstForm.liters_per_100),
                      cost_per_liter: Number(fuelEstForm.cost_per_liter),
                      tank_capacity: Number(fuelEstForm.tank_capacity || 60),
                    }),
                  });
                  if (r.ok) {
                    say('Paramètres carburant enregistrés & recalculés !');
                    load();
                  }
                }}
                className="p-3 rounded-2xl bg-slate-950/90 border border-white/[0.1] space-y-2 text-[11px]"
              >
                <p className="font-bold text-amber-200 text-[11px] uppercase tracking-wider">
                  Paramètres d&apos;estimation du véhicule
                </p>
                <div>
                  <label className="text-[11px] text-slate-400 block mb-0.5">Mesure du carburant :</label>
                  <select
                    value={fuelEstForm.measure_unit}
                    onChange={(e) => setFuelEstForm({ ...fuelEstForm, measure_unit: e.target.value as any })}
                    className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-slate-100"
                  >
                    <option value="L/100km">L/100km (Litres par 100 kilomètres)</option>
                    <option value="km/L">km/L (Kilomètres par Litre)</option>
                    <option value="L/h">L/h (Litres par heure moteur)</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-0.5">
                      {fuelEstForm.measure_unit === 'km/L'
                        ? 'km par Litre :'
                        : fuelEstForm.measure_unit === 'L/h'
                          ? 'Litres / Heure :'
                          : 'Litres Par 100 kilomètres :'}
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={fuelEstForm.liters_per_100}
                      onChange={(e) => setFuelEstForm({ ...fuelEstForm, liters_per_100: e.target.value })}
                      className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-slate-100 font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-0.5">Coût pour litre (MAD) :</label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={fuelEstForm.cost_per_liter}
                      onChange={(e) => setFuelEstForm({ ...fuelEstForm, cost_per_liter: e.target.value })}
                      className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-slate-100 font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 block mb-0.5">Capacité réservoir (L) :</label>
                  <input
                    type="number"
                    value={fuelEstForm.tank_capacity}
                    onChange={(e) => setFuelEstForm({ ...fuelEstForm, tank_capacity: e.target.value })}
                    className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-slate-100 font-mono"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold cursor-pointer"
                >
                  Enregistrer &amp; Calculer Estimation
                </button>
              </form>

              {/* Live Quick Simulator */}
              <div className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-500/25 space-y-2 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-200">Simulateur Rapide</span>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min={0}
                      value={simDistanceKm}
                      onChange={(e) => setSimDistanceKm(e.target.value)}
                      className="w-20 bg-slate-900 border border-white/[0.12] rounded-lg px-2 py-0.5 text-right text-white font-mono"
                    />
                    <span className="text-[11px] text-slate-400">
                      {fuelEstForm.measure_unit === 'L/h' ? 'h' : 'km'}
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-center">
                  <div className="p-2 rounded-xl bg-slate-950/75 border border-white/[0.06]">
                    <span className="text-[11px] text-slate-400 block">Consommation Estimée</span>
                    <strong className="text-amber-300 font-semibold">{simLiters.toFixed(2)} L</strong>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-950/75 border border-emerald-400/25">
                    <span className="text-[11px] text-slate-400 block">Coût Estimé</span>
                    <strong className="text-emerald-300 font-semibold">{simCostMad.toFixed(2)} MAD</strong>
                  </div>
                </div>
              </div>
              </div>

              {/* Right Column: Fleet Summary */}
              <div className="lg:col-span-7 space-y-2.5 p-4 rounded-2xl bg-[#111827] border border-white/[0.08]">
                <div className="flex items-center justify-between text-xs text-slate-400 pb-2 border-b border-white/[0.08]">
                  <span className="font-semibold text-white">Synthèse Flotte ({fleet.length} véhicules)</span>
                  <strong className="text-emerald-400 font-mono">
                    {totals.estimatedLiters} L • {Number(totals.estimatedCostMad).toLocaleString()} MAD
                  </strong>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {fleet.map((f) => (
                  <div
                    key={f.vehicle_id}
                    onClick={async () => {
                      setFuelEstForm({
                        vehicle_id: f.vehicle_id,
                        measure_unit: f.measure_unit || 'L/100km',
                        liters_per_100: Number(f.liters_per_100).toFixed(2),
                        cost_per_liter: Number(f.cost_per_liter).toFixed(2),
                        tank_capacity: String(f.tank_capacity ?? 60),
                      });
                      const r = await fetch(`${base}/fuel-estimation?days=${fuelEstDays}&vehicle_id=${f.vehicle_id}`, {
                        headers: headers(),
                      });
                      if (r.ok) setFuelEstData(await r.json());
                    }}
                    className={`p-3 rounded-xl border cursor-pointer flex items-center justify-between text-xs transition-colors ${
                      f.vehicle_id === fuelEstForm.vehicle_id
                        ? 'bg-emerald-500/10 border-emerald-500/45'
                        : 'bg-slate-950/60 border-white/[0.08] hover:border-white/20'
                    }`}
                  >
                    <div>
                      <p className="font-semibold text-white">{f.vehicle_name}</p>
                      <p className="text-[11px] text-slate-400">
                        {f.distance_km} km • {Number(f.liters_per_100).toFixed(2)} {f.measure_unit} @ {Number(f.cost_per_liter).toFixed(2)} MAD/L
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-amber-300 font-mono">{f.estimated_liters} L</p>
                      <p className="text-[11px] text-emerald-400 font-medium font-mono">{f.estimated_cost_mad} MAD</p>
                    </div>
                  </div>
                ))}
                </div>
              </div>
              </div>
            </div>
          );
        })()}

        {/* ── TRACEUR 3D ICON STUDIO & LIVE MAP SMOOTHNESS ── */}
        {sub === 'traceur' && (() => {
          const saveTraceur = async (applyToAll = false) => {
            // Instant local fallback persistence so map updates immediately even if backend restarts
            const localUpdated: Record<string, TraceurProfile> = { ...traceurProfiles };
            if (applyToAll) {
              vehiclesList.forEach((v) => {
                localUpdated[v.vehicleId] = { ...traceurForm };
              });
            } else if (traceurVehId) {
              localUpdated[traceurVehId] = { ...traceurForm };
            }
            try {
              localStorage.setItem('sftm_traceur_profiles_v1', JSON.stringify(localUpdated));
            } catch {}
            setTraceurProfiles(localUpdated);
            onTraceurUpdated?.(localUpdated);

            try {
              const r = await fetch(`${base}/traceur/profile`, {
                method: 'PUT',
                headers: headers(),
                body: JSON.stringify({
                  vehicle_id: traceurVehId,
                  ...traceurForm,
                  applyToAll,
                }),
              });
              if (r.ok) {
                const j = await r.json();
                const nextProfiles = { ...localUpdated, ...(j.profiles || {}) };
                try {
                  localStorage.setItem('sftm_traceur_profiles_v1', JSON.stringify(nextProfiles));
                } catch {}
                setTraceurProfiles(nextProfiles);
                onTraceurUpdated?.(nextProfiles);
              }
            } catch {}
            say(
              applyToAll
                ? 'Icône et précision appliquées à toute la flotte sur la carte !'
                : 'Icône Traceur enregistrée et mise à jour sur la carte !',
            );
          };

          const previewSvg = renderTopDownVehicleSvg(
            traceurForm.iconType,
            traceurForm.colorByStatus ? '#10b981' : traceurForm.color,
            Math.max(30, Math.min(44, traceurForm.size + 6)),
            true,
          );

          return (
            <div className="space-y-3">
              <div className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-widest text-emerald-300">
                      Traceur Studio Traceur
                    </span>
                    <h4 className="text-xs font-semibold text-white flex items-center gap-1.5">
                      <Navigation className="w-3.5 h-3.5 text-emerald-300" /> Icônes 3D, Anti-Dérive &amp; Précision
                    </h4>
                  </div>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold">
                    {previewHeading}° Cap • {traceurForm.size}px
                  </span>
                </div>

                {/* Live 360° Interactive Street-Scale Preview */}
                <div className="relative h-28 rounded-2xl bg-[#0b1322] border border-white/[0.08] flex items-center justify-center overflow-hidden">
                  {/* Simulated road lane lines for real-world scale reference */}
                  <div className="absolute inset-y-0 w-16 bg-slate-800/50 border-x border-slate-600/40" />
                  <div className="absolute inset-y-0 w-0.5 border-l-2 border-dashed border-amber-400/40" />
                  {traceurForm.showPulse && (
                    <div className="absolute w-14 h-14 rounded-full bg-emerald-400/20 " />
                  )}
                  <div
                    style={{
                      transform: `rotate(${traceurForm.rotateHeading ? previewHeading : 0}deg)`,
                      transition: 'transform 0.35s ease-out',
                    }}
                    dangerouslySetInnerHTML={{ __html: previewSvg }}
                  />
                </div>

                <div className="flex items-center gap-2 text-[11px]">
                  <span className="text-slate-400 shrink-0">Tester Cap 360°</span>
                  <input
                    type="range"
                    min={0}
                    max={360}
                    value={previewHeading}
                    onChange={(e) => setPreviewHeading(Number(e.target.value))}
                    className="flex-1 accent-emerald-400 cursor-pointer"
                  />
                </div>
              </div>

              {/* Vehicle Picker */}
              <select
                value={traceurVehId}
                onChange={(e) => {
                  const vid = e.target.value;
                  setTraceurVehId(vid);
                  setTraceurForm({ ...DEFAULT_TRACEUR_PROFILE, ...(traceurProfiles[vid] || {}) });
                }}
                className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-2 text-xs text-slate-100"
              >
                {vehiclesList.length === 0 && <option value="">-- Aucun véhicule --</option>}
                {vehiclesList.map((v) => (
                  <option key={v.vehicleId} value={v.vehicleId}>
                     {v.name} {v.licensePlate ? `(${v.licensePlate})` : ''}
                  </option>
                ))}
              </select>

              {/* 8 Top-Down Vehicle Icon Cards */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold uppercase text-slate-400 px-1">
                  Modèle d&apos;icône Traceur
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {TRACEUR_ICON_CATALOG.map((ic) => {
                    const active = traceurForm.iconType === ic.id;
                    const thumb = renderTopDownVehicleSvg(
                      ic.id as TraceurIconType,
                      traceurForm.color,
                      26,
                      false,
                    );
                    return (
                      <button
                        key={ic.id}
                        type="button"
                        onClick={() => setTraceurForm({ ...traceurForm, iconType: ic.id })}
                        className={`p-2 rounded-2xl border flex flex-col items-center gap-1 cursor-pointer transition-all ${
                          active
                            ? 'bg-emerald-500/20 border-emerald-400 shadow-lg '
                            : 'bg-white/[0.03] border-white/[0.08] hover:border-white/25'
                        }`}
                      >
                        <div className="h-9 flex items-center justify-center" dangerouslySetInnerHTML={{ __html: thumb }} />
                        <span className="text-[11px] font-bold text-slate-200 truncate max-w-full">{ic.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Color Picker */}
              <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-slate-200">Couleur du Traceur</span>
                  <input
                    type="color"
                    value={traceurForm.color}
                    onChange={(e) => setTraceurForm({ ...traceurForm, color: e.target.value, colorByStatus: false })}
                    className="w-7 h-5 rounded cursor-pointer bg-transparent border-0"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {TRACEUR_COLORS.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      title={c.name}
                      onClick={() => setTraceurForm({ ...traceurForm, color: c.hex, colorByStatus: false })}
                      className={`w-6 h-6 rounded-full border-2 cursor-pointer transition-transform ${
                        traceurForm.color.toLowerCase() === c.hex.toLowerCase() && !traceurForm.colorByStatus
                          ? 'border-emerald-400 scale-110'
                          : 'border-white/20'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                </div>
                <label className="flex items-center justify-between text-[11px] text-slate-200 pt-1 cursor-pointer">
                  <span>Couleur dynamique selon statut (Actif / Ralenti / Off)</span>
                  <input
                    type="checkbox"
                    checked={traceurForm.colorByStatus}
                    onChange={(e) => setTraceurForm({ ...traceurForm, colorByStatus: e.target.checked })}
                  />
                </label>
              </div>

              {/* World-Class Map Behavior & Anti-Jitter Precision Settings */}
              <div className="p-3 rounded-2xl bg-slate-950/90 border border-white/[0.08] space-y-2.5 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="text-slate-300 font-bold">Taille sur carte (Échelle rue)</span>
                  <div className="flex gap-1">
                    {[22, 28, 34].map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setTraceurForm({ ...traceurForm, size: sz })}
                        className={`px-2 py-0.5 rounded-lg font-bold cursor-pointer ${
                          traceurForm.size === sz
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-white/[0.06] text-slate-300'
                        }`}
                      >
                        {sz === 22 ? 'Petit' : sz === 28 ? 'Normal' : 'Grand'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-300 font-bold">Anti-Dérive GPS (Arrêt)</span>
                  <div className="flex gap-1">
                    {[6, 8, 12, 18].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setTraceurForm({ ...traceurForm, deadbandMeters: m })}
                        className={`px-2 py-0.5 rounded-lg font-bold cursor-pointer ${
                          (traceurForm.deadbandMeters ?? 8) === m
                            ? 'bg-cyan-500 text-slate-950'
                            : 'bg-white/[0.06] text-slate-300'
                        }`}
                      >
                        {m}m
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-300 font-bold">Précision Courbes</span>
                  <div className="flex gap-1">
                    {([
                      ['direct', 'Direct'],
                      ['balanced', 'Équilibré'],
                      ['ultra', 'Fluide+'],
                    ] as const).map(([mode, lbl]) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setTraceurForm({ ...traceurForm, curvePrecision: mode })}
                        className={`px-2 py-0.5 rounded-lg font-bold cursor-pointer ${
                          (traceurForm.curvePrecision || 'balanced') === mode
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-white/[0.06] text-slate-300'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-center justify-between text-slate-200 cursor-pointer pt-1 border-t border-white/[0.06]">
                  <span>Mouvement fluide (Interpolation GPS)</span>
                  <input
                    type="checkbox"
                    checked={traceurForm.smoothMove}
                    onChange={(e) => setTraceurForm({ ...traceurForm, smoothMove: e.target.checked })}
                  />
                </label>
                <label className="flex items-center justify-between text-slate-200 cursor-pointer">
                  <span>Rotation automatique selon Cap GPS</span>
                  <input
                    type="checkbox"
                    checked={traceurForm.rotateHeading}
                    onChange={(e) => setTraceurForm({ ...traceurForm, rotateHeading: e.target.checked })}
                  />
                </label>
                <label className="flex items-center justify-between text-slate-200 cursor-pointer">
                  <span>Halo lumineux de statut</span>
                  <input
                    type="checkbox"
                    checked={traceurForm.showPulse}
                    onChange={(e) => setTraceurForm({ ...traceurForm, showPulse: e.target.checked })}
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => saveTraceur(false)}
                  className="py-2 rounded-xl bg-emerald-600 text-slate-950 font-semibold text-[11px] cursor-pointer"
                >
                  Enregistrer Véhicule
                </button>
                <button
                  type="button"
                  onClick={() => saveTraceur(true)}
                  className="py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/[0.12] text-white font-bold text-[11px] cursor-pointer"
                >
                  Appliquer à la Flotte
                </button>
              </div>
            </div>
          );
        })()}

        {/* ── COLD-CHAIN MONITORING & GRAPH ( CRYO-GUARD) ── */}
        {sub === 'cold_chain' && (() => {
          const pts: Array<{ time: string; tempC: number; breach: boolean }> = coldChainData?.points || [];
          const stats = coldChainData?.stats || {};
          const minCfg = Number(coldChainCfg.minTempC);
          const maxCfg = Number(coldChainCfg.maxTempC);

          const chartMin = Math.min(minCfg - 5, ...(pts.length ? pts.map((p) => p.tempC) : [minCfg]));
          const chartMax = Math.max(maxCfg + 5, ...(pts.length ? pts.map((p) => p.tempC) : [maxCfg]));
          const span = Math.max(1, chartMax - chartMin);
          const W = 320;
          const H = 130;
          const yFor = (t: number) => H - ((t - chartMin) / span) * (H - 18) - 9;
          const polyPts =
            pts.length > 1
              ? pts.map((p, i) => `${((i / (pts.length - 1)) * (W - 16) + 8).toFixed(1)},${yFor(p.tempC).toFixed(1)}`).join(' ')
              : '';
          const areaPts =
            pts.length > 1
              ? `8,${H - 9} ${polyPts} ${W - 8},${H - 9}`
              : '';
          const yMinLine = yFor(minCfg);
          const yMaxLine = yFor(maxCfg);

          return (
            <div className="space-y-3">
              <div className="relative overflow-hidden p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 shadow-lg flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-widest text-emerald-400">
                    Cryo-Guard AI 
                  </span>
                  <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                    <Thermometer className="w-3.5 h-3.5 text-emerald-400" />
                    Chaîne du Froid (Pharma / Agro)
                  </div>
                  <div className="text-[11px] text-slate-300">
                    Alerte auto WhatsApp &amp; Gmail si hors-seuil &gt; {coldChainCfg.alertDelayMin} min
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold uppercase shrink-0 ${
                    stats.inBreachNow
                      ? 'bg-rose-500/25 text-rose-200 border border-rose-400/50 '
                      : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                  }`}
                >
                  {stats.inBreachNow ? 'HORS SEUIL !' : 'Conforme'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                <select
                  value={coldVehicleId}
                  onChange={async (e) => {
                    const vid = e.target.value;
                    setColdVehicleId(vid);
                    const q = new URLSearchParams({ hours: String(coldHours), vehicle_id: vid });
                    const r = await fetch(`${base}/cold-chain?${q.toString()}`, { headers: headers() });
                    if (r.ok) setColdChainData(await r.json());
                  }}
                  className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                >
                  {(coldChainData?.vehicles || vehiclesList).map((v: any) => (
                    <option key={v.id} value={v.id}>
                      {v.name} {v.plate_number ? `(${v.plate_number})` : ''}
                    </option>
                  ))}
                </select>
                <select
                  value={coldHours}
                  onChange={async (e) => {
                    const hrs = Number(e.target.value);
                    setColdHours(hrs);
                    const q = new URLSearchParams({ hours: String(hrs) });
                    if (coldVehicleId) q.set('vehicle_id', coldVehicleId);
                    const r = await fetch(`${base}/cold-chain?${q.toString()}`, { headers: headers() });
                    if (r.ok) setColdChainData(await r.json());
                  }}
                  className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-slate-100"
                >
                  <option value={6}>Dernières 6 heures</option>
                  <option value={24}>Dernières 24 heures</option>
                  <option value={72}>Derniers 3 jours</option>
                  <option value={168}>7 jours</option>
                </select>
              </div>

              <div className="grid grid-cols-4 gap-1.5 text-center">
                <div className="p-2 rounded-xl bg-white/[0.04] border border-emerald-500/20">
                  <div className="text-[11px] text-slate-400">Actuelle</div>
                  <div className={`text-xs font-semibold ${stats.inBreachNow ? 'text-rose-400' : 'text-emerald-400'}`}>
                    {stats.currentTempC !== null && stats.currentTempC !== undefined ? `${stats.currentTempC}°C` : '--'}
                  </div>
                </div>
                <div className="p-2 rounded-xl bg-white/[0.04] border border-white/[0.06]">
                  <div className="text-[11px] text-slate-400">Min</div>
                  <div className="text-xs font-semibold text-sky-300">
                    {stats.minObserved !== null && stats.minObserved !== undefined ? `${stats.minObserved}°C` : '--'}
                  </div>
                </div>
                <div className="p-2 rounded-xl bg-white/[0.04] border border-white/[0.06]">
                  <div className="text-[11px] text-slate-400">Max</div>
                  <div className="text-xs font-semibold text-amber-300">
                    {stats.maxObserved !== null && stats.maxObserved !== undefined ? `${stats.maxObserved}°C` : '--'}
                  </div>
                </div>
                <div className="p-2 rounded-xl bg-white/[0.04] border border-white/[0.06]">
                  <div className="text-[11px] text-slate-400">Moyenne</div>
                  <div className="text-xs font-semibold text-emerald-300">
                    {stats.avgObserved !== null && stats.avgObserved !== undefined ? `${stats.avgObserved}°C` : '--'}
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-slate-950/95 border border-emerald-500/20">
                <div className="flex items-center justify-between text-[11px] text-slate-300 mb-2">
                  <span className="font-bold text-slate-200">Télémétrie Thermique (°C)</span>
                  <span className="px-2 py-0.5 rounded-full bg-white/[0.06] text-[11px]">
                    Zone Sûre : {minCfg}°C .. {maxCfg}°C
                  </span>
                </div>
                {pts.length > 1 ? (
                  <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-36 overflow-visible">
                    <defs>
                      <linearGradient id="cryoAreaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.35" />
                        <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.02" />
                      </linearGradient>
                    </defs>
                    <rect
                      x="8"
                      y={Math.min(yMaxLine, yMinLine)}
                      width={W - 16}
                      height={Math.max(2, Math.abs(yMinLine - yMaxLine))}
                      fill="rgba(16,185,129,0.08)"
                    />
                    <line x1="8" y1={yMaxLine} x2={W - 8} y2={yMaxLine} stroke="#f43f5e" strokeWidth="1" strokeDasharray="4 3" />
                    <line x1="8" y1={yMinLine} x2={W - 8} y2={yMinLine} stroke="#38bdf8" strokeWidth="1" strokeDasharray="4 3" />
                    <polygon fill="url(#cryoAreaGrad)" points={areaPts} />
                    <polyline fill="none" stroke="#22d3ee" strokeWidth="2.2" points={polyPts} />
                    {pts.map((p, i) => {
                      if (!p.breach) return null;
                      const cx = (i / (pts.length - 1)) * (W - 16) + 8;
                      const cy = yFor(p.tempC);
                      return <circle key={i} cx={cx} cy={cy} r="3" fill="#f43f5e" stroke="#fff" strokeWidth="0.7" />;
                    })}
                  </svg>
                ) : (
                  <div className="h-24 flex items-center justify-center text-[11px] text-slate-400 text-center">
                    Aucune donnée capteur température reçue pour ce véhicule sur la période.
                  </div>
                )}
              </div>

              {coldChainData?.recentAlerts?.length > 0 && (
                <div className="p-2.5 rounded-2xl bg-rose-500/10 border border-rose-400/25 space-y-1.5">
                  <div className="text-[11px] font-semibold text-rose-200 uppercase">
                    Dernières Alertes Hors-Seuil ({coldChainData.recentAlerts.length})
                  </div>
                  {coldChainData.recentAlerts.slice(0, 3).map((al: any) => (
                    <div key={al.id} className="text-[11px] text-rose-100/90 flex justify-between gap-2 border-t border-rose-400/15 pt-1">
                      <span className="truncate">{al.message}</span>
                      <span className="text-[11px] text-rose-300 shrink-0">
                        {al.created_at ? new Date(al.created_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : ''}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="p-2.5 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-2 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-200">Configuration Seuils &amp; Alertes</span>
                  <label className="flex items-center gap-1.5 text-[11px] text-emerald-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={coldChainCfg.enabled}
                      onChange={(e) => setColdChainCfg({ ...coldChainCfg, enabled: e.target.checked })}
                    />
                    Actif
                  </label>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-0.5">Min (°C)</label>
                    <input
                      type="number"
                      value={coldChainCfg.minTempC}
                      onChange={(e) => setColdChainCfg({ ...coldChainCfg, minTempC: Number(e.target.value) })}
                      className="w-full bg-slate-900 border border-white/[0.1] rounded-lg px-2 py-1 text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-0.5">Max (°C)</label>
                    <input
                      type="number"
                      value={coldChainCfg.maxTempC}
                      onChange={(e) => setColdChainCfg({ ...coldChainCfg, maxTempC: Number(e.target.value) })}
                      className="w-full bg-slate-900 border border-white/[0.1] rounded-lg px-2 py-1 text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-0.5">Délai (min)</label>
                    <input
                      type="number"
                      min={1}
                      value={coldChainCfg.alertDelayMin}
                      onChange={(e) => setColdChainCfg({ ...coldChainCfg, alertDelayMin: Number(e.target.value) })}
                      className="w-full bg-slate-900 border border-white/[0.1] rounded-lg px-2 py-1 text-slate-100"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const r = await fetch(`${base}/cold-chain/config`, {
                      method: 'PUT',
                      headers: headers(),
                      body: JSON.stringify(coldChainCfg),
                    });
                    if (r.ok) {
                      setToast('Seuils Chaîne du Froid enregistrés !');
                      setTimeout(() => setToast(null), 2600);
                      load();
                    }
                  }}
                  className="w-full py-1.5 rounded-xl bg-emerald-600 hover:opacity-95 text-slate-950 font-semibold cursor-pointer"
                >
                  Enregistrer Seuils &amp; Alerte WhatsApp/Gmail
                </button>
              </div>
            </div>
          );
        })()}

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
            assurance: ' Assurance',
            visite_technique: ' Visite Technique',
            vignette: ' Vignette',
            carte_grise: ' Carte Grise',
            autorisation: ' Agrément / Mأذونية',
            permis: ' Permis Conduire',
            extincteur: ' Extincteur',
            tachygraphe: ' Tachygraphe',
          };

          return (
            <>
              {/* Smart Compliance Score & KPI Bar */}
              <div className="p-3 rounded-2xl bg-emerald-600 border border-white/[0.1] space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-semibold uppercase text-emerald-400">Conformité Flotte</span>
                    <p className="text-lg font-semibold text-white">{compliancePct}% Conforme</p>
                  </div>
                  <div className="text-right">
                    <span className="text-[11px] text-slate-400 block">Budget Annuel Docs</span>
                    <strong className="text-xs font-semibold text-emerald-300">{totalCost.toLocaleString()} MAD</strong>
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
                <div className="grid grid-cols-4 gap-1 text-center text-[11px] font-semibold pt-0.5">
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
                  className="flex-1 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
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
                      <option value="assurance"> Assurance</option>
                      <option value="visite_technique"> Visite Technique</option>
                      <option value="vignette"> Vignette</option>
                      <option value="carte_grise"> Carte Grise</option>
                      <option value="autorisation"> Agrément / Mأذونية</option>
                      <option value="permis"> Permis de conduire</option>
                      <option value="extincteur"> Extincteur</option>
                      <option value="tachygraphe"> Tachygraphe</option>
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
                  <label className="block text-[11px] text-emerald-400 font-bold cursor-pointer">
                     Joindre Scan / Photo du document (optionnel) :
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
                      className="mt-1 block w-full text-[11px] text-slate-400"
                    />
                  </label>
                  <button type="submit" className="w-full py-2 rounded-xl bg-emerald-500 text-slate-950 font-semibold cursor-pointer">
                    Enregistrer Document
                  </button>
                </form>
              )}

              {/* Search & Filter Bar */}
              <div className="space-y-1.5">
                <input
                  value={docSearch}
                  onChange={(e) => setDocSearch(e.target.value)}
                  placeholder=" Rechercher (Véhicule, N° police, AXA, Dekra...)"
                  className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-slate-100 text-[11px]"
                />
                <div className="grid grid-cols-4 gap-1 text-[11px] font-bold">
                  {[
                    { id: 'all' as const, lbl: 'Tous' },
                    { id: 'urgent' as const, lbl: ' Urgents' },
                    { id: 'soon' as const, lbl: ' ≤30j' },
                    { id: 'valid' as const, lbl: ' Valides' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setDocFilter(f.id)}
                      className={`py-1 rounded-lg cursor-pointer ${
                        docFilter === f.id ? 'bg-emerald-600 text-white' : 'bg-slate-900 text-slate-400'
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
                    <span className="font-semibold text-white text-xs">
                      {docTypeLabels[d.doc_type] || d.doc_type.replace('_', ' ')}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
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
                  <p className="text-[11px] text-slate-300">
                    {d.vehicle_name || d.driver_name || 'Flotte'}
                    {d.issuer ? ` • ${d.issuer}` : ''}
                    {d.doc_number ? ` • N° ${d.doc_number}` : ''}
                    {Number(d.cost) > 0 ? ` • ${Number(d.cost).toLocaleString()} MAD` : ''}
                  </p>
                  <p className="text-[11px] text-slate-400">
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
                      className="py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-emerald-200 text-[11px] font-bold cursor-pointer"
                    >
                       Renouveler (+1 an)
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
                      className="py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-slate-200 text-[11px] font-bold cursor-pointer"
                    >
                       Rappel Maintenant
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
            <div className="p-3 rounded-2xl bg-rose-600 border border-rose-400/35 space-y-1">
              <p className="font-semibold text-rose-300 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" /> Protection Anti-Vol Avancée
              </p>
              <p className="text-[11px] text-slate-300">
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
                  <span className="text-slate-400 block text-[11px]">Début (heure)</span>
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
                  <span className="text-slate-400 block text-[11px]">Fin (heure)</span>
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

              <div className="h-px bg-white/[0.08]" />

              <label className="flex items-center justify-between cursor-pointer">
                <span className="font-bold text-amber-200">Détection Brouillage GSM &amp; Sabotage (Power-Cut)</span>
                <input
                  type="checkbox"
                  checked={antiTheft.jammingTamperAlertEnabled !== false}
                  onChange={(e) => setAntiTheft({ ...antiTheft, jammingTamperAlertEnabled: e.target.checked })}
                />
              </label>
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-[11px] text-rose-200">Verrouillage Moteur Auto si Brouillage / Câble Coupé</span>
                <input
                  type="checkbox"
                  checked={!!antiTheft.tamperAutoImmobilizer}
                  onChange={(e) => setAntiTheft({ ...antiTheft, tamperAutoImmobilizer: e.target.checked })}
                />
              </label>

              <button type="submit" className="w-full py-2 rounded-xl bg-emerald-500 text-slate-950 font-semibold cursor-pointer">
                Sauvegarder Protection
              </button>
              <button
                type="button"
                onClick={async () => {
                  const r = await fetch(`${base}/anti-theft/check`, { method: 'POST', headers: headers() });
                  const d = await r.json().catch(() => ({}));
                  say(`Scan terminé : ${d.checked || 0} véhicule(s), ${d.events?.length || 0} alerte(s).`);
                }}
                className="w-full py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-emerald-400 font-bold cursor-pointer"
              >
                Lancer Vérification Anti-Vol
              </button>
            </form>
          </>
        )}

        {/* ── LIVE ETA & DIGITAL PROOF OF DELIVERY (e-POD) ── */}
        {sub === 'epod' && (
          <>
            {/* Client Logistics Portal & Webhook API */}
            <div className="p-3 rounded-2xl bg-slate-700 border border-violet-400/30 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-violet-200 text-[11px] flex items-center gap-1.5">
                  <ExternalLink className="w-3.5 h-3.5 text-violet-300" /> Portail Client &amp; Webhook API
                </span>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-violet-500/20 text-violet-200 font-bold">
                  B2B Self-Service
                </span>
              </div>

              <div className="flex gap-1.5">
                <input
                  value={portalClientName}
                  onChange={(e) => setPortalClientName(e.target.value)}
                  placeholder="Nom du client (ex: Marjane, Centrale...)"
                  className="flex-1 bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-[11px] text-slate-100"
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!portalClientName.trim()) return;
                    const r = await fetch(`${base}/portals`, {
                      method: 'POST',
                      headers: headers(),
                      body: JSON.stringify({ client_name: portalClientName.trim() }),
                    });
                    if (r.ok) {
                      setPortalClientName('');
                      say('Lien Portail Client créé !');
                      load();
                    }
                  }}
                  className="px-3 py-1.5 rounded-xl bg-violet-500 text-white text-[11px] font-bold cursor-pointer shrink-0"
                >
                  + Portail
                </button>
              </div>

              {portalsList.length > 0 && (
                <div className="space-y-1 max-h-28 overflow-y-auto">
                  {portalsList.map((p: any) => {
                    const url =
                      typeof window !== 'undefined' ? `${window.location.origin}/portal/${p.token}` : `/portal/${p.token}`;
                    return (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-slate-900/80 border border-white/[0.06] text-[11px]"
                      >
                        <span className="font-bold text-white truncate">{p.client_name}</span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(url);
                              say(`Lien copié : ${url}`);
                            }}
                            className="px-2 py-0.5 rounded-lg bg-emerald-500/20 text-slate-200 font-bold cursor-pointer"
                          >
                            Copier lien
                          </button>
                          <a
                            href={`/portal/${p.token}`}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2 py-0.5 rounded-lg bg-white/10 text-white font-bold"
                          >
                            Ouvrir
                          </a>
                          <button
                            type="button"
                            onClick={() => act(`/portals/${p.id}`, 'DELETE', 'Portail supprimé.')}
                            className="text-slate-400 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="pt-1 border-t border-white/[0.08] space-y-1.5 text-[11px]">
                <label className="flex items-center justify-between cursor-pointer text-slate-200 font-bold">
                  <span>Webhook ERP / API Temps Réel</span>
                  <input
                    type="checkbox"
                    checked={webhookCfg.enabled}
                    onChange={(e) => setWebhookCfg({ ...webhookCfg, enabled: e.target.checked })}
                  />
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    value={webhookCfg.url}
                    onChange={(e) => setWebhookCfg({ ...webhookCfg, url: e.target.value })}
                    placeholder="https://erp.client.ma/webhook"
                    className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1 text-slate-100"
                  />
                  <input
                    value={webhookCfg.secret}
                    onChange={(e) => setWebhookCfg({ ...webhookCfg, secret: e.target.value })}
                    placeholder="Secret HMAC-SHA256"
                    className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1 text-slate-100"
                  />
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      const r = await fetch(`${base}/webhook/config`, {
                        method: 'PUT',
                        headers: headers(),
                        body: JSON.stringify(webhookCfg),
                      });
                      if (r.ok) say('Webhook API enregistré !');
                    }}
                    className="flex-1 py-1 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold cursor-pointer"
                  >
                    Sauvegarder Webhook
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const r = await fetch(`${base}/webhook/test`, { method: 'POST', headers: headers() });
                      const j = await r.json().catch(() => ({}));
                      say(j.sent ? `Webhook test envoyé (HTTP ${j.status}) !` : `Échec Webhook: ${j.reason || j.error || 'inactif'}`);
                    }}
                    className="px-3 py-1 rounded-xl bg-emerald-500/20 text-slate-200 font-bold cursor-pointer"
                  >
                    Tester
                  </button>
                </div>
              </div>
            </div>

            {/* Live ETA Calculator */}
            <div className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 space-y-2">
              <p className="font-semibold text-emerald-400 flex items-center gap-1.5">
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
                  <option value=""> Pré-remplir depuis une Mission active...</option>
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
                  className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1 text-slate-100 font-mono text-[11px]"
                />
                <input
                  value={etaTarget.lng}
                  onChange={(e) => setEtaTarget({ ...etaTarget, lng: e.target.value })}
                  placeholder="Lng destination"
                  className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1 text-slate-100 font-mono text-[11px]"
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
                className="w-full py-1.5 rounded-xl bg-cyan-500 text-slate-950 font-semibold cursor-pointer"
              >
                Calculer Temps Restant (ETA)
              </button>
              {etaRes?.available && (
                <div className="p-2.5 rounded-xl bg-slate-950/80 border border-white/[0.08] space-y-1.5 text-[11px]">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-300">
                      Distance : <strong className="text-white">{etaRes.distanceKm} km</strong> • {etaRes.currentSpeed} km/h
                    </span>
                    <span className="text-emerald-300 font-semibold">ETA : ~{etaRes.etaMinutes} min</span>
                  </div>
                  {etaRes.arrivalTimeIso && (
                    <div className="flex justify-between items-center text-[11px]">
                      <span className="text-emerald-400">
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
                            ` SFTMGPS ETA : ${etaRes.vehicleName || 'Votre chauffeur'} arrive dans ~${etaRes.etaMinutes} min (${etaRes.distanceKm} km) vers ${hhmm}.`,
                          );
                          say('Message ETA client copié !');
                        }}
                        className="px-2 py-0.5 rounded-lg bg-white/[0.08] text-slate-200 font-bold cursor-pointer"
                      >
                         Copier ETA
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
                  <div className="flex justify-between text-[11px] text-slate-400">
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
                <label className="block text-[11px] text-slate-300">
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
                    className="mt-1 block w-full text-[11px] text-slate-400"
                  />
                </label>
                <button type="submit" className="w-full py-2 rounded-xl bg-emerald-500 text-slate-950 font-semibold cursor-pointer">
                  Valider e-POD
                </button>
              </form>
            )}

            <input
              value={podSearch}
              onChange={(e) => setPodSearch(e.target.value)}
              placeholder=" Filtrer e-POD par destinataire ou véhicule..."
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
                        className="text-emerald-400 hover:text-slate-200 cursor-pointer"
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
                  <p className="text-[11px] text-slate-400">
                    {p.vehicle_name || 'Livraison'} • {new Date(p.delivered_at).toLocaleString('fr-FR')}
                  </p>
                  {p.notes && <p className="text-[11px] text-slate-300"> {p.notes}</p>}
                  {p.latitude && p.longitude && (
                    <a
                      href={`https://www.google.com/maps?q=${p.latitude},${p.longitude}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] text-emerald-400 hover:underline"
                    >
                       {Number(p.latitude).toFixed(4)}, {Number(p.longitude).toFixed(4)}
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
            <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-400/35 space-y-2.5">
              <p className="font-semibold text-emerald-300 flex items-center gap-1.5">
                <Smartphone className="w-4 h-4" /> Application Chauffeur Mobile (PWA)
              </p>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                1. Créez le compte du chauffeur (<span className="text-emerald-300 font-bold">Email + Mdps + Véhicule</span>) dans <span className="text-emerald-400 font-bold">Analyse → Accès</span>.
                <br />
                2. Partagez le lien <span className="font-mono text-white">/driver</span> au chauffeur pour qu’il l’installe et se connecte.
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                <a
                  href="/driver"
                  target="_blank"
                  rel="noreferrer"
                  className="py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold flex items-center justify-center gap-1.5 text-xs"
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
                  className="py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.12] text-slate-100 font-medium text-xs cursor-pointer"
                >
                  Copier Lien Web
                </button>
                <a
                  href="/download/driver-apk"
                  download="SFTM-Driver.apk"
                  className="py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-emerald-500/35 text-emerald-300 font-semibold flex items-center justify-center gap-1.5 text-xs"
                >
                  <Download className="w-3.5 h-3.5" /> Télécharger APK
                </a>
                <button
                  type="button"
                  onClick={() => {
                    const url =
                      typeof window !== 'undefined'
                        ? `${window.location.origin}/download/driver-apk`
                        : '/download/driver-apk';
                    navigator.clipboard?.writeText(url);
                    say('Lien direct SFTM-Driver.apk copié !');
                  }}
                  className="py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.12] text-slate-100 font-medium text-xs cursor-pointer"
                >
                  Copier Lien APK
                </button>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-2.5">
              <p className="font-semibold text-emerald-400 flex items-center gap-1.5">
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
                  className="px-3 py-1.5 rounded-xl bg-cyan-500 text-slate-950 font-semibold cursor-pointer"
                >
                  Compresser
                </button>
              </div>
            </div>

            {archiveData.runs?.map((r: any) => (
              <div key={r.id} className="p-2.5 rounded-2xl bg-white/[0.03] border border-white/[0.07] flex justify-between text-[11px]">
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
