'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Smartphone,
  ClipboardCheck,
  FileSignature,
  MessageSquare,
  ListChecks,
  CheckCircle2,
  Send,
  MapPin,
} from 'lucide-react';

export default function DriverPwaPage() {
  const [tab, setTab] = useState<'tasks' | 'epod' | 'dvir' | 'chat'>('tasks');
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [messages, setMessages] = useState<any[]>([]);
  const [vehicleId, setVehicleId] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const [recipient, setRecipient] = useState('');
  const [photo, setPhoto] = useState('');
  const [coords, setCoords] = useState<{ lat?: number; lng?: number }>({});
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  const [dvir, setDvir] = useState({
    driver_name: '',
    defects: '',
    checklist: { brakes: true, tires: true, lights: true, oil: true, mirrors: true, horn: true } as Record<string, boolean>,
  });
  const [chatText, setChatText] = useState('');

  const apiUrl = typeof window !== 'undefined' ? process.env.NEXT_PUBLIC_API_URL || window.location.origin : '';
  const headers = () => ({
    'Content-Type': 'application/json',
    Authorization: `Bearer ${typeof window !== 'undefined' ? localStorage.getItem('access_token') : ''}`,
  });
  const say = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => {},
      );
    }
    const load = async () => {
      try {
        const [vRes, tRes, cRes, aRes] = await Promise.all([
          fetch(`${apiUrl}/api/v1/vehicles`, { headers: headers() }),
          fetch(`${apiUrl}/api/v1/fleet-tools/tasks`, { headers: headers() }),
          fetch(`${apiUrl}/api/v1/fleet-tools/chat`, { headers: headers() }),
          fetch(`${apiUrl}/api/v1/fleet-intel/my-access`, { headers: headers() }),
        ]);
        let assignedId = '';
        if (aRes.ok) {
          const acc = await aRes.json();
          if (acc?.vehicle_id) assignedId = acc.vehicle_id;
          if (acc?.first_name) {
            setDvir((prev) => ({ ...prev, driver_name: `${acc.first_name} ${acc.last_name || ''}`.trim() }));
          }
        }
        if (vRes.ok) {
          const vs = await vRes.json();
          if (Array.isArray(vs)) {
            setVehicles(vs);
            if (assignedId) setVehicleId(assignedId);
            else if (vs[0]) setVehicleId(vs[0].id);
          }
        }
        if (tRes.ok) {
          const ts = await tRes.json();
          if (Array.isArray(ts)) setTasks(ts);
        }
        if (cRes.ok) {
          const cs = await cRes.json();
          if (Array.isArray(cs)) setMessages(cs);
        }
      } catch {}
    };
    load();
  }, []);

  return (
    <div className="min-h-screen bg-[#050811] text-slate-100 flex flex-col max-w-md mx-auto border-x border-white/[0.08]">
      <header className="p-4 sftm-glass border-b border-white/[0.08] flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl sftm-aurora-pill flex items-center justify-center text-slate-950 font-black">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-sm font-black text-white">SFTMGPS Driver</h1>
            <p className="text-[10px] text-emerald-300 flex items-center gap-1">
              <MapPin className="w-3 h-3" />
              {coords.lat ? `${coords.lat.toFixed(4)}, ${coords.lng?.toFixed(4)}` : 'GPS Mobile Actif'}
            </p>
          </div>
        </div>
        <select
          value={vehicleId}
          onChange={(e) => setVehicleId(e.target.value)}
          className="bg-slate-900 border border-white/[0.1] rounded-xl px-2 py-1.5 text-xs text-slate-100 max-w-[140px]"
        >
          {vehicles.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </select>
      </header>

      {toast && (
        <div className="m-3 p-3 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> {toast}
        </div>
      )}

      <main className="flex-1 p-4 space-y-3 overflow-y-auto pb-20 text-xs">
        {tab === 'tasks' && (
          <div className="space-y-2.5">
            <h2 className="font-black text-cyan-300 uppercase text-[11px]">Missions Assignées ({tasks.length})</h2>
            {tasks.length === 0 ? (
              <p className="text-center text-slate-500 py-10">Aucune mission en attente.</p>
            ) : (
              tasks.map((t) => (
                <div key={t.id} className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/[0.08] space-y-1">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-white">{t.title}</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[9px] font-black uppercase">
                      {t.status}
                    </span>
                  </div>
                  {t.address && <p className="text-[11px] text-slate-400">📍 {t.address}</p>}
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'epod' && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const sig = canvasRef.current ? canvasRef.current.toDataURL('image/png') : '';
              const r = await fetch(`${apiUrl}/api/v1/fleet-intel/epod`, {
                method: 'POST',
                headers: headers(),
                body: JSON.stringify({
                  vehicle_id: vehicleId,
                  recipient_name: recipient,
                  signature_data: sig,
                  photo_data: photo,
                  latitude: coords.lat,
                  longitude: coords.lng,
                }),
              });
              if (r.ok) {
                setRecipient('');
                setPhoto('');
                say('Preuve de livraison e-POD envoyée !');
              }
            }}
            className="space-y-3"
          >
            <h2 className="font-black text-emerald-300 uppercase text-[11px]">Épreuve de Livraison (e-POD)</h2>
            <input
              required
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              placeholder="Nom du destinataire"
              className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2.5 text-slate-100"
            />
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>Signature sur écran :</span>
                <button
                  type="button"
                  onClick={() => canvasRef.current?.getContext('2d')?.clearRect(0, 0, 360, 140)}
                  className="text-rose-300"
                >
                  Effacer
                </button>
              </div>
              <canvas
                ref={canvasRef}
                width={360}
                height={140}
                onPointerDown={(e) => {
                  drawingRef.current = true;
                  const c = canvasRef.current;
                  const ctx = c?.getContext('2d');
                  if (c && ctx) {
                    const rect = c.getBoundingClientRect();
                    ctx.strokeStyle = '#34d399';
                    ctx.lineWidth = 2.5;
                    ctx.beginPath();
                    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
                  }
                }}
                onPointerMove={(e) => {
                  if (!drawingRef.current) return;
                  const c = canvasRef.current;
                  const ctx = c?.getContext('2d');
                  if (c && ctx) {
                    const rect = c.getBoundingClientRect();
                    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
                    ctx.stroke();
                  }
                }}
                onPointerUp={() => {
                  drawingRef.current = false;
                }}
                className="w-full h-[140px] bg-slate-900 border border-white/[0.15] rounded-2xl touch-none"
              />
            </div>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const reader = new FileReader();
                reader.onload = () => setPhoto(String(reader.result || ''));
                reader.readAsDataURL(f);
              }}
              className="w-full text-[11px] text-slate-300"
            />
            <button type="submit" className="w-full py-3 rounded-2xl bg-emerald-500 text-slate-950 font-black">
              Envoyer e-POD
            </button>
          </form>
        )}

        {tab === 'dvir' && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const r = await fetch(`${apiUrl}/api/v1/fleet-intel/inspections`, {
                method: 'POST',
                headers: headers(),
                body: JSON.stringify({ vehicle_id: vehicleId, inspection_type: 'pre_trip', ...dvir }),
              });
              if (r.ok) say('Inspection DVIR envoyée !');
            }}
            className="space-y-3"
          >
            <h2 className="font-black text-amber-300 uppercase text-[11px]">Inspection Véhicule (DVIR)</h2>
            <input
              required
              value={dvir.driver_name}
              onChange={(e) => setDvir({ ...dvir, driver_name: e.target.value })}
              placeholder="Votre nom (Chauffeur)"
              className="w-full bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2.5 text-slate-100"
            />
            <div className="grid grid-cols-2 gap-2">
              {Object.entries({
                brakes: 'Freins',
                tires: 'Pneus',
                lights: 'Feux',
                oil: 'Huile',
                mirrors: 'Rétroviseurs',
                horn: 'Klaxon',
              }).map(([k, lbl]) => (
                <label key={k} className="flex items-center justify-between p-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08]">
                  <span>{lbl}</span>
                  <input
                    type="checkbox"
                    checked={!!dvir.checklist[k]}
                    onChange={(e) => setDvir({ ...dvir, checklist: { ...dvir.checklist, [k]: e.target.checked } })}
                  />
                </label>
              ))}
            </div>
            <textarea
              value={dvir.defects}
              onChange={(e) => setDvir({ ...dvir, defects: e.target.value })}
              placeholder="Anomalies éventuelles..."
              className="w-full bg-slate-900 border border-white/[0.1] rounded-xl p-2.5 text-slate-100"
            />
            <button type="submit" className="w-full py-3 rounded-2xl bg-emerald-500 text-slate-950 font-black">
              Valider DVIR
            </button>
          </form>
        )}

        {tab === 'chat' && (
          <div className="space-y-3">
            <h2 className="font-black text-cyan-300 uppercase text-[11px]">Chat Dispatch</h2>
            <div className="space-y-2 max-h-[55vh] overflow-y-auto">
              {messages.map((m, i) => (
                <div key={i} className="p-2.5 rounded-2xl bg-white/[0.05] border border-white/[0.08]">
                  <p className="text-[10px] text-emerald-300 font-bold">{m.sender_name || 'Dispatch'}</p>
                  <p className="text-slate-100">{m.message}</p>
                </div>
              ))}
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!chatText.trim()) return;
                const r = await fetch(`${apiUrl}/api/v1/fleet-tools/chat`, {
                  method: 'POST',
                  headers: headers(),
                  body: JSON.stringify({ vehicle_id: vehicleId, message: chatText, sender_name: 'Chauffeur' }),
                });
                if (r.ok) {
                  setMessages((prev) => [...prev, { sender_name: 'Chauffeur', message: chatText }]);
                  setChatText('');
                }
              }}
              className="flex gap-2"
            >
              <input
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Message à l'administration..."
                className="flex-1 bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2 text-slate-100"
              />
              <button type="submit" className="px-3.5 py-2 rounded-xl bg-emerald-500 text-slate-950 font-black">
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}
      </main>

      <nav className="fixed bottom-0 left-0 right-0 max-w-md mx-auto h-16 sftm-glass border-t border-white/[0.1] grid grid-cols-4 gap-1 p-1.5 z-20">
        {[
          { id: 'tasks' as const, label: 'Missions', icon: ListChecks },
          { id: 'epod' as const, label: 'e-POD', icon: FileSignature },
          { id: 'dvir' as const, label: 'DVIR', icon: ClipboardCheck },
          { id: 'chat' as const, label: 'Chat', icon: MessageSquare },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold ${
                tab === item.id ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
