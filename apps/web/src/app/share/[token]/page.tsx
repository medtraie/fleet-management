'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { Radar, Gauge, Power, Clock, MapPin, AlertTriangle } from 'lucide-react';
import 'leaflet/dist/leaflet.css';

export default function PublicSharePage() {
  const params = useParams();
  const token = params?.token as string;
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const LRef = useRef<any>(null);

  const [shareData, setShareData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchSharedPosition = async () => {
    if (!token) return;
    try {
      const res = await fetch(`/api/v1/fleet-tools/public-share/${token}`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Lien invalide ou expiré.');
      }
      const data = await res.json();
      setShareData(data);

      const L = LRef.current;
      if (L && mapRef.current && data.position) {
        const { latitude, longitude } = data.position;
        if (!markerRef.current) {
          const icon = L.divIcon({
            className: 'shared-car-marker',
            html: `<div style="width:36px;height:36px;border-radius:50%;background:rgba(16,185,129,0.25);border:2px solid #10b981;display:flex;align-items:center;justify-content:center;box-shadow:0 0 20px rgba(16,185,129,0.6)"><div style="width:14px;height:14px;border-radius:50%;background:#10b981"></div></div>`,
            iconSize: [36, 36],
            iconAnchor: [18, 18],
          });
          markerRef.current = L.marker([latitude, longitude], { icon }).addTo(mapRef.current);
          mapRef.current.setView([latitude, longitude], 15);
        } else {
          markerRef.current.setLatLng([latitude, longitude]);
          mapRef.current.panTo([latitude, longitude]);
        }
      }
    } catch (e: any) {
      setError(e.message);
    }
  };

  useEffect(() => {
    import('leaflet').then((LModule) => {
      const L = LModule.default || LModule;
      LRef.current = L;
      if (!mapRef.current && mapContainerRef.current) {
        const map = L.map(mapContainerRef.current, {
          center: [33.5731, -7.5898],
          zoom: 13,
        });
        L.tileLayer('https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
          attribution: '© Google • SFTMGPS Live Share',
          maxZoom: 20,
        }).addTo(map);
        mapRef.current = map;
        setTimeout(() => map.invalidateSize(), 200);
        fetchSharedPosition();
      }
    });

    const timer = setInterval(fetchSharedPosition, 5000);
    return () => {
      clearInterval(timer);
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [token]);

  if (error) {
    return (
      <div className="w-screen h-screen bg-[#060b16] text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center space-y-3">
          <AlertTriangle className="w-12 h-12 text-rose-400 mx-auto" />
          <h1 className="text-lg font-extrabold">Lien de suivi indisponible</h1>
          <p className="text-xs text-slate-400">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-screen h-screen flex flex-col bg-[#060b16] text-slate-100 overflow-hidden">
      <header className="h-14 bg-[#080f1e] border-b border-slate-800 px-5 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-500 flex items-center justify-center text-slate-950">
            <Radar className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-sm font-black tracking-wider">SFTMGPS LIVE SHARE</h1>
            <p className="text-[10px] text-emerald-400">{shareData?.label || 'Suivi Client Temps Réel'}</p>
          </div>
        </div>
        {shareData && (
          <div className="flex items-center gap-3 text-xs">
            <span className="px-3 py-1 rounded-xl bg-slate-900 border border-slate-800 font-bold">
              {shareData.vehicleName} ({shareData.licensePlate})
            </span>
          </div>
        )}
      </header>

      <div className="flex-1 relative">
        <div ref={mapContainerRef} className="w-full h-full" />
        {shareData?.position && (
          <div className="absolute bottom-5 left-5 right-5 md:right-auto md:w-96 z-[1000] bg-[#080f1e]/95 backdrop-blur-xl border border-slate-800 rounded-2xl p-4 shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-extrabold text-white">{shareData.vehicleName}</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-bold">
                Direct 5s
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                <span className="text-[10px] text-slate-500 flex items-center gap-1"><Gauge className="w-3 h-3" /> Vitesse</span>
                <strong className="text-emerald-400 text-sm">{shareData.position.speed.toFixed(1)} km/h</strong>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                <span className="text-[10px] text-slate-500 flex items-center gap-1"><Power className="w-3 h-3" /> Contact</span>
                <strong className={shareData.position.ignition ? 'text-emerald-400' : 'text-rose-400'}>
                  {shareData.position.ignition ? 'Allumé' : 'Éteint'}
                </strong>
              </div>
            </div>
            <div className="text-[11px] text-slate-400 flex items-center justify-between pt-1 border-t border-slate-800">
              <span className="flex items-center gap-1 font-mono">
                <MapPin className="w-3 h-3 text-cyan-400" />
                {shareData.position.latitude.toFixed(5)}, {shareData.position.longitude.toFixed(5)}
              </span>
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {new Date(shareData.position.timestamp).toLocaleTimeString()}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
