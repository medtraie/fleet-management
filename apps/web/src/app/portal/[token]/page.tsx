'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Package, MapPin, Clock, CheckCircle2, Printer, Truck, RefreshCw } from 'lucide-react';

export default function ClientLogisticsPortalPage() {
  const params = useParams();
  const token = params?.token as string;
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadPortal = async () => {
    if (!token) return;
    try {
      const res = await fetch(`/api/v1/public-portal/${token}`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Portail introuvable ou expiré.');
      }
      setData(await res.json());
      setError(null);
    } catch (e: any) {
      setError(e.message || 'Erreur de chargement.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPortal();
    const t = setInterval(loadPortal, 15000);
    return () => clearInterval(t);
  }, [token]);

  const printPodPdf = (p: any) => {
    const w = window.open('', '_blank', 'width=720,height=840');
    if (!w) return;
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"/><title>e-POD ${p.recipient_name}</title>
      <style>
        body{font-family:Inter,Arial,sans-serif;padding:28px;color:#0f172a}
        .hdr{border-bottom:3px solid #10b981;padding-bottom:12px;margin-bottom:16px}
        h2{margin:0;color:#065f46}
        p{margin:6px 0;font-size:13px}
        img{max-width:100%;border:1px solid #cbd5e1;border-radius:10px;margin-top:8px}
      </style></head><body>
      <div class="hdr">
        <h2>SFTMGPS • Bon de Livraison Électronique (e-POD)</h2>
        <p>Client : <strong>${data?.client_name || '-'}</strong> • Transporteur : ${data?.tenant_name || 'SFTMGPS'}</p>
      </div>
      <p><strong>Destinataire / Réceptionnaire :</strong> ${p.recipient_name || '-'}</p>
      <p><strong>Véhicule :</strong> ${p.vehicle_name || '-'}</p>
      <p><strong>Date &amp; Heure :</strong> ${p.delivered_at ? new Date(p.delivered_at).toLocaleString('fr-FR') : '-'}</p>
      <p><strong>Coordonnées GPS :</strong> ${p.latitude || '-'}, ${p.longitude || '-'}</p>
      <p><strong>Notes / BL :</strong> ${p.notes || '-'}</p>
      ${p.signature_data ? `<p><strong>Signature Client :</strong></p><img src="${p.signature_data}" style="max-height:130px"/>` : ''}
      ${p.photo_data ? `<p><strong>Photo Preuve de Livraison :</strong></p><img src="${p.photo_data}" style="max-height:260px"/>` : ''}
      <script>setTimeout(()=>window.print(),300);</script></body></html>`);
    w.document.close();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#050811] text-emerald-300 flex items-center justify-center font-bold text-sm">
        Chargement du portail logistique client...
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[#050811] text-rose-300 flex items-center justify-center p-6 text-center font-bold">
        {error}
      </div>
    );
  }

  const tasks = data?.tasks || [];
  const pods = data?.pods || [];

  return (
    <div className="min-h-screen bg-[#050811] text-slate-100 p-4 md:p-8 max-w-5xl mx-auto space-y-6">
      <header className="p-5 rounded-3xl bg-gradient-to-br from-emerald-500/15 via-slate-900/90 to-cyan-500/15 border border-emerald-400/30 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-black uppercase tracking-widest text-emerald-300">
            SFTMGPS Logistics Portal • {data?.tenant_name}
          </span>
          <h1 className="text-xl md:text-2xl font-black text-white mt-0.5">
            Suivi Expéditions — {data?.client_name}
          </h1>
          <p className="text-xs text-slate-300">
            Suivi temps réel des livraisons, ETA estimé et téléchargement des bons e-POD PDF.
          </p>
        </div>
        <button
          onClick={loadPortal}
          className="px-4 py-2 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold flex items-center gap-2 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5 text-cyan-300" /> Actualiser
        </button>
      </header>

      <section className="space-y-3">
        <h2 className="text-sm font-black uppercase tracking-wider text-cyan-300 flex items-center gap-2">
          <Truck className="w-4 h-4" /> Expéditions &amp; Live ETA ({tasks.length})
        </h2>
        {tasks.length === 0 ? (
          <div className="p-6 rounded-2xl bg-white/[0.03] border border-white/[0.08] text-xs text-slate-400">
            Aucune expédition en cours pour ce client.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {tasks.map((t: any) => (
              <div
                key={t.id}
                className="p-4 rounded-2xl bg-white/[0.04] border border-white/[0.09] space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-black text-white text-sm">{t.title}</p>
                    <p className="text-[11px] text-cyan-300">
                      {t.vehicle_name || 'Véhicule'} {t.license_plate ? `• ${t.license_plate}` : ''}
                    </p>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-black uppercase">
                    {t.status || 'Assignée'}
                  </span>
                </div>
                {t.delivery_address && (
                  <p className="text-xs text-slate-300 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-amber-300 shrink-0" /> {t.delivery_address}
                  </p>
                )}
                {t.etaMin !== null && t.etaKm !== null && (
                  <div className="p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-400/25 flex items-center justify-between text-xs">
                    <span className="text-cyan-200 flex items-center gap-1.5 font-bold">
                      <Clock className="w-3.5 h-3.5" /> ETA Estimé
                    </span>
                    <strong className="text-white">
                      {t.etaMin} min ({t.etaKm} km)
                    </strong>
                  </div>
                )}
                {t.live_lat && t.live_lng && (
                  <p className="text-[10px] text-slate-400 font-mono">
                    GPS Live: {Number(t.live_lat).toFixed(4)}, {Number(t.live_lng).toFixed(4)} •{' '}
                    {Math.round(Number(t.live_speed || 0))} km/h
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-black uppercase tracking-wider text-emerald-300 flex items-center gap-2">
          <Package className="w-4 h-4" /> Preuves de Livraison Signées — e-POD ({pods.length})
        </h2>
        {pods.length === 0 ? (
          <div className="p-6 rounded-2xl bg-white/[0.03] border border-white/[0.08] text-xs text-slate-400">
            Aucun bon de livraison e-POD disponible pour le moment.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {pods.map((p: any) => (
              <div
                key={p.id}
                className="p-4 rounded-2xl bg-white/[0.04] border border-emerald-400/25 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-bold text-white text-sm flex items-center gap-1.5 truncate">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    {p.recipient_name}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {p.vehicle_name || 'Véhicule'} •{' '}
                    {p.delivered_at ? new Date(p.delivered_at).toLocaleString('fr-FR') : ''}
                  </p>
                  {p.notes && <p className="text-[10px] text-cyan-200 truncate">{p.notes}</p>}
                </div>
                <button
                  onClick={() => printPodPdf(p)}
                  className="px-3 py-2 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Printer className="w-3.5 h-3.5" /> PDF
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
