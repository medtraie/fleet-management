'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  FileBarChart2,
  Printer,
  Download,
  CheckSquare,
  Square,
  Radar,
  Route,
  Fuel,
  Gauge,
  Bell,
  Wrench,
  FileText,
  Thermometer,
  CreditCard,
  Leaf,
  Activity,
  CalendarClock,
  Loader2,
  CheckCircle2,
  Sparkles,
  Mail,
  Search,
  MapPin,
  Clock,
  Terminal,
  Compass,
  ShieldAlert,
  TrendingUp,
  Bookmark,
  Trash2,
  SlidersHorizontal,
  FileSpreadsheet,
} from 'lucide-react';

interface ReportDef {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  icon: any;
  color: string;
  isNew?: boolean;
  backendType?: string;
}

const REPORT_CATEGORIES = [
  'Tous',
  'Sécurité & Radars',
  'Général',
  'Trajets & Arrêts',
  'Carburant & Finance',
  'Zones & Alertes',
  'Odomètre & Flotte',
];

const REPORT_PACKS: { id: string; label: string; color: string; reports: string[] }[] = [
  {
    id: 'direction',
    label: 'Pack Direction',
    color: 'text-emerald-300 border-emerald-400/30 bg-emerald-500/10',
    reports: ['general', 'fuel', 'pnl', 'eco_co2'],
  },
  {
    id: 'securite',
    label: 'Sécurité & Radars',
    color: 'text-rose-300 border-rose-400/30 bg-rose-500/10',
    reports: ['radars', 'overspeeds', 'rag_driver', 'events'],
  },
  {
    id: 'exploitation',
    label: 'Exploitation',
    color: 'text-cyan-300 border-cyan-400/30 bg-cyan-500/10',
    reports: ['travel_sheet', 'drives_stops', 'drive_time', 'odometer'],
  },
  {
    id: 'conformite',
    label: 'Conformité & Froid',
    color: 'text-amber-300 border-amber-400/30 bg-amber-500/10',
    reports: ['maintenance', 'documents', 'cold_chain'],
  },
];

const REPORT_CATALOG: ReportDef[] = [
  // ── 1. Sécurité & Radars ──
  {
    id: 'radars',
    title: 'Radars Fixes & Infractions Vitesse',
    subtitle: 'Dépassements devant radars Maroc, excès km/h & lieu',
    category: 'Sécurité & Radars',
    icon: Radar,
    color: 'text-rose-400',
    isNew: true,
  },
  {
    id: 'overspeeds',
    title: 'Excès de Vitesse',
    subtitle: 'Tous les pics de vitesse au-dessus du seuil configuré',
    category: 'Sécurité & Radars',
    icon: Gauge,
    color: 'text-amber-400',
    backendType: 'overspeeds',
  },
  {
    id: 'underspeeds',
    title: 'Vitesse insuffisante',
    subtitle: 'Segments roulés sous la vitesse minimale attendue',
    category: 'Sécurité & Radars',
    icon: Gauge,
    color: 'text-amber-300',
    backendType: 'underspeeds',
  },
  {
    id: 'speed_report',
    title: 'Rapport vitesse détaillé',
    subtitle: 'Historique chronologique complet des vitesses',
    category: 'Sécurité & Radars',
    icon: TrendingUp,
    color: 'text-cyan-400',
    backendType: 'speed_report',
  },
  {
    id: 'rag_driver',
    title: 'RAG Éco-Conduite',
    subtitle: 'Évaluation conducteur, accélérations & freinages brusques',
    category: 'Sécurité & Radars',
    icon: Leaf,
    color: 'text-emerald-400',
    backendType: 'rag_driver',
  },

  // ── 2. Général ──
  {
    id: 'general',
    title: 'Synthèse Générale & Activité',
    subtitle: 'Informations générales : distance, vitesses, conduite & arrêts',
    category: 'Général',
    icon: Activity,
    color: 'text-emerald-400',
    backendType: 'general',
  },
  {
    id: 'general_merged',
    title: 'Général (Fusionné)',
    subtitle: 'Synthèse consolidée multi-trajets sur toute la période',
    category: 'Général',
    icon: Activity,
    color: 'text-cyan-400',
    backendType: 'general_merged',
  },
  {
    id: 'general_shift',
    title: 'Général (Par poste)',
    subtitle: 'Activité et kilométrage ventilés par poste de travail',
    category: 'Général',
    icon: Clock,
    color: 'text-sky-400',
    backendType: 'general_shift',
  },

  // ── 3. Trajets & Arrêts ──
  {
    id: 'travel_sheet',
    title: 'Feuille de route',
    subtitle: 'Feuille de route officielle : départ, arrivée, km & durées',
    category: 'Trajets & Arrêts',
    icon: FileText,
    color: 'text-cyan-400',
    backendType: 'travel_sheet',
  },
  {
    id: 'drives_stops',
    title: 'Trajets & Arrêts',
    subtitle: 'Historique détaillé des déplacements et stationnements',
    category: 'Trajets & Arrêts',
    icon: Route,
    color: 'text-emerald-400',
    backendType: 'drives_stops',
  },
  {
    id: 'drive_time',
    title: 'Temps de conduite',
    subtitle: 'Durée cumulée de conduite active par jour / trajet',
    category: 'Trajets & Arrêts',
    icon: Clock,
    color: 'text-sky-400',
    backendType: 'drive_time',
  },
  {
    id: 'stops_only',
    title: 'Arrêts uniquement',
    subtitle: 'Liste complète des arrêts, durées et positions',
    category: 'Trajets & Arrêts',
    icon: MapPin,
    color: 'text-amber-400',
    backendType: 'stops_only',
  },
  {
    id: 'business_trips',
    title: 'Trajets Professionnels',
    subtitle: 'Déplacements classés professionnels (Logbook)',
    category: 'Trajets & Arrêts',
    icon: Route,
    color: 'text-indigo-400',
    backendType: 'business_trips',
  },
  {
    id: 'private_trips',
    title: 'Trajets Privés',
    subtitle: 'Déplacements classés privés hors service',
    category: 'Trajets & Arrêts',
    icon: Route,
    color: 'text-violet-400',
    backendType: 'private_trips',
  },

  // ── 4. Carburant & Finance ──
  {
    id: 'fuel',
    title: 'Carburant, Coût Estimé & Audit IA',
    subtitle: 'Consommation L/100km, coût MAD, ralenti & tous événements',
    category: 'Carburant & Finance',
    icon: Fuel,
    color: 'text-amber-300',
    backendType: 'fuel',
  },
  {
    id: 'fuel_fillings',
    title: 'Remplissages carburant',
    subtitle: 'Détection détaillée des pleins en litres, date et lieu',
    category: 'Carburant & Finance',
    icon: Fuel,
    color: 'text-emerald-400',
    backendType: 'fuel_fillings',
  },
  {
    id: 'fuel_thefts',
    title: 'Vols / Chutes carburant',
    subtitle: 'Alertes de siphonnage et baisses anormales de réservoir',
    category: 'Carburant & Finance',
    icon: Fuel,
    color: 'text-rose-400',
    backendType: 'fuel_thefts',
  },
  {
    id: 'pnl',
    title: 'Rentabilité P&L & Péages Jawaz',
    subtitle: 'Revenus, carburant, péages autoroute & marge nette MAD',
    category: 'Carburant & Finance',
    icon: CreditCard,
    color: 'text-emerald-300',
    isNew: true,
  },
  {
    id: 'cold_chain',
    title: 'Chaîne du Froid & Température',
    subtitle: 'Relevés frigorifiques, min/max & alertes dépassement',
    category: 'Carburant & Finance',
    icon: Thermometer,
    color: 'text-sky-400',
    isNew: true,
  },
  {
    id: 'temperature',
    title: 'Température (Historique détaillé)',
    subtitle: 'Relevés chronologiques complets des sondes température',
    category: 'Carburant & Finance',
    icon: Thermometer,
    color: 'text-cyan-400',
    backendType: 'temperature',
  },
  {
    id: 'expenses_report',
    title: 'Dépenses véhicule',
    subtitle: 'Récapitulatif détaillé des dépenses et frais engagés',
    category: 'Carburant & Finance',
    icon: CreditCard,
    color: 'text-amber-400',
    backendType: 'expenses_report',
  },

  // ── 5. Zones & Alertes ──
  {
    id: 'geofences',
    title: 'Geofences (Zones)',
    subtitle: 'Synthèse d’activité par zone géographique',
    category: 'Zones & Alertes',
    icon: ShieldAlert,
    color: 'text-indigo-400',
    backendType: 'geofences',
  },
  {
    id: 'geofence_in_out',
    title: 'Geofence Entrée / Sortie',
    subtitle: 'Horodatage précis des entrées, sorties et temps sur site',
    category: 'Zones & Alertes',
    icon: ShieldAlert,
    color: 'text-cyan-400',
    backendType: 'geofence_in_out',
  },
  {
    id: 'events',
    title: 'Alertes & Événements Critiques',
    subtitle: 'Journal complet des alertes, statuts & véhicules',
    category: 'Zones & Alertes',
    icon: Bell,
    color: 'text-rose-300',
    backendType: 'events',
  },
  {
    id: 'sent_commands',
    title: 'Commandes envoyées (GPRS)',
    subtitle: 'Journal des commandes coupure moteur, reboot & statuts',
    category: 'Zones & Alertes',
    icon: Terminal,
    color: 'text-emerald-400',
    backendType: 'sent_commands',
  },

  // ── 6. Odomètre & Flotte ──
  {
    id: 'odometer',
    title: 'Odomètre journalier',
    subtitle: 'Kilométrage parcouru jour par jour',
    category: 'Odomètre & Flotte',
    icon: Compass,
    color: 'text-cyan-400',
    backendType: 'odometer',
  },
  {
    id: 'engine_hours',
    title: 'Heures moteur / jour',
    subtitle: 'Compteur horaire moteur journalier',
    category: 'Odomètre & Flotte',
    icon: Clock,
    color: 'text-amber-400',
    backendType: 'engine_hours',
  },
  {
    id: 'work_hours',
    title: 'Heures de travail',
    subtitle: 'Plages horaires de travail effectives de la flotte',
    category: 'Odomètre & Flotte',
    icon: Clock,
    color: 'text-emerald-400',
    backendType: 'work_hours',
  },
  {
    id: 'ignition_on_off',
    title: 'Contact ON / OFF',
    subtitle: 'Historique détaillé allumage et coupure contact (ACC)',
    category: 'Odomètre & Flotte',
    icon: Activity,
    color: 'text-sky-400',
    backendType: 'ignition_on_off',
  },
  {
    id: 'last_location',
    title: 'Dernière position',
    subtitle: 'Dernières coordonnées GPS et état de chaque véhicule',
    category: 'Odomètre & Flotte',
    icon: MapPin,
    color: 'text-emerald-400',
    backendType: 'last_location',
  },
  {
    id: 'offline_objects',
    title: 'Objets hors ligne',
    subtitle: 'Liste des boîtiers GPS sans signal récent',
    category: 'Odomètre & Flotte',
    icon: ShieldAlert,
    color: 'text-rose-400',
    backendType: 'offline_objects',
  },
  {
    id: 'maintenance',
    title: 'Entretien, Révisions & DVIR',
    subtitle: 'Interventions atelier, échéances km & défauts DVIR',
    category: 'Odomètre & Flotte',
    icon: Wrench,
    color: 'text-cyan-300',
    isNew: true,
  },
  {
    id: 'documents',
    title: 'Documents Légaux & Échéances',
    subtitle: 'Assurance, Visite Technique, Vignette & Permis',
    category: 'Odomètre & Flotte',
    icon: FileText,
    color: 'text-purple-300',
    isNew: true,
  },
  {
    id: 'eco_co2',
    title: 'Éco-Conduite IA, HOS & Bilan CO₂',
    subtitle: 'Score sécurité, heures de conduite & émissions CO₂',
    category: 'Odomètre & Flotte',
    icon: Leaf,
    color: 'text-emerald-400',
    isNew: true,
  },
];

interface GeneratedSection {
  id: string;
  title: string;
  kpis: { label: string; value: string; tone?: string }[];
  columns: string[];
  rows: string[][];
  chart?: {
    colLabel: string;
    items: { label: string; value: number }[];
  };
}

function buildBackendRowsSection(id: string, title: string, data: any): GeneratedSection {
  const rawRows: any[] = Array.isArray(data?.rows) ? data.rows : [];
  const cols = rawRows.length > 0 ? Object.keys(rawRows[0]) : ['Information'];
  const numericCols = cols.filter((c) =>
    rawRows.some(
      (r) =>
        (typeof r[c] === 'number' || (!Number.isNaN(Number(r[c])) && r[c] !== '' && r[c] !== null)) &&
        !String(c).toLowerCase().includes('id') &&
        !String(c).toLowerCase().includes('lat') &&
        !String(c).toLowerCase().includes('lng'),
    ),
  );
  const chartCol = numericCols[0] || null;
  const labelCol = cols.find((c) => !numericCols.includes(c)) || cols[0] || null;

  const kpis: { label: string; value: string; tone?: string }[] = [
    { label: 'Enregistrements', value: `${rawRows.length}`, tone: '#10b981' },
    ...numericCols.slice(0, 3).map((nc, idx) => {
      const sum = Math.round(rawRows.reduce((s, r) => s + (Number(r[nc]) || 0), 0) * 100) / 100;
      const tones = ['#06b6d4', '#f59e0b', '#f43f5e'];
      return {
        label: `Total ${nc.replace(/_/g, ' ')}`,
        value: sum.toLocaleString('fr-FR'),
        tone: tones[idx % tones.length],
      };
    }),
  ];

  const chart =
    chartCol && rawRows.length > 0
      ? {
          colLabel: chartCol.replace(/_/g, ' '),
          items: rawRows.slice(0, 10).map((r, i) => ({
            label: String((labelCol ? r[labelCol] : `#${i + 1}`) || `#${i + 1}`).slice(0, 22),
            value: Number(r[chartCol] || 0),
          })),
        }
      : undefined;

  return {
    id,
    title,
    kpis,
    columns: cols.map((c) => c.replace(/_/g, ' ')),
    rows:
      rawRows.length > 0
        ? rawRows.slice(0, 80).map((r) => cols.map((c) => cleanNumText(r[c] ?? '—')))
        : [['Aucune donnée enregistrée pour cette période']],
    chart,
  };
}

function escapeHtml(str: any): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function cleanNumText(str: any): string {
  return String(str ?? '').replace(/(\d+\.\d{1,2})\d+/g, '$1');
}

export const SftmReportsCenter = React.memo(function SftmReportsCenter({
  open,
  onClose,
  apiUrl,
  vehiclesList,
  alerts,
  radarAlerts,
}: {
  open: boolean;
  onClose: () => void;
  apiUrl: string;
  vehiclesList: any[];
  alerts: any[];
  radarAlerts: any[];
}) {
  const [viewMode, setViewMode] = useState<'builder' | 'scheduled'>('builder');
  const [selectedReports, setSelectedReports] = useState<string[]>(['general', 'radars', 'fuel', 'events']);
  const [categoryFilter, setCategoryFilter] = useState<string>('Tous');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [vehicleId, setVehicleId] = useState<string>('all');
  const [days, setDays] = useState<string>('7');
  const [reportFrom, setReportFrom] = useState<string>(() => new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10));
  const [reportTo, setReportTo] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [speedLimit, setSpeedLimit] = useState<number>(90);
  const [minStop, setMinStop] = useState<number>(5);
  const [generating, setGenerating] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [sections, setSections] = useState<GeneratedSection[]>([]);
  const [generatedAt, setGeneratedAt] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Executive PDF Options & Saved Templates
  const [showPdfOptions, setShowPdfOptions] = useState(false);
  const [pdfCompany, setPdfCompany] = useState<string>(() =>
    typeof window !== 'undefined' ? localStorage.getItem('sftm_pdf_company') || 'SFTMGPS Enterprise' : 'SFTMGPS Enterprise',
  );
  const [pdfOrientation, setPdfOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [pdfShowCharts, setPdfShowCharts] = useState(true);
  const [pdfShowSignatures, setPdfShowSignatures] = useState(true);
  const [savedTemplates, setSavedTemplates] = useState<{ id: string; name: string; reports: string[] }[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem('sftm_report_templates');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [templateName, setTemplateName] = useState('');

  const saveCurrentTemplate = () => {
    const clean = templateName.trim();
    if (!clean || selectedReports.length === 0) return notify('Donnez un nom au modèle et sélectionnez au moins 1 rapport.');
    const next = [...savedTemplates, { id: `tpl_${Date.now()}`, name: clean, reports: [...selectedReports] }];
    setSavedTemplates(next);
    setTemplateName('');
    try {
      localStorage.setItem('sftm_report_templates', JSON.stringify(next));
    } catch {}
    notify(`Modèle "${clean}" sauvegardé !`);
  };

  const deleteTemplate = (id: string) => {
    const next = savedTemplates.filter((t) => t.id !== id);
    setSavedTemplates(next);
    try {
      localStorage.setItem('sftm_report_templates', JSON.stringify(next));
    } catch {}
  };

  // Scheduled Reports state
  const [scheduledList, setScheduledList] = useState<any[]>([]);
  const [schedForm, setSchedForm] = useState({
    name: 'Rapport Hebdomadaire Flotte SFTMGPS',
    report_type: 'general',
    frequency: 'weekly',
    recipients: '',
  });

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  useEffect(() => {
    if (!open || viewMode !== 'scheduled') return;
    const token = localStorage.getItem('access_token');
    if (!token) return;
    fetch(`${apiUrl}/api/v1/fleet-intel/scheduled-reports`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => {
        if (Array.isArray(d)) setScheduledList(d);
      })
      .catch(() => {});
  }, [open, viewMode, apiUrl]);

  if (!open) return null;

  const toggleReport = (id: string) => {
    setSelectedReports((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const targetVehicle =
    vehicleId === 'all' ? null : vehiclesList.find((v) => v.vehicleId === vehicleId) || null;
  const firstVid = targetVehicle?.vehicleId || vehiclesList[0]?.vehicleId || '';

  const handleGenerate = async () => {
    if (selectedReports.length === 0) {
      return notify('Veuillez sélectionner au moins un rapport.');
    }
    setGenerating(true);
    const token = localStorage.getItem('access_token');
    const headers = { Authorization: `Bearer ${token || ''}` };
    const built: GeneratedSection[] = [];

    const safeGet = async (path: string) => {
      try {
        const r = await fetch(`${apiUrl}${path}`, { headers });
        return r.ok ? await r.json() : null;
      } catch {
        return null;
      }
    };

    try {
      const effectiveDays = Math.max(
        1,
        Math.min(
          365,
          Math.round((new Date(reportTo).getTime() - new Date(reportFrom).getTime()) / 86400000) || Number(days) || 7,
        ),
      );

      // Specialized custom modules (new executive reports)
      const [
        genData,
        fuelEst,
        pnlData,
        coldData,
        docsData,
        revData,
        dvirData,
        ecoData,
        co2Data,
        radarFresh,
      ] = await Promise.all([
        selectedReports.includes('general') && firstVid
          ? safeGet(`/api/v1/fleet-intel/report/${firstVid}?type=general&days=${effectiveDays}&speed_limit=${speedLimit}&min_stop=${minStop}`)
          : Promise.resolve(null),
        selectedReports.includes('fuel') && firstVid
          ? safeGet(`/api/v1/fleet-intel/carburant/estimate/${firstVid}?days=${effectiveDays}`)
          : Promise.resolve(null),
        selectedReports.includes('pnl') ? safeGet(`/api/v1/fleet-intel/trip-pnl?days=${effectiveDays}`) : Promise.resolve(null),
        selectedReports.includes('cold_chain') && firstVid
          ? safeGet(`/api/v1/fleet-intel/cold-chain/${firstVid}?days=${effectiveDays}`)
          : Promise.resolve(null),
        selectedReports.includes('documents') ? safeGet(`/api/v1/fleet-intel/documents`) : Promise.resolve(null),
        selectedReports.includes('maintenance') ? safeGet(`/api/v1/fleet-intel/service-intervals`) : Promise.resolve(null),
        selectedReports.includes('maintenance') ? safeGet(`/api/v1/fleet-intel/inspections`) : Promise.resolve(null),
        selectedReports.includes('eco_co2') ? safeGet(`/api/v1/fleet-tools/eco-driving`) : Promise.resolve(null),
        selectedReports.includes('eco_co2') ? safeGet(`/api/v1/fleet-intel/sustainability?days=${effectiveDays}`) : Promise.resolve(null),
        selectedReports.includes('radars') ? safeGet(`/api/v1/fleet-intel/radar-alerts`) : Promise.resolve(null),
      ]);

      // Fetch ALL classic detailed backend reports in parallel
      const CUSTOM_IDS = new Set(['general', 'radars', 'fuel', 'pnl', 'cold_chain', 'events', 'maintenance', 'documents', 'eco_co2']);
      const classicSelected = selectedReports.filter((id) => !CUSTOM_IDS.has(id));
      const classicResults = await Promise.all(
        classicSelected.map(async (id) => {
          const def = REPORT_CATALOG.find((r) => r.id === id);
          const data = firstVid
            ? await safeGet(
                `/api/v1/fleet-intel/report/${firstVid}?type=${def?.backendType || id}&days=${effectiveDays}&speed_limit=${speedLimit}&min_stop=${minStop}`,
              )
            : null;
          return { id, title: def?.title || id, data };
        }),
      );

      // 1. General
      if (selectedReports.includes('general')) {
        const backendRows: any[] = Array.isArray(genData?.rows) ? genData.rows : [];
        if (backendRows.length > 0) {
          built.push(buildBackendRowsSection('general', 'Synthèse Générale & Activité Flotte', genData));
        } else {
          const sum = genData?.summary || {};
          const fleetRows = (targetVehicle ? [targetVehicle] : vehiclesList).map((v) => [
            v.name || '—',
            v.license_plate || '—',
            v.speed > 2 && v.ignition ? 'En mouvement' : v.ignition ? 'Ralenti' : 'Arrêt/Off',
            `${Number(v.speed || 0).toFixed(1)} km/h`,
            `${Number(v.fuel_level ?? 0).toFixed(1)} L`,
            v.timestamp ? new Date(v.timestamp).toLocaleString('fr-FR') : '—',
          ]);
          built.push({
            id: 'general',
            title: 'Synthèse Générale & Activité Flotte',
            kpis: [
              { label: 'Véhicules', value: `${targetVehicle ? 1 : vehiclesList.length}` },
              { label: 'Distance Période', value: `${Number(sum.totalDistanceKm || 0).toFixed(1)} km`, tone: '#10b981' },
              { label: 'Vitesse Max', value: `${Number(sum.maxSpeed || 0).toFixed(1)} km/h`, tone: '#f43f5e' },
              { label: 'Trajets / Arrêts', value: `${sum.tripsCount ?? 0} / ${sum.stopsCount ?? 0}`, tone: '#06b6d4' },
            ],
            columns: ['Véhicule', 'Matricule', 'Statut Live', 'Vitesse', 'Carburant', 'Dernier Signal'],
            rows: fleetRows,
          });
        }
      }

      // 2. Radars Fixes & Infractions
      if (selectedReports.includes('radars')) {
        const list: any[] = Array.isArray(radarFresh) ? radarFresh : radarAlerts || [];
        const filtered = targetVehicle
          ? list.filter((r) => r.vehicle_id === targetVehicle.vehicleId || r.vehicle_name === targetVehicle.name)
          : list;
        const maxExcess = filtered.reduce((m, r) => Math.max(m, Number(r.excess_kmh || (r.recorded_speed - r.speed_limit) || 0)), 0);
        built.push({
          id: 'radars',
          title: 'Radars Fixes & Infractions Vitesse',
          kpis: [
            { label: 'Infractions Radars', value: `${filtered.length}`, tone: '#f43f5e' },
            { label: 'Excès Maximal', value: `+${Math.round(maxExcess)} km/h`, tone: '#f59e0b' },
            { label: 'Non Acquittées', value: `${filtered.filter((r) => !r.is_acknowledged).length}` },
          ],
          columns: ['Date / Heure', 'Véhicule', 'Radar / Zone', 'Limite', 'Vitesse', 'Excès'],
          rows:
            filtered.length > 0
              ? filtered.slice(0, 50).map((r) => {
                  const spd = Math.round(Number(r.recorded_speed || r.speed || 0));
                  const lim = Math.round(Number(r.speed_limit || 60));
                  return [
                    r.created_at ? new Date(r.created_at).toLocaleString('fr-FR') : '—',
                    r.vehicle_name || 'Véhicule',
                    r.radar_name || r.road_name || 'Radar Fixe Maroc',
                    `${lim} km/h`,
                    `${spd} km/h`,
                    `+${Math.max(0, spd - lim)} km/h`,
                  ];
                })
              : [['—', 'Aucune infraction radar enregistrée sur la période', '—', '—', '—', '0 km/h']],
        });
      }

      // 3. All Classic Detailed Backend Reports (25 types: travel_sheet, drives_stops, overspeeds, underspeeds, fuel_fillings, geofences, odometer, engine_hours, etc.)
      for (const item of classicResults) {
        built.push(buildBackendRowsSection(item.id, item.title, item.data));
      }

      // 4. Fuel & AI Audit
      if (selectedReports.includes('fuel')) {
        const f = fuelEst || {};
        built.push({
          id: 'fuel',
          title: 'Carburant, Consommation Estimée & Audit IA',
          kpis: [
            { label: 'Distance GPS', value: `${Number(f.distanceKm || 0).toFixed(1)} km` },
            { label: 'Carburant Estimé', value: `${Number(f.estimatedLiters || 0).toFixed(2)} L`, tone: '#f59e0b' },
            { label: 'Coût Estimé', value: `${Number(f.estimatedCost || 0).toFixed(2)} MAD`, tone: '#10b981' },
            { label: 'Gaspillage Ralenti', value: `${Number(f.idleWasteLiters || 0).toFixed(2)} L`, tone: '#f43f5e' },
          ],
          columns: ['Paramètre', 'Valeur Calculée', 'Unité / Détail'],
          rows: [
            ['Consommation de référence', `${Number(f.litersPer100km || 14).toFixed(2)}`, 'L / 100 km'],
            ['Prix unitaire carburant', `${Number(f.costPerLiter || 15).toFixed(2)}`, 'MAD / Litre'],
            ['Distance réelle parcourue', `${Number(f.distanceKm || 0).toFixed(2)}`, 'km'],
            ['Carburant consommé estimé', `${Number(f.estimatedLiters || 0).toFixed(2)}`, 'Litres'],
            ['Coût total carburant', `${Number(f.estimatedCost || 0).toFixed(2)}`, 'MAD'],
            ['Coût par kilomètre', `${Number(f.costPerKm || 0).toFixed(2)}`, 'MAD / km'],
            ['Temps de ralenti moteur', `${Number(f.idleMinutes || 0)}`, 'minutes'],
          ],
        });
      }

      // 5. Trip P&L & Jawaz
      if (selectedReports.includes('pnl')) {
        const rowsList: any[] = Array.isArray(pnlData?.trips) ? pnlData.trips : Array.isArray(pnlData) ? pnlData : [];
        built.push({
          id: 'pnl',
          title: 'Rentabilité Trajets (P&L & Péages Jawaz)',
          kpis: [
            { label: 'Trajets Analysés', value: `${rowsList.length}` },
            {
              label: 'Total Péages Jawaz',
              value: `${rowsList.reduce((s, r) => s + Number(r.tollCost || r.jawaz_cost || 0), 0).toFixed(0)} MAD`,
              tone: '#f59e0b',
            },
            {
              label: 'Marge Nette Estimée',
              value: `${rowsList.reduce((s, r) => s + Number(r.netProfit || r.margin || 0), 0).toFixed(0)} MAD`,
              tone: '#10b981',
            },
          ],
          columns: ['Véhicule', 'Distance', 'Carburant', 'Péage Jawaz', 'Marge Nette'],
          rows:
            rowsList.length > 0
              ? rowsList.slice(0, 30).map((r) => [
                  r.vehicleName || r.vehicle_name || 'Véhicule',
                  `${Number(r.distanceKm || 0).toFixed(1)} km`,
                  `${Number(r.fuelCost || 0).toFixed(0)} MAD`,
                  `${Number(r.tollCost || r.jawaz_cost || 0).toFixed(0)} MAD`,
                  `${Number(r.netProfit || r.margin || 0).toFixed(0)} MAD`,
                ])
              : [['—', '0 km', '0 MAD', '0 MAD', '0 MAD']],
        });
      }

      // 6. Cold Chain
      if (selectedReports.includes('cold_chain')) {
        const pts: any[] = Array.isArray(coldData?.points) ? coldData.points : [];
        const st = coldData?.stats || {};
        built.push({
          id: 'cold_chain',
          title: 'Chaîne du Froid & Température Frigorifique',
          kpis: [
            { label: 'Temp. Moyenne', value: `${st.avgTemp ?? '—'} °C`, tone: '#38bdf8' },
            { label: 'Temp. Min / Max', value: `${st.minTemp ?? '—'}° / ${st.maxTemp ?? '—'}°C` },
            { label: 'Alertes Rupture', value: `${st.breachCount ?? 0}`, tone: '#f43f5e' },
          ],
          columns: ['Heure', 'Température', 'Statut Chaîne Froid'],
          rows:
            pts.length > 0
              ? pts.slice(0, 30).map((p) => [p.time || '—', `${p.tempC} °C`, p.breach ? 'ALERTE HORS SEUIL' : 'Conforme'])
              : [['—', '—', 'Aucune sonde active sur cette période']],
        });
      }

      // 7. Alerts & Events
      if (selectedReports.includes('events')) {
        const filteredAlerts = targetVehicle
          ? alerts.filter((a) => a.vehicle_id === targetVehicle.vehicleId)
          : alerts;
        built.push({
          id: 'events',
          title: 'Alertes & Événements Critiques',
          kpis: [
            { label: 'Total Alertes', value: `${filteredAlerts.length}` },
            { label: 'Actives', value: `${filteredAlerts.filter((a) => !a.resolved).length}`, tone: '#f43f5e' },
            { label: 'Résolues', value: `${filteredAlerts.filter((a) => a.resolved).length}`, tone: '#10b981' },
          ],
          columns: ['Date / Heure', 'Véhicule', 'Message', 'Statut'],
          rows:
            filteredAlerts.length > 0
              ? filteredAlerts.slice(0, 50).map((a) => [
                  a.timestamp ? new Date(a.timestamp).toLocaleString('fr-FR') : '—',
                  a.vehicles?.name || 'Véhicule',
                  cleanNumText(a.message),
                  a.resolved ? 'Résolue' : 'Active',
                ])
              : [['—', '—', 'Aucune alerte enregistrée', 'Nominal']],
        });
      }

      // 9. Maintenance & DVIR
      if (selectedReports.includes('maintenance')) {
        const revs: any[] = Array.isArray(revData) ? revData : [];
        const dvirs: any[] = Array.isArray(dvirData) ? dvirData : [];
        built.push({
          id: 'maintenance',
          title: 'Entretien, Révisions & Inspections DVIR',
          kpis: [
            { label: 'Plans Révision', value: `${revs.length}`, tone: '#06b6d4' },
            { label: 'Inspections DVIR', value: `${dvirs.length}`, tone: '#10b981' },
            { label: 'Défauts Signalés', value: `${dvirs.filter((d) => d.status !== 'ok').length}`, tone: '#f43f5e' },
          ],
          columns: ['Élément / Intervention', 'Véhicule', 'Intervalle / Type', 'Statut'],
          rows: [
            ...revs.slice(0, 20).map((r) => [
              r.name || 'Révision',
              r.vehicle_name || 'Véhicule',
              `${r.every_km ? `${r.every_km} km` : ''} ${r.every_days ? `/ ${r.every_days}j` : ''}`.trim() || '—',
              r.status || 'Planifié',
            ]),
            ...dvirs.slice(0, 20).map((d) => [
              `DVIR (${d.inspection_type || 'pre_trip'})`,
              d.vehicle_name || d.driver_name || 'Véhicule',
              d.defects || 'RAS',
              d.status || 'ok',
            ]),
          ],
        });
      }

      // 10. Legal Documents
      if (selectedReports.includes('documents')) {
        const docs: any[] = Array.isArray(docsData) ? docsData : [];
        built.push({
          id: 'documents',
          title: 'Documents Légaux & Échéances Flotte',
          kpis: [
            { label: 'Total Documents', value: `${docs.length}` },
            {
              label: 'Expirent < 30j',
              value: `${docs.filter((d) => d.expiry_date && new Date(d.expiry_date).getTime() - Date.now() < 30 * 86400000).length}`,
              tone: '#f59e0b',
            },
          ],
          columns: ['Document', 'Véhicule', 'N° Référence', 'Date Expiration'],
          rows:
            docs.length > 0
              ? docs.slice(0, 30).map((d) => [
                  d.doc_type || d.title || 'Document',
                  d.vehicle_name || 'Flotte',
                  d.doc_number || '—',
                  d.expiry_date ? new Date(d.expiry_date).toLocaleDateString('fr-FR') : '—',
                ])
              : [['—', 'Aucun document enregistré', '—', '—']],
        });
      }

      // 11. Eco-Driving & CO2
      if (selectedReports.includes('eco_co2')) {
        const scores: any[] = Array.isArray(ecoData) ? ecoData : [];
        const avgScore =
          scores.length > 0 ? Math.round(scores.reduce((s, e) => s + Number(e.score || 0), 0) / scores.length) : 0;
        built.push({
          id: 'eco_co2',
          title: 'Éco-Conduite IA, Heures HOS & Bilan CO₂',
          kpis: [
            { label: 'Score Moyen IA', value: `${avgScore}/100`, tone: '#10b981' },
            { label: 'CO₂ Estimé', value: `${Number(co2Data?.totalCo2Kg || 0).toFixed(1)} kg`, tone: '#06b6d4' },
            { label: 'Véhicules Évalués', value: `${scores.length}` },
          ],
          columns: ['Véhicule', 'Matricule', 'Note', 'Score IA', 'Vitesse Max', 'Alertes'],
          rows:
            scores.length > 0
              ? scores.map((e) => [
                  e.name || '—',
                  e.licensePlate || '—',
                  e.grade || '—',
                  `${e.score}/100`,
                  `${e.maxSpeed} km/h`,
                  `${e.alertsCount}`,
                ])
              : [['—', '—', '—', '—', '—', '0']],
        });
      }

      setSections(built);
      setGeneratedAt(new Date().toLocaleString('fr-FR'));
      notify(`${built.length} rapport(s) généré(s) avec succès !`);
    } catch {
      notify('Erreur lors de la génération des rapports.');
    } finally {
      setGenerating(false);
    }
  };

  const handlePrintExecutivePdf = () => {
    if (sections.length === 0) return notify('Générez d’abord les rapports avant d’exporter en PDF.');
    const w = window.open('', '_blank', 'width=1100,height=860');
    if (!w) return notify('Veuillez autoriser les fenêtres pop-up pour exporter le PDF.');

    const refCode = `SFTM-RPT-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;
    const vehLabel = targetVehicle ? `${targetVehicle.name} (${targetVehicle.license_plate || ''})` : `Toute la Flotte (${vehiclesList.length} véhicules)`;
    const totalRows = sections.reduce((sum, s) => sum + s.rows.length, 0);

    const formatCellBadge = (cell: string) => {
      const safe = escapeHtml(cell);
      const low = cell.toLowerCase();
      if (low.includes('alerte') || low.includes('hors seuil') || low === 'active' || /^\+\d+\s*km\/h/.test(low)) {
        return `<span class="badge badge-red">${safe}</span>`;
      }
      if (low === 'résolue' || low === 'conforme' || low === 'nominal' || low === 'en mouvement' || low === 'ok') {
        return `<span class="badge badge-green">${safe}</span>`;
      }
      if (low === 'ralenti' || low === 'planifié' || low.includes('arrêt')) {
        return `<span class="badge badge-amber">${safe}</span>`;
      }
      return safe;
    };

    const sectionsHtml = sections
      .map((sec, idx) => {
        const chartHtml =
          pdfShowCharts && sec.chart && sec.chart.items.length > 0
            ? (() => {
                const maxV = Math.max(1, ...sec.chart.items.map((x) => Math.abs(x.value)));
                const svgH = sec.chart.items.length * 24 + 14;
                const bars = sec.chart.items
                  .map((it, i) => {
                    const y = i * 24 + 6;
                    const bw = Math.max(6, Math.round((Math.abs(it.value) / maxV) * 290));
                    const pct = Math.round((Math.abs(it.value) / maxV) * 100);
                    return `<text x="4" y="${y + 12}" font-size="9.5" fill="#1e293b" font-weight="700">${escapeHtml(it.label)}</text>
                            <rect x="150" y="${y + 2}" width="290" height="13" rx="6" fill="#f1f5f9"/>
                            <rect x="150" y="${y + 2}" width="${bw}" height="13" rx="6" fill="url(#sftmBarGrad)"/>
                            <text x="448" y="${y + 12}" font-size="9.5" fill="#0f172a" font-weight="800">${escapeHtml(it.value)} (${pct}%)</text>`;
                  })
                  .join('');
                return `<div class="chart-box">
                  <div class="chart-title">Analyse Visuelle • ${escapeHtml(sec.chart.colLabel)}</div>
                  <svg width="100%" height="${svgH}" viewBox="0 0 530 ${svgH}">
                    <defs>
                      <linearGradient id="sftmBarGrad" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stop-color="#0ea5e9"/>
                        <stop offset="100%" stop-color="#10b981"/>
                      </linearGradient>
                    </defs>
                    ${bars}
                  </svg>
                </div>`;
              })()
            : '';
        return `
      <section class="rpt-section">
        <div class="sec-head">
          <span class="sec-num">${String(idx + 1).padStart(2, '0')}</span>
          <div>
            <h2>${escapeHtml(sec.title)}</h2>
            <div class="sec-sub">${sec.rows.length} entrée(s) analysée(s) • ${escapeHtml(vehLabel)}</div>
          </div>
        </div>
        <div class="kpi-grid">
          ${sec.kpis
            .map(
              (k) => `
            <div class="kpi-box" style="border-top: 3px solid ${k.tone || '#0ea5e9'}">
              <div class="kpi-lbl">${escapeHtml(k.label)}</div>
              <div class="kpi-val" style="color:${k.tone || '#0f172a'}">${escapeHtml(k.value)}</div>
            </div>`,
            )
            .join('')}
        </div>
        ${chartHtml}
        <table>
          <thead>
            <tr>${sec.columns.map((c) => `<th>${escapeHtml(c)}</th>`).join('')}</tr>
          </thead>
          <tbody>
            ${sec.rows
              .map(
                (r) =>
                  `<tr>${r.map((cell) => `<td>${formatCellBadge(cell)}</td>`).join('')}</tr>`,
              )
              .join('')}
          </tbody>
        </table>
      </section>
    `;
      })
      .join('');

    const signaturesHtml = pdfShowSignatures
      ? `<div class="sig-grid">
          <div class="sig-box">
            <div class="sig-title">Visa Responsable Parc &amp; Exploitation</div>
            <div class="sig-line">Nom, signature &amp; cachet</div>
          </div>
          <div class="sig-box">
            <div class="sig-title">Visa Direction Générale</div>
            <div class="sig-line">Approuvé le ____ / ____ / ________</div>
          </div>
        </div>`
      : '';

    w.document.write(`<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<title>Rapport Officiel ${escapeHtml(pdfCompany)} — ${escapeHtml(refCode)}</title>
<style>
  @page { size: A4 ${pdfOrientation}; margin: 12mm; }
  * { box-sizing: border-box; }
  body { font-family: 'Segoe UI', Inter, -apple-system, Arial, sans-serif; color: #0f172a; margin: 0; padding: 0; font-size: 10.5px; line-height: 1.45; background: #fff; }
  .cover { background: linear-gradient(135deg, #030712 0%, #0b2239 55%, #065f46 100%); color: #fff; padding: 22px 26px; border-radius: 16px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: center; gap: 16px; }
  .brand-row { display: flex; align-items: center; gap: 12px; }
  .logo-badge { width: 42px; height: 42px; border-radius: 12px; background: linear-gradient(135deg, #10b981, #06b6d4); display: flex; align-items: center; justify-content: center; font-weight: 900; font-size: 18px; color: #030712; }
  .brand { font-size: 21px; font-weight: 900; letter-spacing: -0.4px; }
  .brand span { color: #34d399; }
  .subtitle { font-size: 9.5px; text-transform: uppercase; letter-spacing: 1.8px; color: #94a3b8; margin-top: 2px; }
  .meta { text-align: right; font-size: 10px; color: #cbd5e1; line-height: 1.65; background: rgba(255,255,255,0.06); padding: 10px 14px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.12); }
  .meta strong { color: #fff; }
  .exec-strip { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 18px; }
  .exec-card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px 12px; }
  .exec-card label { display: block; font-size: 8.5px; text-transform: uppercase; letter-spacing: 0.6px; color: #64748b; font-weight: 800; }
  .exec-card strong { display: block; font-size: 14px; font-weight: 900; color: #0f172a; margin-top: 2px; }
  .rpt-section { margin-bottom: 22px; page-break-inside: avoid; }
  .sec-head { display: flex; align-items: center; gap: 10px; border-bottom: 2px solid #0f172a; padding-bottom: 7px; margin-bottom: 10px; }
  .sec-num { background: linear-gradient(135deg, #10b981, #06b6d4); color: #030712; font-weight: 900; font-size: 11px; padding: 4px 9px; border-radius: 7px; }
  .sec-head h2 { margin: 0; font-size: 13.5px; font-weight: 900; color: #0f172a; }
  .sec-sub { font-size: 9px; color: #64748b; margin-top: 1px; }
  .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 8px; margin-bottom: 11px; }
  .kpi-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 8px 11px; }
  .kpi-lbl { font-size: 8.5px; text-transform: uppercase; font-weight: 800; color: #64748b; }
  .kpi-val { font-size: 14.5px; font-weight: 900; margin-top: 2px; }
  .chart-box { border: 1px solid #e2e8f0; border-radius: 12px; padding: 10px 14px; margin-bottom: 12px; background: #fff; }
  .chart-title { font-size: 9.5px; font-weight: 800; text-transform: uppercase; color: #0e7490; margin-bottom: 6px; letter-spacing: 0.4px; }
  table { width: 100%; border-collapse: collapse; font-size: 9.8px; border-radius: 8px; overflow: hidden; }
  thead th { background: #0f172a; color: #f8fafc; text-align: left; padding: 7px 8px; font-weight: 800; text-transform: uppercase; font-size: 8.5px; letter-spacing: 0.4px; }
  tbody td { padding: 6px 8px; border-bottom: 1px solid #e2e8f0; color: #1e293b; vertical-align: middle; }
  tbody tr:nth-child(even) { background: #f8fafc; }
  .badge { display: inline-block; padding: 2px 7px; border-radius: 999px; font-size: 8.5px; font-weight: 800; }
  .badge-red { background: #ffe4e6; color: #be123c; }
  .badge-green { background: #d1fae5; color: #047857; }
  .badge-amber { background: #fef3c7; color: #b45309; }
  .sig-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 22px; page-break-inside: avoid; }
  .sig-box { border: 1px dashed #94a3b8; border-radius: 10px; padding: 12px 14px; min-height: 76px; display: flex; flex-direction: column; justify-content: space-between; background: #f8fafc; }
  .sig-title { font-size: 9.5px; font-weight: 800; text-transform: uppercase; color: #334155; }
  .sig-line { font-size: 9px; color: #64748b; border-top: 1px solid #cbd5e1; padding-top: 5px; margin-top: 28px; }
  .footer { margin-top: 18px; padding-top: 10px; border-top: 1px solid #cbd5e1; display: flex; justify-content: space-between; font-size: 9px; color: #64748b; }
</style>
</head>
<body>
  <div class="cover">
    <div class="brand-row">
      <div class="logo-badge">SF</div>
      <div>
        <div class="brand">${escapeHtml(pdfCompany)} <span>• SFTMGPS</span></div>
        <div class="subtitle">Dossier Analytique Officiel • Télématique &amp; Gestion de Flotte</div>
      </div>
    </div>
    <div class="meta">
      <div>Réf : <strong>${escapeHtml(refCode)}</strong></div>
      <div>Périmètre : <strong>${escapeHtml(vehLabel)}</strong></div>
      <div>Période : <strong>${escapeHtml(reportFrom)} → ${escapeHtml(reportTo)}</strong></div>
      <div>Généré le : <strong>${escapeHtml(generatedAt || new Date().toLocaleString('fr-FR'))}</strong></div>
    </div>
  </div>
  <div class="exec-strip">
    <div class="exec-card"><label>Modules Inclus</label><strong>${sections.length} Rapport(s)</strong></div>
    <div class="exec-card"><label>Lignes Analysées</label><strong>${totalRows.toLocaleString('fr-FR')}</strong></div>
    <div class="exec-card"><label>Seuil Vitesse</label><strong>${speedLimit} km/h</strong></div>
    <div class="exec-card"><label>Arrêt Minimal</label><strong>${minStop} min</strong></div>
  </div>
  ${sectionsHtml}
  ${signaturesHtml}
  <div class="footer">
    <span>Document officiel généré par SFTMGPS Enterprise • ${escapeHtml(pdfCompany)}</span>
    <span>Réf. ${escapeHtml(refCode)} • Confidentiel</span>
  </div>
  <script>setTimeout(() => { window.print(); }, 350);</script>
</body>
</html>`);
    w.document.close();
  };

  const handleExportExcelAll = () => {
    if (sections.length === 0) return notify('Générez les rapports avant d’exporter en Excel.');
    const tablesHtml = sections
      .map(
        (sec) => `
        <h3>${escapeHtml(sec.title)}</h3>
        <table border="1" cellspacing="0" cellpadding="4">
          <thead><tr style="background:#0f172a;color:#fff">${sec.columns.map((c) => `<th>${escapeHtml(c)}</th>`).join('')}</tr></thead>
          <tbody>${sec.rows.map((r) => `<tr>${r.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`).join('')}</tbody>
        </table><br/>`,
      )
      .join('');
    const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"/></head><body>${tablesHtml}</body></html>`;
    const blob = new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sftmgps-rapports-${new Date().toISOString().slice(0, 10)}.xls`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Export Excel (.xls) téléchargé !');
  };

  const handleExportCsvAll = () => {
    if (sections.length === 0) return notify('Générez les rapports avant d’exporter en CSV.');
    const lines: string[] = [];
    for (const sec of sections) {
      lines.push(`"=== ${sec.title} ==="`);
      lines.push(sec.columns.map((c) => JSON.stringify(c)).join(','));
      for (const r of sec.rows) {
        lines.push(r.map((cell) => JSON.stringify(cell)).join(','));
      }
      lines.push('');
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sftmgps-rapports-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Export CSV multi-rapports téléchargé !');
  };

  return (
    <div className="fixed inset-0 z-[2580] bg-black/75 flex items-center justify-center p-2 sm:p-6">
      <div className="w-full max-w-7xl h-[92vh] bg-[#141415] rounded-2xl border border-white/[0.08] flex flex-col overflow-hidden">
        {/* Top Bar */}
        <div className="px-5 py-4 border-b border-white/[0.08] bg-[#0f0f10] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#10b981] flex items-center justify-center text-[#0f0f10]">
              <FileBarChart2 className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <div>
              <span className="text-xs text-[#85858b] block leading-none">
                SFTMGPS · Rapports de flotte
              </span>
              <h2 className="text-base sm:text-lg font-medium text-[#ededed] mt-1 leading-none">
                Générateur multi-rapports et export PDF
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {toast && (
              <span className="px-3 py-1.5 rounded-lg bg-[#19191b] border border-[#10b981]/40 text-[#ededed] text-xs font-medium flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#10b981]" strokeWidth={1.5} /> {toast}
              </span>
            )}
            <div className="flex rounded-lg bg-[#19191b] border border-white/[0.08] p-1 text-xs font-medium">
              <button
                type="button"
                onClick={() => setViewMode('builder')}
                className={`px-3 py-1 rounded-md cursor-pointer transition-colors ${
                  viewMode === 'builder' ? 'bg-[#232325] text-[#ededed]' : 'text-[#85858b] hover:text-[#ededed]'
                }`}
              >
                Générateur
              </button>
              <button
                type="button"
                onClick={() => setViewMode('scheduled')}
                className={`px-3 py-1 rounded-md cursor-pointer flex items-center gap-1.5 transition-colors ${
                  viewMode === 'scheduled' ? 'bg-[#232325] text-[#ededed]' : 'text-[#85858b] hover:text-[#ededed]'
                }`}
              >
                <CalendarClock className="w-3.5 h-3.5" strokeWidth={1.5} /> Envoi auto Gmail
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg bg-[#19191b] hover:bg-[#232325] border border-white/[0.08] text-[#a1a1a6] hover:text-[#ededed] flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>
        </div>

        {/* Body */}
        {viewMode === 'builder' ? (
          <div className="flex-1 flex flex-col lg:flex-row min-h-0">
            {/* Left Column: Multi-Report Selector + Parameters */}
            <aside className="lg:w-[384px] border-b lg:border-b-0 lg:border-r border-white/[0.08] p-4 overflow-y-auto space-y-4 bg-[#0f0f10] shrink-0">
              {/* Parameters */}
              <div className="p-4 rounded-xl bg-[#19191b] border border-white/[0.08] space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase">Véhicule</label>
                    <select
                      value={vehicleId}
                      onChange={(e) => setVehicleId(e.target.value)}
                      className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-2 text-white"
                    >
                      <option value="all">Toute la flotte ({vehiclesList.length})</option>
                      {vehiclesList.map((v) => (
                        <option key={v.vehicleId} value={v.vehicleId}>
                          {v.name} {v.license_plate ? `(${v.license_plate})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase">Période rapide</label>
                    <select
                      value={days}
                      onChange={(e) => {
                        const d = e.target.value;
                        setDays(d);
                        setReportTo(new Date().toISOString().slice(0, 10));
                        setReportFrom(new Date(Date.now() - Number(d) * 86400000).toISOString().slice(0, 10));
                      }}
                      className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-2 text-white"
                    >
                      <option value="1">Aujourd&apos;hui (24h)</option>
                      <option value="7">7 derniers jours</option>
                      <option value="15">15 derniers jours</option>
                      <option value="30">30 derniers jours</option>
                      <option value="90">90 derniers jours</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase">Du</label>
                    <input
                      type="date"
                      value={reportFrom}
                      onChange={(e) => setReportFrom(e.target.value)}
                      className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-white text-[11px]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase">Au</label>
                    <input
                      type="date"
                      value={reportTo}
                      onChange={(e) => setReportTo(e.target.value)}
                      className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-white text-[11px]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex items-center justify-between gap-1.5 bg-slate-950/60 px-2.5 py-1.5 rounded-xl border border-white/[0.06]">
                    <label className="text-[10px] font-bold text-slate-400">Seuil km/h</label>
                    <input
                      type="number"
                      min={30}
                      max={200}
                      value={speedLimit}
                      onChange={(e) => setSpeedLimit(Number(e.target.value))}
                      className="w-14 bg-slate-900 border border-white/[0.1] rounded-lg px-1.5 py-0.5 text-white font-mono text-right"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-1.5 bg-slate-950/60 px-2.5 py-1.5 rounded-xl border border-white/[0.06]">
                    <label className="text-[10px] font-bold text-slate-400">Arrêt min</label>
                    <input
                      type="number"
                      min={1}
                      max={120}
                      value={minStop}
                      onChange={(e) => setMinStop(Number(e.target.value))}
                      className="w-14 bg-slate-900 border border-white/[0.1] rounded-lg px-1.5 py-0.5 text-white font-mono text-right"
                    />
                  </div>
                </div>
              </div>

              {/* Quick Executive Packs & Saved Templates */}
              <div className="space-y-2 p-3 rounded-2xl bg-[#0a1222] border border-white/[0.08]">
                <span className="text-[10px] font-black uppercase text-cyan-300 block">Packs Rapides (1 clic)</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {REPORT_PACKS.map((pk) => (
                    <button
                      key={pk.id}
                      type="button"
                      onClick={() => {
                        setSelectedReports(pk.reports);
                        notify(`Pack "${pk.label}" sélectionné (${pk.reports.length} rapports)`);
                      }}
                      className={`px-2.5 py-1.5 rounded-xl border text-[10px] font-extrabold text-left cursor-pointer hover:brightness-125 ${pk.color}`}
                    >
                      {pk.label}
                    </button>
                  ))}
                </div>
                <div className="flex gap-1.5 pt-1">
                  <input
                    value={templateName}
                    onChange={(e) => setTemplateName(e.target.value)}
                    placeholder="Sauver sélection (ex: Client A)"
                    className="flex-1 bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1 text-[10px] text-white"
                  />
                  <button
                    type="button"
                    onClick={saveCurrentTemplate}
                    className="px-2.5 py-1 rounded-xl bg-emerald-500/20 border border-emerald-400/35 text-emerald-300 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Bookmark className="w-3 h-3" /> Sauver
                  </button>
                </div>
                {savedTemplates.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {savedTemplates.map((tpl) => (
                      <span
                        key={tpl.id}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-900 border border-white/[0.1] text-[10px] text-slate-200"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedReports(tpl.reports);
                            notify(`Modèle "${tpl.name}" chargé`);
                          }}
                          className="hover:text-emerald-300 font-bold cursor-pointer"
                        >
                          {tpl.name} ({tpl.reports.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteTemplate(tpl.id)}
                          className="text-slate-500 hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-2.5 h-2.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Multi-Select Header + Search + Category Pills */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black uppercase text-emerald-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" /> Rapports ({selectedReports.length}/{REPORT_CATALOG.length})
                  </span>
                  <div className="flex gap-2 text-[10px] font-bold">
                    <button
                      type="button"
                      onClick={() => setSelectedReports(REPORT_CATALOG.map((r) => r.id))}
                      className="text-cyan-300 hover:text-white cursor-pointer"
                    >
                      Tout
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedReports([])}
                      className="text-slate-400 hover:text-rose-300 cursor-pointer"
                    >
                      Effacer
                    </button>
                  </div>
                </div>

                {/* Search Box */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Rechercher un rapport (radar, trajet, carburant...)"
                    className="w-full bg-slate-900 border border-white/[0.1] rounded-xl pl-8 pr-3 py-1.5 text-[11px] text-white placeholder:text-slate-500"
                  />
                </div>

                {/* Category Filter Chips */}
                <div className="flex flex-wrap gap-1">
                  {REPORT_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                        categoryFilter === cat
                          ? 'bg-emerald-500 text-slate-950 font-black'
                          : 'bg-slate-900 text-slate-400 hover:text-white border border-white/[0.06]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                {/* Report Checkboxes */}
                <div className="space-y-1.5">
                  {REPORT_CATALOG.filter((rpt) => {
                    const matchCat = categoryFilter === 'Tous' || rpt.category === categoryFilter;
                    const q = searchQuery.trim().toLowerCase();
                    const matchSearch =
                      !q ||
                      rpt.title.toLowerCase().includes(q) ||
                      rpt.subtitle.toLowerCase().includes(q) ||
                      rpt.category.toLowerCase().includes(q);
                    return matchCat && matchSearch;
                  }).map((rpt) => {
                    const Icon = rpt.icon;
                    const checked = selectedReports.includes(rpt.id);
                    return (
                      <button
                        key={rpt.id}
                        type="button"
                        onClick={() => toggleReport(rpt.id)}
                        className={`w-full p-2.5 rounded-2xl border text-left flex items-start gap-2.5 cursor-pointer ${
                          checked
                            ? 'bg-emerald-500/15 border-emerald-400/45 text-white'
                            : 'bg-[#0a1222] border-white/[0.06] text-slate-400 hover:border-white/20'
                        }`}
                      >
                        {checked ? (
                          <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" />
                        )}
                        <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${rpt.color}`} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <p className="text-xs font-extrabold truncate">{rpt.title}</p>
                            {rpt.isNew && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[8px] font-black uppercase shrink-0">
                                New
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-slate-400 truncate">{rpt.subtitle}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={handleGenerate}
                disabled={generating || selectedReports.length === 0}
                className="w-full h-10 rounded-lg bg-[#ededed] hover:bg-white disabled:opacity-50 text-[#0f0f10] font-medium text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                {generating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Génération en cours...
                  </>
                ) : (
                  <>
                    <FileBarChart2 className="w-4 h-4" /> Générer {selectedReports.length} Rapport(s)
                  </>
                )}
              </button>
            </aside>

            {/* Right Column: Live Multi-Section Report Preview + Executive PDF Export */}
            <div className="flex-1 flex flex-col min-w-0">
              <div className="px-5 py-3 border-b border-white/[0.08] bg-[#070d1b] flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-slate-300">
                  {sections.length > 0 ? (
                    <span>
                      <strong className="text-emerald-400">{sections.length} section(s) prête(s)</strong> • Généré le {generatedAt}
                    </span>
                  ) : (
                    <span>Cochez les rapports souhaités à gauche puis cliquez sur <strong>Générer</strong>.</span>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    disabled={sendingEmail || selectedReports.length === 0 || !firstVid}
                    onClick={async () => {
                      setSendingEmail(true);
                      try {
                        const token = localStorage.getItem('access_token');
                        const r = await fetch(`${apiUrl}/api/v1/fleet-intel/send-report-email`, {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token || ''}` },
                          body: JSON.stringify({
                            vehicle_id: firstVid,
                            report_type: selectedReports[0] || 'general',
                            days,
                            speed_limit: speedLimit,
                          }),
                        });
                        const d = await r.json().catch(() => ({}));
                        notify(
                          r.ok && d.sent
                            ? `Rapport envoyé par Gmail à ${d.to} !`
                            : d.message || d.error || 'Configurez Gmail dans WhatsApp & Email',
                        );
                      } finally {
                        setSendingEmail(false);
                      }
                    }}
                    className="px-3 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 disabled:opacity-40 text-emerald-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Mail className="w-3.5 h-3.5" /> {sendingEmail ? 'Envoi...' : 'Gmail'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPdfOptions((v) => !v)}
                    className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                      showPdfOptions
                        ? 'bg-cyan-500/20 border-cyan-400/45 text-cyan-200'
                        : 'bg-white/[0.06] border-white/[0.08] text-slate-300 hover:text-white'
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" /> Options PDF
                  </button>
                  <button
                    type="button"
                    onClick={handleExportExcelAll}
                    disabled={sections.length === 0}
                    className="px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 disabled:opacity-40 text-emerald-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" /> Excel
                  </button>
                  <button
                    type="button"
                    onClick={handleExportCsvAll}
                    disabled={sections.length === 0}
                    className="px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] disabled:opacity-40 text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> CSV
                  </button>
                  <button
                    type="button"
                    onClick={handlePrintExecutivePdf}
                    disabled={sections.length === 0}
                    className="h-9 px-4 rounded-lg bg-[#ededed] hover:bg-white disabled:opacity-40 text-[#0f0f10] font-medium text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Printer className="w-3.5 h-3.5" strokeWidth={1.75} /> Exporter PDF
                  </button>
                </div>
              </div>

              {showPdfOptions && (
                <div className="px-5 py-3 border-b border-white/[0.08] bg-[#060b16] grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs items-center">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Société / En-tête PDF</label>
                    <input
                      value={pdfCompany}
                      onChange={(e) => {
                        setPdfCompany(e.target.value);
                        try {
                          localStorage.setItem('sftm_pdf_company', e.target.value);
                        } catch {}
                      }}
                      className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Orientation A4</label>
                    <select
                      value={pdfOrientation}
                      onChange={(e) => setPdfOrientation(e.target.value as 'portrait' | 'landscape')}
                      className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-white text-xs"
                    >
                      <option value="portrait">Portrait (Vertical)</option>
                      <option value="landscape">Paysage (Large Tableaux)</option>
                    </select>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer text-slate-200 font-bold pt-4">
                    <input
                      type="checkbox"
                      checked={pdfShowCharts}
                      onChange={(e) => setPdfShowCharts(e.target.checked)}
                    />
                    Inclure Graphiques SVG
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-slate-200 font-bold pt-4">
                    <input
                      type="checkbox"
                      checked={pdfShowSignatures}
                      onChange={(e) => setPdfShowSignatures(e.target.checked)}
                    />
                    Zones Signature &amp; Visa
                  </label>
                </div>
              )}

              <div className="flex-1 overflow-y-auto p-5 space-y-5">
                {sections.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 space-y-3 py-16">
                    <FileBarChart2 className="w-14 h-14 text-slate-700" />
                    <p className="text-sm font-bold text-slate-200">
                      Sélectionnez un ou plusieurs rapports (Radars, Carburant, Trajets, P&amp;L...)
                    </p>
                    <p className="text-xs max-w-md text-slate-400">
                      Vous pouvez combiner plusieurs modules dans un seul dossier PDF A4 officiel prêt à imprimer ou envoyer à vos clients.
                    </p>
                  </div>
                ) : (
                  sections.map((sec, idx) => (
                    <div key={sec.id} className="rounded-2xl bg-[#0a1222] border border-white/[0.08] overflow-hidden">
                      <div className="px-4 py-3 border-b border-white/[0.08] bg-[#060b16] flex items-center gap-2.5">
                        <span className="px-2 py-0.5 rounded-lg bg-emerald-500 text-slate-950 font-black text-[10px]">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <h3 className="text-xs font-black text-white uppercase tracking-wider">{sec.title}</h3>
                      </div>

                      <div className="p-4 space-y-3">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                          {sec.kpis.map((k) => (
                            <div key={k.label} className="p-3 rounded-xl bg-slate-950/80 border border-white/[0.06]">
                              <span className="text-[9px] uppercase font-bold text-slate-400 block">{k.label}</span>
                              <span
                                className="text-sm font-black mt-0.5 block"
                                style={{ color: k.tone || '#ffffff' }}
                              >
                                {k.value}
                              </span>
                            </div>
                          ))}
                        </div>

                        {sec.chart && sec.chart.items.length > 0 && (
                          <div className="p-3 rounded-xl bg-slate-950/70 border border-white/[0.06] space-y-1.5">
                            <span className="text-[10px] font-bold uppercase text-cyan-300 block">
                              Graphique • {sec.chart.colLabel}
                            </span>
                            <div className="space-y-1">
                              {sec.chart.items.slice(0, 6).map((it, cIdx) => {
                                const maxV = Math.max(1, ...sec.chart!.items.map((x) => Math.abs(x.value)));
                                const pct = Math.min(100, Math.max(4, Math.round((Math.abs(it.value) / maxV) * 100)));
                                return (
                                  <div key={cIdx} className="flex items-center gap-2 text-[10px]">
                                    <span className="w-28 truncate text-slate-300">{it.label}</span>
                                    <div className="flex-1 h-2 bg-slate-900 rounded-full overflow-hidden">
                                      <div
                                        className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 rounded-full"
                                        style={{ width: `${pct}%` }}
                                      />
                                    </div>
                                    <span className="w-14 text-right font-mono text-white font-bold">{it.value}</span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        <div className="overflow-x-auto rounded-xl border border-white/[0.06]">
                          <table className="w-full text-left text-[11px]">
                            <thead className="bg-slate-950 text-[10px] uppercase text-slate-400">
                              <tr>
                                {sec.columns.map((c) => (
                                  <th key={c} className="px-3 py-2 font-bold">
                                    {c}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-white/[0.05]">
                              {sec.rows.slice(0, 20).map((row, rIdx) => (
                                <tr key={rIdx} className="hover:bg-white/[0.02]">
                                  {row.map((cell, cIdx) => (
                                    <td key={cIdx} className="px-3 py-2 text-slate-200">
                                      {cell}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        ) : (
          /* ── SCHEDULED AUTO-EMAIL REPORTS TAB ── */
          <div className="flex-1 overflow-y-auto p-6 max-w-3xl mx-auto w-full space-y-5">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const token = localStorage.getItem('access_token');
                const r = await fetch(`${apiUrl}/api/v1/fleet-intel/scheduled-reports`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token || ''}` },
                  body: JSON.stringify(schedForm),
                });
                if (r.ok) {
                  notify('Rapport planifié enregistré pour envoi automatique Gmail/SMTP !');
                  const listRes = await fetch(`${apiUrl}/api/v1/fleet-intel/scheduled-reports`, {
                    headers: { Authorization: `Bearer ${token || ''}` },
                  });
                  if (listRes.ok) setScheduledList(await listRes.json());
                }
              }}
              className="p-5 rounded-2xl bg-[#0a1222] border border-white/[0.08] space-y-3 text-xs"
            >
              <h3 className="text-xs font-black text-cyan-300 uppercase flex items-center gap-2">
                <Mail className="w-4 h-4" /> Planifier un Envoi Automatique (Gmail / SMTP)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  value={schedForm.name}
                  onChange={(e) => setSchedForm({ ...schedForm, name: e.target.value })}
                  placeholder="Nom du rapport planifié"
                  className="bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2 text-white"
                />
                <select
                  value={schedForm.report_type}
                  onChange={(e) => setSchedForm({ ...schedForm, report_type: e.target.value })}
                  className="bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2 text-white"
                >
                  {REPORT_CATALOG.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title}
                    </option>
                  ))}
                </select>
                <select
                  value={schedForm.frequency}
                  onChange={(e) => setSchedForm({ ...schedForm, frequency: e.target.value })}
                  className="bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2 text-white"
                >
                  <option value="daily">Quotidien (Chaque matin)</option>
                  <option value="weekly">Hebdomadaire (Chaque lundi)</option>
                  <option value="monthly">Mensuel (1er du mois)</option>
                </select>
                <input
                  required
                  type="email"
                  value={schedForm.recipients}
                  onChange={(e) => setSchedForm({ ...schedForm, recipients: e.target.value })}
                  placeholder="Email destinataire (ex: direction@entreprise.ma)"
                  className="bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2 text-white"
                />
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs cursor-pointer"
              >
                Activer l&apos;envoi automatique
              </button>
            </form>

            <div className="space-y-2">
              {scheduledList.map((s) => (
                <div
                  key={s.id}
                  className="p-3.5 rounded-2xl bg-[#0a1222] border border-white/[0.08] flex items-center justify-between text-xs"
                >
                  <div>
                    <p className="font-bold text-white">{s.name}</p>
                    <p className="text-[11px] text-slate-400">
                      {s.report_type} • {s.frequency} • {s.recipients}
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 text-[10px] font-bold">
                    Actif
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
});
