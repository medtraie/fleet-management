'use client';

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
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
} from 'lucide-react';

export interface SftmMasterSettings {
  // 1. Général & Interface
  companyName: string;
  language: string;
  timezone: string;
  speedUnit: 'kmh' | 'mph';
  fuelUnit: 'L' | 'gal';
  currency: 'MAD' | 'EUR' | 'USD';
  openCockpitOnLogin: boolean;
  defaultMapLayer: string;
  // 2. Carte, Suivi Live & Caméra
  defaultCameraMode: 'smart' | 'lock' | 'nav' | 'overview' | 'free';
  isolateFollowedVehicle: boolean;
  liveRefreshSeconds: number;
  defaultRoadMatch: boolean;
  defaultDeadbandMeters: number;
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
  notifyWhatsApp: boolean;
  notifyGmail: boolean;
  notifySms: boolean;
  // 4. Carburant & Eco-Driving
  defaultFuelPrice: number;
  defaultConsumptionL100: number;
  fuelTheftThresholdLiters: number;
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
  // 6. Rétention & API
  gpsRetentionDays: number;
  autoArchiveEnabled: boolean;
  webhookUrl: string;
}

export const DEFAULT_MASTER_SETTINGS: SftmMasterSettings = {
  companyName: 'SFTMGPS Fleet Enterprise',
  language: 'fr',
  timezone: 'Africa/Casablanca',
  speedUnit: 'kmh',
  fuelUnit: 'L',
  currency: 'MAD',
  openCockpitOnLogin: true,
  defaultMapLayer: 'google_roadmap',
  defaultCameraMode: 'smart',
  isolateFollowedVehicle: true,
  liveRefreshSeconds: 3,
  defaultRoadMatch: true,
  defaultDeadbandMeters: 8,
  showLabelsOnStart: true,
  showTailsOnStart: true,
  showZonesOnStart: true,
  showRadarsOnStart: true,
  soundAlertsEnabled: true,
  criticalPopupEnabled: true,
  globalSpeedLimitKmh: 90,
  idleAlertMinutes: 15,
  longStopMinutes: 45,
  notifyWhatsApp: true,
  notifyGmail: true,
  notifySms: false,
  defaultFuelPrice: 13.5,
  defaultConsumptionL100: 11.5,
  fuelTheftThresholdLiters: 8,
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
  gpsRetentionDays: 180,
  autoArchiveEnabled: true,
  webhookUrl: '',
};

const STORAGE_KEY = 'sftm_master_settings_v1';

export function loadMasterSettings(): SftmMasterSettings {
  if (typeof window === 'undefined') return DEFAULT_MASTER_SETTINGS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return { ...DEFAULT_MASTER_SETTINGS, ...JSON.parse(raw) };
    }
  } catch {}
  return DEFAULT_MASTER_SETTINGS;
}

type SettingsSection = 'general' | 'map' | 'alerts' | 'fuel' | 'security' | 'system' | 'gateways';

export function SftmSettingsCenter({
  open,
  onClose,
  apiUrl,
  socketConnected,
  vehiclesCount,
  onApplySettings,
  onJumpToTab,
}: {
  open: boolean;
  onClose: () => void;
  apiUrl: string;
  socketConnected: boolean;
  vehiclesCount: number;
  onApplySettings: (next: SftmMasterSettings) => void;
  onJumpToTab?: (tabId: string) => void;
}) {
  const [section, setSection] = useState<SettingsSection>('general');
  const [form, setForm] = useState<SftmMasterSettings>(() => loadMasterSettings());
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setForm(loadMasterSettings());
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
  }, [open, apiUrl]);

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
    notify('Tous les paramètres SFTMGPS ont été enregistrés et appliqués en direct !');
  };

  const handleReset = () => {
    setForm(DEFAULT_MASTER_SETTINGS);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_MASTER_SETTINGS));
    } catch {}
    onApplySettings(DEFAULT_MASTER_SETTINGS);
    notify('Paramètres réinitialisés aux valeurs recommandées SFTMGPS 2027.');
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
        notify('Configuration importée et appliquée avec succès !');
      } catch {
        notify('Fichier JSON invalide.');
      }
    };
    reader.readAsText(file);
  };

  const navItems: { id: SettingsSection; label: string; desc: string; icon: any }[] = [
    { id: 'general', label: 'Général & Interface', desc: 'Langue, unités, accueil Cockpit', icon: Globe },
    { id: 'map', label: 'Carte, Suivi & Caméra', desc: 'Suivi isolé, OSRM, 5 caméras', icon: MapIcon },
    { id: 'alerts', label: 'Alertes & Canaux', desc: 'Seuils, sons, WhatsApp, Gmail', icon: Bell },
    { id: 'fuel', label: 'Carburant & Eco-Driving', desc: 'Tarifs, vol, score IA', icon: Fuel },
    { id: 'security', label: 'Sécurité & Antivol', desc: 'Tow Alert, coupure, brouillage', icon: ShieldAlert },
    { id: 'gateways', label: 'Passerelles & Modules', desc: 'WhatsApp, SMTP, SMS, Accès', icon: Sliders },
    { id: 'system', label: 'Système, API & Backup', desc: 'Rétention, serveur, JSON', icon: Server },
  ];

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
    <label className="p-3.5 rounded-2xl bg-slate-950/75 border border-white/[0.07] hover:border-emerald-500/35 flex items-center justify-between gap-4 cursor-pointer transition-all">
      <div>
        <p className="text-xs font-bold text-slate-100">{label}</p>
        <p className="text-[11px] text-slate-400 mt-0.5">{desc}</p>
      </div>
      <button
        type="button"
        onClick={() => onChange(!checked)}
        className={`w-11 h-6 rounded-full p-0.5 transition-all shrink-0 cursor-pointer ${
          checked ? 'bg-emerald-500' : 'bg-slate-700'
        }`}
      >
        <div
          className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </label>
  );

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[2600] bg-[#050811]/90 backdrop-blur-2xl flex items-center justify-center p-3 sm:p-6"
        >
          <motion.div
            initial={{ scale: 0.96, y: 12 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.96, y: 12 }}
            className="w-full max-w-6xl h-[90vh] sftm-glass rounded-[28px] border border-white/[0.12] flex flex-col overflow-hidden shadow-2xl"
          >
            {/* Top Bar */}
            <div className="px-5 py-4 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3 bg-slate-950/60">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-500 to-cyan-500 flex items-center justify-center text-slate-950 shadow-lg">
                  <Settings className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-400">
                    SFTMGPS Enterprise Control Center
                  </span>
                  <h2 className="text-lg font-black text-white">Paramètres Globaux &amp; Pilotage Plateforme</h2>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {toast && (
                  <span className="px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-bold flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" /> {toast}
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-black text-xs hover:brightness-110 flex items-center gap-1.5 cursor-pointer"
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

            {/* Body: Left Navigation Rail + Right Spacious Content */}
            <div className="flex-1 flex flex-col md:flex-row min-h-0">
              {/* Left Sidebar */}
              <aside className="md:w-64 border-b md:border-b-0 md:border-r border-white/[0.08] p-3 flex md:flex-col gap-1.5 overflow-x-auto md:overflow-y-auto bg-slate-950/40 shrink-0">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = section === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSection(item.id)}
                      className={`px-3 py-2.5 rounded-2xl text-left flex items-center gap-3 shrink-0 transition-all cursor-pointer ${
                        active
                          ? 'bg-emerald-500/20 border border-emerald-400/45 text-white shadow'
                          : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04] border border-transparent'
                      }`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-emerald-400' : 'text-slate-400'}`} />
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold truncate">{item.label}</p>
                        <p className="text-[10px] text-slate-400 truncate hidden md:block">{item.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </aside>

              {/* Right Panel */}
              <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
                {section === 'general' && (
                  <div className="space-y-4">
                    <h3 className="text-sm font-black text-emerald-300 uppercase tracking-wider">
                      Général, Branding &amp; Interface
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-slate-300">Nom de la société / Flotte</label>
                        <input
                          value={form.companyName}
                          onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                          className="w-full bg-slate-950 border border-white/[0.1] rounded-xl px-3 py-2.5 text-xs text-white"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-slate-300">Langue de la plateforme</label>
                        <select
                          value={form.language}
                          onChange={(e) => setForm({ ...form, language: e.target.value })}
                          className="w-full bg-slate-950 border border-white/[0.1] rounded-xl px-3 py-2.5 text-xs text-white"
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
                          className="w-full bg-slate-950 border border-white/[0.1] rounded-xl px-3 py-2.5 text-xs text-white"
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
                          className="w-full bg-slate-950 border border-white/[0.1] rounded-xl px-3 py-2.5 text-xs text-white"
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
                      <div className="p-3 rounded-2xl bg-slate-950/75 border border-white/[0.07] space-y-1.5">
                        <span className="text-[10px] font-bold text-slate-400 uppercase">Unité Vitesse</span>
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
                      <div className="p-3 rounded-2xl bg-slate-950/75 border border-white/[0.07] space-y-1.5">
                        <span className="text-[10px] font-bold text-slate-400 uppercase">Unité Carburant</span>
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
                      <div className="p-3 rounded-2xl bg-slate-950/75 border border-white/[0.07] space-y-1.5">
                        <span className="text-[10px] font-bold text-slate-400 uppercase">Devise</span>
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
                      label="Afficher le Cockpit Analytique au démarrage / connexion"
                      desc="Ouvre automatiquement le tableau de bord analytique complet (KPIs, Graphiques 5 jours, Alertes) à l'ouverture de SFTMGPS."
                      checked={form.openCockpitOnLogin}
                      onChange={(v) => setForm({ ...form, openCockpitOnLogin: v })}
                    />
                  </div>
                )}

                {section === 'map' && (
                  <div className="space-y-4">
                    <h3 className="text-sm font-black text-emerald-300 uppercase tracking-wider">
                      Carte, Suivi Instantané &amp; Précision Caméra
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="p-3.5 rounded-2xl bg-slate-950/75 border border-white/[0.07] space-y-2">
                        <span className="text-xs font-bold text-white">Mode Caméra par défaut</span>
                        <div className="grid grid-cols-5 gap-1">
                          {([
                            ['smart', 'Smart'],
                            ['lock', 'Centré'],
                            ['nav', 'Nav 17'],
                            ['overview', 'Global'],
                            ['free', 'Libre'],
                          ] as const).map(([id, lbl]) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => setForm({ ...form, defaultCameraMode: id })}
                              className={`py-1.5 rounded-xl text-[10px] font-extrabold cursor-pointer ${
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

                      <div className="p-3.5 rounded-2xl bg-slate-950/75 border border-white/[0.07] space-y-2">
                        <span className="text-xs font-bold text-white">Rafraîchissement Live (Mode Suivre)</span>
                        <div className="grid grid-cols-4 gap-1">
                          {[2, 3, 5, 10].map((sec) => (
                            <button
                              key={sec}
                              type="button"
                              onClick={() => setForm({ ...form, liveRefreshSeconds: sec })}
                              className={`py-1.5 rounded-xl text-xs font-extrabold cursor-pointer ${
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
                    </div>

                    <ToggleRow
                      label="Isoler uniquement le véhicule suivi en mode « Suivre »"
                      desc="Masque automatiquement tous les autres véhicules de la carte lorsque vous cliquez sur Suivre, pour un suivi ultra-clair."
                      checked={form.isolateFollowedVehicle}
                      onChange={(v) => setForm({ ...form, isolateFollowedVehicle: v })}
                    />
                    <ToggleRow
                      label="Alignement Route & Ronds-points (Anti-Détour) activé par défaut"
                      desc="Utilise le moteur HMM OSRM sécurisé pour coller les trajets aux routes et ronds-points sans jamais générer de boucles fictives."
                      checked={form.defaultRoadMatch}
                      onChange={(v) => setForm({ ...form, defaultRoadMatch: v })}
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <ToggleRow
                        label="Afficher les étiquettes (Nom + Vitesse)"
                        desc="Badges flottants au-dessus de chaque véhicule."
                        checked={form.showLabelsOnStart}
                        onChange={(v) => setForm({ ...form, showLabelsOnStart: v })}
                      />
                      <ToggleRow
                        label="Afficher les traces en direct (Tails)"
                        desc="Sillage vert lumineux derrière les véhicules en mouvement."
                        checked={form.showTailsOnStart}
                        onChange={(v) => setForm({ ...form, showTailsOnStart: v })}
                      />
                      <ToggleRow
                        label="Afficher Zones Géofences & POI"
                        desc="Cercles, polygones et points d'intérêt clients/dépôts."
                        checked={form.showZonesOnStart}
                        onChange={(v) => setForm({ ...form, showZonesOnStart: v })}
                      />
                      <ToggleRow
                        label="Afficher les Radars Fixes sur la carte"
                        desc="Icônes radars SCDB Maroc et alertes de dépassement."
                        checked={form.showRadarsOnStart}
                        onChange={(v) => setForm({ ...form, showRadarsOnStart: v })}
                      />
                    </div>
                  </div>
                )}

                {section === 'alerts' && (
                  <div className="space-y-4">
                    <h3 className="text-sm font-black text-emerald-300 uppercase tracking-wider">
                      Alertes, Seuils &amp; Canaux de Notification
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-slate-300">Seuil Survitesse Global (km/h)</label>
                        <input
                          type="number"
                          value={form.globalSpeedLimitKmh}
                          onChange={(e) => setForm({ ...form, globalSpeedLimitKmh: Number(e.target.value) })}
                          className="w-full bg-slate-950 border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-slate-300">Alerte Ralenti Excessif (min)</label>
                        <input
                          type="number"
                          value={form.idleAlertMinutes}
                          onChange={(e) => setForm({ ...form, idleAlertMinutes: Number(e.target.value) })}
                          className="w-full bg-slate-950 border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-slate-300">Alerte Arrêt Prolongé (min)</label>
                        <input
                          type="number"
                          value={form.longStopMinutes}
                          onChange={(e) => setForm({ ...form, longStopMinutes: Number(e.target.value) })}
                          className="w-full bg-slate-950 border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <ToggleRow
                        label="Alertes sonores en temps réel"
                        desc="Signal sonore immédiat lors d'un dépassement radar ou alerte critique."
                        checked={form.soundAlertsEnabled}
                        onChange={(v) => setForm({ ...form, soundAlertsEnabled: v })}
                      />
                      <ToggleRow
                        label="Bannières visuelles critiques sur carte"
                        desc="Affiche une notification prioritaire avec bouton Localiser."
                        checked={form.criticalPopupEnabled}
                        onChange={(v) => setForm({ ...form, criticalPopupEnabled: v })}
                      />
                      <ToggleRow
                        label="Notifications WhatsApp automatiques"
                        desc="Envoi instantané via Evolution API / Webhook configuré."
                        checked={form.notifyWhatsApp}
                        onChange={(v) => setForm({ ...form, notifyWhatsApp: v })}
                      />
                      <ToggleRow
                        label="Rapports & Alertes par Gmail / SMTP"
                        desc="Envoi automatique des alertes critiques et rapports planifiés."
                        checked={form.notifyGmail}
                        onChange={(v) => setForm({ ...form, notifyGmail: v })}
                      />
                    </div>
                  </div>
                )}

                {section === 'fuel' && (
                  <div className="space-y-4">
                    <h3 className="text-sm font-black text-emerald-300 uppercase tracking-wider">
                      Carburant, TCO &amp; Pondération Eco-Driving IA
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-slate-300">
                          Prix Carburant par défaut ({form.currency}/{form.fuelUnit})
                        </label>
                        <input
                          type="number"
                          step="0.1"
                          value={form.defaultFuelPrice}
                          onChange={(e) => setForm({ ...form, defaultFuelPrice: Number(e.target.value) })}
                          className="w-full bg-slate-950 border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-slate-300">Consommation Référence (L/100km)</label>
                        <input
                          type="number"
                          step="0.5"
                          value={form.defaultConsumptionL100}
                          onChange={(e) => setForm({ ...form, defaultConsumptionL100: Number(e.target.value) })}
                          className="w-full bg-slate-950 border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-slate-300">Seuil Détection Vol Carburant (L)</label>
                        <input
                          type="number"
                          value={form.fuelTheftThresholdLiters}
                          onChange={(e) => setForm({ ...form, fuelTheftThresholdLiters: Number(e.target.value) })}
                          className="w-full bg-slate-950 border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-slate-950/75 border border-white/[0.08] space-y-3">
                      <p className="text-xs font-extrabold text-white">Pondération du Score Eco-Driving IA (Total = 100%)</p>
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
                            <strong className="text-cyan-300">{form.ecoWeightIdle}%</strong>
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
                    <h3 className="text-sm font-black text-emerald-300 uppercase tracking-wider">
                      Sécurité Flotte, Antivol &amp; Immobilisation
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <ToggleRow
                        label="Détection de Remorquage (Tow Alert)"
                        desc="Alerte immédiate si un véhicule bouge de > 50m avec contact éteint (ACC OFF)."
                        checked={form.towAlertEnabled}
                        onChange={(v) => setForm({ ...form, towAlertEnabled: v })}
                      />
                      <ToggleRow
                        label="Coupure Moteur Sécurisée (0 km/h uniquement)"
                        desc="Interdit l'exécution d'une coupure moteur tant que le véhicule roule."
                        checked={form.safeImmobilizerOnlyZeroSpeed}
                        onChange={(v) => setForm({ ...form, safeImmobilizerOnlyZeroSpeed: v })}
                      />
                      <ToggleRow
                        label="Alerte Brouillage GPS / GSM (Jamming)"
                        desc="Détecte les chutes anormales de signal GPS/GSM."
                        checked={form.jammingAlertEnabled}
                        onChange={(v) => setForm({ ...form, jammingAlertEnabled: v })}
                      />
                      <ToggleRow
                        label="Alerte Coupure Batterie Boîtier (Power Cut)"
                        desc="Déclenche une alerte critique en cas de débranchement du traceur."
                        checked={form.powerCutAlertEnabled}
                        onChange={(v) => setForm({ ...form, powerCutAlertEnabled: v })}
                      />
                    </div>

                    <div className="p-4 rounded-2xl bg-slate-950/75 border border-white/[0.08] space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs font-bold text-white">Horaires de travail autorisés (Protection Nocturne)</p>
                          <p className="text-[11px] text-slate-400">
                            Tout mouvement en dehors de cette plage déclenche une alerte nocturne.
                          </p>
                        </div>
                        <input
                          type="checkbox"
                          checked={form.nightMovementAlert}
                          onChange={(e) => setForm({ ...form, nightMovementAlert: e.target.checked })}
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="text-[10px] text-slate-400 font-bold">Début autorisé</label>
                          <input
                            type="time"
                            value={form.workHoursStart}
                            onChange={(e) => setForm({ ...form, workHoursStart: e.target.value })}
                            className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-white"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] text-slate-400 font-bold">Fin autorisée</label>
                          <input
                            type="time"
                            value={form.workHoursEnd}
                            onChange={(e) => setForm({ ...form, workHoursEnd: e.target.value })}
                            className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-white"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {section === 'gateways' && (
                  <div className="space-y-4">
                    <h3 className="text-sm font-black text-emerald-300 uppercase tracking-wider">
                      Passerelles de Communication &amp; Modules Avancés
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {[
                        {
                          title: 'Passerelle WhatsApp (Evolution API)',
                          desc: 'Configurer le webhook WhatsApp, les alertes automatiques et le QR Code.',
                          icon: MessageSquare,
                          tab: 'whatsapp',
                          color: 'text-emerald-400',
                        },
                        {
                          title: 'Serveur Gmail SMTP & Rapports Auto',
                          desc: 'Envoi gratuit des rapports PDF et alertes par e-mail.',
                          icon: Mail,
                          tab: 'reports',
                          color: 'text-cyan-400',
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
                          color: 'text-cyan-300',
                        },
                        {
                          title: 'Accès Utilisateurs & App Conducteurs (PWA)',
                          desc: 'Gérer les comptes chauffeurs et l’application mobile /driver.',
                          icon: KeyRound,
                          tab: 'access',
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
                            className="p-4 rounded-2xl bg-slate-950/80 border border-white/[0.08] hover:border-emerald-400/50 text-left flex items-start gap-3 transition-all cursor-pointer group"
                          >
                            <div className="w-10 h-10 rounded-xl bg-white/[0.05] flex items-center justify-center shrink-0">
                              <Icon className={`w-5 h-5 ${card.color}`} />
                            </div>
                            <div>
                              <p className="text-xs font-extrabold text-white group-hover:text-emerald-300">
                                {card.title}
                              </p>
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
                    <h3 className="text-sm font-black text-emerald-300 uppercase tracking-wider">
                      Infrastructure, Rétention Cloud &amp; Sauvegardes
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-white/[0.08]">
                        <span className="text-[10px] text-slate-400 uppercase font-bold">Flux WebSocket Live</span>
                        <p className={`text-sm font-black mt-1 ${socketConnected ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {socketConnected ? '● Connecté (Temps Réel)' : '○ Reconnexion...'}
                        </p>
                      </div>
                      <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-white/[0.08]">
                        <span className="text-[10px] text-slate-400 uppercase font-bold">Véhicules Actifs</span>
                        <p className="text-sm font-black text-white mt-1">{vehiclesCount} unités suivies</p>
                      </div>
                      <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-white/[0.08]">
                        <span className="text-[10px] text-slate-400 uppercase font-bold">Serveur Base de Données</span>
                        <p className="text-sm font-black text-cyan-300 mt-1">Contabo PostgreSQL + PostGIS</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-slate-300">Rétention Historique GPS (Jours)</label>
                        <select
                          value={form.gpsRetentionDays}
                          onChange={(e) => setForm({ ...form, gpsRetentionDays: Number(e.target.value) })}
                          className="w-full bg-slate-950 border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-white"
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
                          className="w-full bg-slate-950 border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>
                    </div>

                    <ToggleRow
                      label="Archivage & compression automatique PostgreSQL"
                      desc="Optimise automatiquement la base de données pour maintenir des performances élevées."
                      checked={form.autoArchiveEnabled}
                      onChange={(v) => setForm({ ...form, autoArchiveEnabled: v })}
                    />

                    <div className="p-4 rounded-2xl bg-slate-950/75 border border-white/[0.08] flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={handleExportJson}
                        className="px-3.5 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" /> Exporter Config JSON
                      </button>
                      <label className="px-3.5 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                        <Upload className="w-3.5 h-3.5" /> Importer Config JSON
                        <input type="file" accept="application/json" onChange={handleImportJson} className="hidden" />
                      </label>
                      <button
                        type="button"
                        onClick={handleReset}
                        className="px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/40 text-rose-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer ml-auto"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Réinitialiser par défaut
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
