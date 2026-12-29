'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  X,
  Settings,
  Globe,
  Map as MapIcon,
  Bell,
  Fuel,
  ShieldAlert,
  Server,
  Sliders,
  CheckCircle2,
  RotateCcw,
  Download,
  Upload,
  Radio,
  Mail,
  MessageSquare,
  Smartphone,
  Cpu,
  KeyRound,
  Save,
  HardDrive,
  MemoryStick,
  Zap,
  RefreshCw,
  Activity,
  Database,
  Eye,
  EyeOff,
  LayoutGrid,
  Search,
  Sparkles,
  Users,
  Plus,
  Ban,
  PlayCircle,
  CalendarClock,
} from 'lucide-react';

export interface SftmModuleDef {
  id: string;
  label: string;
  category: string;
}

export const ALL_SFTM_MODULES: SftmModuleDef[] = [
  // 1. Supervision & Carte (6)
  { id: 'objects', label: 'Objets & Flotte Live', category: 'Supervision & Carte' },
  { id: 'events', label: 'Alertes Live & Règles', category: 'Supervision & Carte' },
  { id: 'radar', label: 'Radars Fixes & Vitesse', category: 'Supervision & Carte' },
  { id: 'history', label: 'Trajets & Replay OSRM', category: 'Supervision & Carte' },
  { id: 'geofences', label: 'Zones, POI & Routes', category: 'Supervision & Carte' },
  { id: 'traceur', label: 'Traceur Studio 3D', category: 'Supervision & Carte' },
  // 2. Intelligence & Finance (4)
  { id: 'intel', label: 'Analyse IA (Safety, HOS, CO₂)', category: 'Intelligence & Finance' },
  { id: 'reports', label: 'Rapports PDF (74+) & Auto', category: 'Intelligence & Finance' },
  { id: 'carburant', label: 'Carburant, Vol IA & TCO', category: 'Intelligence & Finance' },
  { id: 'trip_pnl', label: 'Rentabilité P&L Jawaz', category: 'Intelligence & Finance' },
  // 3. Chaîne Froid, Maintenance & Diagnostic (4)
  { id: 'cold_chain', label: 'Chaîne du Froid', category: 'Maintenance & Conformité' },
  { id: 'revision', label: 'Entretien, Révision & DVIR', category: 'Maintenance & Conformité' },
  { id: 'docs', label: 'Documents Légaux', category: 'Maintenance & Conformité' },
  { id: 'diagnostic', label: 'Diagnostic OBD-II & GPS', category: 'Maintenance & Conformité' },
  // 4. Logistique, Chauffeurs & Caméras (4)
  { id: 'assignments', label: 'Missions, Dispatch & e-POD', category: 'Logistique & Chauffeurs' },
  { id: 'drivers', label: 'Chauffeurs, Accès & App PWA', category: 'Logistique & Chauffeurs' },
  { id: 'chat', label: 'Chat Chauffeurs Live', category: 'Logistique & Chauffeurs' },
  { id: 'media', label: 'Caméras Dashcam 4CH HD', category: 'Logistique & Chauffeurs' },
  // 5. Sécurité, Flotte & Communication (5)
  { id: 'security', label: 'Sécurité Anti-Vol & Commandes TCP', category: 'Sécurité & Communication' },
  { id: 'vehicles', label: 'Gestion Véhicules & Groupes', category: 'Sécurité & Communication' },
  { id: 'devices', label: 'Boîtiers, Activation & Capteurs', category: 'Sécurité & Communication' },
  { id: 'whatsapp', label: 'WhatsApp, SMS & SaaS', category: 'Sécurité & Communication' },
  { id: 'sharing', label: 'Partage Live & Portail Client', category: 'Sécurité & Communication' },
];

export interface UiVisibilityConfig {
  cockpitBtn: boolean;
  searchBar: boolean;
  cameraBar: boolean;
  rightToolbar: boolean;
  bottomDock: boolean;
  dockGraph: boolean;
  dockGprs: boolean;
  dockSensors: boolean;
  dockStreetView: boolean;
  dockLocation: boolean;
  dockDriver: boolean;
}

export interface SftmMasterSettings {
  // 1. Général & Interface
  companyName: string;
  brandSubtitle: string;
  language: string;
  timezone: string;
  speedUnit: 'kmh' | 'mph';
  fuelUnit: 'L' | 'gal';
  currency: 'MAD' | 'EUR' | 'USD';
  openCockpitOnLogin: boolean;
  turboPerformanceMode: boolean;
  defaultMapLayer: string;
  // 1b. Visibilité Modules & Interface
  hiddenModules: string[];
  uiVisibility: UiVisibilityConfig;
  // 2. Carte, Suivi Live & Caméra
  defaultCameraMode: 'smart' | 'lock' | 'nav' | 'overview' | 'free';
  isolateFollowedVehicle: boolean;
  liveRefreshSeconds: number;
  defaultRoadMatch: boolean;
  defaultDeadbandMeters: number;
  maxTailPoints: number;
  showLabelsOnStart: boolean;
  showTailsOnStart: boolean;
  showZonesOnStart: boolean;
  showRadarsOnStart: boolean;
  // 3. Alertes & Notifications
  soundAlertsEnabled: boolean;
  criticalPopupEnabled: boolean;
  globalSpeedLimitKmh: number;
  idleAlertMinutes: number;
  longStopMinutes: number;
  radarWarnMeters: number;
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  notifyWhatsApp: boolean;
  notifyGmail: boolean;
  notifySms: boolean;
  // 4. Carburant & Eco-Driving
  defaultFuelPrice: number;
  defaultConsumptionL100: number;
  fuelTheftThresholdLiters: number;
  co2FactorKgPerLiter: number;
  ecoWeightOverspeed: number;
  ecoWeightHarshBrake: number;
  ecoWeightIdle: number;
  // 5. Sécurité & Antivol
  towAlertEnabled: boolean;
  safeImmobilizerOnlyZeroSpeed: boolean;
  jammingAlertEnabled: boolean;
  powerCutAlertEnabled: boolean;
  workHoursStart: string;
  workHoursEnd: string;
  nightMovementAlert: boolean;
  sessionTimeoutMinutes: number;
  // 6. Rétention & API
  gpsRetentionDays: number;
  autoArchiveEnabled: boolean;
  webhookUrl: string;
  webhookSecret: string;
}

export const DEFAULT_MASTER_SETTINGS: SftmMasterSettings = {
  companyName: 'SFTMGPS Fleet Enterprise',
  brandSubtitle: 'Télématique Flotte',
  language: 'fr',
  timezone: 'Africa/Casablanca',
  speedUnit: 'kmh',
  fuelUnit: 'L',
  currency: 'MAD',
  openCockpitOnLogin: true,
  turboPerformanceMode: true,
  defaultMapLayer: 'google_roadmap',
  hiddenModules: [],
  uiVisibility: {
    cockpitBtn: true,
    searchBar: true,
    cameraBar: true,
    rightToolbar: true,
    bottomDock: true,
    dockGraph: true,
    dockGprs: true,
    dockSensors: true,
    dockStreetView: true,
    dockLocation: true,
    dockDriver: false,
  },
  defaultCameraMode: 'smart',
  isolateFollowedVehicle: true,
  liveRefreshSeconds: 3,
  defaultRoadMatch: true,
  defaultDeadbandMeters: 8,
  maxTailPoints: 24,
  showLabelsOnStart: true,
  showTailsOnStart: true,
  showZonesOnStart: true,
  showRadarsOnStart: true,
  soundAlertsEnabled: true,
  criticalPopupEnabled: true,
  globalSpeedLimitKmh: 90,
  idleAlertMinutes: 15,
  longStopMinutes: 45,
  radarWarnMeters: 300,
  quietHoursEnabled: false,
  quietHoursStart: '23:00',
  quietHoursEnd: '06:00',
  notifyWhatsApp: true,
  notifyGmail: true,
  notifySms: false,
  defaultFuelPrice: 13.5,
  defaultConsumptionL100: 11.5,
  fuelTheftThresholdLiters: 8,
  co2FactorKgPerLiter: 2.68,
  ecoWeightOverspeed: 40,
  ecoWeightHarshBrake: 35,
  ecoWeightIdle: 25,
  towAlertEnabled: true,
  safeImmobilizerOnlyZeroSpeed: true,
  jammingAlertEnabled: true,
  powerCutAlertEnabled: true,
  workHoursStart: '06:00',
  workHoursEnd: '22:00',
  nightMovementAlert: true,
  sessionTimeoutMinutes: 1440,
  gpsRetentionDays: 180,
  autoArchiveEnabled: true,
  webhookUrl: '',
  webhookSecret: '',
};

const STORAGE_KEY = 'sftm_master_settings_v1';

export function loadMasterSettings(): SftmMasterSettings {
  if (typeof window === 'undefined') return DEFAULT_MASTER_SETTINGS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...DEFAULT_MASTER_SETTINGS,
        ...parsed,
        hiddenModules: Array.isArray(parsed.hiddenModules) ? parsed.hiddenModules : [],
        uiVisibility: {
          ...DEFAULT_MASTER_SETTINGS.uiVisibility,
          ...(parsed.uiVisibility || {}),
        },
      };
    }
  } catch {}
  return DEFAULT_MASTER_SETTINGS;
}

type SettingsSection =
  | 'modules'
  | 'resellers'
  | 'monitor'
  | 'general'
  | 'map'
  | 'alerts'
  | 'fuel'
  | 'security'
  | 'gateways'
  | 'system';

function formatUptime(sec: number): string {
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return d > 0 ? `${d}j ${h}h ${m}m` : `${h}h ${m}m`;
}

export const SftmSettingsCenter = React.memo(function SftmSettingsCenter({
  open,
  onClose,
  apiUrl,
  socketConnected,
  vehiclesCount,
  accountType = 'client',
  onApplySettings,
  onJumpToTab,
}: {
  open: boolean;
  onClose: () => void;
  apiUrl: string;
  socketConnected: boolean;
  vehiclesCount: number;
  accountType?: 'super_admin' | 'reseller' | 'sub_reseller' | 'client';
  onApplySettings: (next: SftmMasterSettings) => void;
  onJumpToTab?: (tabId: string) => void;
}) {
  const isSuperAdmin = accountType === 'super_admin';
  const isReseller = isSuperAdmin || accountType === 'reseller' || accountType === 'sub_reseller';
  const [section, setSection] = useState<SettingsSection>(isReseller ? 'modules' : 'general');
  const [moduleSearch, setModuleSearch] = useState('');
  const [form, setForm] = useState<SftmMasterSettings>(() => loadMasterSettings());
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [health, setHealth] = useState<any>(null);
  const [loadingHealth, setLoadingHealth] = useState(false);
  const [optimizing, setOptimizing] = useState(false);
  const [autoRefreshHealth, setAutoRefreshHealth] = useState(true);

  // Multi-Tier SaaS Resellers & Sub-Resellers (Offline Billing + Auto-Suspend)
  const [resellerData, setResellerData] = useState<any>(null);
  const [loadingResellers, setLoadingResellers] = useState(false);
  const [resellerFilter, setResellerFilter] = useState<'all' | 'active' | 'soon' | 'suspended'>('all');
  const [resellerSearch, setResellerSearch] = useState('');
  const [showNewResellerForm, setShowNewResellerForm] = useState(false);
  const [resellerForm, setResellerForm] = useState({
    name: '',
    email: '',
    password: '',
    account_type: 'reseller' as 'reseller' | 'sub_reseller' | 'client',
    parent_tenant_id: '',
    plan_name: 'Revendeur Pro',
    max_devices: 50,
    max_sub_accounts: 25,
    duration_days: 30,
    auto_suspend: true,
    contact_phone: '',
    billing_notes: 'Paiement manuel (Virement / Espèces)',
  });

  const fetchResellerTree = useCallback(async () => {
    const token = localStorage.getItem('access_token');
    if (!token) return;
    setLoadingResellers(true);
    try {
      const r = await fetch(`${apiUrl}/api/v1/fleet-tools/resellers/tree`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (r.ok) setResellerData(await r.json());
    } catch {}
    setLoadingResellers(false);
  }, [apiUrl]);

  const fetchHealth = useCallback(async () => {
    const token = localStorage.getItem('access_token');
    if (!token) return;
    setLoadingHealth(true);
    try {
      const r = await fetch(`${apiUrl}/api/v1/fleet-tools/system-health`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (r.ok) setHealth(await r.json());
    } catch {}
    setLoadingHealth(false);
  }, [apiUrl]);

  useEffect(() => {
    if (!open) return;
    setForm(loadMasterSettings());
    if (!isReseller && (section === 'modules' || section === 'resellers' || section === 'monitor' || section === 'gateways' || section === 'system')) {
      setSection('general');
    }
    if (!isSuperAdmin && (section === 'monitor' || section === 'system')) {
      setSection(isReseller ? 'resellers' : 'general');
    }
    if (isSuperAdmin) fetchHealth();
    if (isReseller) fetchResellerTree();
    const token = localStorage.getItem('access_token');
    if (!token) return;
    fetch(`${apiUrl}/api/v1/tenants/settings`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.masterSettings && typeof data.masterSettings === 'object') {
          setForm((prev) => ({ ...prev, ...data.masterSettings }));
        }
      })
      .catch(() => {});
  }, [open, apiUrl, fetchHealth]);

  useEffect(() => {
    if (!open || section !== 'monitor' || !autoRefreshHealth) return;
    const id = setInterval(fetchHealth, 5000);
    return () => clearInterval(id);
  }, [open, section, autoRefreshHealth, fetchHealth]);

  if (!open) return null;

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(form));
    } catch {}
    onApplySettings(form);

    try {
      const token = localStorage.getItem('access_token');
      if (token) {
        await fetch(`${apiUrl}/api/v1/tenants/settings`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            name: form.companyName,
            masterSettings: form,
          }),
        });
      }
    } catch {}
    setSaving(false);
    notify('Paramètres enregistrés et appliqués instantanément !');
  };

  const handleOptimizeServer = async () => {
    setOptimizing(true);
    try {
      const token = localStorage.getItem('access_token');
      const r = await fetch(`${apiUrl}/api/v1/fleet-tools/system-optimize`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (r.ok) {
        const res = await r.json();
        notify(`Serveur optimisé en ${res.durationMs}ms (Cache vidé + PostgreSQL ANALYZE) !`);
        fetchHealth();
      }
    } catch {}
    setOptimizing(false);
  };

  const handleReset = () => {
    setForm(DEFAULT_MASTER_SETTINGS);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_MASTER_SETTINGS));
    } catch {}
    onApplySettings(DEFAULT_MASTER_SETTINGS);
    notify('Paramètres réinitialisés aux valeurs recommandées.');
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(form, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sftmgps-settings-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Configuration exportée en JSON.');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const merged = { ...DEFAULT_MASTER_SETTINGS, ...parsed };
        setForm(merged);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
        onApplySettings(merged);
        notify('Configuration importée et appliquée !');
      } catch {
        notify('Fichier JSON invalide.');
      }
    };
    reader.readAsText(file);
  };

  const visibleCount = ALL_SFTM_MODULES.length - (form.hiddenModules?.length || 0);

  const toggleModuleVisibility = (moduleId: string) => {
    const cur = new Set(form.hiddenModules || []);
    if (cur.has(moduleId)) cur.delete(moduleId);
    else cur.add(moduleId);
    const next = { ...form, hiddenModules: Array.from(cur) };
    setForm(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {}
    onApplySettings(next);
  };

  const applyModulePreset = (keepIds: string[] | 'all', label: string) => {
    const hidden =
      keepIds === 'all'
        ? []
        : ALL_SFTM_MODULES.map((m) => m.id).filter((id) => !keepIds.includes(id));
    const next = { ...form, hiddenModules: hidden };
    setForm(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {}
    onApplySettings(next);
    notify(`Profil « ${label} » appliqué immédiatement !`);
  };

  const toggleUiElement = (key: keyof UiVisibilityConfig) => {
    const next = {
      ...form,
      uiVisibility: { ...form.uiVisibility, [key]: !form.uiVisibility[key] },
    };
    setForm(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {}
    onApplySettings(next);
  };

  const allNavItems: { id: SettingsSection; label: string; desc: string; icon: any; minRole: 'client' | 'reseller' | 'super_admin' }[] = [
    {
      id: 'modules',
      label: `Modules & Visibilité (${visibleCount}/${ALL_SFTM_MODULES.length})`,
      desc: 'Afficher / Masquer chaque fonction',
      icon: LayoutGrid,
      minRole: 'reseller',
    },
    {
      id: 'resellers',
      label: `Revendeurs SaaS (${resellerData?.stats?.totalAccounts ?? 0})`,
      desc: 'Revendeurs, Sous-revendeurs & Auto-suspension',
      icon: Users,
      minRole: 'reseller',
    },
    { id: 'monitor', label: 'Serveur (CPU/RAM/Disque)', desc: 'Santé Contabo & Accélération', icon: Activity, minRole: 'super_admin' },
    { id: 'general', label: 'Général & Performance', desc: 'Turbo GPU, langue, unités, Cockpit', icon: Globe, minRole: 'client' },
    { id: 'map', label: 'Carte, Suivi & Caméra', desc: 'Suivi isolé, OSRM, 5 caméras', icon: MapIcon, minRole: 'client' },
    { id: 'alerts', label: 'Alertes & Canaux', desc: 'Seuils, radars, WhatsApp, Gmail', icon: Bell, minRole: 'client' },
    { id: 'fuel', label: 'Carburant & Eco-Driving', desc: 'Tarifs, CO₂, vol, score IA', icon: Fuel, minRole: 'client' },
    { id: 'security', label: 'Sécurité & Antivol', desc: 'Tow Alert, coupure, brouillage', icon: ShieldAlert, minRole: 'client' },
    { id: 'gateways', label: 'Passerelles & Modules', desc: 'WhatsApp, SMTP, SMS, Accès', icon: Sliders, minRole: 'reseller' },
    { id: 'system', label: 'Système, API & Backup', desc: 'Rétention, Webhook, JSON', icon: Server, minRole: 'super_admin' },
  ];
  const navItems = allNavItems.filter((item) => {
    if (item.minRole === 'super_admin') return isSuperAdmin;
    if (item.minRole === 'reseller') return isReseller;
    return true;
  });

  const ToggleRow = ({
    label,
    desc,
    checked,
    onChange,
  }: {
    label: string;
    desc: string;
    checked: boolean;
    onChange: (v: boolean) => void;
  }) => (
    <div
      onClick={() => onChange(!checked)}
      className="p-3.5 rounded-2xl bg-[#0a1222] border border-white/[0.08] hover:border-emerald-500/40 flex items-center justify-between gap-4 cursor-pointer"
    >
      <div>
        <p className="text-xs font-bold text-slate-100">{label}</p>
        <p className="text-[11px] text-slate-400 mt-0.5">{desc}</p>
      </div>
      <div
        className={`w-11 h-6 rounded-full p-0.5 shrink-0 ${
          checked ? 'bg-emerald-500' : 'bg-slate-700'
        }`}
      >
        <div
          className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </div>
    </div>
  );

  const barColor = (pct: number) =>
    pct >= 85 ? 'bg-rose-500' : pct >= 65 ? 'bg-amber-400' : 'bg-emerald-400';

  return (
    <div className="fixed inset-0 z-[2600] bg-[#04070f] flex items-center justify-center p-2 sm:p-5">
      <div className="w-full max-w-6xl h-[92vh] bg-[#080f1e] rounded-2xl border border-white/[0.12] flex flex-col overflow-hidden shadow-2xl">
        {/* Top Bar */}
        <div className="px-5 py-3.5 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3 bg-[#060b16]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-2xl bg-emerald-600 flex items-center justify-center text-slate-950">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-emerald-400">
                {isSuperAdmin
                  ? 'SFTMGPS • Super Admin Control Center'
                  : isReseller
                    ? 'SFTMGPS • Espace Revendeur'
                    : 'SFTMGPS • Préférences Client'}
              </span>
              <h2 className="text-base sm:text-lg font-semibold text-white">
                {isSuperAdmin
                  ? 'Paramètres Globaux & Monitoring Serveur'
                  : isReseller
                    ? 'Paramètres Revendeur & Sous-Comptes'
                    : 'Paramètres de Mon Espace Flotte'}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isReseller && (
              <a
                href="/dashboard/admin"
                className="px-3 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-slate-200 font-semibold text-xs cursor-pointer"
              >
                Panel {isSuperAdmin ? 'Super Admin' : 'Revendeur'} ↗
              </a>
            )}
            {toast && (
              <span className="px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" /> {toast}
              </span>
            )}
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-emerald-600 text-slate-950 font-semibold text-xs hover:brightness-110 flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" /> {saving ? 'Enregistrement...' : 'Enregistrer & Appliquer'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-white/[0.06] hover:bg-rose-500/25 text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 flex flex-col md:flex-row min-h-0">
          {/* Left Navigation Rail */}
          <aside className="md:w-64 border-b md:border-b-0 md:border-r border-white/[0.08] p-3 flex md:flex-col gap-1.5 overflow-x-auto md:overflow-y-auto bg-[#060b16] shrink-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`px-3 py-2.5 rounded-2xl text-left flex items-center gap-3 shrink-0 cursor-pointer ${
                    active
                      ? 'bg-emerald-500/20 border border-emerald-400/45 text-white'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04] border border-transparent'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-emerald-400' : 'text-slate-400'}`} />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">{item.label}</p>
                    <p className="text-[11px] text-slate-400 truncate hidden md:block">{item.desc}</p>
                  </div>
                </button>
              );
            })}
          </aside>

          {/* Right Content Panel */}
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
            {section === 'modules' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-emerald-300 uppercase tracking-wider flex items-center gap-2">
                      <LayoutGrid className="w-4 h-4" /> Contrôle Total des Modules &amp; Interface
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Activez ou masquez instantanément n&apos;importe quelle fonctionnalité dans la barre latérale et sur la carte.
                    </p>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-xs font-semibold">
                    {visibleCount} / {ALL_SFTM_MODULES.length} modules actifs
                  </span>
                </div>

                {/* One-Click Industry Presets */}
                <div className="p-4 rounded-2xl bg-[#0a1222] border border-white/[0.08] space-y-2.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" /> Profils Métiers Rapides (1 clic)
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => applyModulePreset('all', 'Complet (24 hubs unifiés)')}
                      className="px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/45 text-emerald-200 text-[11px] font-semibold cursor-pointer"
                    >
                      Tout Afficher (Complet)
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        applyModulePreset(
                          ['objects', 'events', 'radar', 'history', 'geofences', 'traceur', 'reports', 'carburant', 'vehicles', 'devices'],
                          'Essentiel GPS',
                        )
                      }
                      className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-slate-200 text-[11px] font-bold cursor-pointer"
                    >
                      Essentiel GPS (Léger)
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        applyModulePreset(
                          ['objects', 'events', 'history', 'geofences', 'assignments', 'drivers', 'trip_pnl', 'carburant', 'docs', 'revision', 'chat', 'whatsapp', 'reports'],
                          'Transport & Logistique',
                        )
                      }
                      className="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-amber-200 text-[11px] font-bold cursor-pointer"
                    >
                      Transport &amp; Logistique
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        applyModulePreset(
                          ['objects', 'events', 'history', 'cold_chain', 'devices', 'diagnostic', 'reports', 'whatsapp', 'vehicles'],
                          'Chaîne du Froid',
                        )
                      }
                      className="px-3 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-sky-200 text-[11px] font-bold cursor-pointer"
                    >
                      Flotte Frigorifique
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        applyModulePreset(
                          ['objects', 'events', 'radar', 'history', 'geofences', 'security', 'docs', 'revision', 'whatsapp', 'sharing'],
                          'Location & Anti-Vol',
                        )
                      }
                      className="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 text-rose-200 text-[11px] font-bold cursor-pointer"
                    >
                      Location &amp; Anti-Vol
                    </button>
                  </div>
                </div>

                {/* HUD & Top/Bottom Map Interface Elements */}
                <div className="p-4 rounded-2xl bg-[#0a1222] border border-white/[0.08] space-y-3">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                    Éléments d&apos;Interface Carte &amp; HUD (Afficher / Masquer)
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                    {([
                      ['cockpitBtn', 'Bouton Cockpit (Haut)'],
                      ['searchBar', 'Barre Recherche (Ctrl+K)'],
                      ['cameraBar', 'Barre 5 Modes Caméra'],
                      ['rightToolbar', 'Outils Carte (Droite)'],
                      ['bottomDock', 'Barre Widgets (Bas)'],
                    ] as [keyof UiVisibilityConfig, string][]).map(([k, lbl]) => {
                      const on = form.uiVisibility[k] !== false;
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => toggleUiElement(k)}
                          className={`px-3 py-2 rounded-xl border text-left text-[11px] font-bold flex items-center justify-between gap-2 cursor-pointer ${
                            on
                              ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-200'
                              : 'bg-slate-950/80 border-white/[0.07] text-slate-500'
                          }`}
                        >
                          <span className="truncate">{lbl}</span>
                          {on ? <Eye className="w-3.5 h-3.5 shrink-0 text-emerald-400" /> : <EyeOff className="w-3.5 h-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Configurer les Widgets (Barre Télémétrie Basse) */}
                <div className="p-4 rounded-2xl bg-[#0a1222] border border-emerald-500/25 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300 block">
                        Configurer les Widgets (Barre Télémétrie Basse)
                      </span>
                      <span className="text-[11px] text-slate-400">
                        Activez uniquement les widgets souhaités pour garder la carte dégagée
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        {
                          lbl: 'Complet (6/6)',
                          cfg: { dockGraph: true, dockGprs: true, dockSensors: true, dockStreetView: true, dockLocation: true, dockDriver: true },
                        },
                        {
                          lbl: 'Street View Pro',
                          cfg: { dockGraph: true, dockGprs: true, dockSensors: true, dockStreetView: true, dockLocation: false, dockDriver: false },
                        },
                        {
                          lbl: 'Essentiel',
                          cfg: { dockGraph: true, dockGprs: true, dockSensors: true, dockStreetView: false, dockLocation: false, dockDriver: false },
                        },
                        {
                          lbl: 'Minimal',
                          cfg: { dockGraph: false, dockGprs: false, dockSensors: false, dockStreetView: false, dockLocation: false, dockDriver: false },
                        },
                      ].map((p) => (
                        <button
                          key={p.lbl}
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              uiVisibility: { ...prev.uiVisibility, bottomDock: true, ...p.cfg },
                            }))
                          }
                          className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-emerald-500/20 border border-white/[0.1] text-[11px] font-bold text-emerald-400 cursor-pointer"
                        >
                          {p.lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {([
                      ['dockStreetView', 'Street View 360° Live', 'Vue rue panoramique orientée en direct'],
                      ['dockGraph', 'Graphe Vitesse & Fuel', 'Courbe télémétrique interactive'],
                      ['dockGprs', 'Commandes GPRS', 'Coupure moteur, alarme & reboot'],
                      ['dockSensors', 'Capteurs Pro', 'Carburant, batterie, satellites & 4G'],
                      ['dockLocation', 'Localisation & Cap GPS', 'Adresse, boussole, Google Maps & Waze'],
                      ['dockDriver', 'Chauffeur & Actions IA', 'Alertes véhicule, Replay & Diagnostic'],
                    ] as [keyof UiVisibilityConfig, string, string][]).map(([k, lbl, desc]) => {
                      const on = form.uiVisibility[k] !== false;
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => toggleUiElement(k)}
                          className={`p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 cursor-pointer ${
                            on
                              ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-100'
                              : 'bg-slate-950/80 border-white/[0.07] text-slate-500'
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="block text-[11px] font-semibold truncate">{lbl}</span>
                            <span className="block text-[11px] text-slate-400 truncate">{desc}</span>
                          </div>
                          {on ? <Eye className="w-4 h-4 shrink-0 text-emerald-400" /> : <EyeOff className="w-4 h-4 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Search Filter for Modules */}
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    value={moduleSearch}
                    onChange={(e) => setModuleSearch(e.target.value)}
                    placeholder="Filtrer un module (ex: Radars, Carburant, WhatsApp, Chaîne Froid...)"
                    className="w-full bg-[#0a1222] border border-white/[0.1] rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500"
                  />
                </div>

                {/* Grouped Module Toggles */}
                {Array.from(new Set(ALL_SFTM_MODULES.map((m) => m.category))).map((cat) => {
                  const items = ALL_SFTM_MODULES.filter(
                    (m) =>
                      m.category === cat &&
                      (!moduleSearch.trim() ||
                        m.label.toLowerCase().includes(moduleSearch.trim().toLowerCase()) ||
                        m.id.toLowerCase().includes(moduleSearch.trim().toLowerCase())),
                  );
                  if (items.length === 0) return null;
                  const allOn = items.every((m) => !form.hiddenModules.includes(m.id));
                  return (
                    <div key={cat} className="p-4 rounded-2xl bg-[#0a1222] border border-white/[0.08] space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">{cat}</span>
                        <button
                          type="button"
                          onClick={() => {
                            const cur = new Set(form.hiddenModules || []);
                            if (allOn) items.forEach((m) => cur.add(m.id));
                            else items.forEach((m) => cur.delete(m.id));
                            const next = { ...form, hiddenModules: Array.from(cur) };
                            setForm(next);
                            try {
                              localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                            } catch {}
                            onApplySettings(next);
                          }}
                          className="text-[11px] font-bold text-slate-300 hover:text-emerald-300 cursor-pointer"
                        >
                          {allOn ? 'Tout masquer' : 'Tout afficher'}
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {items.map((m) => {
                          const visible = !form.hiddenModules.includes(m.id);
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => toggleModuleVisibility(m.id)}
                              className={`px-3 py-2.5 rounded-xl border text-left text-xs font-bold flex items-center justify-between gap-2 cursor-pointer ${
                                visible
                                  ? 'bg-emerald-500/15 border-emerald-400/40 text-white'
                                  : 'bg-slate-950/70 border-white/[0.06] text-slate-500 line-through'
                              }`}
                            >
                              <span className="truncate">{m.label}</span>
                              {visible ? (
                                <Eye className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                              ) : (
                                <EyeOff className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {section === 'resellers' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-emerald-300 uppercase tracking-wider flex items-center gap-2">
                      <Users className="w-4 h-4" /> Gestion Multi-Revendeurs SaaS (Style GPSWOX)
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Créez des Revendeurs, Sous-Revendeurs et Clients avec quotas d&apos;appareils et suspension automatique à l&apos;échéance (sans paiement en ligne Stripe / CMI).
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={fetchResellerTree}
                      className="px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingResellers ? 'animate-spin' : ''}`} /> Actualiser
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowNewResellerForm((v) => !v)}
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-slate-950 font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" /> Nouveau Revendeur / Client
                    </button>
                  </div>
                </div>

                {/* Offline Billing & Auto-Suspend Policy Banner */}
                <div className="px-4 py-2.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-[11px] text-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <span>
                     <strong>Suspension Automatique Active</strong> : tout compte expiré est bloqué automatiquement à la connexion et sur l&apos;API (cascade parent → sous-comptes).
                  </span>
                  <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-900 border border-white/10 text-emerald-300">
                    Paiement Hors-Ligne (Manuel) • Sans Stripe / CMI
                  </span>
                </div>

                {/* KPI Summary Row */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center">
                  <div className="p-3 rounded-2xl bg-[#0a1222] border border-white/[0.08]">
                    <span className="text-[11px] text-slate-400 uppercase font-bold block">Total Comptes</span>
                    <strong className="text-lg font-semibold text-white">{resellerData?.stats?.totalAccounts ?? 0}</strong>
                  </div>
                  <div className="p-3 rounded-2xl bg-[#0a1222] border border-white/[0.08]">
                    <span className="text-[11px] text-slate-400 uppercase font-bold block">Revendeurs</span>
                    <strong className="text-lg font-semibold text-emerald-400">
                      {(resellerData?.stats?.resellers ?? 0) + (resellerData?.stats?.subResellers ?? 0)}
                    </strong>
                  </div>
                  <div className="p-3 rounded-2xl bg-[#0a1222] border border-white/[0.08]">
                    <span className="text-[11px] text-slate-400 uppercase font-bold block">Actifs</span>
                    <strong className="text-lg font-semibold text-emerald-400">{resellerData?.stats?.active ?? 0}</strong>
                  </div>
                  <div className="p-3 rounded-2xl bg-[#0a1222] border border-white/[0.08]">
                    <span className="text-[11px] text-slate-400 uppercase font-bold block">Expire &lt; 7j</span>
                    <strong className="text-lg font-semibold text-amber-300">{resellerData?.stats?.expiringSoon7d ?? 0}</strong>
                  </div>
                  <div className="p-3 rounded-2xl bg-[#0a1222] border border-white/[0.08]">
                    <span className="text-[11px] text-slate-400 uppercase font-bold block">Suspendus</span>
                    <strong className="text-lg font-semibold text-rose-400">{resellerData?.stats?.suspended ?? 0}</strong>
                  </div>
                </div>

                {/* Create New Sub-Account Form */}
                {showNewResellerForm && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const token = localStorage.getItem('access_token');
                      const r = await fetch(`${apiUrl}/api/v1/fleet-tools/resellers/create`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                        body: JSON.stringify(resellerForm),
                      });
                      const j = await r.json().catch(() => ({}));
                      if (r.ok) {
                        notify(`Compte « ${resellerForm.name} » créé avec succès !`);
                        setShowNewResellerForm(false);
                        setResellerForm({
                          ...resellerForm,
                          name: '',
                          email: '',
                          password: '',
                          contact_phone: '',
                        });
                        fetchResellerTree();
                      } else {
                        notify(j.message || 'Erreur lors de la création du compte.');
                      }
                    }}
                    className="p-4 rounded-2xl bg-[#0a1222] border border-emerald-500/35 space-y-3"
                  >
                    <p className="text-xs font-semibold text-emerald-300 uppercase">Créer un Revendeur / Sous-Revendeur / Client</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-400">Type de Compte</label>
                        <select
                          value={resellerForm.account_type}
                          onChange={(e) => setResellerForm({ ...resellerForm, account_type: e.target.value as any })}
                          className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2 text-white"
                        >
                          <option value="reseller">Revendeur (Peut créer sous-revendeurs &amp; clients)</option>
                          <option value="sub_reseller">Sous-Revendeur (Peut créer clients)</option>
                          <option value="client">Client Final (Flotte directe)</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-400">Rattaché à (Parent)</label>
                        <select
                          value={resellerForm.parent_tenant_id}
                          onChange={(e) => setResellerForm({ ...resellerForm, parent_tenant_id: e.target.value })}
                          className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2 text-white"
                        >
                          <option value="">Mon compte principal ({resellerData?.myTenant?.name || 'Admin'})</option>
                          {(resellerData?.accounts || [])
                            .filter((a: any) => a.account_type !== 'client')
                            .map((a: any) => (
                              <option key={a.id} value={a.id}>
                                ↳ {a.name} ({a.account_type})
                              </option>
                            ))}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-400">Nom Société / Revendeur</label>
                        <input
                          required
                          value={resellerForm.name}
                          onChange={(e) => setResellerForm({ ...resellerForm, name: e.target.value })}
                          placeholder="ex: Atlas GPS Maroc"
                          className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2 text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-400">Email Admin (Connexion)</label>
                        <input
                          required
                          type="email"
                          value={resellerForm.email}
                          onChange={(e) => setResellerForm({ ...resellerForm, email: e.target.value })}
                          placeholder="admin@revendeur.ma"
                          className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2 text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-400">Mot de passe (min 6 car.)</label>
                        <input
                          required
                          minLength={6}
                          type="password"
                          value={resellerForm.password}
                          onChange={(e) => setResellerForm({ ...resellerForm, password: e.target.value })}
                          placeholder="••••••••"
                          className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2 text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-400">Téléphone / WhatsApp</label>
                        <input
                          value={resellerForm.contact_phone}
                          onChange={(e) => setResellerForm({ ...resellerForm, contact_phone: e.target.value })}
                          placeholder="+212 6..."
                          className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2 text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-400">Quota Appareils GPS Max</label>
                        <input
                          type="number"
                          min={1}
                          value={resellerForm.max_devices}
                          onChange={(e) => setResellerForm({ ...resellerForm, max_devices: Number(e.target.value) })}
                          className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2 text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-400">Quota Sous-Comptes Max</label>
                        <input
                          type="number"
                          min={0}
                          disabled={resellerForm.account_type === 'client'}
                          value={resellerForm.account_type === 'client' ? 0 : resellerForm.max_sub_accounts}
                          onChange={(e) => setResellerForm({ ...resellerForm, max_sub_accounts: Number(e.target.value) })}
                          className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2 text-white disabled:opacity-40"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-400">Validité / Échéance Facture</label>
                        <select
                          value={resellerForm.duration_days}
                          onChange={(e) => setResellerForm({ ...resellerForm, duration_days: Number(e.target.value) })}
                          className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2 text-white"
                        >
                          <option value={15}>15 jours (Essai)</option>
                          <option value={30}>1 Mois (30 jours)</option>
                          <option value={90}>3 Mois (90 jours)</option>
                          <option value={180}>6 Mois (180 jours)</option>
                          <option value={365}>1 An (365 jours)</option>
                        </select>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs items-center">
                      <input
                        value={resellerForm.billing_notes}
                        onChange={(e) => setResellerForm({ ...resellerForm, billing_notes: e.target.value })}
                        placeholder="Note règlement manuel (ex: Virement #402 / Espèces)"
                        className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2 text-white"
                      />
                      <label className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-900 border border-white/[0.08] cursor-pointer">
                        <span className="text-slate-200 font-bold">Suspension automatique à l&apos;échéance</span>
                        <input
                          type="checkbox"
                          checked={resellerForm.auto_suspend}
                          onChange={(e) => setResellerForm({ ...resellerForm, auto_suspend: e.target.checked })}
                        />
                      </label>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowNewResellerForm(false)}
                        className="px-4 py-2 rounded-xl bg-white/[0.06] text-slate-300 text-xs font-bold cursor-pointer"
                      >
                        Annuler
                      </button>
                      <button
                        type="submit"
                        className="px-5 py-2 rounded-xl bg-emerald-500 text-slate-950 font-semibold text-xs cursor-pointer"
                      >
                        Créer le Compte
                      </button>
                    </div>
                  </form>
                )}

                {/* Filter & Search Bar */}
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    value={resellerSearch}
                    onChange={(e) => setResellerSearch(e.target.value)}
                    placeholder="Rechercher revendeur, email, téléphone..."
                    className="flex-1 min-w-[200px] bg-[#0a1222] border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-white"
                  />
                  <div className="flex gap-1 text-[11px] font-bold">
                    {([
                      ['all', 'Tous'],
                      ['active', 'Actifs'],
                      ['soon', 'Expire < 7j'],
                      ['suspended', 'Suspendus'],
                    ] as const).map(([id, lbl]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setResellerFilter(id)}
                        className={`px-3 py-1.5 rounded-xl cursor-pointer ${
                          resellerFilter === id ? 'bg-emerald-500 text-slate-950' : 'bg-[#0a1222] text-slate-300'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Hierarchical Reseller / Client Accounts List */}
                <div className="space-y-2">
                  {((resellerData?.accounts || []) as any[])
                    .filter((a) => {
                      if (resellerFilter === 'active' && a.billing_status !== 'active') return false;
                      if (resellerFilter === 'suspended' && a.billing_status !== 'suspended') return false;
                      if (resellerFilter === 'soon') {
                        const ms = a.expires_at ? new Date(a.expires_at).getTime() - Date.now() : Infinity;
                        if (a.billing_status !== 'active' || ms < 0 || ms > 7 * 86400 * 1000) return false;
                      }
                      if (resellerSearch.trim()) {
                        const q = resellerSearch.trim().toLowerCase();
                        const hay = `${a.name || ''} ${a.admin_email || ''} ${a.contact_phone || ''} ${a.parent_name || ''}`.toLowerCase();
                        if (!hay.includes(q)) return false;
                      }
                      return true;
                    })
                    .map((acc) => {
                      const daysLeft = acc.expires_at
                        ? Math.ceil((new Date(acc.expires_at).getTime() - Date.now()) / 86400000)
                        : null;
                      const isSuspended = acc.billing_status === 'suspended';
                      return (
                        <div
                          key={acc.id}
                          className={`p-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
                            isSuspended
                              ? 'bg-rose-950/20 border-rose-500/35'
                              : 'bg-[#0a1222] border-white/[0.08]'
                          }`}
                          style={{ marginLeft: `${Math.min(3, (acc.depth || 1) - 1) * 18}px` }}
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className={`text-[11px] font-semibold uppercase px-2 py-0.5 rounded-full ${
                                  acc.account_type === 'reseller'
                                    ? 'bg-emerald-500/20 text-emerald-400'
                                    : acc.account_type === 'sub_reseller'
                                      ? 'bg-purple-500/20 text-purple-300'
                                      : 'bg-emerald-500/20 text-emerald-300'
                                }`}
                              >
                                {acc.account_type === 'reseller'
                                  ? 'Revendeur'
                                  : acc.account_type === 'sub_reseller'
                                    ? 'Sous-Revendeur'
                                    : 'Client'}
                              </span>
                              <span className="text-xs font-semibold text-white">{acc.name}</span>
                              <span
                                className={`text-[11px] font-semibold uppercase px-2 py-0.5 rounded-full ${
                                  isSuspended ? 'bg-rose-500/25 text-rose-300' : 'bg-emerald-500/20 text-emerald-300'
                                }`}
                              >
                                {isSuspended ? 'SUSPENDU' : 'ACTIF'}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-400">
                              {acc.admin_email || '—'} • Parent: <strong className="text-slate-300">{acc.parent_name || 'Root'}</strong> •{' '}
                              GPS: <strong className="text-emerald-400">{acc.used_devices}/{acc.max_devices}</strong>
                              {acc.account_type !== 'client' && (
                                <> • Sous-comptes: <strong className="text-slate-200">{acc.sub_count}/{acc.max_sub_accounts}</strong></>
                              )}
                            </p>
                            <p className="text-[11px] text-slate-400 flex items-center gap-2 flex-wrap">
                              <CalendarClock className="w-3 h-3 text-amber-400" />
                              <span>
                                Échéance:{' '}
                                <strong className={daysLeft !== null && daysLeft <= 7 ? 'text-amber-300' : 'text-slate-200'}>
                                  {acc.expires_at ? new Date(acc.expires_at).toLocaleDateString('fr-FR') : 'Illimitée'}
                                  {daysLeft !== null ? ` (${daysLeft >= 0 ? `J-${daysLeft}` : 'Expiré'})` : ''}
                                </strong>
                              </span>
                              {acc.billing_notes && <span className="text-slate-500">• {acc.billing_notes}</span>}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 flex-wrap">
                            <button
                              type="button"
                              onClick={async () => {
                                const token = localStorage.getItem('access_token');
                                const r = await fetch(`${apiUrl}/api/v1/fleet-tools/resellers/${acc.id}/renew`, {
                                  method: 'POST',
                                  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                                  body: JSON.stringify({ days: 30 }),
                                });
                                if (r.ok) {
                                  notify(`« ${acc.name} » renouvelé (+30 jours) et réactivé !`);
                                  fetchResellerTree();
                                }
                              }}
                              className="px-2.5 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-[11px] font-semibold cursor-pointer"
                            >
                              +30j
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                const token = localStorage.getItem('access_token');
                                const r = await fetch(`${apiUrl}/api/v1/fleet-tools/resellers/${acc.id}/renew`, {
                                  method: 'POST',
                                  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                                  body: JSON.stringify({ days: 365 }),
                                });
                                if (r.ok) {
                                  notify(`« ${acc.name} » renouvelé (+1 An) et réactivé !`);
                                  fetchResellerTree();
                                }
                              }}
                              className="px-2.5 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-slate-200 text-[11px] font-semibold cursor-pointer"
                            >
                              +1 An
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                const token = localStorage.getItem('access_token');
                                const r = await fetch(`${apiUrl}/api/v1/fleet-tools/resellers/${acc.id}/toggle-suspend`, {
                                  method: 'POST',
                                  headers: { Authorization: `Bearer ${token}` },
                                });
                                if (r.ok) {
                                  notify(isSuspended ? `« ${acc.name} » réactivé !` : `« ${acc.name} » suspendu !`);
                                  fetchResellerTree();
                                }
                              }}
                              className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                                isSuspended
                                  ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                                  : 'bg-rose-500/15 border-rose-400/40 text-rose-200'
                              }`}
                            >
                              {isSuspended ? <PlayCircle className="w-3 h-3" /> : <Ban className="w-3 h-3" />}
                              {isSuspended ? 'Réactiver' : 'Suspendre'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  {(!resellerData?.accounts || resellerData.accounts.length === 0) && (
                    <div className="p-8 rounded-2xl bg-[#0a1222] border border-white/[0.06] text-center text-xs text-slate-400">
                      Aucun revendeur, sous-revendeur ou client créé pour le moment. Cliquez sur <strong>« Nouveau Revendeur / Client »</strong> pour démarrer votre réseau SaaS.
                    </div>
                  )}
                </div>
              </div>
            )}

            {section === 'monitor' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-emerald-300 uppercase tracking-wider">
                      Santé Serveur Contabo en Temps Réel (CPU, RAM, Stockage, PostgreSQL)
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      {health
                        ? `${health.hostname} • ${health.platform} • Node ${health.nodeVersion}`
                        : 'Chargement des métriques serveur...'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setAutoRefreshHealth((v) => !v)}
                      className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold cursor-pointer ${
                        autoRefreshHealth
                          ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                          : 'bg-white/[0.05] border-white/[0.1] text-slate-400'
                      }`}
                    >
                      Auto 5s: {autoRefreshHealth ? 'ON' : 'OFF'}
                    </button>
                    <button
                      type="button"
                      onClick={fetchHealth}
                      disabled={loadingHealth}
                      className="px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingHealth ? 'animate-spin' : ''}`} /> Actualiser
                    </button>
                    <button
                      type="button"
                      onClick={handleOptimizeServer}
                      disabled={optimizing}
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-[11px] flex items-center gap-1.5 cursor-pointer"
                    >
                      <Zap className="w-3.5 h-3.5" /> {optimizing ? 'Optimisation...' : 'Accélérer Serveur'}
                    </button>
                  </div>
                </div>

                {/* 3 Primary Gauges: CPU, RAM, Stockage */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* CPU */}
                  <div className="p-4 rounded-2xl bg-[#0a1222] border border-white/[0.08] space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-white flex items-center gap-2">
                        <Cpu className="w-4 h-4 text-emerald-400" /> Processeur (CPU)
                      </span>
                      <span className="text-lg font-semibold text-emerald-400 font-mono">
                        {health?.cpu?.usagePct ?? 0}%
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-slate-900 overflow-hidden">
                      <div
                        className={`h-full ${barColor(health?.cpu?.usagePct ?? 0)}`}
                        style={{ width: `${Math.min(100, health?.cpu?.usagePct ?? 0)}%` }}
                      />
                    </div>
                    <div className="text-[11px] text-slate-400 space-y-1">
                      <p className="truncate text-slate-300 font-semibold">{health?.cpu?.model || '—'}</p>
                      <div className="flex justify-between font-mono">
                        <span>Cœurs: <strong className="text-white">{health?.cpu?.cores ?? 0}</strong></span>
                        <span>Load: <strong className="text-emerald-300">{health?.cpu?.load1m ?? 0} / {health?.cpu?.load5m ?? 0}</strong></span>
                      </div>
                    </div>
                  </div>

                  {/* RAM */}
                  <div className="p-4 rounded-2xl bg-[#0a1222] border border-white/[0.08] space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-white flex items-center gap-2">
                        <MemoryStick className="w-4 h-4 text-emerald-400" /> Mémoire (RAM)
                      </span>
                      <span className="text-lg font-semibold text-emerald-300 font-mono">
                        {health?.ram?.usagePct ?? 0}%
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-slate-900 overflow-hidden">
                      <div
                        className={`h-full ${barColor(health?.ram?.usagePct ?? 0)}`}
                        style={{ width: `${Math.min(100, health?.ram?.usagePct ?? 0)}%` }}
                      />
                    </div>
                    <div className="text-[11px] text-slate-400 space-y-1 font-mono">
                      <div className="flex justify-between">
                        <span>Utilisée: <strong className="text-white">{health?.ram?.usedGb ?? 0} GB</strong></span>
                        <span>Total: <strong className="text-emerald-300">{health?.ram?.totalGb ?? 0} GB</strong></span>
                      </div>
                      <div className="flex justify-between">
                        <span>Libre: <strong className="text-emerald-400">{health?.ram?.freeGb ?? 0} GB</strong></span>
                        <span>Node RSS: <strong className="text-slate-200">{health?.ram?.nodeRssMb ?? 0} MB</strong></span>
                      </div>
                    </div>
                  </div>

                  {/* Stockage / Disk */}
                  <div className="p-4 rounded-2xl bg-[#0a1222] border border-white/[0.08] space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-white flex items-center gap-2">
                        <HardDrive className="w-4 h-4 text-amber-400" /> Stockage (Disque)
                      </span>
                      <span className="text-lg font-semibold text-amber-300 font-mono">
                        {health?.disk?.usagePct ?? 0}%
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-slate-900 overflow-hidden">
                      <div
                        className={`h-full ${barColor(health?.disk?.usagePct ?? 0)}`}
                        style={{ width: `${Math.min(100, health?.disk?.usagePct ?? 0)}%` }}
                      />
                    </div>
                    <div className="text-[11px] text-slate-400 space-y-1 font-mono">
                      <div className="flex justify-between">
                        <span>Utilisé: <strong className="text-white">{health?.disk?.usedGb ?? 0} GB</strong></span>
                        <span>Total: <strong className="text-amber-300">{health?.disk?.totalGb ?? 0} GB</strong></span>
                      </div>
                      <div className="flex justify-between">
                        <span>Disponible: <strong className="text-emerald-300">{health?.disk?.freeGb ?? 0} GB</strong></span>
                        <span>Base DB: <strong className="text-emerald-400">{health?.database?.dbSizeMb ?? 0} MB</strong></span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Secondary Server & PostgreSQL Telemetry */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3.5 rounded-2xl bg-[#0a1222] border border-white/[0.08]">
                    <span className="text-[11px] text-slate-400 uppercase font-bold flex items-center gap-1">
                      <Database className="w-3 h-3 text-emerald-400" /> Points GPS Stockés
                    </span>
                    <p className="text-base font-semibold text-white font-mono mt-1">
                      {(health?.database?.telemetryRows ?? 0).toLocaleString()}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-[#0a1222] border border-white/[0.08]">
                    <span className="text-[11px] text-slate-400 uppercase font-bold">Uptime Serveur</span>
                    <p className="text-base font-semibold text-emerald-400 font-mono mt-1">
                      {health ? formatUptime(health.uptimeSeconds || 0) : '—'}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-[#0a1222] border border-white/[0.08]">
                    <span className="text-[11px] text-slate-400 uppercase font-bold">Pool PostgreSQL</span>
                    <p className="text-base font-semibold text-emerald-400 font-mono mt-1">
                      {health?.database?.pool?.totalCount ?? 0} actifs / {health?.database?.pool?.idleCount ?? 0} libres
                    </p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-[#0a1222] border border-white/[0.08]">
                    <span className="text-[11px] text-slate-400 uppercase font-bold">Cache API Rapide</span>
                    <p className="text-base font-semibold text-amber-300 font-mono mt-1">
                      {health?.cache?.hits ?? 0} hits / {health?.cache?.entries ?? 0} clés
                    </p>
                  </div>
                </div>
              </div>
            )}

            {section === 'general' && (
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-emerald-300 uppercase tracking-wider">
                  Général, Branding &amp; Mode Turbo Performance
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-300">Nom de la société / Flotte</label>
                    <input
                      value={form.companyName}
                      onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                      className="w-full bg-[#0a1222] border border-white/[0.1] rounded-xl px-3 py-2.5 text-xs text-white"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-300">Langue de la plateforme</label>
                    <select
                      value={form.language}
                      onChange={(e) => setForm({ ...form, language: e.target.value })}
                      className="w-full bg-[#0a1222] border border-white/[0.1] rounded-xl px-3 py-2.5 text-xs text-white"
                    >
                      <option value="fr">Français</option>
                      <option value="ar">العربية</option>
                      <option value="en">English</option>
                      <option value="es">Español</option>
                      <option value="de">Deutsch</option>
                      <option value="pt">Português</option>
                      <option value="tr">Türkçe</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-300">Fuseau horaire</label>
                    <select
                      value={form.timezone}
                      onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                      className="w-full bg-[#0a1222] border border-white/[0.1] rounded-xl px-3 py-2.5 text-xs text-white"
                    >
                      <option value="Africa/Casablanca">Africa/Casablanca (UTC+1)</option>
                      <option value="Europe/Paris">Europe/Paris (UTC+1)</option>
                      <option value="UTC">UTC</option>
                      <option value="Africa/Algiers">Africa/Algiers (UTC+1)</option>
                      <option value="Africa/Tunis">Africa/Tunis (UTC+1)</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-300">Fond de carte par défaut</label>
                    <select
                      value={form.defaultMapLayer}
                      onChange={(e) => setForm({ ...form, defaultMapLayer: e.target.value })}
                      className="w-full bg-[#0a1222] border border-white/[0.1] rounded-xl px-3 py-2.5 text-xs text-white"
                    >
                      <option value="google_roadmap">Google Maps (Plan)</option>
                      <option value="google_traffic">Google Traffic (Trafic Live)</option>
                      <option value="google_satellite">Google Maps (Satellite)</option>
                      <option value="google_hybrid">Google Maps (Hybride)</option>
                      <option value="osm">OpenStreetMap</option>
                      <option value="dark">SFTMGPS Dark Mode</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3 rounded-2xl bg-[#0a1222] border border-white/[0.07] space-y-1.5">
                    <span className="text-[11px] font-bold text-slate-400 uppercase">Unité Vitesse</span>
                    <div className="grid grid-cols-2 gap-1">
                      {(['kmh', 'mph'] as const).map((u) => (
                        <button
                          key={u}
                          type="button"
                          onClick={() => setForm({ ...form, speedUnit: u })}
                          className={`py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                            form.speedUnit === u ? 'bg-emerald-500 text-slate-950' : 'bg-white/[0.06] text-slate-300'
                          }`}
                        >
                          {u === 'kmh' ? 'km/h' : 'mph'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="p-3 rounded-2xl bg-[#0a1222] border border-white/[0.07] space-y-1.5">
                    <span className="text-[11px] font-bold text-slate-400 uppercase">Unité Carburant</span>
                    <div className="grid grid-cols-2 gap-1">
                      {(['L', 'gal'] as const).map((u) => (
                        <button
                          key={u}
                          type="button"
                          onClick={() => setForm({ ...form, fuelUnit: u })}
                          className={`py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                            form.fuelUnit === u ? 'bg-emerald-500 text-slate-950' : 'bg-white/[0.06] text-slate-300'
                          }`}
                        >
                          {u === 'L' ? 'Litres (L)' : 'Gallons'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="p-3 rounded-2xl bg-[#0a1222] border border-white/[0.07] space-y-1.5">
                    <span className="text-[11px] font-bold text-slate-400 uppercase">Devise</span>
                    <div className="grid grid-cols-3 gap-1">
                      {(['MAD', 'EUR', 'USD'] as const).map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setForm({ ...form, currency: c })}
                          className={`py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                            form.currency === c ? 'bg-emerald-500 text-slate-950' : 'bg-white/[0.06] text-slate-300'
                          }`}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <ToggleRow
                  label="Mode Performance Ultra-Rapide (Turbo GPU)"
                  desc="Supprime les flous lourds (backdrop-blur) sur les panneaux pour une fluidité 60fps sur tous les PC et tablettes."
                  checked={form.turboPerformanceMode}
                  onChange={(v) => setForm({ ...form, turboPerformanceMode: v })}
                />
                <ToggleRow
                  label="Afficher le Cockpit Analytique au démarrage / connexion"
                  desc="Ouvre automatiquement le tableau de bord analytique complet à la connexion."
                  checked={form.openCockpitOnLogin}
                  onChange={(v) => setForm({ ...form, openCockpitOnLogin: v })}
                />
              </div>
            )}

            {section === 'map' && (
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-emerald-300 uppercase tracking-wider">
                  Carte, Suivi Instantané &amp; Précision Caméra
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="p-3.5 rounded-2xl bg-[#0a1222] border border-white/[0.07] space-y-2">
                    <span className="text-xs font-bold text-white">Mode Caméra par défaut</span>
                    <div className="grid grid-cols-5 gap-1">
                      {([
                        ['smart', 'Smart'],
                        ['lock', 'Centré'],
                        ['nav', 'Nav'],
                        ['overview', 'Global'],
                        ['free', 'Libre'],
                      ] as const).map(([id, lbl]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setForm({ ...form, defaultCameraMode: id })}
                          className={`py-1.5 rounded-xl text-[11px] font-semibold cursor-pointer ${
                            form.defaultCameraMode === id
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-white/[0.06] text-slate-300'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-[#0a1222] border border-white/[0.07] space-y-2">
                    <span className="text-xs font-bold text-white">Rafraîchissement Live (Suivre)</span>
                    <div className="grid grid-cols-4 gap-1">
                      {[2, 3, 5, 10].map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => setForm({ ...form, liveRefreshSeconds: sec })}
                          className={`py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                            form.liveRefreshSeconds === sec
                              ? 'bg-cyan-500 text-slate-950'
                              : 'bg-white/[0.06] text-slate-300'
                          }`}
                        >
                          {sec}s
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-[#0a1222] border border-white/[0.07] space-y-2">
                    <span className="text-xs font-bold text-white">Longueur Trace Live (Points)</span>
                    <div className="grid grid-cols-3 gap-1">
                      {[12, 24, 48].map((pts) => (
                        <button
                          key={pts}
                          type="button"
                          onClick={() => setForm({ ...form, maxTailPoints: pts })}
                          className={`py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                            form.maxTailPoints === pts
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-white/[0.06] text-slate-300'
                          }`}
                        >
                          {pts} pts
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <ToggleRow
                  label="Isoler uniquement le véhicule suivi en mode « Suivre »"
                  desc="Masque automatiquement tous les autres véhicules sur la carte lors du suivi instantané."
                  checked={form.isolateFollowedVehicle}
                  onChange={(v) => setForm({ ...form, isolateFollowedVehicle: v })}
                />
                <ToggleRow
                  label="Alignement Route & Ronds-points (OSRM Anti-Détour) par défaut"
                  desc="Aligne automatiquement les trajets sur les routes et ronds-points réels sans boucles fictives."
                  checked={form.defaultRoadMatch}
                  onChange={(v) => setForm({ ...form, defaultRoadMatch: v })}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <ToggleRow
                    label="Étiquettes (Nom + Vitesse)"
                    desc="Badges flottants au-dessus de chaque véhicule."
                    checked={form.showLabelsOnStart}
                    onChange={(v) => setForm({ ...form, showLabelsOnStart: v })}
                  />
                  <ToggleRow
                    label="Traces en direct (Tails)"
                    desc="Sillage vert lumineux derrière les véhicules."
                    checked={form.showTailsOnStart}
                    onChange={(v) => setForm({ ...form, showTailsOnStart: v })}
                  />
                  <ToggleRow
                    label="Zones Géofences & POI"
                    desc="Cercles, polygones et points d'intérêt."
                    checked={form.showZonesOnStart}
                    onChange={(v) => setForm({ ...form, showZonesOnStart: v })}
                  />
                  <ToggleRow
                    label="Radars Fixes sur la carte"
                    desc="Icônes radars SCDB Maroc et alertes."
                    checked={form.showRadarsOnStart}
                    onChange={(v) => setForm({ ...form, showRadarsOnStart: v })}
                  />
                </div>
              </div>
            )}

            {section === 'alerts' && (
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-emerald-300 uppercase tracking-wider">
                  Alertes, Radars &amp; Canaux de Notification
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-300">Survitesse (km/h)</label>
                    <input
                      type="number"
                      value={form.globalSpeedLimitKmh}
                      onChange={(e) => setForm({ ...form, globalSpeedLimitKmh: Number(e.target.value) })}
                      className="w-full bg-[#0a1222] border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-300">Ralenti max (min)</label>
                    <input
                      type="number"
                      value={form.idleAlertMinutes}
                      onChange={(e) => setForm({ ...form, idleAlertMinutes: Number(e.target.value) })}
                      className="w-full bg-[#0a1222] border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-300">Arrêt long (min)</label>
                    <input
                      type="number"
                      value={form.longStopMinutes}
                      onChange={(e) => setForm({ ...form, longStopMinutes: Number(e.target.value) })}
                      className="w-full bg-[#0a1222] border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-300">Rayon Radar (m)</label>
                    <select
                      value={form.radarWarnMeters}
                      onChange={(e) => setForm({ ...form, radarWarnMeters: Number(e.target.value) })}
                      className="w-full bg-[#0a1222] border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-white"
                    >
                      <option value={150}>150 m</option>
                      <option value={300}>300 m</option>
                      <option value={500}>500 m</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <ToggleRow
                    label="Alertes sonores en temps réel"
                    desc="Signal sonore immédiat lors d'une alerte critique."
                    checked={form.soundAlertsEnabled}
                    onChange={(v) => setForm({ ...form, soundAlertsEnabled: v })}
                  />
                  <ToggleRow
                    label="Bannières visuelles critiques sur carte"
                    desc="Notification prioritaire avec bouton Localiser."
                    checked={form.criticalPopupEnabled}
                    onChange={(v) => setForm({ ...form, criticalPopupEnabled: v })}
                  />
                  <ToggleRow
                    label="Notifications WhatsApp automatiques"
                    desc="Envoi instantané via Evolution API."
                    checked={form.notifyWhatsApp}
                    onChange={(v) => setForm({ ...form, notifyWhatsApp: v })}
                  />
                  <ToggleRow
                    label="Rapports & Alertes par Gmail / SMTP"
                    desc="Envoi automatique des alertes et rapports PDF."
                    checked={form.notifyGmail}
                    onChange={(v) => setForm({ ...form, notifyGmail: v })}
                  />
                </div>

                <div className="p-4 rounded-2xl bg-[#0a1222] border border-white/[0.08] space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-white">Mode Silencieux (Heures calmes)</p>
                      <p className="text-[11px] text-slate-400">Coupe les alertes sonores non critiques la nuit.</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={form.quietHoursEnabled}
                      onChange={(e) => setForm({ ...form, quietHoursEnabled: e.target.checked })}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="time"
                      value={form.quietHoursStart}
                      onChange={(e) => setForm({ ...form, quietHoursStart: e.target.value })}
                      className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-white"
                    />
                    <input
                      type="time"
                      value={form.quietHoursEnd}
                      onChange={(e) => setForm({ ...form, quietHoursEnd: e.target.value })}
                      className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>
                </div>
              </div>
            )}

            {section === 'fuel' && (
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-emerald-300 uppercase tracking-wider">
                  Carburant, CO₂, TCO &amp; Pondération Eco-Driving IA
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-300">
                      Prix ({form.currency}/{form.fuelUnit})
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={form.defaultFuelPrice}
                      onChange={(e) => setForm({ ...form, defaultFuelPrice: Number(e.target.value) })}
                      className="w-full bg-[#0a1222] border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-300">Conso. (L/100km)</label>
                    <input
                      type="number"
                      step="0.5"
                      value={form.defaultConsumptionL100}
                      onChange={(e) => setForm({ ...form, defaultConsumptionL100: Number(e.target.value) })}
                      className="w-full bg-[#0a1222] border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-300">Seuil Vol (L)</label>
                    <input
                      type="number"
                      value={form.fuelTheftThresholdLiters}
                      onChange={(e) => setForm({ ...form, fuelTheftThresholdLiters: Number(e.target.value) })}
                      className="w-full bg-[#0a1222] border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-300">Facteur CO₂ (kg/L)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={form.co2FactorKgPerLiter}
                      onChange={(e) => setForm({ ...form, co2FactorKgPerLiter: Number(e.target.value) })}
                      className="w-full bg-[#0a1222] border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-[#0a1222] border border-white/[0.08] space-y-3">
                  <p className="text-xs font-semibold text-white">Pondération du Score Eco-Driving IA</p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                    <div>
                      <div className="flex justify-between mb-1">
                        <span className="text-slate-400">Survitesse</span>
                        <strong className="text-rose-300">{form.ecoWeightOverspeed}%</strong>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={70}
                        value={form.ecoWeightOverspeed}
                        onChange={(e) => setForm({ ...form, ecoWeightOverspeed: Number(e.target.value) })}
                        className="w-full accent-rose-400"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between mb-1">
                        <span className="text-slate-400">Freinage / Accél.</span>
                        <strong className="text-amber-300">{form.ecoWeightHarshBrake}%</strong>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={70}
                        value={form.ecoWeightHarshBrake}
                        onChange={(e) => setForm({ ...form, ecoWeightHarshBrake: Number(e.target.value) })}
                        className="w-full accent-amber-400"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between mb-1">
                        <span className="text-slate-400">Ralenti excessif</span>
                        <strong className="text-emerald-400">{form.ecoWeightIdle}%</strong>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={70}
                        value={form.ecoWeightIdle}
                        onChange={(e) => setForm({ ...form, ecoWeightIdle: Number(e.target.value) })}
                        className="w-full accent-cyan-400"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {section === 'security' && (
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-emerald-300 uppercase tracking-wider">
                  Sécurité Flotte, Antivol &amp; Immobilisation
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <ToggleRow
                    label="Détection de Remorquage (Tow Alert)"
                    desc="Alerte immédiate si un véhicule bouge de > 50m contact éteint."
                    checked={form.towAlertEnabled}
                    onChange={(v) => setForm({ ...form, towAlertEnabled: v })}
                  />
                  <ToggleRow
                    label="Coupure Moteur Sécurisée (0 km/h)"
                    desc="Interdit la coupure moteur tant que le véhicule roule."
                    checked={form.safeImmobilizerOnlyZeroSpeed}
                    onChange={(v) => setForm({ ...form, safeImmobilizerOnlyZeroSpeed: v })}
                  />
                  <ToggleRow
                    label="Alerte Brouillage GPS / GSM (Jamming)"
                    desc="Détecte les chutes anormales de signal."
                    checked={form.jammingAlertEnabled}
                    onChange={(v) => setForm({ ...form, jammingAlertEnabled: v })}
                  />
                  <ToggleRow
                    label="Alerte Coupure Batterie (Power Cut)"
                    desc="Alerte critique en cas de débranchement du boîtier."
                    checked={form.powerCutAlertEnabled}
                    onChange={(v) => setForm({ ...form, powerCutAlertEnabled: v })}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-2xl bg-[#0a1222] border border-white/[0.08] space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-white">Plage horaire autorisée (Protection Nuit)</p>
                      <input
                        type="checkbox"
                        checked={form.nightMovementAlert}
                        onChange={(e) => setForm({ ...form, nightMovementAlert: e.target.checked })}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="time"
                        value={form.workHoursStart}
                        onChange={(e) => setForm({ ...form, workHoursStart: e.target.value })}
                        className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-white"
                      />
                      <input
                        type="time"
                        value={form.workHoursEnd}
                        onChange={(e) => setForm({ ...form, workHoursEnd: e.target.value })}
                        className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-white"
                      />
                    </div>
                  </div>
                  <div className="p-4 rounded-2xl bg-[#0a1222] border border-white/[0.08] space-y-2">
                    <label className="text-xs font-bold text-white">Expiration de session automatique</label>
                    <select
                      value={form.sessionTimeoutMinutes}
                      onChange={(e) => setForm({ ...form, sessionTimeoutMinutes: Number(e.target.value) })}
                      className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-white"
                    >
                      <option value={30}>30 minutes (Haute sécurité)</option>
                      <option value={120}>2 heures</option>
                      <option value={1440}>24 heures (Standard)</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {section === 'gateways' && (
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-emerald-300 uppercase tracking-wider">
                  Passerelles de Communication &amp; Accès Direct aux Modules
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    {
                      title: 'Passerelle WhatsApp (Evolution API)',
                      desc: 'Webhook WhatsApp, alertes automatiques et connexion QR Code.',
                      icon: MessageSquare,
                      tab: 'whatsapp',
                      color: 'text-emerald-400',
                    },
                    {
                      title: 'Serveur Gmail SMTP & Rapports Auto',
                      desc: 'Envoi gratuit des rapports PDF et alertes par e-mail.',
                      icon: Mail,
                      tab: 'reports',
                      color: 'text-emerald-400',
                    },
                    {
                      title: 'Passerelle SMS Gateway & SaaS Admin',
                      desc: 'Configuration SMS, quotas appareils et abonnements clients.',
                      icon: Smartphone,
                      tab: 'saas_admin',
                      color: 'text-amber-400',
                    },
                    {
                      title: 'Studio Traceur 3D & Précision GPS',
                      desc: 'Personnaliser icônes, tailles, couleurs et filtre Anti-Dérive.',
                      icon: Radio,
                      tab: 'traceur',
                      color: 'text-emerald-300',
                    },
                    {
                      title: 'Activation Boîtiers & Protocoles',
                      desc: 'Guide SMS/GPRS pour Teltonika, GT06, TK103, Coban, Queclink...',
                      icon: Cpu,
                      tab: 'activation',
                      color: 'text-emerald-400',
                    },
                    {
                      title: 'Accès Utilisateurs & App Conducteurs (PWA)',
                      desc: 'Gérer les comptes chauffeurs et l’application mobile /driver.',
                      icon: KeyRound,
                      tab: 'users',
                      color: 'text-purple-300',
                    },
                  ].map((card) => {
                    const Icon = card.icon;
                    return (
                      <button
                        key={card.title}
                        type="button"
                        onClick={() => {
                          onClose();
                          onJumpToTab?.(card.tab);
                        }}
                        className="p-4 rounded-2xl bg-[#0a1222] border border-white/[0.08] hover:border-emerald-400/50 text-left flex items-start gap-3 cursor-pointer"
                      >
                        <div className="w-10 h-10 rounded-xl bg-white/[0.05] flex items-center justify-center shrink-0">
                          <Icon className={`w-5 h-5 ${card.color}`} />
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-white">{card.title}</p>
                          <p className="text-[11px] text-slate-400 mt-0.5">{card.desc}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {section === 'system' && (
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-emerald-300 uppercase tracking-wider">
                  API Webhook, Rétention Cloud &amp; Sauvegardes JSON
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3.5 rounded-2xl bg-[#0a1222] border border-white/[0.08]">
                    <span className="text-[11px] text-slate-400 uppercase font-bold">Flux WebSocket Live</span>
                    <p className={`text-sm font-semibold mt-1 ${socketConnected ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {socketConnected ? '● Connecté (Temps Réel)' : '○ Reconnexion...'}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-[#0a1222] border border-white/[0.08]">
                    <span className="text-[11px] text-slate-400 uppercase font-bold">Véhicules Actifs</span>
                    <p className="text-sm font-semibold text-white mt-1">{vehiclesCount} unités suivies</p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-[#0a1222] border border-white/[0.08]">
                    <span className="text-[11px] text-slate-400 uppercase font-bold">Moteur Base de Données</span>
                    <p className="text-sm font-semibold text-emerald-400 mt-1">PostgreSQL + PostGIS (Indexé)</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-300">Rétention Historique GPS</label>
                    <select
                      value={form.gpsRetentionDays}
                      onChange={(e) => setForm({ ...form, gpsRetentionDays: Number(e.target.value) })}
                      className="w-full bg-[#0a1222] border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-white"
                    >
                      <option value={90}>90 jours (3 mois)</option>
                      <option value={180}>180 jours (6 mois — Recommandé)</option>
                      <option value={365}>365 jours (1 an)</option>
                      <option value={730}>730 jours (2 ans)</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-300">Webhook API Externe (ERP / CRM)</label>
                    <input
                      value={form.webhookUrl}
                      onChange={(e) => setForm({ ...form, webhookUrl: e.target.value })}
                      placeholder="https://votre-erp.com/api/sftmgps-webhook"
                      className="w-full bg-[#0a1222] border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    value={form.webhookSecret}
                    onChange={(e) => setForm({ ...form, webhookSecret: e.target.value })}
                    placeholder="Clé secrète HMAC Webhook..."
                    className="flex-1 bg-[#0a1222] border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-white font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const secret = `sftm_live_${Math.random().toString(36).slice(2, 12)}${Math.random().toString(36).slice(2, 10)}`;
                      setForm({ ...form, webhookSecret: secret });
                    }}
                    className="px-3 py-2 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-slate-200 text-xs font-bold cursor-pointer"
                  >
                    Générer Clé
                  </button>
                </div>

                <ToggleRow
                  label="Archivage & compression automatique PostgreSQL"
                  desc="Maintient la rapidité du serveur même avec des millions de points GPS."
                  checked={form.autoArchiveEnabled}
                  onChange={(v) => setForm({ ...form, autoArchiveEnabled: v })}
                />

                <div className="p-4 rounded-2xl bg-[#0a1222] border border-white/[0.08] flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="px-3.5 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Exporter JSON
                  </button>
                  <label className="px-3.5 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" /> Importer JSON
                    <input type="file" accept="application/json" onChange={handleImportJson} className="hidden" />
                  </label>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/40 text-rose-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer ml-auto"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Réinitialiser
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});
