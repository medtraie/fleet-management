'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Video,
  MessageSquare,
  Share2,
  Send,
  RefreshCw,
  X,
  Plus,
  Trash2,
  Copy,
  ExternalLink,
  CheckCircle2,
  PhoneCall,
  Mail,
  Eye,
} from 'lucide-react';

export type MediaCommsTab = 'media' | 'chat' | 'sharing' | 'whatsapp';

interface SftmMediaCommsCenterProps {
  apiUrl: string;
  vehiclesList: { vehicleId: string; name: string; license_plate?: string }[];
  initialTab?: MediaCommsTab;
  onClose: () => void;
}

export function SftmMediaCommsCenter({
  apiUrl,
  vehiclesList,
  initialTab = 'media',
  onClose,
}: SftmMediaCommsCenterProps) {
  const [activeTab, setActiveTab] = useState<MediaCommsTab>(initialTab);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // 1. Media / Cameras / ADAS
  const [selectedVehId, setSelectedVehId] = useState('');
  const [cameraCfg, setCameraCfg] = useState<any>(null);
  const [camForm, setCamForm] = useState({
    ch1_url: '',
    ch2_url: '',
    ch3_url: '',
    ch4_url: '',
  });
  const [mediaItems, setMediaItems] = useState<any[]>([]);
  const [adasEvents, setAdasEvents] = useState<any[]>([]);

  // 2. Chat
  const [chatMsgs, setChatMsgs] = useState<any[]>([]);
  const [chatText, setChatText] = useState('');
  const [chatVehId, setChatVehId] = useState('');

  // 3. Share Links
  const [shareLinks, setShareLinks] = useState<any[]>([]);
  const [shareForm, setShareForm] = useState({
    vehicle_id: '',
    label: '',
    expires_hours: '24',
  });

  // 4. WhatsApp / SMS / Email
  const [testPhone, setTestPhone] = useState('');
  const [testEmail, setTestEmail] = useState('');
  const [testMessage, setTestMessage] = useState('Test SFTMGPS : passerelle opérationnelle.');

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

  useEffect(() => {
    if (vehiclesList.length > 0) {
      const firstId = vehiclesList[0].vehicleId;
      setSelectedVehId((p) => p || firstId);
      setChatVehId((p) => p || firstId);
      setShareForm((f) => (f.vehicle_id ? f : { ...f, vehicle_id: firstId }));
    }
  }, [vehiclesList]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const loadCameraForVehicle = useCallback(
    async (vid: string) => {
      if (!vid) return;
      const r = await fetch(`${apiUrl}/api/v1/fleet-intel/cameras/${vid}`, { headers: authHeaders() });
      if (r.ok) {
        const d = await r.json();
        setCameraCfg(d);
        setCamForm({
          ch1_url: d?.ch1_url || d?.channels?.[0]?.url || '',
          ch2_url: d?.ch2_url || d?.channels?.[1]?.url || '',
          ch3_url: d?.ch3_url || d?.channels?.[2]?.url || '',
          ch4_url: d?.ch4_url || d?.channels?.[3]?.url || '',
        });
      }
    },
    [apiUrl, authHeaders],
  );

  const loadMediaAndAdas = useCallback(async () => {
    const [rm, ra] = await Promise.all([
      fetch(`${apiUrl}/api/v1/fleet-tools/media`, { headers: authHeaders() }),
      fetch(`${apiUrl}/api/v1/fleet-intel/adas-dms`, { headers: authHeaders() }),
    ]);
    if (rm.ok) {
      const d = await rm.json();
      setMediaItems(Array.isArray(d) ? d : []);
    }
    if (ra.ok) {
      const d = await ra.json();
      setAdasEvents(Array.isArray(d) ? d : []);
    }
  }, [apiUrl, authHeaders]);

  const loadChat = useCallback(async () => {
    const r = await fetch(`${apiUrl}/api/v1/fleet-tools/chat`, { headers: authHeaders() });
    if (r.ok) {
      const d = await r.json();
      setChatMsgs(Array.isArray(d) ? d : []);
    }
  }, [apiUrl, authHeaders]);

  const loadShareLinks = useCallback(async () => {
    const r = await fetch(`${apiUrl}/api/v1/fleet-tools/share-links`, { headers: authHeaders() });
    if (r.ok) {
      const d = await r.json();
      setShareLinks(Array.isArray(d) ? d : []);
    }
  }, [apiUrl, authHeaders]);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([loadMediaAndAdas(), loadChat(), loadShareLinks()]);
      if (selectedVehId) await loadCameraForVehicle(selectedVehId);
    } finally {
      setLoading(false);
    }
  }, [loadMediaAndAdas, loadChat, loadShareLinks, loadCameraForVehicle, selectedVehId]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  useEffect(() => {
    if (activeTab === 'media' && selectedVehId) {
      loadCameraForVehicle(selectedVehId);
    }
  }, [activeTab, selectedVehId, loadCameraForVehicle]);

  // ── Actions ───────────────────────────────────────────────────────────────
  const saveCameraUrls = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVehId) return;
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/cameras`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        vehicle_id: selectedVehId,
        ...camForm,
      }),
    });
    if (r.ok) {
      showToast('Flux Dashcam 4 canaux enregistrés.');
      await loadCameraForVehicle(selectedVehId);
    } else {
      showToast('Erreur lors de la sauvegarde des flux.');
    }
  };

  const ackAdas = async (id: string) => {
    const r = await fetch(`${apiUrl}/api/v1/fleet-intel/adas-dms/${id}/ack`, {
      method: 'PUT',
      headers: authHeaders(),
    });
    if (r.ok) {
      showToast('Alerte ADAS/DMS acquittée.');
      await loadMediaAndAdas();
    }
  };

  const sendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    const r = await fetch(`${apiUrl}/api/v1/fleet-tools/chat`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        vehicle_id: chatVehId || null,
        message: chatText.trim(),
        sender_name: 'Centre de Contrôle',
      }),
    });
    if (r.ok) {
      setChatText('');
      await loadChat();
    }
  };

  const createShareLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shareForm.vehicle_id) return showToast('Sélectionnez un véhicule.');
    const r = await fetch(`${apiUrl}/api/v1/fleet-tools/share-links`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        vehicle_id: shareForm.vehicle_id,
        label: shareForm.label.trim() || `Suivi ${vehicleName(shareForm.vehicle_id)}`,
        expires_hours: Number(shareForm.expires_hours) || 24,
      }),
    });
    if (r.ok) {
      showToast('Lien de partage live créé.');
      setShareForm((f) => ({ ...f, label: '' }));
      await loadShareLinks();
    } else {
      showToast('Erreur lors de la création du lien.');
    }
  };

  const deleteShareLink = async (id: string) => {
    const r = await fetch(`${apiUrl}/api/v1/fleet-tools/share-links/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (r.ok) {
      showToast('Lien révoqué.');
      await loadShareLinks();
    }
  };

  const copyShareUrl = (token: string) => {
    const url = `${window.location.origin}/share/${token}`;
    navigator.clipboard?.writeText(url);
    showToast('Lien live copié dans le presse-papiers.');
  };

  const triggerTest = async (channel: 'whatsapp' | 'sms' | 'email') => {
    const endpoint =
      channel === 'whatsapp'
        ? '/api/v1/fleet-intel/test-whatsapp'
        : channel === 'sms'
          ? '/api/v1/fleet-intel/test-sms'
          : '/api/v1/fleet-intel/test-email';
    const body =
      channel === 'email'
        ? { to: testEmail.trim(), subject: 'Test SFTMGPS', message: testMessage }
        : { phone: testPhone.trim(), message: testMessage };
    const r = await fetch(`${apiUrl}${endpoint}`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(body),
    });
    if (r.ok) {
      showToast(`Test ${channel.toUpperCase()} envoyé.`);
    } else {
      const err = await r.json().catch(() => ({}));
      showToast(err?.message || `Échec envoi ${channel.toUpperCase()} (vérifiez la config dans Paramètres).`);
    }
  };

  const navItems: { id: MediaCommsTab; label: string; desc: string; icon: any; badge?: number }[] = [
    { id: 'media', label: 'Caméras & ADAS', desc: 'Dashcam 4-CH & fatigue DMS', icon: Video, badge: adasEvents.length || undefined },
    { id: 'chat', label: 'Chat Dispatch', desc: 'Messagerie avec chauffeurs', icon: MessageSquare, badge: chatMsgs.length || undefined },
    { id: 'sharing', label: 'Liens de Partage', desc: 'Suivi GPS temporaire public', icon: Share2, badge: shareLinks.length || undefined },
    { id: 'whatsapp', label: 'WhatsApp, SMS & Mail', desc: 'Tests & passerelles d’alerte', icon: PhoneCall },
  ];

  const channels = [
    { label: 'CH1 — Route Avant', url: camForm.ch1_url },
    { label: 'CH2 — Cabine / DMS', url: camForm.ch2_url },
    { label: 'CH3 — Cargo / Frigo', url: camForm.ch3_url },
    { label: 'CH4 — Arrière', url: camForm.ch4_url },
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
                  <Video className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-[14px] font-semibold text-white leading-tight">Médias & Comms</h2>
                  <p className="text-[11px] text-slate-400">Vidéo, chat & partage</p>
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
              <span>Messages chat</span>
              <span className="font-semibold text-white tabular-nums">{chatMsgs.length}</span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>Liens actifs</span>
              <span className="font-semibold text-emerald-400 tabular-nums">{shareLinks.length}</span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>Alertes ADAS/DMS</span>
              <span className="font-semibold text-slate-100 tabular-nums">{adasEvents.length}</span>
            </div>
          </div>
        </aside>

        {/* ─── MAIN WORKSPACE ───────────────────────────────────────────── */}
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 shrink-0 px-6 border-b border-white/[0.07] flex items-center justify-between bg-[#0b111b]">
            <h1 className="text-[15px] font-semibold text-white">
              {navItems.find((n) => n.id === activeTab)?.label}
            </h1>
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
            {/* ── TAB 1: CAMÉRAS 4-CH & ADAS/DMS ────────────────────────── */}
            {activeTab === 'media' && (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                <div className="xl:col-span-8 space-y-4">
                  <div className="bg-[#0f1724] border border-white/[0.07] rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-[13px] font-semibold text-white">Mosaïque Dashcam Live (4 canaux HLS / WebRTC)</h3>
                      <select
                        value={selectedVehId}
                        onChange={(e) => setSelectedVehId(e.target.value)}
                        className="bg-white/[0.04] border border-white/[0.09] rounded-lg px-3 py-1.5 text-[12px] text-slate-100 outline-none"
                      >
                        {vehiclesList.map((v) => (
                          <option key={v.vehicleId} value={v.vehicleId} className="bg-[#0f1724]">
                            {v.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {channels.map((ch) => (
                        <div key={ch.label} className="rounded-lg bg-[#080d15] border border-white/[0.06] overflow-hidden">
                          <div className="px-3 py-1.5 border-b border-white/[0.05] flex items-center justify-between text-[11.5px]">
                            <span className="text-slate-300 font-medium">{ch.label}</span>
                            <span className={ch.url ? 'text-emerald-400' : 'text-slate-500'}>
                              {ch.url ? 'Configuré' : 'Hors ligne'}
                            </span>
                          </div>
                          <div className="h-36 flex items-center justify-center text-[12px] text-slate-500 px-4 text-center">
                            {ch.url ? (
                              <iframe src={ch.url} className="w-full h-full border-0" allow="autoplay; fullscreen" />
                            ) : (
                              <span>Renseignez l’URL HLS/WebRTC MediaMTX à droite</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* ADAS/DMS Events */}
                  <div className="bg-[#0f1724] border border-white/[0.07] rounded-xl overflow-hidden">
                    <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
                      <h3 className="text-[13px] font-semibold text-white">Alertes ADAS / DMS (Fatigue, Téléphone, Somnolence)</h3>
                      <span className="text-[12px] text-slate-400 tabular-nums">{adasEvents.length} événements</span>
                    </div>
                    <div className="divide-y divide-white/[0.05]">
                      {adasEvents.length === 0 ? (
                        <div className="px-4 py-8 text-center text-[12.5px] text-slate-400">
                          Aucune alerte caméra ADAS / DMS enregistrée.
                        </div>
                      ) : (
                        adasEvents.map((ev) => (
                          <div key={ev.id} className="px-4 py-3 flex items-center justify-between gap-3 text-[12.5px]">
                            <div>
                              <div className="font-medium text-white">
                                {ev.event_type || 'Alerte DMS'} — {vehicleName(ev.vehicle_id)}
                              </div>
                              <div className="text-[11.5px] text-slate-400">
                                {String(ev.created_at || '').slice(0, 16).replace('T', ' ')}
                              </div>
                            </div>
                            {!ev.acknowledged && (
                              <button
                                onClick={() => ackAdas(ev.id)}
                                className="px-2.5 py-1 rounded-md bg-emerald-500/15 text-emerald-300 text-[11.5px] font-medium cursor-pointer"
                              >
                                Acquitter
                              </button>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>

                {/* Right camera URL form */}
                <form onSubmit={saveCameraUrls} className="xl:col-span-4 bg-[#0f1724] border border-white/[0.07] rounded-xl p-4 space-y-3.5">
                  <h3 className="text-[13px] font-semibold text-white">Configurer les flux vidéo MediaMTX</h3>
                  <p className="text-[11.5px] text-slate-400">
                    Connectez vos caméras MDVR / Dashcam 4G (JT/T 1078, RTSP → HLS/WebRTC).
                  </p>
                  <Field label="Canal 1 (Route avant)">
                    <input value={camForm.ch1_url} onChange={(e) => setCamForm({ ...camForm, ch1_url: e.target.value })} placeholder="https://.../cam1" className="sftm-input" />
                  </Field>
                  <Field label="Canal 2 (Cabine / DMS)">
                    <input value={camForm.ch2_url} onChange={(e) => setCamForm({ ...camForm, ch2_url: e.target.value })} placeholder="https://.../cam2" className="sftm-input" />
                  </Field>
                  <Field label="Canal 3 (Cargo / Frigo)">
                    <input value={camForm.ch3_url} onChange={(e) => setCamForm({ ...camForm, ch3_url: e.target.value })} placeholder="https://.../cam3" className="sftm-input" />
                  </Field>
                  <Field label="Canal 4 (Arrière)">
                    <input value={camForm.ch4_url} onChange={(e) => setCamForm({ ...camForm, ch4_url: e.target.value })} placeholder="https://.../cam4" className="sftm-input" />
                  </Field>
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[13px] font-medium cursor-pointer"
                  >
                    Enregistrer les flux
                  </button>
                  {mediaItems.length > 0 && (
                    <div className="pt-3 border-t border-white/[0.06] text-[12px] text-slate-400 flex items-center gap-1.5">
                      <Eye className="w-3.5 h-3.5" />
                      {mediaItems.length} capture(s) archivée(s) en galerie.
                    </div>
                  )}
                </form>
              </div>
            )}

            {/* ── TAB 2: CHAT DISPATCH ──────────────────────────────────── */}
            {activeTab === 'chat' && (
              <div className="bg-[#0f1724] border border-white/[0.07] rounded-xl flex flex-col h-[70vh] overflow-hidden">
                <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
                  <h3 className="text-[13px] font-semibold text-white">Fil de messagerie Dispatch ↔ Chauffeurs</h3>
                  <select
                    value={chatVehId}
                    onChange={(e) => setChatVehId(e.target.value)}
                    className="bg-white/[0.04] border border-white/[0.09] rounded-lg px-3 py-1.5 text-[12px] text-slate-100 outline-none"
                  >
                    <option value="" className="bg-[#0f1724]">Tous les véhicules</option>
                    {vehiclesList.map((v) => (
                      <option key={v.vehicleId} value={v.vehicleId} className="bg-[#0f1724]">
                        {v.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                  {chatMsgs
                    .filter((m) => !chatVehId || !m.vehicle_id || m.vehicle_id === chatVehId)
                    .map((m) => (
                      <div key={m.id} className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.06] max-w-2xl">
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400 mb-1">
                          <span className="font-medium text-emerald-300">
                            {m.sender_name || 'Opérateur'} • {vehicleName(m.vehicle_id)}
                          </span>
                          <span className="tabular-nums">
                            {String(m.created_at || '').slice(0, 16).replace('T', ' ')}
                          </span>
                        </div>
                        <p className="text-[13px] text-slate-100">{m.message}</p>
                      </div>
                    ))}
                </div>

                <form onSubmit={sendChat} className="p-3 border-t border-white/[0.06] flex gap-2 bg-[#080d15]">
                  <input
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    placeholder="Écrire un message au chauffeur..."
                    className="sftm-input flex-1"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Envoyer
                  </button>
                </form>
              </div>
            )}

            {/* ── TAB 3: LIENS DE PARTAGE LIVE ──────────────────────────── */}
            {activeTab === 'sharing' && (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                <div className="xl:col-span-8 bg-[#0f1724] border border-white/[0.07] rounded-xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
                    <h3 className="text-[13px] font-semibold text-white">Liens de partage GPS temporaires</h3>
                    <span className="text-[12px] text-slate-400 tabular-nums">{shareLinks.length} liens</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[12.5px]">
                      <thead className="bg-white/[0.02] text-slate-400 text-[11.5px] border-b border-white/[0.06]">
                        <tr>
                          <th className="px-4 py-2.5 font-medium">Libellé</th>
                          <th className="px-4 py-2.5 font-medium">Véhicule</th>
                          <th className="px-4 py-2.5 font-medium">Expiration</th>
                          <th className="px-4 py-2.5 font-medium text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.05]">
                        {shareLinks.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="px-4 py-10 text-center text-slate-400">
                              Aucun lien de partage actif. Générez un lien sécurisé à droite.
                            </td>
                          </tr>
                        ) : (
                          shareLinks.map((s) => (
                            <tr key={s.id} className="hover:bg-white/[0.02]">
                              <td className="px-4 py-3 font-medium text-white">{s.label || 'Lien de suivi'}</td>
                              <td className="px-4 py-3 text-slate-300">{vehicleName(s.vehicle_id)}</td>
                              <td className="px-4 py-3 text-slate-400 tabular-nums">
                                {s.expires_at ? String(s.expires_at).slice(0, 16).replace('T', ' ') : 'Permanent'}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    onClick={() => copyShareUrl(s.token)}
                                    className="px-2.5 py-1 rounded-md bg-white/[0.05] hover:bg-white/[0.1] text-slate-200 text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Copy className="w-3 h-3" />
                                    Copier
                                  </button>
                                  <a
                                    href={`/share/${s.token}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="p-1.5 rounded-md text-slate-400 hover:text-emerald-300 hover:bg-emerald-500/10"
                                  >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                  </a>
                                  <button
                                    onClick={() => deleteShareLink(s.id)}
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

                <form onSubmit={createShareLink} className="xl:col-span-4 bg-[#0f1724] border border-white/[0.07] rounded-xl p-4 space-y-3.5">
                  <h3 className="text-[13px] font-semibold text-white">Générer un lien de suivi live</h3>
                  <Field label="Véhicule">
                    <select
                      value={shareForm.vehicle_id}
                      onChange={(e) => setShareForm({ ...shareForm, vehicle_id: e.target.value })}
                      className="sftm-input"
                    >
                      {vehiclesList.map((v) => (
                        <option key={v.vehicleId} value={v.vehicleId} className="bg-[#0f1724]">
                          {v.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Nom / Destinataire">
                    <input
                      value={shareForm.label}
                      onChange={(e) => setShareForm({ ...shareForm, label: e.target.value })}
                      placeholder="Ex: Client livraison Agadir"
                      className="sftm-input"
                    />
                  </Field>
                  <Field label="Durée de validité">
                    <select
                      value={shareForm.expires_hours}
                      onChange={(e) => setShareForm({ ...shareForm, expires_hours: e.target.value })}
                      className="sftm-input"
                    >
                      <option value="2" className="bg-[#0f1724]">2 heures</option>
                      <option value="24" className="bg-[#0f1724]">24 heures</option>
                      <option value="168" className="bg-[#0f1724]">7 jours</option>
                      <option value="720" className="bg-[#0f1724]">30 jours</option>
                    </select>
                  </Field>
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[13px] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Créer le lien public
                  </button>
                </form>
              </div>
            )}

            {/* ── TAB 4: WHATSAPP, SMS & EMAIL ──────────────────────────── */}
            {activeTab === 'whatsapp' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="bg-[#0f1724] border border-white/[0.07] rounded-xl p-5 space-y-4">
                  <h3 className="text-[14px] font-semibold text-white">Test passerelle WhatsApp & SMS</h3>
                  <Field label="Numéro destinataire (format international)">
                    <input
                      value={testPhone}
                      onChange={(e) => setTestPhone(e.target.value)}
                      placeholder="+212 6..."
                      className="sftm-input"
                    />
                  </Field>
                  <Field label="Message de test">
                    <textarea
                      rows={3}
                      value={testMessage}
                      onChange={(e) => setTestMessage(e.target.value)}
                      className="sftm-input resize-none"
                    />
                  </Field>
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      onClick={() => triggerTest('whatsapp')}
                      className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Tester WhatsApp
                    </button>
                    <button
                      onClick={() => triggerTest('sms')}
                      className="px-4 py-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.09] text-slate-200 text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <PhoneCall className="w-4 h-4" />
                      Tester SMS
                    </button>
                  </div>
                </div>

                <div className="bg-[#0f1724] border border-white/[0.07] rounded-xl p-5 space-y-4">
                  <h3 className="text-[14px] font-semibold text-white">Test passerelle Email SMTP</h3>
                  <Field label="Adresse email destinataire">
                    <input
                      type="email"
                      value={testEmail}
                      onChange={(e) => setTestEmail(e.target.value)}
                      placeholder="flotte@entreprise.ma"
                      className="sftm-input"
                    />
                  </Field>
                  <p className="text-[12px] text-slate-400">
                    Les clés API WhatsApp, SMS et SMTP se configurent dans <strong>Paramètres → Intégrations</strong>.
                  </p>
                  <button
                    onClick={() => triggerTest('email')}
                    className="px-4 py-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.09] text-slate-200 text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Mail className="w-4 h-4" />
                    Envoyer un email de test
                  </button>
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

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-[11.5px] text-slate-400 font-medium">{label}</span>
      {children}
    </label>
  );
}
