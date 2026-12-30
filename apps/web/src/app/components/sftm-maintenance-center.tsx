'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Wrench,
  CalendarClock,
  ClipboardCheck,
  Activity,
  FileText,
  Printer,
  RefreshCw,
  X,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Send,
  RotateCcw,
  Bell,
} from 'lucide-react';

export type MaintenanceCenterTab = 'revision' | 'service' | 'dvir' | 'diagnostic' | 'docs';

interface SftmMaintenanceCenterProps {
  apiUrl: string;
  vehiclesList: { vehicleId: string; name: string; license_plate?: string }[];
  initialTab?: MaintenanceCenterTab;
  onClose: () => void;
}

const DVIR_ITEMS = [
  { key: 'brakes', label: 'Freinage & ABS' },
  { key: 'tires', label: 'Pneus & pression' },
  { key: 'lights', label: 'Éclairage & feux' },
  { key: 'fluids', label: 'Niveaux huile / eau' },
  { key: 'mirrors', label: 'Rétroviseurs & vitres' },
  { key: 'body', label: 'Carrosserie & hayon' },
  { key: 'extinguisher', label: 'Extincteur & gilet' },
  { key: 'papers', label: 'Papiers de bord' },
];

const DOC_TYPES = [
  'Assurance RC',
  'Visite Technique',
  'Vignette (TSAVA)',
  'Carte Grise',
  'Carnet Tachygraphe',
  'Agrément Transport',
  'Contrat Leasing',
];

const MAINTENANCE_TYPES = [
  'Vidange & Filtres',
  'Pneumatiques',
  'Freinage (Plaquettes/Disques)',
  'Batterie & Alternateur',
  'Embrayage / Boîte',
  'Climatisation / Frigo',
  'Carrosserie / Réparation',
];

export function SftmMaintenanceCenter({
  apiUrl,
  vehiclesList,
  initialTab = 'revision',
  onClose,
}: SftmMaintenanceCenterProps) {
  const [activeTab, setActiveTab] = useState<MaintenanceCenterTab>(initialTab);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // 1. Révisions préventives
  const [revisions, setRevisions] = useState<any[]>([]);
  const [revForm, setRevForm] = useState({
    vehicle_id: '',
    name: 'Vidange moteur + filtres',
    expiration_by: 'odometer',
    interval_value: '10000',
    reminder_left: '500',
    cost_estimate: '1200',
    notes: '',
  });

  // 2. Atelier / Interventions
  const [maintList, setMaintList] = useState<any[]>([]);
  const [maintForm, setMaintForm] = useState({
    vehicle_id: '',
    type: 'Vidange & Filtres',
    description: '',
    cost: '',
    scheduled_date: new Date().toISOString().slice(0, 10),
    status: 'scheduled',
  });

  // 3. DVIR Inspections
  const [inspections, setInspections] = useState<any[]>([]);
  const [dvirForm, setDvirForm] = useState({
    vehicle_id: '',
    driver_name: '',
    inspection_type: 'pre_trip',
    defects: '',
    checklist: DVIR_ITEMS.reduce((acc, i) => ({ ...acc, [i.key]: true }), {} as Record<string, boolean>),
  });

  // 4. Diagnostics OBD-II / CANBUS
  const [diagnostics, setDiagnostics] = useState<any[]>([]);
  const [selectedDiagVeh, setSelectedDiagVeh] = useState<string>('');
  const [deepDiag, setDeepDiag] = useState<any>(null);
  const [mechanicPhone, setMechanicPhone] = useState('');
  const [mechanicNotes, setMechanicNotes] = useState('');

  // 5. Documents légaux
  const [documents, setDocuments] = useState<any[]>([]);
  const [docForm, setDocForm] = useState({
    vehicle_id: '',
    doc_type: 'Assurance RC',
    doc_number: '',
    expiry_date: new Date(Date.now() + 180 * 86400000).toISOString().slice(0, 10),
    alert_days: '30',
    cost: '',
    issuer: '',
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
      if (!id) return 'Flotte';
      const v = vehiclesList.find((x) => x.vehicleId === id);
      return v ? v.name : id.slice(0, 8);
    },
    [vehiclesList],
  );

  // Set default vehicle when list loads
  useEffect(() => {
    if (vehiclesList.length > 0) {
      const firstId = vehiclesList[0].vehicleId;
      setRevForm((f) => (f.vehicle_id ? f : { ...f, vehicle_id: firstId }));
      setMaintForm((f) => (f.vehicle_id ? f : { ...f, vehicle_id: firstId }));
      setDvirForm((f) => (f.vehicle_id ? f : { ...f, vehicle_id: firstId }));
      setDocForm((f) => (f.vehicle_id ? f : { ...f, vehicle_id: firstId }));
      setSelectedDiagVeh((prev) => prev || firstId);
    }
  }, [vehiclesList]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const loadRevisions = useCallback(async () => {
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/revisions`, { headers: authHeaders() });
    if (r.ok) {
      const data = await r.json();
      setRevisions(Array.isArray(data) ? data : data?.revisions || []);
    }
  }, [apiUrl, authHeaders]);

  const loadMaintenance = useCallback(async () => {
    const r = await fetch(`${apiUrl}/api/v1/maintenance`, { headers: authHeaders() });
    if (r.ok) {
      const data = await r.json();
      setMaintList(Array.isArray(data) ? data : []);
    }
  }, [apiUrl, authHeaders]);

  const loadInspections = useCallback(async () => {
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/inspections`, { headers: authHeaders() });
    if (r.ok) {
      const data = await r.json();
      setInspections(Array.isArray(data) ? data : []);
    }
  }, [apiUrl, authHeaders]);

  const loadDiagnostics = useCallback(async () => {
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/diagnostics`, { headers: authHeaders() });
    if (r.ok) {
      const data = await r.json();
      setDiagnostics(Array.isArray(data) ? data : []);
    }
  }, [apiUrl, authHeaders]);

  const loadDeepDiagnostic = useCallback(
    async (vid: string) => {
      if (!vid) return;
      const r = await fetch(`${apiUrl}/api/v1/fleet-intel/diagnostic/${vid}`, { headers: authHeaders() });
      if (r.ok) {
        setDeepDiag(await r.json());
      }
    },
    [apiUrl, authHeaders],
  );

  const loadDocuments = useCallback(async () => {
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/documents`, { headers: authHeaders() });
    if (r.ok) {
      const data = await r.json();
      setDocuments(Array.isArray(data) ? data : []);
    }
  }, [apiUrl, authHeaders]);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([
        loadRevisions(),
        loadMaintenance(),
        loadInspections(),
        loadDiagnostics(),
        loadDocuments(),
      ]);
      if (selectedDiagVeh) await loadDeepDiagnostic(selectedDiagVeh);
    } finally {
      setLoading(false);
    }
  }, [
    loadRevisions,
    loadMaintenance,
    loadInspections,
    loadDiagnostics,
    loadDocuments,
    loadDeepDiagnostic,
    selectedDiagVeh,
  ]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  useEffect(() => {
    if (activeTab === 'diagnostic' && selectedDiagVeh) {
      loadDeepDiagnostic(selectedDiagVeh);
    }
  }, [activeTab, selectedDiagVeh, loadDeepDiagnostic]);

  // ── Actions ───────────────────────────────────────────────────────────────
  const createRevision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revForm.vehicle_id || !revForm.name.trim()) return showToast('Sélectionnez un véhicule et un nom.');
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/revisions`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        vehicle_id: revForm.vehicle_id,
        name: revForm.name.trim(),
        expiration_by: revForm.expiration_by,
        interval_value: Number(revForm.interval_value) || 10000,
        reminder_left: Number(revForm.reminder_left) || 500,
        cost_estimate: Number(revForm.cost_estimate) || 0,
        notes: revForm.notes.trim() || undefined,
      }),
    });
    if (r.ok) {
      showToast('Révision programmée et liée au compteur véhicule.');
      setRevForm((f) => ({ ...f, notes: '' }));
      await loadRevisions();
    } else {
      showToast('Erreur lors de la création de la révision.');
    }
  };

  const renewRevision = async (id: string) => {
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/revisions/${id}/renew`, {
      method: 'PUT',
      headers: authHeaders(),
    });
    if (r.ok) {
      showToast('Révision renouvelée au cycle suivant.');
      await loadRevisions();
    }
  };

  const deleteRevision = async (id: string) => {
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/revisions/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (r.ok) {
      showToast('Révision supprimée.');
      await loadRevisions();
    }
  };

  const createMaintenance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!maintForm.vehicle_id || !maintForm.type) return showToast('Véhicule et type requis.');
    const r = await fetch(`${apiUrl}/api/v1/maintenance`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        vehicle_id: maintForm.vehicle_id,
        type: maintForm.type,
        description: maintForm.description.trim() || maintForm.type,
        cost: Number(maintForm.cost) || 0,
        scheduled_date: maintForm.scheduled_date,
        status: maintForm.status,
      }),
    });
    if (r.ok) {
      showToast('Intervention atelier enregistrée.');
      setMaintForm((f) => ({ ...f, description: '', cost: '' }));
      await loadMaintenance();
    } else {
      showToast('Erreur lors de l’enregistrement.');
    }
  };

  const completeMaintenance = async (id: string) => {
    const r = await fetch(`${apiUrl}/api/v1/maintenance/${id}`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({ status: 'completed', completed_date: new Date().toISOString() }),
    });
    if (r.ok) {
      showToast('Intervention marquée comme terminée.');
      await loadMaintenance();
    }
  };

  const deleteMaintenance = async (id: string) => {
    const r = await fetch(`${apiUrl}/api/v1/maintenance/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (r.ok) {
      showToast('Intervention supprimée.');
      await loadMaintenance();
    }
  };

  const createInspection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dvirForm.vehicle_id) return showToast('Sélectionnez un véhicule.');
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/inspections`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        vehicle_id: dvirForm.vehicle_id,
        driver_name: dvirForm.driver_name.trim() || 'Contrôleur flotte',
        inspection_type: dvirForm.inspection_type,
        checklist: dvirForm.checklist,
        defects: dvirForm.defects.trim() || null,
      }),
    });
    if (r.ok) {
      showToast('Inspection DVIR enregistrée.');
      setDvirForm((f) => ({ ...f, defects: '' }));
      await loadInspections();
    } else {
      showToast('Erreur lors de l’enregistrement DVIR.');
    }
  };

  const resolveInspection = async (id: string) => {
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/inspections/${id}/resolve`, {
      method: 'PUT',
      headers: authHeaders(),
    });
    if (r.ok) {
      showToast('Anomalie DVIR marquée comme résolue.');
      await loadInspections();
    }
  };

  const deleteInspection = async (id: string) => {
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/inspections/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (r.ok) {
      showToast('Inspection supprimée.');
      await loadInspections();
    }
  };

  const sendToMechanic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDiagVeh) return;
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/diagnostic/${selectedDiagVeh}/send-mechanic`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        mechanic_phone: mechanicPhone.trim() || undefined,
        notes: mechanicNotes.trim() || undefined,
      }),
    });
    if (r.ok) {
      showToast('Rapport OBD-II envoyé au mécanicien.');
      setMechanicNotes('');
    } else {
      showToast('Erreur lors de l’envoi au mécanicien.');
    }
  };

  const createDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docForm.doc_type || !docForm.expiry_date) return showToast('Type et date d’expiration requis.');
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/documents`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        vehicle_id: docForm.vehicle_id || null,
        doc_type: docForm.doc_type,
        doc_number: docForm.doc_number.trim() || null,
        expiry_date: docForm.expiry_date,
        alert_days: Number(docForm.alert_days) || 30,
        cost: Number(docForm.cost) || 0,
        issuer: docForm.issuer.trim() || null,
      }),
    });
    if (r.ok) {
      showToast('Document légal ajouté au registre.');
      setDocForm((f) => ({ ...f, doc_number: '', cost: '', issuer: '' }));
      await loadDocuments();
    } else {
      showToast('Erreur lors de l’ajout du document.');
    }
  };

  const renewDocument = async (id: string) => {
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/documents/${id}/renew`, {
      method: 'PUT',
      headers: authHeaders(),
    });
    if (r.ok) {
      showToast('Document renouvelé (+1 an).');
      await loadDocuments();
    }
  };

  const remindDocument = async (id: string) => {
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/documents/${id}/remind`, {
      method: 'POST',
      headers: authHeaders(),
    });
    if (r.ok) {
      showToast('Rappel d’échéance envoyé.');
    } else {
      showToast('Impossible d’envoyer le rappel.');
    }
  };

  const deleteDocument = async (id: string) => {
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/documents/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (r.ok) {
      showToast('Document supprimé.');
      await loadDocuments();
    }
  };

  // ── PDF Export ────────────────────────────────────────────────────────────
  const exportPdf = () => {
    const w = window.open('', '_blank', 'width=1024,height=780');
    if (!w) return;
    const revRows = revisions
      .map(
        (r) =>
          `<tr><td>${r.vehicle_name || vehicleName(r.vehicle_id)}</td><td>${r.name}</td><td>${r.expiration_by}</td><td style="text-align:right">${r.remaining_label || (r.remaining ?? '--')}</td><td style="text-align:right">${Number(r.cost_estimate || 0).toFixed(0)} MAD</td><td>${r.status || 'ok'}</td></tr>`,
      )
      .join('');
    const docRows = documents
      .map(
        (d) =>
          `<tr><td>${d.vehicle_name || vehicleName(d.vehicle_id)}</td><td>${d.doc_type}</td><td>${d.doc_number || '—'}</td><td>${String(d.expiry_date || '').slice(0, 10)}</td><td style="text-align:right">${Number(d.cost || 0).toFixed(0)} MAD</td></tr>`,
      )
      .join('');
    w.document.write(`<!doctype html><html><head><title>SFTMGPS — Rapport Entretien & Conformité</title>
      <style>body{font-family:Inter,system-ui,sans-serif;color:#0f172a;padding:28px;font-size:12px}h1{font-size:20px;margin:0 0 4px}h2{font-size:14px;margin:22px 0 8px;border-bottom:1px solid #cbd5e1;padding-bottom:4px}table{width:100%;border-collapse:collapse}th,td{padding:7px 8px;border-bottom:1px solid #e2e8f0;text-align:left}th{background:#f8fafc;font-weight:600}</style>
      </head><body>
      <h1>SFTMGPS — Registre Entretien, DVIR & Conformité</h1>
      <p style="color:#64748b">Généré le ${new Date().toLocaleString('fr-FR')} • ${vehiclesList.length} véhicules</p>
      <h2>Révisions préventives (${revisions.length})</h2>
      <table><thead><tr><th>Véhicule</th><th>Révision</th><th>Base</th><th style="text-align:right">Restant</th><th style="text-align:right">Budget</th><th>Statut</th></tr></thead><tbody>${revRows || '<tr><td colspan="6">Aucune révision</td></tr>'}</tbody></table>
      <h2>Documents légaux (${documents.length})</h2>
      <table><thead><tr><th>Véhicule</th><th>Document</th><th>Référence</th><th>Expiration</th><th style="text-align:right">Coût</th></tr></thead><tbody>${docRows || '<tr><td colspan="5">Aucun document</td></tr>'}</tbody></table>
      <script>window.onload=()=>window.print()</script></body></html>`);
    w.document.close();
  };

  // ── Computed Metrics ──────────────────────────────────────────────────────
  const overdueRevs = revisions.filter((r) => r.status === 'overdue' || r.status === 'expired' || Number(r.remaining) <= 0).length;
  const dueSoonRevs = revisions.filter((r) => r.status === 'due_soon' || r.status === 'warning').length;
  const revBudget = revisions.reduce((s, r) => s + Number(r.cost_estimate || 0), 0);
  const openDefects = inspections.filter((i) => i.status === 'defect').length;
  const totalMaintCost = maintList.reduce((s, m) => s + Number(m.cost || 0), 0);
  const expiringDocs = documents.filter((d) => {
    const daysLeft = Math.ceil((new Date(d.expiry_date).getTime() - Date.now()) / 86400000);
    return daysLeft <= (Number(d.alert_days) || 30);
  }).length;

  const navItems: { id: MaintenanceCenterTab; label: string; desc: string; icon: any; badge?: number }[] = [
    { id: 'revision', label: 'Révisions préventives', desc: 'Compteurs km, heures, jours', icon: CalendarClock, badge: overdueRevs || undefined },
    { id: 'service', label: 'Atelier & Interventions', desc: 'Ordres de réparation & coûts', icon: Wrench, badge: maintList.length || undefined },
    { id: 'dvir', label: 'Inspections DVIR', desc: 'Contrôles avant / après trajet', icon: ClipboardCheck, badge: openDefects || undefined },
    { id: 'diagnostic', label: 'Diagnostic OBD-II', desc: 'Codes DTC, batterie & moteur', icon: Activity },
    { id: 'docs', label: 'Documents légaux', desc: 'Assurance, visite, vignette', icon: FileText, badge: expiringDocs || undefined },
  ];

  return (
    <div className="fixed inset-0 z-[1400] flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 md:p-6">
      <div className="w-full max-w-[1380px] h-[90vh] bg-[#0b111b] border border-white/[0.08] rounded-2xl shadow-2xl flex overflow-hidden text-slate-100">
        {/* ─── LEFT VERTICAL RAIL (232px) ───────────────────────────────── */}
        <aside className="w-[232px] shrink-0 bg-[#080d15] border-r border-white/[0.07] flex flex-col justify-between p-4">
          <div className="space-y-5">
            <div className="px-2 pt-1">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                  <Wrench className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-[14px] font-semibold text-white leading-tight">Entretien & Parc</h2>
                  <p className="text-[11px] text-slate-400">Maintenance & conformité</p>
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
                          <span className="px-1.5 py-0.5 rounded-md bg-amber-500/20 text-amber-300 text-[10px] font-semibold tabular-nums">
                            {item.badge}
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

          {/* Quiet summary ledger pinned at bottom */}
          <div className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.06] space-y-2 text-[12px]">
            <div className="flex items-center justify-between text-slate-400">
              <span>Révisions actives</span>
              <span className="font-semibold text-slate-100 tabular-nums">{revisions.length}</span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>Défauts DVIR</span>
              <span className={`font-semibold tabular-nums ${openDefects > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                {openDefects}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>Budget atelier</span>
              <span className="font-semibold text-slate-100 tabular-nums">
                {(totalMaintCost + revBudget).toLocaleString('fr-FR')} MAD
              </span>
            </div>
          </div>
        </aside>

        {/* ─── MAIN WORKSPACE ───────────────────────────────────────────── */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top bar */}
          <header className="h-14 shrink-0 px-6 border-b border-white/[0.07] flex items-center justify-between bg-[#0b111b]">
            <div className="flex items-center gap-3">
              <h1 className="text-[15px] font-semibold text-white">
                {navItems.find((n) => n.id === activeTab)?.label}
              </h1>
              <span className="text-[12px] text-slate-400 hidden sm:inline">
                {vehiclesList.length} véhicules suivis
              </span>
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

          {/* Body */}
          <main className="flex-1 overflow-y-auto p-6 space-y-5">
            {/* ── TAB 1: RÉVISIONS PRÉVENTIVES ──────────────────────────── */}
            {activeTab === 'revision' && (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <KpiCard label="Révisions suivies" value={String(revisions.length)} sub="Plans actifs sur la flotte" />
                  <KpiCard
                    label="En retard / Urgentes"
                    value={String(overdueRevs)}
                    tone={overdueRevs > 0 ? 'danger' : 'ok'}
                    sub={overdueRevs > 0 ? 'Intervention immédiate requise' : 'Aucune échéance dépassée'}
                  />
                  <KpiCard label="Échéances proches" value={String(dueSoonRevs)} tone={dueSoonRevs > 0 ? 'warn' : 'neutral'} sub="Dans le seuil de rappel" />
                  <KpiCard label="Budget prévisionnel" value={`${revBudget.toLocaleString('fr-FR')} MAD`} sub="Coût estimé des révisions" />
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                  {/* Ledger table */}
                  <div className="xl:col-span-8 bg-[#0f1724] border border-white/[0.07] rounded-xl overflow-hidden">
                    <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
                      <h3 className="text-[13px] font-semibold text-white">Échéancier préventif par véhicule</h3>
                      <span className="text-[12px] text-slate-400 tabular-nums">{revisions.length} plans</span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-[12.5px]">
                        <thead className="bg-white/[0.02] text-slate-400 text-[11.5px] border-b border-white/[0.06]">
                          <tr>
                            <th className="px-4 py-2.5 font-medium">Véhicule</th>
                            <th className="px-4 py-2.5 font-medium">Révision</th>
                            <th className="px-4 py-2.5 font-medium">Compteur</th>
                            <th className="px-4 py-2.5 font-medium text-right">Restant</th>
                            <th className="px-4 py-2.5 font-medium text-right">Budget</th>
                            <th className="px-4 py-2.5 font-medium text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.05]">
                          {revisions.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                                Aucune révision programmée. Ajoutez un plan de vidange ou d’entretien dans le formulaire à droite.
                              </td>
                            </tr>
                          ) : (
                            revisions.map((r) => {
                              const isOverdue = r.status === 'overdue' || r.status === 'expired' || Number(r.remaining) <= 0;
                              const isWarn = r.status === 'due_soon' || r.status === 'warning';
                              const pct = Math.max(0, Math.min(100, Number(r.progress_pct ?? 50)));
                              return (
                                <tr key={r.id} className="hover:bg-white/[0.02]">
                                  <td className="px-4 py-3 font-medium text-white">{r.vehicle_name || vehicleName(r.vehicle_id)}</td>
                                  <td className="px-4 py-3">
                                    <div className="text-slate-100 font-medium">{r.name}</div>
                                    <div className="w-32 h-1.5 rounded-full bg-white/[0.07] mt-1.5 overflow-hidden">
                                      <div
                                        className={`h-full rounded-full ${isOverdue ? 'bg-rose-500' : isWarn ? 'bg-amber-400' : 'bg-emerald-500'}`}
                                        style={{ width: `${pct}%` }}
                                      />
                                    </div>
                                  </td>
                                  <td className="px-4 py-3 text-slate-400">
                                    {r.expiration_by === 'odometer' ? 'Kilométrage' : r.expiration_by === 'engine_hours' ? 'Heures moteur' : 'Jours'}
                                  </td>
                                  <td className="px-4 py-3 text-right tabular-nums">
                                    <span
                                      className={`px-2 py-0.5 rounded-md text-[11.5px] font-medium ${
                                        isOverdue
                                          ? 'bg-rose-500/15 text-rose-300'
                                          : isWarn
                                            ? 'bg-amber-500/15 text-amber-300'
                                            : 'bg-emerald-500/15 text-emerald-300'
                                      }`}
                                    >
                                      {r.remaining_label || (r.remaining !== undefined ? `${r.remaining}` : 'Actif')}
                                    </span>
                                  </td>
                                  <td className="px-4 py-3 text-right tabular-nums text-slate-200">
                                    {Number(r.cost_estimate || 0).toLocaleString('fr-FR')} MAD
                                  </td>
                                  <td className="px-4 py-3 text-right">
                                    <div className="inline-flex items-center gap-1">
                                      <button
                                        onClick={() => renewRevision(r.id)}
                                        className="px-2 py-1 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer"
                                        title="Valider et repartir sur le cycle suivant"
                                      >
                                        <RotateCcw className="w-3 h-3" />
                                        Renouveler
                                      </button>
                                      <button
                                        onClick={() => deleteRevision(r.id)}
                                        className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                                        title="Supprimer"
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

                  {/* Right form */}
                  <form onSubmit={createRevision} className="xl:col-span-4 bg-[#0f1724] border border-white/[0.07] rounded-xl p-4 space-y-3.5">
                    <h3 className="text-[13px] font-semibold text-white">Nouveau plan de révision</h3>
                    <Field label="Véhicule">
                      <select
                        value={revForm.vehicle_id}
                        onChange={(e) => setRevForm({ ...revForm, vehicle_id: e.target.value })}
                        className="sftm-input"
                      >
                        {vehiclesList.map((v) => (
                          <option key={v.vehicleId} value={v.vehicleId} className="bg-[#0f1724]">
                            {v.name} {v.license_plate ? `(${v.license_plate})` : ''}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Nom de la révision">
                      <input
                        value={revForm.name}
                        onChange={(e) => setRevForm({ ...revForm, name: e.target.value })}
                        placeholder="Ex: Vidange 10 000 km"
                        className="sftm-input"
                      />
                    </Field>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Déclencheur">
                        <select
                          value={revForm.expiration_by}
                          onChange={(e) => setRevForm({ ...revForm, expiration_by: e.target.value })}
                          className="sftm-input"
                        >
                          <option value="odometer" className="bg-[#0f1724]">Kilomètres</option>
                          <option value="engine_hours" className="bg-[#0f1724]">Heures moteur</option>
                          <option value="days" className="bg-[#0f1724]">Jours calendaires</option>
                        </select>
                      </Field>
                      <Field label="Intervalle">
                        <input
                          type="number"
                          value={revForm.interval_value}
                          onChange={(e) => setRevForm({ ...revForm, interval_value: e.target.value })}
                          className="sftm-input tabular-nums"
                        />
                      </Field>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Seuil d’alerte avant">
                        <input
                          type="number"
                          value={revForm.reminder_left}
                          onChange={(e) => setRevForm({ ...revForm, reminder_left: e.target.value })}
                          className="sftm-input tabular-nums"
                        />
                      </Field>
                      <Field label="Coût estimé (MAD)">
                        <input
                          type="number"
                          value={revForm.cost_estimate}
                          onChange={(e) => setRevForm({ ...revForm, cost_estimate: e.target.value })}
                          className="sftm-input tabular-nums"
                        />
                      </Field>
                    </div>
                    <Field label="Notes atelier (optionnel)">
                      <input
                        value={revForm.notes}
                        onChange={(e) => setRevForm({ ...revForm, notes: e.target.value })}
                        placeholder="Huile 5W30, filtre à gasoil..."
                        className="sftm-input"
                      />
                    </Field>
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[13px] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Programmer la révision
                    </button>
                  </form>
                </div>
              </>
            )}

            {/* ── TAB 2: ATELIER & INTERVENTIONS ────────────────────────── */}
            {activeTab === 'service' && (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <KpiCard label="Total interventions" value={String(maintList.length)} sub="Historique atelier enregistré" />
                  <KpiCard
                    label="Planifiées / En cours"
                    value={String(maintList.filter((m) => m.status !== 'completed').length)}
                    tone="warn"
                    sub="En attente de clôture"
                  />
                  <KpiCard
                    label="Clôturées"
                    value={String(maintList.filter((m) => m.status === 'completed').length)}
                    tone="ok"
                    sub="Travaux effectués"
                  />
                  <KpiCard label="Coût atelier cumulé" value={`${totalMaintCost.toLocaleString('fr-FR')} MAD`} sub="Pièces et main-d’œuvre" />
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                  <div className="xl:col-span-8 bg-[#0f1724] border border-white/[0.07] rounded-xl overflow-hidden">
                    <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
                      <h3 className="text-[13px] font-semibold text-white">Carnet des interventions atelier</h3>
                      <span className="text-[12px] text-slate-400 tabular-nums">{maintList.length} fiches</span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-[12.5px]">
                        <thead className="bg-white/[0.02] text-slate-400 text-[11.5px] border-b border-white/[0.06]">
                          <tr>
                            <th className="px-4 py-2.5 font-medium">Véhicule</th>
                            <th className="px-4 py-2.5 font-medium">Intervention</th>
                            <th className="px-4 py-2.5 font-medium">Date</th>
                            <th className="px-4 py-2.5 font-medium text-right">Coût</th>
                            <th className="px-4 py-2.5 font-medium">Statut</th>
                            <th className="px-4 py-2.5 font-medium text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.05]">
                          {maintList.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                                Aucune intervention enregistrée. Créez un ordre d’atelier dans le formulaire à droite.
                              </td>
                            </tr>
                          ) : (
                            maintList.map((m) => (
                              <tr key={m.id} className="hover:bg-white/[0.02]">
                                <td className="px-4 py-3 font-medium text-white">{vehicleName(m.vehicle_id)}</td>
                                <td className="px-4 py-3">
                                  <div className="text-slate-100 font-medium">{m.type}</div>
                                  {m.description && <div className="text-[11.5px] text-slate-400">{m.description}</div>}
                                </td>
                                <td className="px-4 py-3 text-slate-400 tabular-nums">
                                  {String(m.scheduled_date || m.created_at || '').slice(0, 10)}
                                </td>
                                <td className="px-4 py-3 text-right tabular-nums text-slate-100">
                                  {Number(m.cost || 0).toLocaleString('fr-FR')} MAD
                                </td>
                                <td className="px-4 py-3">
                                  <span
                                    className={`px-2 py-0.5 rounded-md text-[11.5px] font-medium ${
                                      m.status === 'completed'
                                        ? 'bg-emerald-500/15 text-emerald-300'
                                        : 'bg-amber-500/15 text-amber-300'
                                    }`}
                                  >
                                    {m.status === 'completed' ? 'Terminée' : 'Planifiée'}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-right">
                                  <div className="inline-flex items-center gap-1">
                                    {m.status !== 'completed' && (
                                      <button
                                        onClick={() => completeMaintenance(m.id)}
                                        className="px-2 py-1 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer"
                                      >
                                        <CheckCircle2 className="w-3 h-3" />
                                        Clôturer
                                      </button>
                                    )}
                                    <button
                                      onClick={() => deleteMaintenance(m.id)}
                                      className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <form onSubmit={createMaintenance} className="xl:col-span-4 bg-[#0f1724] border border-white/[0.07] rounded-xl p-4 space-y-3.5">
                    <h3 className="text-[13px] font-semibold text-white">Nouvel ordre d’atelier</h3>
                    <Field label="Véhicule">
                      <select
                        value={maintForm.vehicle_id}
                        onChange={(e) => setMaintForm({ ...maintForm, vehicle_id: e.target.value })}
                        className="sftm-input"
                      >
                        {vehiclesList.map((v) => (
                          <option key={v.vehicleId} value={v.vehicleId} className="bg-[#0f1724]">
                            {v.name}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Type d’intervention">
                      <select
                        value={maintForm.type}
                        onChange={(e) => setMaintForm({ ...maintForm, type: e.target.value })}
                        className="sftm-input"
                      >
                        {MAINTENANCE_TYPES.map((t) => (
                          <option key={t} value={t} className="bg-[#0f1724]">
                            {t}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Coût (MAD)">
                        <input
                          type="number"
                          value={maintForm.cost}
                          onChange={(e) => setMaintForm({ ...maintForm, cost: e.target.value })}
                          placeholder="0.00"
                          className="sftm-input tabular-nums"
                        />
                      </Field>
                      <Field label="Date">
                        <input
                          type="date"
                          value={maintForm.scheduled_date}
                          onChange={(e) => setMaintForm({ ...maintForm, scheduled_date: e.target.value })}
                          className="sftm-input"
                        />
                      </Field>
                    </div>
                    <Field label="Détails / Pièces changées">
                      <textarea
                        rows={2}
                        value={maintForm.description}
                        onChange={(e) => setMaintForm({ ...maintForm, description: e.target.value })}
                        placeholder="Garage, référence facture, pièces..."
                        className="sftm-input resize-none"
                      />
                    </Field>
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[13px] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Enregistrer l’intervention
                    </button>
                  </form>
                </div>
              </>
            )}

            {/* ── TAB 3: INSPECTIONS DVIR ───────────────────────────────── */}
            {activeTab === 'dvir' && (
              <>
                <div className="grid grid-cols-3 gap-3.5">
                  <KpiCard label="Inspections DVIR" value={String(inspections.length)} sub="Contrôles chauffeur enregistrés" />
                  <KpiCard
                    label="Véhicules conformes"
                    value={String(inspections.filter((i) => i.status !== 'defect').length)}
                    tone="ok"
                    sub="Aucun défaut bloquant"
                  />
                  <KpiCard
                    label="Anomalies ouvertes"
                    value={String(openDefects)}
                    tone={openDefects > 0 ? 'danger' : 'ok'}
                    sub="À traiter par l’atelier"
                  />
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                  <div className="xl:col-span-8 bg-[#0f1724] border border-white/[0.07] rounded-xl overflow-hidden">
                    <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
                      <h3 className="text-[13px] font-semibold text-white">Journal des inspections DVIR</h3>
                      <span className="text-[12px] text-slate-400 tabular-nums">{inspections.length} rapports</span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-[12.5px]">
                        <thead className="bg-white/[0.02] text-slate-400 text-[11.5px] border-b border-white/[0.06]">
                          <tr>
                            <th className="px-4 py-2.5 font-medium">Véhicule</th>
                            <th className="px-4 py-2.5 font-medium">Chauffeur / Type</th>
                            <th className="px-4 py-2.5 font-medium">Constat</th>
                            <th className="px-4 py-2.5 font-medium">Statut</th>
                            <th className="px-4 py-2.5 font-medium text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.05]">
                          {inspections.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                                Aucune inspection enregistrée. Remplissez la check-list DVIR à droite.
                              </td>
                            </tr>
                          ) : (
                            inspections.map((ins) => (
                              <tr key={ins.id} className="hover:bg-white/[0.02]">
                                <td className="px-4 py-3 font-medium text-white">
                                  {ins.vehicle_name || vehicleName(ins.vehicle_id)}
                                  <div className="text-[11px] text-slate-500 tabular-nums">
                                    {String(ins.created_at || '').slice(0, 16).replace('T', ' ')}
                                  </div>
                                </td>
                                <td className="px-4 py-3 text-slate-300">
                                  <div>{ins.driver_name || 'Chauffeur'}</div>
                                  <div className="text-[11px] text-slate-500">
                                    {ins.inspection_type === 'post_trip' ? 'Après trajet' : 'Avant départ'}
                                  </div>
                                </td>
                                <td className="px-4 py-3 text-slate-300 max-w-[240px] truncate">
                                  {ins.defects || 'Tous les points contrôlés OK'}
                                </td>
                                <td className="px-4 py-3">
                                  <span
                                    className={`px-2 py-0.5 rounded-md text-[11.5px] font-medium ${
                                      ins.status === 'defect'
                                        ? 'bg-rose-500/15 text-rose-300'
                                        : 'bg-emerald-500/15 text-emerald-300'
                                    }`}
                                  >
                                    {ins.status === 'defect' ? 'Anomalie' : 'Conforme'}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-right">
                                  <div className="inline-flex items-center gap-1">
                                    {ins.status === 'defect' && (
                                      <button
                                        onClick={() => resolveInspection(ins.id)}
                                        className="px-2 py-1 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-[11.5px] font-medium cursor-pointer"
                                      >
                                        Résoudre
                                      </button>
                                    )}
                                    <button
                                      onClick={() => deleteInspection(ins.id)}
                                      className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <form onSubmit={createInspection} className="xl:col-span-4 bg-[#0f1724] border border-white/[0.07] rounded-xl p-4 space-y-3.5">
                    <h3 className="text-[13px] font-semibold text-white">Nouvelle inspection DVIR</h3>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Véhicule">
                        <select
                          value={dvirForm.vehicle_id}
                          onChange={(e) => setDvirForm({ ...dvirForm, vehicle_id: e.target.value })}
                          className="sftm-input"
                        >
                          {vehiclesList.map((v) => (
                            <option key={v.vehicleId} value={v.vehicleId} className="bg-[#0f1724]">
                              {v.name}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Moment">
                        <select
                          value={dvirForm.inspection_type}
                          onChange={(e) => setDvirForm({ ...dvirForm, inspection_type: e.target.value })}
                          className="sftm-input"
                        >
                          <option value="pre_trip" className="bg-[#0f1724]">Avant départ</option>
                          <option value="post_trip" className="bg-[#0f1724]">Après trajet</option>
                        </select>
                      </Field>
                    </div>
                    <Field label="Chauffeur / Contrôleur">
                      <input
                        value={dvirForm.driver_name}
                        onChange={(e) => setDvirForm({ ...dvirForm, driver_name: e.target.value })}
                        placeholder="Nom du chauffeur"
                        className="sftm-input"
                      />
                    </Field>
                    <div>
                      <p className="text-[11.5px] text-slate-400 mb-2">Points de contrôle (décocher si défaut)</p>
                      <div className="grid grid-cols-2 gap-1.5">
                        {DVIR_ITEMS.map((item) => {
                          const ok = dvirForm.checklist[item.key] !== false;
                          return (
                            <button
                              type="button"
                              key={item.key}
                              onClick={() =>
                                setDvirForm({
                                  ...dvirForm,
                                  checklist: { ...dvirForm.checklist, [item.key]: !ok },
                                })
                              }
                              className={`px-2.5 py-1.5 rounded-lg text-[11.5px] text-left border transition-colors cursor-pointer flex items-center justify-between ${
                                ok
                                  ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-200'
                                  : 'bg-rose-500/15 border-rose-500/35 text-rose-200'
                              }`}
                            >
                              <span className="truncate">{item.label}</span>
                              <span className="text-[10px] font-semibold">{ok ? 'OK' : 'KO'}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <Field label="Observations / Défauts relevés">
                      <textarea
                        rows={2}
                        value={dvirForm.defects}
                        onChange={(e) => setDvirForm({ ...dvirForm, defects: e.target.value })}
                        placeholder="Laisser vide si conforme..."
                        className="sftm-input resize-none"
                      />
                    </Field>
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[13px] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <ClipboardCheck className="w-4 h-4" />
                      Valider le rapport DVIR
                    </button>
                  </form>
                </div>
              </>
            )}

            {/* ── TAB 4: DIAGNOSTIC OBD-II / CANBUS ─────────────────────── */}
            {activeTab === 'diagnostic' && (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                <div className="xl:col-span-8 bg-[#0f1724] border border-white/[0.07] rounded-xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
                    <h3 className="text-[13px] font-semibold text-white">Santé télémétrique & capteurs OBD-II</h3>
                    <span className="text-[12px] text-slate-400">Cliquez sur une ligne pour l’analyse DTC complète</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[12.5px]">
                      <thead className="bg-white/[0.02] text-slate-400 text-[11.5px] border-b border-white/[0.06]">
                        <tr>
                          <th className="px-4 py-2.5 font-medium">Véhicule</th>
                          <th className="px-4 py-2.5 font-medium">Contact</th>
                          <th className="px-4 py-2.5 font-medium text-right">Batterie</th>
                          <th className="px-4 py-2.5 font-medium text-right">Temp.</th>
                          <th className="px-4 py-2.5 font-medium text-right">Carburant</th>
                          <th className="px-4 py-2.5 font-medium">État</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.05]">
                        {diagnostics.map((d) => {
                          const selected = d.vehicleId === selectedDiagVeh;
                          return (
                            <tr
                              key={d.vehicleId}
                              onClick={() => setSelectedDiagVeh(d.vehicleId)}
                              className={`cursor-pointer transition-colors ${
                                selected ? 'bg-emerald-500/10' : 'hover:bg-white/[0.02]'
                              }`}
                            >
                              <td className="px-4 py-3 font-medium text-white">
                                {d.name}
                                <span className="block text-[11px] text-slate-500">{d.licensePlate || '—'}</span>
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
                                    d.ignition ? 'bg-emerald-500/15 text-emerald-300' : 'bg-white/[0.06] text-slate-400'
                                  }`}
                                >
                                  {d.ignition ? 'Allumé' : 'Coupé'}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-right tabular-nums text-slate-200">
                                {d.batteryPct !== null && d.batteryPct !== undefined ? `${d.batteryPct}%` : '—'}
                              </td>
                              <td className="px-4 py-3 text-right tabular-nums text-slate-200">
                                {d.tempC !== null && d.tempC !== undefined ? `${d.tempC} °C` : '—'}
                              </td>
                              <td className="px-4 py-3 text-right tabular-nums text-slate-200">
                                {d.fuelLiters !== null && d.fuelLiters !== undefined ? `${Number(d.fuelLiters).toFixed(1)} L` : '—'}
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
                                    d.healthStatus === 'critical'
                                      ? 'bg-rose-500/15 text-rose-300'
                                      : d.healthStatus === 'warning'
                                        ? 'bg-amber-500/15 text-amber-300'
                                        : 'bg-emerald-500/15 text-emerald-300'
                                  }`}
                                >
                                  {d.healthStatus === 'critical' ? 'Critique' : d.healthStatus === 'warning' ? 'À surveiller' : 'Nominal'}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Deep OBD panel + Send to mechanic */}
                <div className="xl:col-span-4 bg-[#0f1724] border border-white/[0.07] rounded-xl p-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[13px] font-semibold text-white">
                      Scan OBD-II : {deepDiag?.vehicleName || vehicleName(selectedDiagVeh)}
                    </h3>
                    <span className="text-[11px] text-slate-400">CANBUS Live</span>
                  </div>

                  {deepDiag ? (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-2.5">
                        <MiniStat label="Temp. liquide" value={deepDiag.obd?.coolantTempC != null ? `${deepDiag.obd.coolantTempC} °C` : '—'} />
                        <MiniStat label="Régime moteur" value={deepDiag.obd?.engineRpm != null ? `${deepDiag.obd.engineRpm} tr/min` : '—'} />
                        <MiniStat label="Tension batterie" value={deepDiag.obd?.batteryVoltage != null ? `${deepDiag.obd.batteryVoltage} V` : '—'} />
                        <MiniStat label="Conso OBD" value={deepDiag.obd?.obdFuelL100 != null ? `${deepDiag.obd.obdFuelL100} L/100` : '—'} />
                      </div>

                      <div className="p-3 rounded-lg bg-white/[0.025] border border-white/[0.06] space-y-1.5">
                        <div className="flex items-center justify-between text-[12px]">
                          <span className="text-slate-400">Codes défauts (DTC)</span>
                          <span className="font-semibold text-slate-100 tabular-nums">{deepDiag.obd?.dtcCount ?? 0}</span>
                        </div>
                        {Array.isArray(deepDiag.obd?.dtcCodes) && deepDiag.obd.dtcCodes.length > 0 ? (
                          deepDiag.obd.dtcCodes.map((c: any, idx: number) => (
                            <div key={idx} className="text-[11.5px] text-rose-300 flex items-center gap-1.5">
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                              <span className="font-mono font-semibold">{c.code}</span>
                              <span className="text-slate-300 truncate">{c.description}</span>
                            </div>
                          ))
                        ) : (
                          <p className="text-[12px] text-emerald-400">Aucun code défaut moteur actif.</p>
                        )}
                      </div>
                    </div>
                  ) : (
                    <p className="text-[12px] text-slate-400">Chargement du diagnostic véhicule...</p>
                  )}

                  <form onSubmit={sendToMechanic} className="pt-3 border-t border-white/[0.06] space-y-3">
                    <h4 className="text-[12.5px] font-semibold text-slate-200">Transmettre au mécanicien (WhatsApp)</h4>
                    <Field label="Téléphone mécanicien (optionnel)">
                      <input
                        value={mechanicPhone}
                        onChange={(e) => setMechanicPhone(e.target.value)}
                        placeholder="+212 6..."
                        className="sftm-input"
                      />
                    </Field>
                    <Field label="Note technique">
                      <input
                        value={mechanicNotes}
                        onChange={(e) => setMechanicNotes(e.target.value)}
                        placeholder="Symptôme constaté par le chauffeur..."
                        className="sftm-input"
                      />
                    </Field>
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[13px] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Envoyer la fiche OBD-II
                    </button>
                  </form>
                </div>
              </div>
            )}

            {/* ── TAB 5: DOCUMENTS LÉGAUX ───────────────────────────────── */}
            {activeTab === 'docs' && (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <KpiCard label="Documents enregistrés" value={String(documents.length)} sub="Dossiers administratifs" />
                  <KpiCard
                    label="À renouveler / Expirés"
                    value={String(expiringDocs)}
                    tone={expiringDocs > 0 ? 'danger' : 'ok'}
                    sub="Dans le délai d’alerte"
                  />
                  <KpiCard
                    label="Conformes"
                    value={String(Math.max(0, documents.length - expiringDocs))}
                    tone="ok"
                    sub="En règle aujourd’hui"
                  />
                  <KpiCard
                    label="Coût annuel cumulé"
                    value={`${documents.reduce((s, d) => s + Number(d.cost || 0), 0).toLocaleString('fr-FR')} MAD`}
                    sub="Assurances, visites & taxes"
                  />
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                  <div className="xl:col-span-8 bg-[#0f1724] border border-white/[0.07] rounded-xl overflow-hidden">
                    <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
                      <h3 className="text-[13px] font-semibold text-white">Échéancier administratif & conformité</h3>
                      <span className="text-[12px] text-slate-400 tabular-nums">{documents.length} pièces</span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-[12.5px]">
                        <thead className="bg-white/[0.02] text-slate-400 text-[11.5px] border-b border-white/[0.06]">
                          <tr>
                            <th className="px-4 py-2.5 font-medium">Véhicule</th>
                            <th className="px-4 py-2.5 font-medium">Document</th>
                            <th className="px-4 py-2.5 font-medium">Expiration</th>
                            <th className="px-4 py-2.5 font-medium text-right">Coût</th>
                            <th className="px-4 py-2.5 font-medium text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.05]">
                          {documents.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                                Aucun document légal enregistré. Ajoutez une assurance ou visite technique à droite.
                              </td>
                            </tr>
                          ) : (
                            documents.map((d) => {
                              const daysLeft = Math.ceil((new Date(d.expiry_date).getTime() - Date.now()) / 86400000);
                              const expired = daysLeft < 0;
                              const soon = !expired && daysLeft <= (Number(d.alert_days) || 30);
                              return (
                                <tr key={d.id} className="hover:bg-white/[0.02]">
                                  <td className="px-4 py-3 font-medium text-white">
                                    {d.vehicle_name || vehicleName(d.vehicle_id)}
                                  </td>
                                  <td className="px-4 py-3">
                                    <div className="text-slate-100 font-medium">{d.doc_type}</div>
                                    <div className="text-[11px] text-slate-500">
                                      {[d.doc_number, d.issuer].filter(Boolean).join(' • ') || '—'}
                                    </div>
                                  </td>
                                  <td className="px-4 py-3 tabular-nums">
                                    <div className="text-slate-200">{String(d.expiry_date || '').slice(0, 10)}</div>
                                    <span
                                      className={`text-[11px] font-medium ${
                                        expired ? 'text-rose-400' : soon ? 'text-amber-300' : 'text-emerald-400'
                                      }`}
                                    >
                                      {expired ? `Expiré (${Math.abs(daysLeft)} j)` : `Dans ${daysLeft} jours`}
                                    </span>
                                  </td>
                                  <td className="px-4 py-3 text-right tabular-nums text-slate-200">
                                    {Number(d.cost || 0).toLocaleString('fr-FR')} MAD
                                  </td>
                                  <td className="px-4 py-3 text-right">
                                    <div className="inline-flex items-center gap-1">
                                      <button
                                        onClick={() => renewDocument(d.id)}
                                        className="px-2 py-1 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-[11.5px] font-medium cursor-pointer"
                                        title="Renouveler pour 1 an"
                                      >
                                        +1 an
                                      </button>
                                      <button
                                        onClick={() => remindDocument(d.id)}
                                        className="p-1.5 rounded-md text-slate-400 hover:text-amber-300 hover:bg-amber-500/10 cursor-pointer"
                                        title="Envoyer rappel"
                                      >
                                        <Bell className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        onClick={() => deleteDocument(d.id)}
                                        className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                                        title="Supprimer"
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

                  <form onSubmit={createDocument} className="xl:col-span-4 bg-[#0f1724] border border-white/[0.07] rounded-xl p-4 space-y-3.5">
                    <h3 className="text-[13px] font-semibold text-white">Ajouter un document légal</h3>
                    <Field label="Véhicule">
                      <select
                        value={docForm.vehicle_id}
                        onChange={(e) => setDocForm({ ...docForm, vehicle_id: e.target.value })}
                        className="sftm-input"
                      >
                        {vehiclesList.map((v) => (
                          <option key={v.vehicleId} value={v.vehicleId} className="bg-[#0f1724]">
                            {v.name}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Type de document">
                      <select
                        value={docForm.doc_type}
                        onChange={(e) => setDocForm({ ...docForm, doc_type: e.target.value })}
                        className="sftm-input"
                      >
                        {DOC_TYPES.map((t) => (
                          <option key={t} value={t} className="bg-[#0f1724]">
                            {t}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Date d’expiration">
                        <input
                          type="date"
                          value={docForm.expiry_date}
                          onChange={(e) => setDocForm({ ...docForm, expiry_date: e.target.value })}
                          className="sftm-input"
                        />
                      </Field>
                      <Field label="Alerte (jours avant)">
                        <input
                          type="number"
                          value={docForm.alert_days}
                          onChange={(e) => setDocForm({ ...docForm, alert_days: e.target.value })}
                          className="sftm-input tabular-nums"
                        />
                      </Field>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="N° Police / Réf.">
                        <input
                          value={docForm.doc_number}
                          onChange={(e) => setDocForm({ ...docForm, doc_number: e.target.value })}
                          placeholder="POL-2026-..."
                          className="sftm-input"
                        />
                      </Field>
                      <Field label="Coût (MAD)">
                        <input
                          type="number"
                          value={docForm.cost}
                          onChange={(e) => setDocForm({ ...docForm, cost: e.target.value })}
                          placeholder="0"
                          className="sftm-input tabular-nums"
                        />
                      </Field>
                    </div>
                    <Field label="Assureur / Organisme">
                      <input
                        value={docForm.issuer}
                        onChange={(e) => setDocForm({ ...docForm, issuer: e.target.value })}
                        placeholder="Wafa Assurance, Dekra..."
                        className="sftm-input"
                      />
                    </Field>
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[13px] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Enregistrer le document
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

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="p-2.5 rounded-lg bg-white/[0.025] border border-white/[0.06]">
      <div className="text-[11px] text-slate-400">{label}</div>
      <div className="text-[14px] font-semibold text-white tabular-nums mt-0.5">{value}</div>
    </div>
  );
}
