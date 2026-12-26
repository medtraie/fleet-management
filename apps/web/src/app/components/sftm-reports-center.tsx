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
} from 'lucide-react';

interface ReportDef {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  icon: any;
  color: string;
}

const REPORT_CATALOG: ReportDef[] = [
  {
    id: 'general',
    title: 'Synthèse Générale & Activité',
    subtitle: 'Distance totale, vitesses, conduite & arrêts',
    category: 'Exploitation',
    icon: Activity,
    color: 'text-emerald-400',
  },
  {
    id: 'radars',
    title: 'Radars Fixes & Infractions Vitesse',
    subtitle: 'Dépassements devant radars Maroc, excès km/h & lieu',
    category: 'Sécurité & Radars',
    icon: Radar,
    color: 'text-rose-400',
  },
  {
    id: 'trips',
    title: 'Trajets, Arrêts & Stationnements',
    subtitle: 'Historique détaillé des déplacements et arrêts',
    category: 'Exploitation',
    icon: Route,
    color: 'text-cyan-400',
  },
  {
    id: 'overspeed',
    title: 'Excès de Vitesse (Hors Radars)',
    subtitle: 'Pics de vitesse au-dessus du seuil configuré',
    category: 'Sécurité & Radars',
    icon: Gauge,
    color: 'text-amber-400',
  },
  {
    id: 'fuel',
    title: 'Carburant, Coût Estimé & Audit IA',
    subtitle: 'Consommation L/100km, coût MAD, ralenti & vol IA',
    category: 'Finance & Carburant',
    icon: Fuel,
    color: 'text-amber-300',
  },
  {
    id: 'pnl',
    title: 'Rentabilité P&L & Péages Jawaz',
    subtitle: 'Revenus, carburant, péages autoroute & marge nette',
    category: 'Finance & Carburant',
    icon: CreditCard,
    color: 'text-emerald-300',
  },
  {
    id: 'cold_chain',
    title: 'Chaîne du Froid & Température',
    subtitle: 'Relevés frigorifiques & alertes dépassement',
    category: 'Conformité & Flotte',
    icon: Thermometer,
    color: 'text-sky-400',
  },
  {
    id: 'alerts',
    title: 'Alertes & Événements Critiques',
    subtitle: 'Journal complet des alertes, statuts & véhicules',
    category: 'Sécurité & Radars',
    icon: Bell,
    color: 'text-rose-300',
  },
  {
    id: 'maintenance',
    title: 'Entretien, Révisions & DVIR',
    subtitle: 'Interventions atelier, échéances km & défauts DVIR',
    category: 'Conformité & Flotte',
    icon: Wrench,
    color: 'text-cyan-300',
  },
  {
    id: 'documents',
    title: 'Documents Légaux & Échéances',
    subtitle: 'Assurance, Visite Technique, Vignette & Permis',
    category: 'Conformité & Flotte',
    icon: FileText,
    color: 'text-purple-300',
  },
  {
    id: 'eco_co2',
    title: 'Éco-Conduite IA, HOS & Bilan CO₂',
    subtitle: 'Score sécurité, heures de conduite & émissions CO₂',
    category: 'Finance & Carburant',
    icon: Leaf,
    color: 'text-emerald-400',
  },
];

interface GeneratedSection {
  id: string;
  title: string;
  kpis: { label: string; value: string; tone?: string }[];
  columns: string[];
  rows: string[][];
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
  const [selectedReports, setSelectedReports] = useState<string[]>(['general', 'radars', 'fuel', 'alerts']);
  const [vehicleId, setVehicleId] = useState<string>('all');
  const [days, setDays] = useState<string>('7');
  const [speedLimit, setSpeedLimit] = useState<number>(90);
  const [generating, setGenerating] = useState(false);
  const [sections, setSections] = useState<GeneratedSection[]>([]);
  const [generatedAt, setGeneratedAt] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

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
      // Fetch shared data in parallel for selected reports
      const needGeneralOrTrips =
        selectedReports.includes('general') ||
        selectedReports.includes('trips') ||
        selectedReports.includes('overspeed');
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
        needGeneralOrTrips && firstVid
          ? safeGet(`/api/v1/fleet-intel/report/${firstVid}?type=general&days=${days}&speed_limit=${speedLimit}`)
          : Promise.resolve(null),
        selectedReports.includes('fuel') && firstVid
          ? safeGet(`/api/v1/fleet-intel/carburant/estimate/${firstVid}?days=${days}`)
          : Promise.resolve(null),
        selectedReports.includes('pnl') ? safeGet(`/api/v1/fleet-intel/trip-pnl?days=${days}`) : Promise.resolve(null),
        selectedReports.includes('cold_chain') && firstVid
          ? safeGet(`/api/v1/fleet-intel/cold-chain/${firstVid}?days=${days}`)
          : Promise.resolve(null),
        selectedReports.includes('documents') ? safeGet(`/api/v1/fleet-intel/documents`) : Promise.resolve(null),
        selectedReports.includes('maintenance') ? safeGet(`/api/v1/fleet-intel/service-intervals`) : Promise.resolve(null),
        selectedReports.includes('maintenance') ? safeGet(`/api/v1/fleet-intel/inspections`) : Promise.resolve(null),
        selectedReports.includes('eco_co2') ? safeGet(`/api/v1/fleet-tools/eco-driving`) : Promise.resolve(null),
        selectedReports.includes('eco_co2') ? safeGet(`/api/v1/fleet-intel/sustainability?days=${days}`) : Promise.resolve(null),
        selectedReports.includes('radars') ? safeGet(`/api/v1/fleet-intel/radar-alerts`) : Promise.resolve(null),
      ]);

      // 1. General
      if (selectedReports.includes('general')) {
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

      // 3. Trips & Stops
      if (selectedReports.includes('trips')) {
        const tripsArr: any[] = Array.isArray(genData?.trips) ? genData.trips : [];
        const stopsArr: any[] = Array.isArray(genData?.stops) ? genData.stops : [];
        built.push({
          id: 'trips',
          title: 'Trajets, Arrêts & Stationnements',
          kpis: [
            { label: 'Nombre de Trajets', value: `${tripsArr.length}`, tone: '#10b981' },
            { label: "Nombre d'Arrêts", value: `${stopsArr.length}`, tone: '#f59e0b' },
            {
              label: 'Distance Cumulée',
              value: `${tripsArr.reduce((s, t) => s + Number(t.distanceKm || 0), 0).toFixed(1)} km`,
              tone: '#06b6d4',
            },
          ],
          columns: ['Début', 'Fin', 'Distance', 'Vitesse Max', 'Durée', 'Type'],
          rows:
            tripsArr.length > 0
              ? tripsArr.slice(0, 40).map((t) => [
                  t.startTime ? new Date(t.startTime).toLocaleString('fr-FR') : '—',
                  t.endTime ? new Date(t.endTime).toLocaleString('fr-FR') : '—',
                  `${Number(t.distanceKm || 0).toFixed(2)} km`,
                  `${Number(t.maxSpeed || 0).toFixed(1)} km/h`,
                  `${t.durationMin ?? 0} min`,
                  'Trajet',
                ])
              : [['—', 'Aucun trajet détaillé sur cette période', '0 km', '0 km/h', '0 min', '—']],
        });
      }

      // 4. Overspeed
      if (selectedReports.includes('overspeed')) {
        const ovs: any[] = Array.isArray(genData?.overspeeds) ? genData.overspeeds : [];
        const alertOvs = alerts.filter(
          (a) =>
            (!targetVehicle || a.vehicle_id === targetVehicle.vehicleId) &&
            `${a.type || ''} ${a.message || ''}`.toLowerCase().match(/vitesse|speed|roule/),
        );
        const rows =
          ovs.length > 0
            ? ovs.slice(0, 40).map((o) => [
                o.timestamp ? new Date(o.timestamp).toLocaleString('fr-FR') : '—',
                targetVehicle?.name || 'Véhicule',
                `${Number(o.speed || 0).toFixed(1)} km/h`,
                `${speedLimit} km/h`,
                `+${Math.max(0, Number(o.speed || 0) - speedLimit).toFixed(1)} km/h`,
              ])
            : alertOvs.slice(0, 40).map((a) => [
                a.timestamp ? new Date(a.timestamp).toLocaleString('fr-FR') : '—',
                a.vehicles?.name || 'Véhicule',
                cleanNumText(a.message),
                `${speedLimit} km/h`,
                a.resolved ? 'Résolue' : 'Active',
              ]);
        built.push({
          id: 'overspeed',
          title: `Excès de Vitesse (> ${speedLimit} km/h)`,
          kpis: [
            { label: 'Incidents Vitesse', value: `${rows.length}`, tone: '#f43f5e' },
            { label: 'Seuil Configuré', value: `${speedLimit} km/h`, tone: '#f59e0b' },
          ],
          columns: ['Date / Heure', 'Véhicule', 'Vitesse / Détail', 'Seuil', 'Statut / Excès'],
          rows: rows.length > 0 ? rows : [['—', 'Aucun excès de vitesse détecté', '—', `${speedLimit} km/h`, 'Conforme']],
        });
      }

      // 5. Fuel & AI Audit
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

      // 6. Trip P&L & Jawaz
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

      // 7. Cold Chain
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

      // 8. Alerts
      if (selectedReports.includes('alerts')) {
        const filteredAlerts = targetVehicle
          ? alerts.filter((a) => a.vehicle_id === targetVehicle.vehicleId)
          : alerts;
        built.push({
          id: 'alerts',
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
    const w = window.open('', '_blank', 'width=1024,height=800');
    if (!w) return notify('Veuillez autoriser les fenêtres pop-up pour exporter le PDF.');

    const refCode = `SFTM-RPT-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;
    const vehLabel = targetVehicle ? `${targetVehicle.name} (${targetVehicle.license_plate || ''})` : `Toute la Flotte (${vehiclesList.length} véhicules)`;

    const sectionsHtml = sections
      .map(
        (sec, idx) => `
      <section class="rpt-section">
        <div class="sec-head">
          <span class="sec-num">${String(idx + 1).padStart(2, '0')}</span>
          <h2>${escapeHtml(sec.title)}</h2>
        </div>
        <div class="kpi-grid">
          ${sec.kpis
            .map(
              (k) => `
            <div class="kpi-box">
              <div class="kpi-lbl">${escapeHtml(k.label)}</div>
              <div class="kpi-val" style="color:${k.tone || '#0f172a'}">${escapeHtml(k.value)}</div>
            </div>`,
            )
            .join('')}
        </div>
        <table>
          <thead>
            <tr>${sec.columns.map((c) => `<th>${escapeHtml(c)}</th>`).join('')}</tr>
          </thead>
          <tbody>
            ${sec.rows
              .map(
                (r) =>
                  `<tr>${r.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`,
              )
              .join('')}
          </tbody>
        </table>
      </section>
    `,
      )
      .join('');

    w.document.write(`<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<title>Rapport Officiel SFTMGPS — ${escapeHtml(refCode)}</title>
<style>
  @page { size: A4 portrait; margin: 13mm; }
  * { box-sizing: border-box; }
  body { font-family: 'Segoe UI', Inter, Arial, sans-serif; color: #0f172a; margin: 0; padding: 0; font-size: 11px; line-height: 1.45; background: #fff; }
  .cover { background: linear-gradient(135deg, #040b18 0%, #0b2238 60%, #064e3b 100%); color: #fff; padding: 22px 26px; border-radius: 14px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: center; }
  .brand { font-size: 22px; font-weight: 900; letter-spacing: -0.5px; }
  .brand span { color: #34d399; }
  .subtitle { font-size: 10px; text-transform: uppercase; letter-spacing: 2px; color: #94a3b8; margin-top: 2px; }
  .meta { text-align: right; font-size: 10.5px; color: #cbd5e1; line-height: 1.6; }
  .meta strong { color: #fff; }
  .rpt-section { margin-bottom: 20px; page-break-inside: avoid; }
  .sec-head { display: flex; align-items: center; gap: 10px; border-bottom: 2px solid #0f172a; padding-bottom: 6px; margin-bottom: 10px; }
  .sec-num { background: #10b981; color: #04101f; font-weight: 900; font-size: 11px; padding: 3px 8px; border-radius: 6px; }
  .sec-head h2 { margin: 0; font-size: 14px; font-weight: 800; color: #0f172a; }
  .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 12px; }
  .kpi-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 9px 11px; }
  .kpi-lbl { font-size: 9px; text-transform: uppercase; font-weight: 700; color: #64748b; }
  .kpi-val { font-size: 15px; font-weight: 900; margin-top: 2px; }
  table { width: 100%; border-collapse: collapse; font-size: 10px; }
  thead th { background: #0f172a; color: #f8fafc; text-align: left; padding: 7px 8px; font-weight: 700; text-transform: uppercase; font-size: 9px; letter-spacing: 0.4px; }
  tbody td { padding: 6px 8px; border-bottom: 1px solid #e2e8f0; color: #1e293b; }
  tbody tr:nth-child(even) { background: #f8fafc; }
  .footer { margin-top: 24px; padding-top: 10px; border-top: 1px solid #cbd5e1; display: flex; justify-content: space-between; font-size: 9.5px; color: #64748b; }
</style>
</head>
<body>
  <div class="cover">
    <div>
      <div class="brand">SFTM<span>GPS</span></div>
      <div class="subtitle">Rapport Analytique Officiel • Gestion de Flotte Enterprise</div>
    </div>
    <div class="meta">
      <div>Réf : <strong>${escapeHtml(refCode)}</strong></div>
      <div>Périmètre : <strong>${escapeHtml(vehLabel)}</strong></div>
      <div>Période : <strong>${days} derniers jours</strong> • Seuil : <strong>${speedLimit} km/h</strong></div>
      <div>Généré le : <strong>${escapeHtml(generatedAt || new Date().toLocaleString('fr-FR'))}</strong></div>
    </div>
  </div>
  ${sectionsHtml}
  <div class="footer">
    <span>Document généré automatiquement par la plateforme SFTMGPS Enterprise</span>
    <span>${sections.length} module(s) inclus • Confidentiel</span>
  </div>
  <script>setTimeout(() => { window.print(); }, 350);</script>
</body>
</html>`);
    w.document.close();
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
    <div className="fixed inset-0 z-[2580] bg-[#04070f] flex items-center justify-center p-2 sm:p-5">
      <div className="w-full max-w-7xl h-[93vh] bg-[#080f1e] rounded-[24px] border border-white/[0.12] flex flex-col overflow-hidden shadow-2xl">
        {/* Top Bar */}
        <div className="px-5 py-3.5 border-b border-white/[0.08] bg-[#060b16] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-500 to-cyan-500 flex items-center justify-center text-slate-950">
              <FileBarChart2 className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-400">
                SFTMGPS • Centre de Rapports Professionnels
              </span>
              <h2 className="text-base sm:text-lg font-black text-white">
                Générateur Multi-Rapports, Radars &amp; Export PDF Pro
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {toast && (
              <span className="px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" /> {toast}
              </span>
            )}
            <div className="flex rounded-xl bg-slate-900 border border-white/[0.08] p-0.5 text-xs font-bold">
              <button
                type="button"
                onClick={() => setViewMode('builder')}
                className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                  viewMode === 'builder' ? 'bg-emerald-500 text-slate-950 font-black' : 'text-slate-300'
                }`}
              >
                Générateur PDF
              </button>
              <button
                type="button"
                onClick={() => setViewMode('scheduled')}
                className={`px-3 py-1.5 rounded-lg cursor-pointer flex items-center gap-1.5 ${
                  viewMode === 'scheduled' ? 'bg-cyan-500 text-slate-950 font-black' : 'text-slate-300'
                }`}
              >
                <CalendarClock className="w-3.5 h-3.5" /> Envoi Auto Gmail
              </button>
            </div>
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
        {viewMode === 'builder' ? (
          <div className="flex-1 flex flex-col lg:flex-row min-h-0">
            {/* Left Column: Multi-Report Selector + Parameters */}
            <aside className="lg:w-[400px] border-b lg:border-b-0 lg:border-r border-white/[0.08] p-4 overflow-y-auto space-y-4 bg-[#060b16] shrink-0">
              {/* Parameters */}
              <div className="p-3.5 rounded-2xl bg-[#0a1222] border border-white/[0.08] space-y-3 text-xs">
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
                    <label className="text-[10px] font-bold text-slate-400 uppercase">Période</label>
                    <select
                      value={days}
                      onChange={(e) => setDays(e.target.value)}
                      className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-2 text-white"
                    >
                      <option value="1">Aujourd&apos;hui (24h)</option>
                      <option value="7">7 derniers jours</option>
                      <option value="15">15 derniers jours</option>
                      <option value="30">30 derniers jours</option>
                    </select>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Seuil Survitesse (km/h)</label>
                  <input
                    type="number"
                    min={30}
                    max={200}
                    value={speedLimit}
                    onChange={(e) => setSpeedLimit(Number(e.target.value))}
                    className="w-24 bg-slate-900 border border-white/[0.1] rounded-xl px-2.5 py-1.5 text-white font-mono text-right"
                  />
                </div>
              </div>

              {/* Multi-Select Header + Quick Packs */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black uppercase text-emerald-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" /> Sélectionner les rapports ({selectedReports.length}/{REPORT_CATALOG.length})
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

                {/* Report Checkboxes */}
                <div className="space-y-1.5">
                  {REPORT_CATALOG.map((rpt) => {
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
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold truncate">{rpt.title}</p>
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
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:brightness-110 disabled:opacity-50 text-slate-950 font-black text-xs flex items-center justify-center gap-2 cursor-pointer shadow-lg"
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
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportCsvAll}
                    disabled={sections.length === 0}
                    className="px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] disabled:opacity-40 text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Exporter CSV
                  </button>
                  <button
                    type="button"
                    onClick={handlePrintExecutivePdf}
                    disabled={sections.length === 0}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-emerald-500 hover:brightness-110 disabled:opacity-40 text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer shadow"
                  >
                    <Printer className="w-3.5 h-3.5" /> Exporter PDF Professionnel
                  </button>
                </div>
              </div>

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
