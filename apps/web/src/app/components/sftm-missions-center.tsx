'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Briefcase,
  FileCheck2,
  Users,
  ShieldCheck,
  Smartphone,
  RefreshCw,
  X,
  Plus,
  Trash2,
  CheckCircle2,
  Play,
  Copy,
  ExternalLink,
  Download,
  Archive,
  Printer,
  Link2,
} from 'lucide-react';

export type MissionsCenterTab = 'assignments' | 'epod' | 'drivers' | 'users' | 'archive';

interface SftmMissionsCenterProps {
  apiUrl: string;
  vehiclesList: { vehicleId: string; name: string; license_plate?: string }[];
  initialTab?: MissionsCenterTab;
  onClose: () => void;
}

export function SftmMissionsCenter({
  apiUrl,
  vehiclesList,
  initialTab = 'assignments',
  onClose,
}: SftmMissionsCenterProps) {
  const [activeTab, setActiveTab] = useState<MissionsCenterTab>(initialTab);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // 1. Missions (Tasks) & Assignments
  const [tasks, setTasks] = useState<any[]>([]);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [taskForm, setTaskForm] = useState({
    vehicle_id: '',
    title: '',
    destination: '',
    priority: 'medium',
    due_date: new Date().toISOString().slice(0, 10),
    notes: '',
  });

  // 2. e-POD & Client Portals
  const [epods, setEpods] = useState<any[]>([]);
  const [portals, setPortals] = useState<any[]>([]);
  const [epodSub, setEpodSub] = useState<'epod' | 'portals'>('epod');
  const [epodForm, setEpodForm] = useState({
    vehicle_id: '',
    recipient_name: '',
    delivery_address: '',
    notes: '',
    status: 'delivered',
  });
  const [portalForm, setPortalForm] = useState({
    client_name: '',
    vehicle_ids: [] as string[],
  });

  // 3. Drivers
  const [drivers, setDrivers] = useState<any[]>([]);
  const [driverForm, setDriverForm] = useState({
    first_name: '',
    last_name: '',
    phone: '',
    license_number: '',
    license_expiry: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
    rfid_tag: '',
  });

  // 4. Users / Accounts
  const [users, setUsers] = useState<any[]>([]);
  const [userForm, setUserForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    password: '',
    role: 'driver',
  });

  // 5. Archive & Driver App
  const [archiveInfo, setArchiveInfo] = useState<any>(null);
  const [archiveDays, setArchiveDays] = useState('90');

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
      if (!id) return 'Non assigné';
      const v = vehiclesList.find((x) => x.vehicleId === id);
      return v ? v.name : id.slice(0, 8);
    },
    [vehiclesList],
  );

  useEffect(() => {
    if (vehiclesList.length > 0) {
      const firstId = vehiclesList[0].vehicleId;
      setTaskForm((f) => (f.vehicle_id ? f : { ...f, vehicle_id: firstId }));
      setEpodForm((f) => (f.vehicle_id ? f : { ...f, vehicle_id: firstId }));
    }
  }, [vehiclesList]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const loadTasks = useCallback(async () => {
    const [rt, ra] = await Promise.all([
      fetch(`${apiUrl}/api/v1/fleet-tools/tasks`, { headers: authHeaders() }),
      fetch(`${apiUrl}/api/v1/assignments`, { headers: authHeaders() }),
    ]);
    if (rt.ok) {
      const d = await rt.json();
      setTasks(Array.isArray(d) ? d : []);
    }
    if (ra.ok) {
      const d = await ra.json();
      setAssignments(Array.isArray(d) ? d : []);
    }
  }, [apiUrl, authHeaders]);

  const loadEpodAndPortals = useCallback(async () => {
    const [re, rp] = await Promise.all([
      fetch(`${apiUrl}/api/v1/fleet-intel/epod`, { headers: authHeaders() }),
      fetch(`${apiUrl}/api/v1/fleet-intel/portals`, { headers: authHeaders() }),
    ]);
    if (re.ok) {
      const d = await re.json();
      setEpods(Array.isArray(d) ? d : []);
    }
    if (rp.ok) {
      const d = await rp.json();
      setPortals(Array.isArray(d?.portals) ? d.portals : Array.isArray(d) ? d : []);
    }
  }, [apiUrl, authHeaders]);

  const loadDrivers = useCallback(async () => {
    const r = await fetch(`${apiUrl}/api/v1/drivers`, { headers: authHeaders() });
    if (r.ok) {
      const d = await r.json();
      setDrivers(Array.isArray(d) ? d : []);
    }
  }, [apiUrl, authHeaders]);

  const loadUsers = useCallback(async () => {
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/users`, { headers: authHeaders() });
    if (r.ok) {
      const d = await r.json();
      setUsers(Array.isArray(d) ? d : []);
    }
  }, [apiUrl, authHeaders]);

  const loadArchive = useCallback(async () => {
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/archive`, { headers: authHeaders() });
    if (r.ok) {
      setArchiveInfo(await r.json());
    }
  }, [apiUrl, authHeaders]);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([loadTasks(), loadEpodAndPortals(), loadDrivers(), loadUsers(), loadArchive()]);
    } finally {
      setLoading(false);
    }
  }, [loadTasks, loadEpodAndPortals, loadDrivers, loadUsers, loadArchive]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  // ── Actions ───────────────────────────────────────────────────────────────
  const createTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskForm.title.trim()) return showToast('Titre de mission requis.');
    const r = await fetch(`${apiUrl}/api/v1/fleet-tools/tasks`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        vehicle_id: taskForm.vehicle_id || null,
        title: taskForm.title.trim(),
        destination: taskForm.destination.trim() || null,
        priority: taskForm.priority,
        due_date: taskForm.due_date || null,
        notes: taskForm.notes.trim() || null,
      }),
    });
    if (r.ok) {
      showToast('Mission créée et dispatchée.');
      setTaskForm((f) => ({ ...f, title: '', destination: '', notes: '' }));
      await loadTasks();
    } else {
      showToast('Erreur lors de la création de la mission.');
    }
  };

  const updateTaskStatus = async (id: string, status: string) => {
    const r = await fetch(`${apiUrl}/api/v1/fleet-tools/tasks/${id}/status`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({ status }),
    });
    if (r.ok) {
      showToast(`Statut mis à jour : ${status === 'completed' ? 'Livrée' : 'En cours'}.`);
      await loadTasks();
    }
  };

  const deleteTask = async (id: string) => {
    const r = await fetch(`${apiUrl}/api/v1/fleet-tools/tasks/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (r.ok) {
      showToast('Mission supprimée.');
      await loadTasks();
    }
  };

  const createEpod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!epodForm.recipient_name.trim()) return showToast('Nom du destinataire requis.');
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/epod`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        vehicle_id: epodForm.vehicle_id || null,
        recipient_name: epodForm.recipient_name.trim(),
        delivery_address: epodForm.delivery_address.trim() || null,
        notes: epodForm.notes.trim() || null,
        status: epodForm.status,
      }),
    });
    if (r.ok) {
      showToast('Bon de livraison e-POD enregistré.');
      setEpodForm((f) => ({ ...f, recipient_name: '', delivery_address: '', notes: '' }));
      await loadEpodAndPortals();
    } else {
      showToast('Erreur lors de l’enregistrement e-POD.');
    }
  };

  const deleteEpod = async (id: string) => {
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/epod/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (r.ok) {
      showToast('Preuve e-POD supprimée.');
      await loadEpodAndPortals();
    }
  };

  const printEpodReceipt = (pod: any) => {
    const w = window.open('', '_blank', 'width=800,height=700');
    if (!w) return;
    w.document.write(`<!doctype html><html><head><title>Bon de Livraison e-POD</title>
      <style>body{font-family:Inter,system-ui,sans-serif;padding:32px;color:#0f172a;font-size:13px}h1{font-size:20px;margin:0 0 6px}.box{border:1px solid #cbd5e1;border-radius:8px;padding:16px;margin-top:16px}img{max-width:260px;max-height:140px;border:1px solid #e2e8f0;border-radius:6px;margin-top:8px}</style>
      </head><body>
      <h1>SFTMGPS — Preuve de Livraison (e-POD)</h1>
      <p style="color:#64748b">Référence : ${pod.id} • Date : ${new Date(pod.created_at || Date.now()).toLocaleString('fr-FR')}</p>
      <div class="box">
        <p><strong>Destinataire :</strong> ${pod.recipient_name || '—'}</p>
        <p><strong>Véhicule :</strong> ${pod.vehicle_name || vehicleName(pod.vehicle_id)}</p>
        <p><strong>Adresse :</strong> ${pod.delivery_address || '—'}</p>
        <p><strong>Statut :</strong> ${pod.status || 'Livré'}</p>
        <p><strong>Observations :</strong> ${pod.notes || 'Aucune'}</p>
        ${pod.signature_data ? `<p><strong>Signature électronique :</strong><br/><img src="${pod.signature_data}" alt="Signature" /></p>` : ''}
      </div>
      <script>window.onload=()=>window.print()</script></body></html>`);
    w.document.close();
  };

  const createPortal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!portalForm.client_name.trim()) return showToast('Nom du client requis.');
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/portals`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        client_name: portalForm.client_name.trim(),
        vehicle_ids: portalForm.vehicle_ids.length ? portalForm.vehicle_ids : vehiclesList.map((v) => v.vehicleId),
      }),
    });
    if (r.ok) {
      showToast('Portail client B2B généré.');
      setPortalForm({ client_name: '', vehicle_ids: [] });
      await loadEpodAndPortals();
    }
  };

  const deletePortal = async (id: string) => {
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/portals/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (r.ok) {
      showToast('Portail client révoqué.');
      await loadEpodAndPortals();
    }
  };

  const copyPortalLink = (token: string) => {
    const url = `${window.location.origin}/portal/${token}`;
    navigator.clipboard?.writeText(url);
    showToast('Lien portail copié dans le presse-papiers.');
  };

  const createDriver = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!driverForm.license_number.trim()) return showToast('Numéro de permis requis.');
    const r = await fetch(`${apiUrl}/api/v1/drivers`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        first_name: driverForm.first_name.trim() || undefined,
        last_name: driverForm.last_name.trim() || undefined,
        phone: driverForm.phone.trim() || undefined,
        license_number: driverForm.license_number.trim(),
        license_expiry: driverForm.license_expiry || undefined,
      }),
    });
    if (r.ok) {
      const created = await r.json();
      if (driverForm.rfid_tag.trim() && created?.id) {
        await fetch(`${apiUrl}/api/v1/fleet-tools/drivers/${created.id}/rfid`, {
          method: 'PUT',
          headers: authHeaders(),
          body: JSON.stringify({ rfid_tag: driverForm.rfid_tag.trim() }),
        });
      }
      showToast('Chauffeur ajouté au registre.');
      setDriverForm({
        first_name: '',
        last_name: '',
        phone: '',
        license_number: '',
        license_expiry: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
        rfid_tag: '',
      });
      await loadDrivers();
    } else {
      showToast('Erreur lors de l’ajout du chauffeur.');
    }
  };

  const deleteDriver = async (id: string) => {
    const r = await fetch(`${apiUrl}/api/v1/drivers/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (r.ok) {
      showToast('Chauffeur supprimé.');
      await loadDrivers();
    }
  };

  const createUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userForm.email.trim() || !userForm.password.trim()) {
      return showToast('Email et mot de passe requis.');
    }
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/users`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        first_name: userForm.first_name.trim() || 'Opérateur',
        last_name: userForm.last_name.trim() || 'Flotte',
        email: userForm.email.trim(),
        password: userForm.password,
        role: userForm.role,
      }),
    });
    if (r.ok) {
      showToast('Compte utilisateur créé.');
      setUserForm({ first_name: '', last_name: '', email: '', password: '', role: 'driver' });
      await loadUsers();
    } else {
      const err = await r.json().catch(() => ({}));
      showToast(err?.message || 'Erreur lors de la création du compte.');
    }
  };

  const deleteUser = async (id: string) => {
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/users/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (r.ok) {
      showToast('Compte supprimé.');
      await loadUsers();
    }
  };

  const runArchive = async () => {
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/archive`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ retention_days: Number(archiveDays) || 90 }),
    });
    if (r.ok) {
      showToast('Archivage exécuté avec succès.');
      await loadArchive();
    } else {
      showToast('Erreur lors de l’archivage.');
    }
  };

  const pendingTasks = tasks.filter((t) => t.status === 'pending').length;
  const activeTasks = tasks.filter((t) => t.status === 'in_progress').length;
  const doneTasks = tasks.filter((t) => t.status === 'completed').length;

  const navItems: { id: MissionsCenterTab; label: string; desc: string; icon: any; badge?: number }[] = [
    { id: 'assignments', label: 'Missions & Dispatch', desc: 'Tournées, priorités, suivi', icon: Briefcase, badge: pendingTasks + activeTasks || undefined },
    { id: 'epod', label: 'e-POD & Portail Client', desc: 'Bons livrés & liens B2B', icon: FileCheck2, badge: epods.length || undefined },
    { id: 'drivers', label: 'Chauffeurs & Permis', desc: 'Conducteurs & badges RFID', icon: Users, badge: drivers.length || undefined },
    { id: 'users', label: 'Comptes & Accès', desc: 'Identifiants web & mobile', icon: ShieldCheck, badge: users.length || undefined },
    { id: 'archive', label: 'App Chauffeur & Archive', desc: 'APK Android, PWA, rétention', icon: Smartphone },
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
                  <Briefcase className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-[14px] font-semibold text-white leading-tight">Missions & Équipe</h2>
                  <p className="text-[11px] text-slate-400">Dispatch, e-POD & accès</p>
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

          <div className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.06] space-y-2 text-[12px]">
            <div className="flex items-center justify-between text-slate-400">
              <span>Missions ouvertes</span>
              <span className="font-semibold text-white tabular-nums">{pendingTasks + activeTasks}</span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>Preuves e-POD</span>
              <span className="font-semibold text-emerald-400 tabular-nums">{epods.length}</span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>Chauffeurs</span>
              <span className="font-semibold text-slate-100 tabular-nums">{drivers.length}</span>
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
              <span className="text-[12px] text-slate-400 hidden sm:inline">
                Opérations terrain & synchronisation mobile
              </span>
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
            {/* ── TAB 1: MISSIONS & DISPATCH ────────────────────────────── */}
            {activeTab === 'assignments' && (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <KpiCard label="Total missions" value={String(tasks.length)} sub="Ordres de transport créés" />
                  <KpiCard label="En attente" value={String(pendingTasks)} tone={pendingTasks > 0 ? 'warn' : 'neutral'} sub="À démarrer par chauffeur" />
                  <KpiCard label="En cours" value={String(activeTasks)} tone="ok" sub="En transit actuellement" />
                  <KpiCard label="Terminées" value={String(doneTasks)} sub="Livrées et clôturées" />
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                  <div className="xl:col-span-8 bg-[#0f1724] border border-white/[0.07] rounded-xl overflow-hidden">
                    <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
                      <h3 className="text-[13px] font-semibold text-white">Tableau de dispatch des missions</h3>
                      <span className="text-[12px] text-slate-400 tabular-nums">{tasks.length} missions</span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-[12.5px]">
                        <thead className="bg-white/[0.02] text-slate-400 text-[11.5px] border-b border-white/[0.06]">
                          <tr>
                            <th className="px-4 py-2.5 font-medium">Mission</th>
                            <th className="px-4 py-2.5 font-medium">Véhicule</th>
                            <th className="px-4 py-2.5 font-medium">Priorité</th>
                            <th className="px-4 py-2.5 font-medium">Statut</th>
                            <th className="px-4 py-2.5 font-medium text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.05]">
                          {tasks.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                                Aucune mission en cours. Planifiez une tournée dans le formulaire à droite.
                              </td>
                            </tr>
                          ) : (
                            tasks.map((t) => (
                              <tr key={t.id} className="hover:bg-white/[0.02]">
                                <td className="px-4 py-3">
                                  <div className="font-medium text-white">{t.title}</div>
                                  <div className="text-[11.5px] text-slate-400">
                                    {[t.destination, t.due_date ? String(t.due_date).slice(0, 10) : null].filter(Boolean).join(' • ') || '—'}
                                  </div>
                                </td>
                                <td className="px-4 py-3 text-slate-300">{vehicleName(t.vehicle_id)}</td>
                                <td className="px-4 py-3">
                                  <span
                                    className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
                                      t.priority === 'high' || t.priority === 'urgent'
                                        ? 'bg-rose-500/15 text-rose-300'
                                        : t.priority === 'low'
                                          ? 'bg-white/[0.06] text-slate-400'
                                          : 'bg-amber-500/15 text-amber-300'
                                    }`}
                                  >
                                    {t.priority === 'high' || t.priority === 'urgent' ? 'Haute' : t.priority === 'low' ? 'Basse' : 'Normale'}
                                  </span>
                                </td>
                                <td className="px-4 py-3">
                                  <span
                                    className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
                                      t.status === 'completed'
                                        ? 'bg-emerald-500/15 text-emerald-300'
                                        : t.status === 'in_progress'
                                          ? 'bg-sky-500/15 text-sky-300'
                                          : 'bg-white/[0.06] text-slate-300'
                                    }`}
                                  >
                                    {t.status === 'completed' ? 'Terminée' : t.status === 'in_progress' ? 'En cours' : 'En attente'}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-right">
                                  <div className="inline-flex items-center gap-1">
                                    {t.status === 'pending' && (
                                      <button
                                        onClick={() => updateTaskStatus(t.id, 'in_progress')}
                                        className="px-2 py-1 rounded-md bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                                      >
                                        <Play className="w-3 h-3" />
                                        Démarrer
                                      </button>
                                    )}
                                    {t.status !== 'completed' && (
                                      <button
                                        onClick={() => updateTaskStatus(t.id, 'completed')}
                                        className="px-2 py-1 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                                      >
                                        <CheckCircle2 className="w-3 h-3" />
                                        Clôturer
                                      </button>
                                    )}
                                    <button
                                      onClick={() => deleteTask(t.id)}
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

                  <form onSubmit={createTask} className="xl:col-span-4 bg-[#0f1724] border border-white/[0.07] rounded-xl p-4 space-y-3.5">
                    <h3 className="text-[13px] font-semibold text-white">Nouvelle mission de transport</h3>
                    <Field label="Titre de la mission">
                      <input
                        value={taskForm.title}
                        onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                        placeholder="Ex: Livraison Tanger Med #402"
                        className="sftm-input"
                      />
                    </Field>
                    <Field label="Véhicule assigné">
                      <select
                        value={taskForm.vehicle_id}
                        onChange={(e) => setTaskForm({ ...taskForm, vehicle_id: e.target.value })}
                        className="sftm-input"
                      >
                        <option value="" className="bg-[#0f1724]">Non assigné</option>
                        {vehiclesList.map((v) => (
                          <option key={v.vehicleId} value={v.vehicleId} className="bg-[#0f1724]">
                            {v.name}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Destination / Client">
                      <input
                        value={taskForm.destination}
                        onChange={(e) => setTaskForm({ ...taskForm, destination: e.target.value })}
                        placeholder="Zone industrielle Aïn Sebaâ..."
                        className="sftm-input"
                      />
                    </Field>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Priorité">
                        <select
                          value={taskForm.priority}
                          onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value })}
                          className="sftm-input"
                        >
                          <option value="low" className="bg-[#0f1724]">Basse</option>
                          <option value="medium" className="bg-[#0f1724]">Normale</option>
                          <option value="high" className="bg-[#0f1724]">Haute</option>
                        </select>
                      </Field>
                      <Field label="Échéance">
                        <input
                          type="date"
                          value={taskForm.due_date}
                          onChange={(e) => setTaskForm({ ...taskForm, due_date: e.target.value })}
                          className="sftm-input"
                        />
                      </Field>
                    </div>
                    <Field label="Consignes chauffeur">
                      <textarea
                        rows={2}
                        value={taskForm.notes}
                        onChange={(e) => setTaskForm({ ...taskForm, notes: e.target.value })}
                        placeholder="Contact quai, code accès, documents..."
                        className="sftm-input resize-none"
                      />
                    </Field>
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[13px] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Dispatcher la mission
                    </button>
                  </form>
                </div>
              </>
            )}

            {/* ── TAB 2: e-POD & PORTAILS B2B ───────────────────────────── */}
            {activeTab === 'epod' && (
              <>
                <div className="flex items-center justify-between">
                  <div className="inline-flex p-1 rounded-lg bg-white/[0.04] border border-white/[0.07]">
                    <button
                      onClick={() => setEpodSub('epod')}
                      className={`px-3 py-1.5 rounded-md text-[12px] font-medium cursor-pointer ${
                        epodSub === 'epod' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Preuves e-POD ({epods.length})
                    </button>
                    <button
                      onClick={() => setEpodSub('portals')}
                      className={`px-3 py-1.5 rounded-md text-[12px] font-medium cursor-pointer ${
                        epodSub === 'portals' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Portails Clients B2B ({portals.length})
                    </button>
                  </div>
                </div>

                {epodSub === 'epod' ? (
                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                    <div className="xl:col-span-8 bg-[#0f1724] border border-white/[0.07] rounded-xl overflow-hidden">
                      <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
                        <h3 className="text-[13px] font-semibold text-white">Bons de livraison électroniques (e-POD)</h3>
                        <span className="text-[12px] text-slate-400 tabular-nums">{epods.length} reçus</span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-[12.5px]">
                          <thead className="bg-white/[0.02] text-slate-400 text-[11.5px] border-b border-white/[0.06]">
                            <tr>
                              <th className="px-4 py-2.5 font-medium">Destinataire</th>
                              <th className="px-4 py-2.5 font-medium">Véhicule</th>
                              <th className="px-4 py-2.5 font-medium">Signature</th>
                              <th className="px-4 py-2.5 font-medium">Date</th>
                              <th className="px-4 py-2.5 font-medium text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/[0.05]">
                            {epods.length === 0 ? (
                              <tr>
                                <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                                  Aucun bon de livraison e-POD enregistré.
                                </td>
                              </tr>
                            ) : (
                              epods.map((pod) => (
                                <tr key={pod.id} className="hover:bg-white/[0.02]">
                                  <td className="px-4 py-3">
                                    <div className="font-medium text-white">{pod.recipient_name || 'Client'}</div>
                                    <div className="text-[11.5px] text-slate-400 truncate max-w-[220px]">
                                      {pod.delivery_address || pod.notes || '—'}
                                    </div>
                                  </td>
                                  <td className="px-4 py-3 text-slate-300">{pod.vehicle_name || vehicleName(pod.vehicle_id)}</td>
                                  <td className="px-4 py-3">
                                    {pod.signature_data ? (
                                      <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 text-[11px] font-medium">
                                        Signé électroniquement
                                      </span>
                                    ) : (
                                      <span className="text-slate-500 text-[11.5px]">Sans signature</span>
                                    )}
                                  </td>
                                  <td className="px-4 py-3 text-slate-400 tabular-nums">
                                    {String(pod.created_at || '').slice(0, 16).replace('T', ' ')}
                                  </td>
                                  <td className="px-4 py-3 text-right">
                                    <div className="inline-flex items-center gap-1">
                                      <button
                                        onClick={() => printEpodReceipt(pod)}
                                        className="px-2 py-1 rounded-md bg-white/[0.05] hover:bg-white/[0.1] text-slate-200 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                                      >
                                        <Printer className="w-3 h-3" />
                                        PDF
                                      </button>
                                      <button
                                        onClick={() => deleteEpod(pod.id)}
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

                    <form onSubmit={createEpod} className="xl:col-span-4 bg-[#0f1724] border border-white/[0.07] rounded-xl p-4 space-y-3.5">
                      <h3 className="text-[13px] font-semibold text-white">Enregistrer un bon e-POD</h3>
                      <Field label="Véhicule">
                        <select
                          value={epodForm.vehicle_id}
                          onChange={(e) => setEpodForm({ ...epodForm, vehicle_id: e.target.value })}
                          className="sftm-input"
                        >
                          {vehiclesList.map((v) => (
                            <option key={v.vehicleId} value={v.vehicleId} className="bg-[#0f1724]">
                              {v.name}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Nom du destinataire / Client">
                        <input
                          value={epodForm.recipient_name}
                          onChange={(e) => setEpodForm({ ...epodForm, recipient_name: e.target.value })}
                          placeholder="Société ou réceptionnaire"
                          className="sftm-input"
                        />
                      </Field>
                      <Field label="Adresse de livraison">
                        <input
                          value={epodForm.delivery_address}
                          onChange={(e) => setEpodForm({ ...epodForm, delivery_address: e.target.value })}
                          placeholder="Casablanca, Quai 4..."
                          className="sftm-input"
                        />
                      </Field>
                      <Field label="Observations / Réserves">
                        <textarea
                          rows={2}
                          value={epodForm.notes}
                          onChange={(e) => setEpodForm({ ...epodForm, notes: e.target.value })}
                          placeholder="Colis intact, BL n°..."
                          className="sftm-input resize-none"
                        />
                      </Field>
                      <button
                        type="submit"
                        className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[13px] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        Créer le bon e-POD
                      </button>
                    </form>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                    <div className="xl:col-span-8 bg-[#0f1724] border border-white/[0.07] rounded-xl overflow-hidden">
                      <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
                        <h3 className="text-[13px] font-semibold text-white">Portails de suivi client B2B</h3>
                        <span className="text-[12px] text-slate-400">Suivi ETA live + téléchargement e-POD</span>
                      </div>
                      <div className="divide-y divide-white/[0.05]">
                        {portals.length === 0 ? (
                          <div className="p-10 text-center text-slate-400 text-[12.5px]">
                            Aucun portail client créé. Créez un lien dédié pour permettre à vos donneurs d’ordre de suivre leurs livraisons.
                          </div>
                        ) : (
                          portals.map((p) => (
                            <div key={p.id} className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.02]">
                              <div>
                                <div className="text-[13px] font-medium text-white">{p.client_name}</div>
                                <div className="text-[11.5px] text-slate-400 font-mono">
                                  /portal/{p.token}
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <button
                                  onClick={() => copyPortalLink(p.token)}
                                  className="px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-slate-200 text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Copy className="w-3 h-3" />
                                  Copier lien
                                </button>
                                <a
                                  href={`/portal/${p.token}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-300 hover:bg-emerald-500/10"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                                <button
                                  onClick={() => deletePortal(p.id)}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    <form onSubmit={createPortal} className="xl:col-span-4 bg-[#0f1724] border border-white/[0.07] rounded-xl p-4 space-y-3.5">
                      <h3 className="text-[13px] font-semibold text-white">Créer un portail client</h3>
                      <Field label="Nom du client / Donneur d’ordre">
                        <input
                          value={portalForm.client_name}
                          onChange={(e) => setPortalForm({ ...portalForm, client_name: e.target.value })}
                          placeholder="Ex: Marjane Logistique"
                          className="sftm-input"
                        />
                      </Field>
                      <p className="text-[11.5px] text-slate-400">
                        Le client aura un lien sécurisé en lecture seule pour consulter l’ETA en direct et ses bons e-POD.
                      </p>
                      <button
                        type="submit"
                        className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[13px] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Link2 className="w-4 h-4" />
                        Générer le portail B2B
                      </button>
                    </form>
                  </div>
                )}
              </>
            )}

            {/* ── TAB 3: CHAUFFEURS & PERMIS ────────────────────────────── */}
            {activeTab === 'drivers' && (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                <div className="xl:col-span-8 bg-[#0f1724] border border-white/[0.07] rounded-xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
                    <h3 className="text-[13px] font-semibold text-white">Registre des chauffeurs & badges RFID</h3>
                    <span className="text-[12px] text-slate-400 tabular-nums">{drivers.length} conducteurs</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[12.5px]">
                      <thead className="bg-white/[0.02] text-slate-400 text-[11.5px] border-b border-white/[0.06]">
                        <tr>
                          <th className="px-4 py-2.5 font-medium">Chauffeur</th>
                          <th className="px-4 py-2.5 font-medium">N° Permis</th>
                          <th className="px-4 py-2.5 font-medium">Expiration</th>
                          <th className="px-4 py-2.5 font-medium">Badge RFID</th>
                          <th className="px-4 py-2.5 font-medium text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.05]">
                        {drivers.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                              Aucun chauffeur enregistré. Ajoutez un conducteur dans le formulaire à droite.
                            </td>
                          </tr>
                        ) : (
                          drivers.map((d) => (
                            <tr key={d.id} className="hover:bg-white/[0.02]">
                              <td className="px-4 py-3">
                                <div className="font-medium text-white">
                                  {[d.first_name, d.last_name].filter(Boolean).join(' ') || d.name || 'Conducteur'}
                                </div>
                                <div className="text-[11.5px] text-slate-400">{d.phone || '—'}</div>
                              </td>
                              <td className="px-4 py-3 font-mono text-slate-200">{d.license_number || '—'}</td>
                              <td className="px-4 py-3 text-slate-400 tabular-nums">
                                {d.license_expiry ? String(d.license_expiry).slice(0, 10) : '—'}
                              </td>
                              <td className="px-4 py-3 font-mono text-[11.5px] text-emerald-300">
                                {d.rfid_tag || '—'}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <button
                                  onClick={() => deleteDriver(d.id)}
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

                <form onSubmit={createDriver} className="xl:col-span-4 bg-[#0f1724] border border-white/[0.07] rounded-xl p-4 space-y-3.5">
                  <h3 className="text-[13px] font-semibold text-white">Nouveau chauffeur</h3>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Prénom">
                      <input
                        value={driverForm.first_name}
                        onChange={(e) => setDriverForm({ ...driverForm, first_name: e.target.value })}
                        placeholder="Karim"
                        className="sftm-input"
                      />
                    </Field>
                    <Field label="Nom">
                      <input
                        value={driverForm.last_name}
                        onChange={(e) => setDriverForm({ ...driverForm, last_name: e.target.value })}
                        placeholder="Bennani"
                        className="sftm-input"
                      />
                    </Field>
                  </div>
                  <Field label="Téléphone">
                    <input
                      value={driverForm.phone}
                      onChange={(e) => setDriverForm({ ...driverForm, phone: e.target.value })}
                      placeholder="+212 6..."
                      className="sftm-input"
                    />
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="N° Permis">
                      <input
                        value={driverForm.license_number}
                        onChange={(e) => setDriverForm({ ...driverForm, license_number: e.target.value })}
                        placeholder="C-482910"
                        className="sftm-input"
                      />
                    </Field>
                    <Field label="Expiration permis">
                      <input
                        type="date"
                        value={driverForm.license_expiry}
                        onChange={(e) => setDriverForm({ ...driverForm, license_expiry: e.target.value })}
                        className="sftm-input"
                      />
                    </Field>
                  </div>
                  <Field label="Badge iButton / RFID (optionnel)">
                    <input
                      value={driverForm.rfid_tag}
                      onChange={(e) => setDriverForm({ ...driverForm, rfid_tag: e.target.value })}
                      placeholder="01A4F9..."
                      className="sftm-input font-mono"
                    />
                  </Field>
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[13px] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Ajouter le chauffeur
                  </button>
                </form>
              </div>
            )}

            {/* ── TAB 4: COMPTES & ACCÈS ────────────────────────────────── */}
            {activeTab === 'users' && (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                <div className="xl:col-span-8 bg-[#0f1724] border border-white/[0.07] rounded-xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
                    <h3 className="text-[13px] font-semibold text-white">Utilisateurs & accès application</h3>
                    <span className="text-[12px] text-slate-400 tabular-nums">{users.length} comptes</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[12.5px]">
                      <thead className="bg-white/[0.02] text-slate-400 text-[11.5px] border-b border-white/[0.06]">
                        <tr>
                          <th className="px-4 py-2.5 font-medium">Nom</th>
                          <th className="px-4 py-2.5 font-medium">Email</th>
                          <th className="px-4 py-2.5 font-medium">Rôle</th>
                          <th className="px-4 py-2.5 font-medium text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.05]">
                        {users.map((u) => (
                          <tr key={u.id} className="hover:bg-white/[0.02]">
                            <td className="px-4 py-3 font-medium text-white">
                              {[u.first_name, u.last_name].filter(Boolean).join(' ') || 'Utilisateur'}
                            </td>
                            <td className="px-4 py-3 text-slate-300">{u.email}</td>
                            <td className="px-4 py-3">
                              <span className="px-2 py-0.5 rounded-md bg-white/[0.06] text-slate-200 text-[11px] font-medium">
                                {u.role || 'user'}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                onClick={() => deleteUser(u.id)}
                                className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <form onSubmit={createUser} className="xl:col-span-4 bg-[#0f1724] border border-white/[0.07] rounded-xl p-4 space-y-3.5">
                  <h3 className="text-[13px] font-semibold text-white">Créer un accès chauffeur / opérateur</h3>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Prénom">
                      <input
                        value={userForm.first_name}
                        onChange={(e) => setUserForm({ ...userForm, first_name: e.target.value })}
                        className="sftm-input"
                      />
                    </Field>
                    <Field label="Nom">
                      <input
                        value={userForm.last_name}
                        onChange={(e) => setUserForm({ ...userForm, last_name: e.target.value })}
                        className="sftm-input"
                      />
                    </Field>
                  </div>
                  <Field label="Email de connexion">
                    <input
                      type="email"
                      value={userForm.email}
                      onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                      placeholder="chauffeur@entreprise.ma"
                      className="sftm-input"
                    />
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Mot de passe">
                      <input
                        type="password"
                        value={userForm.password}
                        onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                        placeholder="Min. 6 car."
                        className="sftm-input"
                      />
                    </Field>
                    <Field label="Rôle">
                      <select
                        value={userForm.role}
                        onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}
                        className="sftm-input"
                      >
                        <option value="driver" className="bg-[#0f1724]">Chauffeur (App)</option>
                        <option value="dispatcher" className="bg-[#0f1724]">Exploitant</option>
                        <option value="viewer" className="bg-[#0f1724]">Lecteur</option>
                        <option value="admin" className="bg-[#0f1724]">Administrateur</option>
                      </select>
                    </Field>
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[13px] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Créer l’accès
                  </button>
                </form>
              </div>
            )}

            {/* ── TAB 5: APP CHAUFFEUR & ARCHIVE ────────────────────────── */}
            {activeTab === 'archive' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="bg-[#0f1724] border border-white/[0.07] rounded-xl p-5 space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                      <Smartphone className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-[14px] font-semibold text-white">Application Chauffeur SFTM-Driver</h3>
                      <p className="text-[12px] text-slate-400">Android APK natif + Web App PWA (Mode hors-ligne & e-POD)</p>
                    </div>
                  </div>
                  <ul className="space-y-2 text-[12.5px] text-slate-300">
                    <li>• Réception des missions en direct et signature électronique e-POD</li>
                    <li>• Contrôle DVIR avant départ + bouton SOS urgence géolocalisé</li>
                    <li>• File hors-ligne automatique en cas de perte réseau 4G</li>
                  </ul>
                  <div className="flex flex-wrap gap-2.5 pt-2">
                    <a
                      href="/download/driver-apk"
                      className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[13px] font-medium inline-flex items-center gap-2"
                    >
                      <Download className="w-4 h-4" />
                      Télécharger SFTM-Driver.apk
                    </a>
                    <a
                      href="/driver"
                      target="_blank"
                      rel="noreferrer"
                      className="px-4 py-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-slate-200 text-[13px] font-medium inline-flex items-center gap-2"
                    >
                      <ExternalLink className="w-4 h-4" />
                      Ouvrir l’interface /driver
                    </a>
                  </div>
                </div>

                <div className="bg-[#0f1724] border border-white/[0.07] rounded-xl p-5 space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-white/[0.05] border border-white/[0.08] flex items-center justify-center text-slate-300">
                      <Archive className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-[14px] font-semibold text-white">Archivage télémétrique & rétention</h3>
                      <p className="text-[12px] text-slate-400">Compression de l’historique GPS TimescaleDB</p>
                    </div>
                  </div>
                  <div className="p-3.5 rounded-lg bg-white/[0.025] border border-white/[0.06] flex items-center justify-between">
                    <span className="text-[12.5px] text-slate-400">Points GPS stockés</span>
                    <span className="text-[18px] font-semibold text-white tabular-nums">
                      {Number(archiveInfo?.totalPoints || 0).toLocaleString('fr-FR')}
                    </span>
                  </div>
                  <div className="flex items-end gap-3">
                    <div className="flex-1">
                      <Field label="Conserver les données récentes (jours)">
                        <input
                          type="number"
                          value={archiveDays}
                          onChange={(e) => setArchiveDays(e.target.value)}
                          className="sftm-input tabular-nums"
                        />
                      </Field>
                    </div>
                    <button
                      onClick={runArchive}
                      className="px-4 py-2 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] border border-white/[0.1] text-white text-[12.5px] font-medium cursor-pointer"
                    >
                      Archiver maintenant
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
