'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Map as MapIcon,
  Users,
  Navigation,
  Settings,
  Sliders,
  FileText,
  Search,
  Download,
  Plus,
  UserPlus,
  Radio,
  LogIn,
  Edit3,
  Ban,
  PlayCircle,
  Trash2,
  X,
  CheckCircle2,
  RefreshCw,
  Cpu,
  MemoryStick,
  HardDrive,
  Zap,
  ShieldCheck,
  Eye,
  EyeOff,
} from 'lucide-react';
import { ALL_SFTM_MODULES } from '../../components/sftm-settings-center';

type AdminTab = 'clients' | 'objects' | 'settings' | 'management' | 'logs';

export default function SuperAdminPanelPage() {
  const router = useRouter();
  const [tab, setTab] = useState<AdminTab>('clients');
  const [me, setMe] = useState<any>(null);
  const [treeData, setTreeData] = useState<any>(null);
  const [objects, setObjects] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [health, setHealth] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  // Filters matching GPSWOX Admin Clients bar
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'with_devices' | 'active' | 'suspended' | 'soon'>('all');
  const [managerFilter, setManagerFilter] = useState('');
  const [showAddMenu, setShowAddMenu] = useState(false);

  // Modals
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [showAddDeviceModal, setShowAddDeviceModal] = useState(false);
  const [editingAccount, setEditingAccount] = useState<any>(null);

  // Add User Form
  const [userForm, setUserForm] = useState({
    name: '',
    email: '',
    password: '',
    account_type: 'client' as 'reseller' | 'sub_reseller' | 'client',
    parent_tenant_id: '',
    plan_name: 'Standard',
    max_devices: 15,
    max_sub_accounts: 20,
    duration_days: 30,
    auto_suspend: true,
    contact_phone: '',
    billing_notes: 'Paiement manuel (Hors-ligne)',
  });

  // Add Device Form
  const [deviceForm, setDeviceForm] = useState({
    tenant_id: '',
    name: '',
    license_plate: '',
    imei: '',
    model: 'Teltonika FMB920',
    sim_number: '',
    type: 'car',
  });

  // Edit User Form
  const [editForm, setEditForm] = useState({
    max_devices: 15,
    max_sub_accounts: 20,
    expires_at: '',
    auto_suspend: true,
    billing_notes: '',
    enforced_hidden_modules: [] as string[],
  });

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const authHeaders = () => ({
    'Content-Type': 'application/json',
    Authorization: `Bearer ${localStorage.getItem('access_token') || ''}`,
  });

  const loadAll = useCallback(async () => {
    const token = localStorage.getItem('access_token');
    if (!token) {
      router.push('/login');
      return;
    }
    setLoading(true);
    try {
      const h = { Authorization: `Bearer ${token}` };
      const meRes = await fetch('/api/v1/fleet-tools/me-context', { headers: h });
      if (meRes.status === 401) {
        router.push('/login');
        return;
      }
      if (meRes.ok) {
        const meJson = await meRes.json();
        setMe(meJson);
        if (meJson.isClient) {
          router.push('/dashboard/tracking');
          return;
        }
        const [treeRes, objRes, logsRes, healthRes] = await Promise.all([
          fetch('/api/v1/fleet-tools/resellers/tree', { headers: h }),
          fetch('/api/v1/fleet-tools/admin/objects', { headers: h }),
          fetch('/api/v1/fleet-tools/admin/logs', { headers: h }),
          meJson.isSuperAdmin
            ? fetch('/api/v1/fleet-tools/system-health', { headers: h })
            : Promise.resolve(null),
        ]);
        if (treeRes.ok) setTreeData(await treeRes.json());
        if (objRes.ok) setObjects(await objRes.json());
        if (logsRes.ok) setLogs(await logsRes.json());
        if (healthRes && healthRes.ok) setHealth(await healthRes.json());
      }
    } catch {}
    setLoading(false);
  }, [router]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const accounts: any[] = treeData?.accounts || [];
  const managersList = accounts.filter((a) => a.account_type !== 'client');

  const filteredAccounts = accounts.filter((a) => {
    if (statusFilter === 'with_devices' && Number(a.used_devices || 0) <= 0) return false;
    if (statusFilter === 'active' && a.billing_status !== 'active') return false;
    if (statusFilter === 'suspended' && a.billing_status !== 'suspended') return false;
    if (statusFilter === 'soon') {
      const ms = a.expires_at ? new Date(a.expires_at).getTime() - Date.now() : Infinity;
      if (a.billing_status !== 'active' || ms < 0 || ms > 7 * 86400 * 1000) return false;
    }
    if (managerFilter && a.parent_tenant_id !== managerFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = `${a.name || ''} ${a.admin_email || ''} ${a.parent_name || ''} ${a.contact_phone || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const onlineObjects = objects.filter((o) => o.online).length;
  const offlineObjects = Math.max(0, objects.length - onlineObjects);

  const handleImpersonate = async (acc: any) => {
    try {
      const r = await fetch(`/api/v1/fleet-tools/admin/impersonate/${acc.id}`, {
        method: 'POST',
        headers: authHeaders(),
      });
      const j = await r.json();
      if (!r.ok) return notify(j.message || 'Impossible de se connecter en tant que ce client.');
      // Preserve admin token so we can return with 1 click!
      const currentToken = localStorage.getItem('access_token');
      if (currentToken && !localStorage.getItem('sftm_admin_return_token')) {
        localStorage.setItem('sftm_admin_return_token', currentToken);
      }
      localStorage.setItem('sftm_impersonating_name', `${acc.name} (${acc.admin_email})`);
      localStorage.setItem('access_token', j.accessToken);
      router.push('/dashboard/tracking');
    } catch {
      notify('Erreur lors de la connexion client.');
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await fetch('/api/v1/fleet-tools/resellers/create', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(userForm),
    });
    const j = await r.json().catch(() => ({}));
    if (r.ok) {
      notify(`Compte « ${userForm.name} » créé avec succès !`);
      setShowAddUserModal(false);
      setUserForm({ ...userForm, name: '', email: '', password: '', contact_phone: '' });
      loadAll();
    } else {
      notify(j.message || 'Erreur lors de la création.');
    }
  };

  const handleCreateDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await fetch('/api/v1/fleet-tools/admin/devices', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(deviceForm),
    });
    const j = await r.json().catch(() => ({}));
    if (r.ok) {
      notify(`Appareil « ${deviceForm.name} » (${deviceForm.imei}) ajouté !`);
      setShowAddDeviceModal(false);
      setDeviceForm({ ...deviceForm, name: '', license_plate: '', imei: '', sim_number: '' });
      loadAll();
    } else {
      notify(j.message || "Erreur lors de l'ajout de l'appareil.");
    }
  };

  const openEditModal = (acc: any) => {
    setEditingAccount(acc);
    setEditForm({
      max_devices: Number(acc.max_devices || 15),
      max_sub_accounts: Number(acc.max_sub_accounts || 20),
      expires_at: acc.expires_at ? new Date(acc.expires_at).toISOString().slice(0, 16) : '',
      auto_suspend: acc.auto_suspend !== false,
      billing_notes: acc.billing_notes || '',
      enforced_hidden_modules: Array.isArray(acc.enforced_hidden_modules) ? acc.enforced_hidden_modules : [],
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAccount) return;
    const r = await fetch(`/api/v1/fleet-tools/resellers/${editingAccount.id}`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify(editForm),
    });
    if (r.ok) {
      notify(`Compte « ${editingAccount.name} » mis à jour !`);
      setEditingAccount(null);
      loadAll();
    }
  };

  const exportClientsCsv = () => {
    const header = 'Status,Role,Company,Email,Manager,Devices,DevicesLimit,ExpirationDate,LastLogin';
    const rows = filteredAccounts.map((a) =>
      [
        a.billing_status,
        a.account_type,
        JSON.stringify(a.name || ''),
        JSON.stringify(a.admin_email || ''),
        JSON.stringify(a.parent_name || ''),
        a.used_devices,
        a.max_devices,
        a.expires_at || '',
        a.last_login_at || '',
      ].join(','),
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sftmgps-clients-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const fmtDateTime = (iso?: string | null) => {
    if (!iso) return '—';
    try {
      const d = new Date(iso);
      return `${d.toISOString().slice(0, 10)} ${d.toTimeString().slice(0, 8)}`;
    } catch {
      return iso;
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F2EC] text-[#16263B] flex flex-col md:flex-row">
      {/* ─── TOPOGRAPHIQUE PRUSSIAN NAVY ADMIN SIDEBAR ─── */}
      <aside className="md:w-64 bg-[#16263B] text-[#E8EEF5] border-b md:border-b-0 md:border-r border-[#0E1A2A] flex flex-col shrink-0">
        <div className="p-4 border-b border-white/[0.1] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#FFFFFF] flex items-center justify-center text-[#16263B]">
              <Radio className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-[#FFFFFF]">SFTMGPS</span>
                <span className="text-[11px] font-medium px-1.5 py-0.5 rounded bg-[#213652] text-[#CBD8E6]">
                  {me?.isSuperAdmin ? 'Super Admin' : 'Revendeur'}
                </span>
              </div>
              <p className="text-xs text-[#9BB0C7]">Administration SaaS</p>
            </div>
          </div>
        </div>

        <nav className="p-3 flex md:flex-col gap-1 overflow-x-auto md:overflow-visible flex-1">
          <Link
            href="/dashboard/tracking"
            className="px-3 py-2 rounded-lg text-xs font-medium text-[#a1a1a6] hover:text-[#ededed] hover:bg-white/[0.04] flex items-center gap-2.5 shrink-0 transition-colors"
          >
            <MapIcon className="w-4 h-4 text-[#85858b]" strokeWidth={1.5} />
            <span>Carte en direct</span>
          </Link>

          <button
            type="button"
            onClick={() => setTab('clients')}
            className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center justify-between gap-2 shrink-0 cursor-pointer transition-colors ${
              tab === 'clients'
                ? 'bg-[#232325] border border-white/[0.12] text-[#ededed]'
                : 'text-[#85858b] hover:text-[#ededed] hover:bg-white/[0.04] border border-transparent'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Users className={`w-4 h-4 ${tab === 'clients' ? 'text-[#10b981]' : 'text-[#85858b]'}`} strokeWidth={1.5} /> Clients et revendeurs
            </span>
            <span className="text-xs font-mono tabular-nums text-[#a1a1a6]">
              {accounts.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTab('objects')}
            className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center justify-between gap-2 shrink-0 cursor-pointer transition-colors ${
              tab === 'objects'
                ? 'bg-[#232325] border border-white/[0.12] text-[#ededed]'
                : 'text-[#85858b] hover:text-[#ededed] hover:bg-white/[0.04] border border-transparent'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Navigation className={`w-4 h-4 ${tab === 'objects' ? 'text-[#10b981]' : 'text-[#85858b]'}`} strokeWidth={1.5} /> Boîtiers GPS
            </span>
            <span className="flex items-center gap-1.5 text-xs font-mono tabular-nums">
              <span className="text-[#10b981]">{onlineObjects}</span>
              <span className="text-[#85858b]">/ {offlineObjects}</span>
            </span>
          </button>

          {me?.isSuperAdmin && (
            <>
              <button
                type="button"
                onClick={() => setTab('settings')}
                className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2.5 shrink-0 cursor-pointer transition-colors ${
                  tab === 'settings'
                    ? 'bg-[#232325] border border-white/[0.12] text-[#ededed]'
                    : 'text-[#85858b] hover:text-[#ededed] hover:bg-white/[0.04] border border-transparent'
                }`}
              >
                <Settings className={`w-4 h-4 ${tab === 'settings' ? 'text-[#10b981]' : 'text-[#85858b]'}`} strokeWidth={1.5} /> Paramètres serveur
              </button>

              <button
                type="button"
                onClick={() => setTab('management')}
                className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2.5 shrink-0 cursor-pointer transition-colors ${
                  tab === 'management'
                    ? 'bg-[#232325] border border-white/[0.12] text-[#ededed]'
                    : 'text-[#85858b] hover:text-[#ededed] hover:bg-white/[0.04] border border-transparent'
                }`}
              >
                <Sliders className={`w-4 h-4 ${tab === 'management' ? 'text-[#10b981]' : 'text-[#85858b]'}`} strokeWidth={1.5} /> Ressources serveur
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setTab('logs')}
            className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2.5 shrink-0 cursor-pointer transition-colors ${
              tab === 'logs'
                ? 'bg-[#232325] border border-white/[0.12] text-[#ededed]'
                : 'text-[#85858b] hover:text-[#ededed] hover:bg-white/[0.04] border border-transparent'
            }`}
          >
            <FileText className={`w-4 h-4 ${tab === 'logs' ? 'text-[#10b981]' : 'text-[#85858b]'}`} strokeWidth={1.5} /> Journaux et connexions
          </button>
        </nav>

        <div className="p-4 border-t border-white/[0.08] hidden md:block space-y-1">
          <p className="text-xs font-medium text-[#ededed] truncate">{me?.email || '—'}</p>
          <p className="text-xs text-[#85858b]">
            SFTMGPS Telematics
          </p>
        </div>
      </aside>

      {/* ─── MAIN ADMIN WORKSPACE ─── */}
      <main className="flex-1 flex flex-col min-w-0 sftm-topo-surface bg-[#F4F2EC]">
        {/* Top Header */}
        <header className="px-6 py-4 border-b border-[#DBD8CE] bg-[#FFFFFF] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#10b981]" strokeWidth={1.5} />
            <h1 className="text-base font-medium text-[#ededed]">
              {tab === 'clients' && 'Clients, revendeurs et sous-revendeurs'}
              {tab === 'objects' && 'Boîtiers et appareils GPS'}
              {tab === 'settings' && 'Paramètres serveur et politique SaaS'}
              {tab === 'management' && 'Ressources serveur (CPU, RAM, stockage)'}
              {tab === 'logs' && 'Journaux d’activité et connexions'}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            {toast && (
              <span className="px-3 py-1.5 rounded-lg bg-[#19191b] border border-[#10b981]/40 text-[#ededed] text-xs font-medium flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#10b981]" strokeWidth={1.5} /> {toast}
              </span>
            )}
            <button
              type="button"
              onClick={loadAll}
              className="w-8 h-8 rounded-lg bg-[#19191b] hover:bg-[#232325] border border-white/[0.08] text-[#a1a1a6] hover:text-[#ededed] flex items-center justify-center cursor-pointer transition-colors"
              title="Actualiser"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} strokeWidth={1.5} />
            </button>
          </div>
        </header>

        <div className="flex-1 p-6 overflow-y-auto space-y-4">
          {/* ─── TAB 1: CLIENTS & RESELLERS ─── */}
          {tab === 'clients' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2 flex-1">
                  <div className="relative min-w-[220px] flex-1 max-w-xs">
                    <Search className="w-4 h-4 text-[#85858b] absolute left-3 top-2.5" strokeWidth={1.5} />
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Rechercher un compte"
                      className="w-full bg-[#19191b] border border-white/[0.08] rounded-lg pl-9 pr-3 py-2 text-xs text-[#ededed] placeholder-[#85858b] focus:border-[#10b981] focus:outline-none"
                    />
                  </div>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as any)}
                    className="bg-[#19191b] border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-slate-200"
                  >
                    <option value="all">Tous les comptes</option>
                    <option value="with_devices">With devices</option>
                    <option value="active">Active</option>
                    <option value="soon">Expire &lt; 7 jours</option>
                    <option value="suspended">Suspended</option>
                  </select>
                  <select
                    value={managerFilter}
                    onChange={(e) => setManagerFilter(e.target.value)}
                    className="bg-[#19191b] border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-slate-200"
                  >
                    <option value="">Select manager...</option>
                    {me && <option value={me.tenantId}>{me.tenantName} (Moi)</option>}
                    {managersList.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.account_type})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2 relative">
                  <button
                    type="button"
                    onClick={exportClientsCsv}
                    className="p-2.5 rounded-xl bg-[#19191b] hover:bg-white/[0.08] border border-white/[0.1] text-slate-300 cursor-pointer"
                    title="Exporter CSV"
                  >
                    <Download className="w-4 h-4" />
                  </button>

                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowAddMenu((v) => !v)}
                      className="px-3.5 py-2 rounded-xl bg-[#10b981] text-slate-950 font-semibold text-xs flex items-center gap-1.5 cursor-pointer shadow-lg"
                    >
                      <Plus className="w-4 h-4" /> Nouveau
                    </button>
                    {showAddMenu && (
                      <div className="absolute right-0 mt-2 w-48 rounded-2xl bg-[#0d172b] border border-white/[0.12] shadow-2xl py-1.5 z-50">
                        <button
                          type="button"
                          onClick={() => {
                            setShowAddMenu(false);
                            setShowAddUserModal(true);
                          }}
                          className="w-full px-3.5 py-2.5 text-left text-xs font-bold text-slate-100 hover:bg-emerald-500/15 flex items-center gap-2 cursor-pointer"
                        >
                          <UserPlus className="w-4 h-4 text-emerald-400" /> Add new user
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowAddMenu(false);
                            setShowAddDeviceModal(true);
                          }}
                          className="w-full px-3.5 py-2.5 text-left text-xs font-bold text-slate-100 hover:bg-cyan-500/15 flex items-center gap-2 cursor-pointer"
                        >
                          <Navigation className="w-4 h-4 text-cyan-400" /> Add new device
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Clients Table */}
              <div className="rounded-2xl bg-[#081020] border border-white/[0.08] overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#141415] text-[10px] uppercase text-slate-400 border-b border-white/[0.08]">
                    <tr>
                      <th className="px-4 py-3">Active</th>
                      <th className="px-4 py-3">Email &amp; Société</th>
                      <th className="px-4 py-3">Manager</th>
                      <th className="px-4 py-3">Devices</th>
                      <th className="px-4 py-3">Devices limit</th>
                      <th className="px-4 py-3">Expiration date</th>
                      <th className="px-4 py-3">Last login</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {filteredAccounts.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-4 py-10 text-center text-slate-400">
                          Aucun client / revendeur trouvé. Cliquez sur <strong>+ Nouveau → Add new user</strong>.
                        </td>
                      </tr>
                    ) : (
                      filteredAccounts.map((acc) => {
                        const isSuspended = acc.billing_status === 'suspended';
                        return (
                          <tr key={acc.id} className="hover:bg-white/[0.02]">
                            <td className="px-4 py-3">
                              <span
                                className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold ${
                                  isSuspended
                                    ? 'bg-rose-500/20 text-rose-300'
                                    : 'bg-emerald-500/20 text-emerald-300'
                                }`}
                              >
                                {isSuspended ? 'Suspended' : 'Active'}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <div className="font-bold text-white">{acc.admin_email || '—'}</div>
                              <div className="text-[10px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                                <span>{acc.name}</span>
                                <span className="px-1.5 py-0.2 rounded bg-white/[0.07] text-cyan-300 font-bold uppercase text-[9px]">
                                  {acc.account_type}
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-slate-300">{acc.parent_name || '—'}</td>
                            <td className="px-4 py-3 font-mono font-bold text-cyan-300">{acc.used_devices}</td>
                            <td className="px-4 py-3 font-mono font-bold text-white">{acc.max_devices}</td>
                            <td className="px-4 py-3 font-mono text-slate-300">{fmtDateTime(acc.expires_at)}</td>
                            <td className="px-4 py-3 font-mono text-slate-400">{fmtDateTime(acc.last_login_at)}</td>
                            <td className="px-4 py-3">
                              <div className="flex items-center justify-end gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleImpersonate(acc)}
                                  title="Login as (Se connecter au compte)"
                                  className="px-2 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/30 text-cyan-200 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                                >
                                  <LogIn className="w-3 h-3" /> Login
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEditModal(acc)}
                                  title="Modifier quotas, date & permissions modules"
                                  className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-slate-200 cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const r = await fetch(`/api/v1/fleet-tools/resellers/${acc.id}/renew`, {
                                      method: 'POST',
                                      headers: authHeaders(),
                                      body: JSON.stringify({ days: 30 }),
                                    });
                                    if (r.ok) {
                                      notify(`« ${acc.name} » renouvelé (+30j) !`);
                                      loadAll();
                                    }
                                  }}
                                  className="px-2 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/30 text-emerald-300 text-[10px] font-bold cursor-pointer"
                                >
                                  +30j
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const r = await fetch(`/api/v1/fleet-tools/resellers/${acc.id}/toggle-suspend`, {
                                      method: 'POST',
                                      headers: authHeaders(),
                                    });
                                    if (r.ok) {
                                      notify(isSuspended ? `« ${acc.name} » réactivé !` : `« ${acc.name} » suspendu !`);
                                      loadAll();
                                    }
                                  }}
                                  title={isSuspended ? 'Réactiver' : 'Suspendre'}
                                  className={`p-1.5 rounded-lg cursor-pointer ${
                                    isSuspended
                                      ? 'bg-emerald-500/15 text-emerald-300'
                                      : 'bg-amber-500/15 text-amber-300'
                                  }`}
                                >
                                  {isSuspended ? <PlayCircle className="w-3.5 h-3.5" /> : <Ban className="w-3.5 h-3.5" />}
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    if (!confirm(`Supprimer le compte « ${acc.name} » ?`)) return;
                                    const r = await fetch(`/api/v1/fleet-tools/resellers/${acc.id}`, {
                                      method: 'DELETE',
                                      headers: authHeaders(),
                                    });
                                    if (r.ok) {
                                      notify(`Compte « ${acc.name} » supprimé.`);
                                      loadAll();
                                    }
                                  }}
                                  title="Supprimer"
                                  className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 cursor-pointer"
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
            </>
          )}

          {/* ─── TAB 2: OBJECTS (ALL GPS DEVICES ACROSS HIERARCHY) ─── */}
          {tab === 'objects' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-400">
                  Total: <strong className="text-white">{objects.length}</strong> appareils •{' '}
                  <strong className="text-emerald-400">{onlineObjects} Online</strong> •{' '}
                  <strong className="text-slate-400">{offlineObjects} Offline</strong>
                </p>
                <button
                  type="button"
                  onClick={() => setShowAddDeviceModal(true)}
                  className="px-3.5 py-2 rounded-xl bg-emerald-500 text-slate-950 font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Add new device
                </button>
              </div>
              <div className="rounded-2xl bg-[#081020] border border-white/[0.08] overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#141415] text-[10px] uppercase text-slate-400 border-b border-white/[0.08]">
                    <tr>
                      <th className="px-4 py-3">Statut</th>
                      <th className="px-4 py-3">Nom / Matricule</th>
                      <th className="px-4 py-3">IMEI</th>
                      <th className="px-4 py-3">Modèle</th>
                      <th className="px-4 py-3">Client / Compte</th>
                      <th className="px-4 py-3">Dernier Signal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {objects.map((o) => (
                      <tr key={o.id} className="hover:bg-white/[0.02]">
                        <td className="px-4 py-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              o.online ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {o.online ? 'Online' : 'Offline'}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-bold text-white">
                          {o.name} <span className="text-slate-400 font-normal">({o.license_plate})</span>
                        </td>
                        <td className="px-4 py-3 font-mono text-cyan-300">{o.imei}</td>
                        <td className="px-4 py-3 text-slate-300">{o.model}</td>
                        <td className="px-4 py-3">
                          <div className="text-slate-200 font-semibold">{o.owner_name}</div>
                          <div className="text-[10px] text-slate-400">{o.owner_email}</div>
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-400">{fmtDateTime(o.last_signal_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ─── TAB 3: SUPER ADMIN GLOBAL SETTINGS ─── */}
          {tab === 'settings' && me?.isSuperAdmin && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-5 rounded-2xl bg-[#081020] border border-white/[0.08] space-y-3">
                <h3 className="text-xs font-semibold text-emerald-300 uppercase">Politique Globale SaaS &amp; Facturation</h3>
                <p className="text-xs text-slate-300">
                  Mode actif : <strong className="text-emerald-400">Facturation Manuelle Hors-Ligne</strong> (Virement / Espèces / Chèque — Stripe &amp; CMI désactivés).
                </p>
                <p className="text-xs text-slate-300">
                  Suspension automatique à l&apos;échéance : <strong className="text-emerald-400">Activée</strong> (cascade automatique Revendeur → Sous-Revendeur → Client).
                </p>
                <p className="text-xs text-slate-400">
                  Les clients finaux n&apos;ont accès ni au Panel Admin, ni aux métriques serveur (CPU/RAM/Disque), ni à la gestion des revendeurs.
                </p>
              </div>
              <div className="p-5 rounded-2xl bg-[#081020] border border-white/[0.08] space-y-3">
                <h3 className="text-xs font-semibold text-cyan-300 uppercase">Serveur GPS &amp; Ports Actifs</h3>
                <p className="text-xs text-slate-300 font-mono">Serveur IP : 212.56.41.133</p>
                <p className="text-xs text-slate-300 font-mono">Domaine HTTPS : 212.56.41.133.sslip.io</p>
                <p className="text-xs text-slate-300 font-mono">Ports TCP GPS : 5001 (GT06), 5002 (Teltonika), 5003 (TK103/Coban)</p>
              </div>
            </div>
          )}

          {/* ─── TAB 4: SUPER ADMIN MANAGEMENT (CPU / RAM / DISK) ─── */}
          {tab === 'management' && me?.isSuperAdmin && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <p className="text-xs text-slate-400">
                  {health ? `${health.hostname} • ${health.platform} • Node ${health.nodeVersion}` : 'Chargement...'}
                </p>
                <button
                  type="button"
                  onClick={async () => {
                    const r = await fetch('/api/v1/fleet-tools/system-optimize', {
                      method: 'POST',
                      headers: authHeaders(),
                    });
                    if (r.ok) {
                      const res = await r.json();
                      notify(`Serveur optimisé en ${res.durationMs}ms !`);
                      loadAll();
                    }
                  }}
                  className="px-4 py-2 rounded-xl bg-[#10b981] text-slate-950 font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Zap className="w-4 h-4" /> Optimiser &amp; Accélérer Serveur
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-2xl bg-[#081020] border border-white/[0.08] space-y-2">
                  <div className="flex justify-between text-xs font-bold">
                    <span className="flex items-center gap-1.5"><Cpu className="w-4 h-4 text-cyan-400" /> CPU</span>
                    <span className="font-mono text-cyan-300">{health?.cpu?.usagePct ?? 0}%</span>
                  </div>
                  <p className="text-[11px] text-slate-400">{health?.cpu?.cores ?? 0} cœurs • Load {health?.cpu?.load1m ?? 0}</p>
                </div>
                <div className="p-4 rounded-2xl bg-[#081020] border border-white/[0.08] space-y-2">
                  <div className="flex justify-between text-xs font-bold">
                    <span className="flex items-center gap-1.5"><MemoryStick className="w-4 h-4 text-emerald-400" /> RAM</span>
                    <span className="font-mono text-emerald-300">{health?.ram?.usagePct ?? 0}%</span>
                  </div>
                  <p className="text-[11px] text-slate-400">{health?.ram?.usedGb ?? 0} / {health?.ram?.totalGb ?? 0} GB</p>
                </div>
                <div className="p-4 rounded-2xl bg-[#081020] border border-white/[0.08] space-y-2">
                  <div className="flex justify-between text-xs font-bold">
                    <span className="flex items-center gap-1.5"><HardDrive className="w-4 h-4 text-amber-400" /> Stockage</span>
                    <span className="font-mono text-amber-300">{health?.disk?.usagePct ?? 0}%</span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    {health?.disk?.usedGb ?? 0} / {health?.disk?.totalGb ?? 0} GB • DB {health?.database?.dbSizeMb ?? 0} MB
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* ─── TAB 5: LOGS ─── */}
          {tab === 'logs' && (
            <div className="rounded-2xl bg-[#081020] border border-white/[0.08] overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#141415] text-[10px] uppercase text-slate-400 border-b border-white/[0.08]">
                  <tr>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Société</th>
                    <th className="px-4 py-3">Rôle</th>
                    <th className="px-4 py-3">Statut</th>
                    <th className="px-4 py-3">Dernière Connexion</th>
                    <th className="px-4 py-3">Création</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {logs.map((l, idx) => (
                    <tr key={`${l.email}-${idx}`}>
                      <td className="px-4 py-3 font-bold text-white">{l.email}</td>
                      <td className="px-4 py-3 text-slate-300">{l.tenant_name}</td>
                      <td className="px-4 py-3 uppercase text-[10px] font-bold text-cyan-300">{l.account_type}</td>
                      <td className="px-4 py-3 uppercase text-[10px] font-bold text-emerald-300">{l.status}</td>
                      <td className="px-4 py-3 font-mono text-slate-300">{fmtDateTime(l.last_login_at)}</td>
                      <td className="px-4 py-3 font-mono text-slate-500">{fmtDateTime(l.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {/* ─── MODAL: ADD NEW USER / RESELLER ─── */}
      {showAddUserModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateUser}
            className="w-full max-w-xl bg-[#081020] border border-white/[0.12] rounded-3xl p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-semibold text-white">Add new user (Revendeur / Client)</h3>
              <button type="button" onClick={() => setShowAddUserModal(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="space-y-1">
                <label className="text-[10px] text-slate-400 font-bold">Type</label>
                <select
                  value={userForm.account_type}
                  onChange={(e) => setUserForm({ ...userForm, account_type: e.target.value as any })}
                  className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2 text-white"
                >
                  <option value="client">Client Final</option>
                  <option value="reseller">Revendeur (Manager)</option>
                  <option value="sub_reseller">Sous-Revendeur</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] text-slate-400 font-bold">Manager Parent</label>
                <select
                  value={userForm.parent_tenant_id}
                  onChange={(e) => setUserForm({ ...userForm, parent_tenant_id: e.target.value })}
                  className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2 text-white"
                >
                  <option value="">Mon compte ({me?.tenantName})</option>
                  {managersList.map((m) => (
                    <option key={m.id} value={m.id}>{m.name} ({m.account_type})</option>
                  ))}
                </select>
              </div>
              <input
                required
                placeholder="Nom Société / Client"
                value={userForm.name}
                onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
                className="bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2 text-white"
              />
              <input
                required
                type="email"
                placeholder="Email connexion"
                value={userForm.email}
                onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                className="bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2 text-white"
              />
              <input
                required
                minLength={6}
                type="password"
                placeholder="Mot de passe (min 6)"
                value={userForm.password}
                onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                className="bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2 text-white"
              />
              <input
                placeholder="Téléphone / WhatsApp"
                value={userForm.contact_phone}
                onChange={(e) => setUserForm({ ...userForm, contact_phone: e.target.value })}
                className="bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2 text-white"
              />
              <div className="space-y-1">
                <label className="text-[10px] text-slate-400 font-bold">Devices limit</label>
                <input
                  type="number"
                  min={1}
                  value={userForm.max_devices}
                  onChange={(e) => setUserForm({ ...userForm, max_devices: Number(e.target.value) })}
                  className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] text-slate-400 font-bold">Expiration (Durée)</label>
                <select
                  value={userForm.duration_days}
                  onChange={(e) => setUserForm({ ...userForm, duration_days: Number(e.target.value) })}
                  className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2 text-white"
                >
                  <option value={15}>15 jours</option>
                  <option value={30}>1 Mois (30j)</option>
                  <option value={90}>3 Mois (90j)</option>
                  <option value={180}>6 Mois (180j)</option>
                  <option value={365}>1 An (365j)</option>
                </select>
              </div>
            </div>
            <label className="flex items-center justify-between text-xs p-3 rounded-xl bg-slate-900 border border-white/[0.08] cursor-pointer">
              <span>Suspension automatique à l&apos;expiration de la facture</span>
              <input
                type="checkbox"
                checked={userForm.auto_suspend}
                onChange={(e) => setUserForm({ ...userForm, auto_suspend: e.target.checked })}
              />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowAddUserModal(false)} className="px-4 py-2 rounded-xl bg-white/[0.06] text-xs font-bold cursor-pointer">
                Annuler
              </button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-emerald-500 text-slate-950 font-semibold text-xs cursor-pointer">
                Créer le compte
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ─── MODAL: ADD NEW DEVICE TO ANY CLIENT ─── */}
      {showAddDeviceModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateDevice}
            className="w-full max-w-lg bg-[#081020] border border-white/[0.12] rounded-3xl p-6 space-y-4"
          >
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-semibold text-white">Add new device (Assigner un boîtier GPS)</h3>
              <button type="button" onClick={() => setShowAddDeviceModal(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <select
                value={deviceForm.tenant_id}
                onChange={(e) => setDeviceForm({ ...deviceForm, tenant_id: e.target.value })}
                className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2.5 text-white"
              >
                <option value="">Mon compte ({me?.tenantName})</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.admin_email}) — {a.used_devices}/{a.max_devices}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Nom véhicule (ex: Isuzu #3)"
                  value={deviceForm.name}
                  onChange={(e) => setDeviceForm({ ...deviceForm, name: e.target.value })}
                  className="bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2 text-white"
                />
                <input
                  placeholder="Matricule"
                  value={deviceForm.license_plate}
                  onChange={(e) => setDeviceForm({ ...deviceForm, license_plate: e.target.value })}
                  className="bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2 text-white"
                />
                <input
                  required
                  placeholder="IMEI (15 chiffres)"
                  value={deviceForm.imei}
                  onChange={(e) => setDeviceForm({ ...deviceForm, imei: e.target.value })}
                  className="bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2 text-white font-mono"
                />
                <input
                  placeholder="Modèle (Teltonika / GT06)"
                  value={deviceForm.model}
                  onChange={(e) => setDeviceForm({ ...deviceForm, model: e.target.value })}
                  className="bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2 text-white"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowAddDeviceModal(false)} className="px-4 py-2 rounded-xl bg-white/[0.06] text-xs font-bold cursor-pointer">
                Annuler
              </button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-cyan-500 text-slate-950 font-semibold text-xs cursor-pointer">
                Ajouter Appareil
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ─── MODAL: EDIT CLIENT QUOTAS & MODULE PERMISSIONS ─── */}
      {editingAccount && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-2xl bg-[#081020] border border-white/[0.12] rounded-3xl p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-semibold text-white">
                Modifier « {editingAccount.name} » ({editingAccount.admin_email})
              </h3>
              <button type="button" onClick={() => setEditingAccount(null)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="space-y-1">
                <label className="text-[10px] text-slate-400 font-bold">Devices limit</label>
                <input
                  type="number"
                  min={1}
                  value={editForm.max_devices}
                  onChange={(e) => setEditForm({ ...editForm, max_devices: Number(e.target.value) })}
                  className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] text-slate-400 font-bold">Date d&apos;expiration</label>
                <input
                  type="datetime-local"
                  value={editForm.expires_at}
                  onChange={(e) => setEditForm({ ...editForm, expires_at: e.target.value })}
                  className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] text-slate-400 font-bold">Note Facture</label>
                <input
                  value={editForm.billing_notes}
                  onChange={(e) => setEditForm({ ...editForm, billing_notes: e.target.value })}
                  className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2 text-white"
                />
              </div>
            </div>

            {/* Per-Client Module Permissions (GPSWOX Permissions Matrix) */}
            <div className="space-y-2">
              <p className="text-[11px] font-semibold text-emerald-300 uppercase">
                Permissions Modules pour ce compte (Afficher / Masquer)
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {ALL_SFTM_MODULES.map((m) => {
                  const visible = !editForm.enforced_hidden_modules.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        const cur = new Set(editForm.enforced_hidden_modules);
                        if (cur.has(m.id)) cur.delete(m.id);
                        else cur.add(m.id);
                        setEditForm({ ...editForm, enforced_hidden_modules: Array.from(cur) });
                      }}
                      className={`px-2.5 py-2 rounded-xl border text-[11px] font-bold flex items-center justify-between gap-1 cursor-pointer ${
                        visible
                          ? 'bg-emerald-500/15 border-emerald-400/40 text-white'
                          : 'bg-slate-950 border-white/[0.06] text-slate-500 line-through'
                      }`}
                    >
                      <span className="truncate">{m.label}</span>
                      {visible ? <Eye className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> : <EyeOff className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingAccount(null)} className="px-4 py-2 rounded-xl bg-white/[0.06] text-xs font-bold cursor-pointer">
                Annuler
              </button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-emerald-500 text-slate-950 font-semibold text-xs cursor-pointer">
                Enregistrer les permissions
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
